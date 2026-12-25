import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { isAllowedEmail } from './src/lib/gumedEmail.ts';

const GOOGLE_KEYS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/** Checks a Firebase ID token: signature, expiry, project and a real user id. */
export function createTokenVerifier(
  projectId: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(GOOGLE_KEYS_URL))
) {
  return async (token: string): Promise<string> => {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      requiredClaims: ['exp', 'sub'],
    });
    if (!payload.sub) throw new Error('Token without a user id');
    // The Firestore rules ask for a verified e-mail before any write; so do we.
    if (payload.email_verified !== true) throw new Error('E-mail not verified');
    if (!isAllowedEmail(payload.email as string | undefined)) throw new Error('Not a GUMed address');
    return payload.sub;
  };
}

/** Lets only signed-in users through, and only `perMinute` requests each. */
export function requireUser(verify: (token: string) => Promise<string>, perMinute = 20) {
  const windows = new Map<string, { startedAt: number; count: number }>();

  return async (req: Request, res: Response, next: NextFunction) => {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
    let uid: string;
    try {
      if (!token) throw new Error('No token');
      uid = await verify(token);
    } catch {
      res.status(401).json({ error: 'Zaloguj się ponownie, aby korzystać z funkcji AI.' });
      return;
    }

    const now = Date.now();
    for (const [key, w] of windows) if (now - w.startedAt >= 60_000) windows.delete(key);
    const current = windows.get(uid) ?? { startedAt: now, count: 0 };
    current.count += 1;
    windows.set(uid, current);
    if (current.count > perMinute) {
      res.status(429).json({ error: 'Zbyt wiele zapytań do AI. Spróbuj ponownie za minutę.' });
      return;
    }
    next();
  };
}
