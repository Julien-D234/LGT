import type { JwtPayload } from 'jsonwebtoken';
import type { User } from '@ticketing/shared';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: JwtPayload & { sub: string };
      dbUser?: User;
    }
  }
}

export {};
