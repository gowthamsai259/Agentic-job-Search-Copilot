import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers['authorization'];
    if (!header || !header.toLowerCase().startsWith('bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const token = header.slice(7).trim();
    const secret = this.config.get<string>('JWT_SECRET');
    const algorithm = this.config.get<string>('JWT_ALGORITHM') || 'HS256';
    try {
      const payload = jwt.verify(token, secret as string, {
        algorithms: [algorithm as jwt.Algorithm],
      }) as jwt.JwtPayload;
      if (payload.type !== 'access') {
        throw new UnauthorizedException('Wrong token type');
      }
      req.userId = payload.sub;
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid token');
    }
  }
}
