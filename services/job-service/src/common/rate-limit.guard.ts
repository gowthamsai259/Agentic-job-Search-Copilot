import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

import { RedisService } from '../infra/redis.service';

const LIMIT = 60; // requests
const WINDOW = 60; // seconds

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const identity = req.userId || req.ip || 'anon';
    const key = `ratelimit:${identity}:${req.route?.path || req.url}`;
    const allowed = await this.redis.allow(key, LIMIT, WINDOW);
    if (!allowed) {
      throw new HttpException(
        'Rate limit exceeded',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}
