import { idSchema } from '@abaya/shared';
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { env } from '../config/env';
import { HttpError } from './http-error';

export interface AccessTokenClaims {
  userId: string;
  email: string | null;
  metadata: unknown;
}

const issuer = `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`;
// Fetched on first use, then cached. Key rotation in Supabase is picked up automatically.
const supabaseKeys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

/** Verifies a Supabase access token locally, using the project's public signing keys. */
export async function verifyAccessToken(
  token: string,
  keys: JWTVerifyGetKey = supabaseKeys,
): Promise<AccessTokenClaims> {
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, keys, {
      issuer,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],
      requiredClaims: ['exp', 'sub'],
    }));
  } catch (err) {
    // Failing to reach Supabase isn't the caller's fault, so don't sign them out for it.
    if (!(err instanceof errors.JOSEError) || err instanceof errors.JWKSTimeout) throw err;
    if (err.code === 'ERR_JOSE_GENERIC' || err.code === 'ERR_JWKS_INVALID') throw err;
    throw HttpError.unauthorized('Invalid or expired token');
  }

  const userId = idSchema.safeParse(payload.sub);
  if (!userId.success) throw HttpError.unauthorized('Invalid or expired token');
  return {
    userId: userId.data,
    email: typeof payload.email === 'string' && payload.email ? payload.email : null,
    metadata: payload.user_metadata,
  };
}
