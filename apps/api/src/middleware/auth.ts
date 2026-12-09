import type { NextFunction, Request, Response } from 'express';
import jwt, { type JwtHeader, type JwtPayload, type SigningKeyCallback } from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import type { User } from '@ticketing/shared';
import { config } from '../config';
import { queryOne } from '../db';
import { ApiError } from './errorHandler';

const jwksClient = new JwksClient({
  jwksUri: `https://${config.auth0.domain}/.well-known/jwks.json`,
  cache: true,
  cacheMaxEntries: 10,
  cacheMaxAge: 10 * 60 * 1000,
  rateLimit: true,
  jwksRequestsPerMinute: 10,
});

function getKey(header: JwtHeader, callback: SigningKeyCallback): void {
  jwksClient.getSigningKey(header.kid ?? '', (err, key) => {
    if (err) {
      callback(err);
      return;
    }
    callback(null, key?.getPublicKey());
  });
}

function verifyToken(token: string): Promise<JwtPayload> {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      getKey,
      {
        audience: config.auth0.audience,
        issuer: config.auth0.issuerBaseUrl,
        algorithms: ['RS256'],
      },
      (err, decoded) => {
        if (err || !decoded || typeof decoded === 'string') {
          reject(err ?? new Error('Payload invalide'));
          return;
        }
        resolve(decoded as JwtPayload);
      },
    );
  });
}

async function findOrCreateUser(payload: JwtPayload & { sub: string }): Promise<User> {
  const email = typeof payload.email === 'string' ? payload.email : `${payload.sub}@auth0.local`;
  const nom = typeof payload.name === 'string' && payload.name.length > 0 ? payload.name : email;

  const user = await queryOne<User>(
    `INSERT INTO users (email, nom, auth0_sub)
     VALUES ($1, $2, $3)
     ON CONFLICT (auth0_sub) DO UPDATE SET email = EXCLUDED.email, nom = EXCLUDED.nom
     RETURNING *`,
    [email, nom, payload.sub],
  );

  if (!user) {
    throw new ApiError(500, 'Impossible de charger le profil utilisateur', 'USER_SYNC_FAILED');
  }
  return user;
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    next(new ApiError(401, 'Jeton manquant', 'UNAUTHORIZED'));
    return;
  }

  try {
    const payload = await verifyToken(header.slice('Bearer '.length));
    if (!payload.sub) {
      next(new ApiError(401, 'Jeton invalide', 'UNAUTHORIZED'));
      return;
    }
    req.auth = payload as JwtPayload & { sub: string };
    req.dbUser = await findOrCreateUser(req.auth);
    next();
  } catch {
    next(new ApiError(401, 'Jeton invalide ou expiré', 'UNAUTHORIZED'));
  }
}
