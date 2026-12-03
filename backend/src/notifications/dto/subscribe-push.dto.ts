import { Type } from 'class-transformer';
import { IsString, IsUrl, ValidateNested } from 'class-validator';

export class PushKeysDto {
  @IsString()
  p256dh: string;

  @IsString()
  auth: string;
}

export class SubscribePushDto {
  @IsUrl()
  endpoint: string;

  @ValidateNested()
  @Type(() => PushKeysDto)
  keys: PushKeysDto;
}

export class UnsubscribePushDto {
  @IsUrl()
  endpoint: string;
}
