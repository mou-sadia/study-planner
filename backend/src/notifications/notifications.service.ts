import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PushSubscription } from './push-subscription.entity';
import { SubscribePushDto } from './dto/subscribe-push.dto';

type WebPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

type WebPushModule = {
  setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  sendNotification(
    subscription: WebPushSubscription,
    payload: string,
    options?: { TTL?: number },
  ): Promise<unknown>;
};

// web-push v4 is ESM; Node 24 can load it from this CommonJS Nest app.
const webPush = require('web-push') as WebPushModule;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly publicKey: string;
  private readonly configured: boolean;

  constructor(
    @InjectRepository(PushSubscription)
    private readonly subscriptions: Repository<PushSubscription>,
    private readonly config: ConfigService,
  ) {
    this.publicKey = this.config.get<string>('VAPID_PUBLIC_KEY') ?? '';
    const privateKey = this.config.get<string>('VAPID_PRIVATE_KEY') ?? '';
    const subject = this.config.get<string>('VAPID_SUBJECT') ?? '';
    if (this.publicKey && privateKey && subject) {
      try {
        webPush.setVapidDetails(subject, this.publicKey, privateKey);
        this.configured = true;
      } catch {
        this.configured = false;
        this.logger.warn('Push notifications are disabled because VAPID settings are invalid.');
      }
    } else {
      this.configured = false;
    }
  }

  getPublicKey() {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Push notifications are not configured on the backend.',
      );
    }
    return { publicKey: this.publicKey };
  }

  async getStatus(userId: number, endpoint?: string) {
    if (!endpoint) return { enabled: false };
    const count = await this.subscriptions.count({
      where: { endpoint, user: { id: userId } },
    });
    return { enabled: count > 0 };
  }

  async subscribe(userId: number, data: SubscribePushDto) {
    const existing = await this.subscriptions.findOneBy({
      endpoint: data.endpoint,
    });
    const subscription = existing ?? this.subscriptions.create();
    subscription.endpoint = data.endpoint;
    subscription.p256dh = data.keys.p256dh;
    subscription.auth = data.keys.auth;
    subscription.user = { id: userId } as PushSubscription['user'];
    await this.subscriptions.save(subscription);
    return { enabled: true };
  }

  async unsubscribe(userId: number, endpoint: string) {
    const subscription = await this.subscriptions.findOne({
      where: { endpoint, user: { id: userId } },
    });
    if (subscription) await this.subscriptions.remove(subscription);
    return { enabled: false };
  }

  async sendToUser(userId: number, payload: { title: string; body: string }) {
    if (!this.configured) return false;

    const subscriptions = await this.subscriptions.find({
      where: { user: { id: userId } },
    });
    let delivered = false;

    for (const saved of subscriptions) {
      try {
        await webPush.sendNotification(
          {
            endpoint: saved.endpoint,
            keys: { p256dh: saved.p256dh, auth: saved.auth },
          },
          JSON.stringify({ ...payload, url: '/' }),
          { TTL: 60 * 60 * 24 },
        );
        delivered = true;
      } catch (error) {
        const statusCode = (error as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await this.subscriptions.remove(saved);
        } else {
          this.logger.warn('A task push notification could not be delivered.');
        }
      }
    }

    return delivered;
  }
}
