import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { PushSubscription } from './push-subscription.entity';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const subscriptions = {
    count: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    remove: jest.fn(),
    save: jest.fn(),
  };
  const config = { get: jest.fn().mockReturnValue(undefined) };
  let service: NotificationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    config.get.mockReturnValue(undefined);
    service = new NotificationsService(
      subscriptions as unknown as Repository<PushSubscription>,
      config as unknown as ConfigService,
    );
  });

  it('explains when push notifications are not configured', () => {
    expect(() => service.getPublicKey()).toThrow(
      ServiceUnavailableException,
    );
  });

  it('stores a browser subscription for the signed-in user', async () => {
    const entity = {} as PushSubscription;
    subscriptions.findOneBy.mockResolvedValue(null);
    subscriptions.create.mockReturnValue(entity);
    subscriptions.save.mockImplementation(async (saved) => saved);

    const result = await service.subscribe(7, {
      endpoint: 'https://push.example.com/device/1',
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    });

    expect(result).toEqual({ enabled: true });
    expect(subscriptions.save).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'https://push.example.com/device/1',
        p256dh: 'public-key',
        auth: 'auth-key',
        user: { id: 7 },
      }),
    );
  });

  it('reports whether this browser has a saved subscription', async () => {
    subscriptions.count.mockResolvedValue(1);

    await expect(
      service.getStatus(7, 'https://push.example.com/device/1'),
    ).resolves.toEqual({ enabled: true });
    expect(subscriptions.count).toHaveBeenCalledWith({
      where: {
        endpoint: 'https://push.example.com/device/1',
        user: { id: 7 },
      },
    });
  });

  it('does not try to send when VAPID is not configured', async () => {
    await expect(
      service.sendToUser(7, { title: 'Due', body: 'Read chapter 1' }),
    ).resolves.toBe(false);
    expect(subscriptions.find).not.toHaveBeenCalled();
  });
});
