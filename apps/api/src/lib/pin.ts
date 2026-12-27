import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { prisma } from '@abaya/db';
import { HttpError } from './http-error';

const KEY_LENGTH = 32;
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;

const derive = (pin: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(pin, salt, KEY_LENGTH, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** "salt:hash", both hex. */
export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(pin, salt)).toString('hex')}`;
}

async function matches(pin: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(pin, Buffer.from(salt, 'hex'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Per process: enough to stop someone guessing a 4-digit PIN with a stolen session.
// Counts wrong tries and tries still being checked, so guesses sent at once can't pass the limit.
const failures = new Map<string, { count: number; since: number }>();

/** Takes one try before any await, or throws if the admin is locked out. */
function takeTry(adminId: string): { count: number; since: number } {
  const failed = failures.get(adminId);
  if (failed && failed.count >= MAX_FAILURES) {
    if (Date.now() - failed.since < LOCK_MS) {
      throw new HttpError(429, 'PIN_LOCKED', 'Too many wrong PINs. Try again later');
    }
    failures.delete(adminId);
  }
  const entry = failures.get(adminId) ?? { count: 0, since: 0 };
  entry.count += 1;
  entry.since = Date.now();
  failures.set(adminId, entry);
  return entry;
}

/** Throws unless this is the admin's PIN. Too many wrong tries lock them out for a while. */
export async function verifyPin(adminId: string, pin: string): Promise<void> {
  const entry = takeTry(adminId);
  let wrong = false;
  try {
    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { pinHash: true },
    });
    if (!admin?.pinHash) throw new HttpError(403, 'PIN_NOT_SET', 'Set an admin PIN first');

    if (await matches(pin, admin.pinHash)) {
      failures.delete(adminId);
      return;
    }
    wrong = true;
    entry.since = Date.now();
    // 403, not 401: a 401 would sign the admin out.
    throw new HttpError(403, 'INVALID_PIN', 'Wrong PIN');
  } finally {
    // No PIN set, or the check itself failed: that try doesn't count against them.
    if (!wrong && failures.get(adminId) === entry) {
      entry.count -= 1;
      if (entry.count <= 0) failures.delete(adminId);
    }
  }
}
