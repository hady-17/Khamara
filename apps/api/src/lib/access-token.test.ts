import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWTVerifyGetKey,
} from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { verifyAccessToken } from './access-token';

const ISSUER = 'http://localhost:1/auth/v1'; // SUPABASE_URL from vitest.config.ts
const USER_ID = '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11';

let keys: JWTVerifyGetKey;
let privateKey: CryptoKey;
let otherKey: CryptoKey;

beforeAll(async () => {
  const pair = await generateKeyPair('ES256');
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair('ES256')).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'ES256' }] });
});

const sign = (
  o: { iss?: string; aud?: string; sub?: string; exp?: string; key?: CryptoKey } = {},
) =>
  new SignJWT({ email: 'a@example.com', user_metadata: { fullName: 'A' } })
    .setProtectedHeader({ alg: 'ES256' })
    .setIssuer(o.iss ?? ISSUER)
    .setAudience(o.aud ?? 'authenticated')
    .setSubject(o.sub ?? USER_ID)
    .setExpirationTime(o.exp ?? '5m')
    .sign(o.key ?? privateKey);

describe('verifyAccessToken', () => {
  it('returns the claims of a valid token', async () => {
    expect(await verifyAccessToken(await sign(), keys)).toEqual({
      userId: USER_ID,
      email: 'a@example.com',
      metadata: { fullName: 'A' },
    });
  });

  it.each([
    ['expired', () => sign({ exp: '-1m' })],
    ['from another project', () => sign({ iss: 'https://other.supabase.co/auth/v1' })],
    ['for another audience', () => sign({ aud: 'anon' })],
    ['signed with another key', () => sign({ key: otherKey })],
    ['without a user id', () => sign({ sub: 'service' })],
    ['not a token', () => Promise.resolve('abc')],
    [
      'signed with a shared secret',
      () =>
        new SignJWT({})
          .setProtectedHeader({ alg: 'HS256' })
          .setIssuer(ISSUER)
          .setAudience('authenticated')
          .setSubject(USER_ID)
          .setExpirationTime('5m')
          .sign(new TextEncoder().encode('x'.repeat(32))),
    ],
  ])('rejects a token that is %s', async (_name, make) => {
    await expect(verifyAccessToken(await make(), keys)).rejects.toMatchObject({ status: 401 });
  });

  it("doesn't blame the caller when the keys can't be fetched", async () => {
    const unreachable: JWTVerifyGetKey = () => Promise.reject(new TypeError('fetch failed'));
    await expect(verifyAccessToken(await sign(), unreachable)).rejects.toThrow('fetch failed');
  });
});
