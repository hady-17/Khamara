import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from './http-error';
import { hashPin, verifyPin } from './pin';

const findUnique = vi.hoisted(() => vi.fn());
vi.mock('@abaya/db', () => ({ prisma: { user: { findUnique } } }));

const PIN = '1234';
let pinHash: string;
// The lockout is kept per admin for the life of the process: each test uses its own admin.
let adminSeq = 0;
const newAdmin = () => `admin-${++adminSeq}`;

const codeOf = async (attempt: Promise<void>) => {
  try {
    await attempt;
    return 'OK';
  } catch (err) {
    return err instanceof HttpError ? err.code : 'UNEXPECTED';
  }
};

beforeAll(async () => {
  pinHash = await hashPin(PIN);
});
beforeEach(() => {
  findUnique.mockReset();
  findUnique.mockImplementation((() => Promise.resolve({ pinHash })) as never);
});

describe('verifyPin', () => {
  it('accepts the right PIN and refuses a wrong one', async () => {
    const admin = newAdmin();
    expect(await codeOf(verifyPin(admin, PIN))).toBe('OK');
    expect(await codeOf(verifyPin(admin, '0000'))).toBe('INVALID_PIN');
  });

  it('locks after 5 wrong PINs, even for the right one', async () => {
    const admin = newAdmin();
    for (let i = 0; i < 5; i++) expect(await codeOf(verifyPin(admin, '0000'))).toBe('INVALID_PIN');
    expect(await codeOf(verifyPin(admin, PIN))).toBe('PIN_LOCKED');
  });

  it('unlocks once the lock time has passed', async () => {
    const admin = newAdmin();
    const now = vi.spyOn(Date, 'now');
    try {
      now.mockReturnValue(1_000_000);
      for (let i = 0; i < 5; i++) await codeOf(verifyPin(admin, '0000'));
      now.mockReturnValue(1_000_000 + 15 * 60_000);
      expect(await codeOf(verifyPin(admin, PIN))).toBe('OK');
    } finally {
      now.mockRestore();
    }
  });

  it('starts counting again after the right PIN', async () => {
    const admin = newAdmin();
    for (let i = 0; i < 4; i++) await codeOf(verifyPin(admin, '0000'));
    expect(await codeOf(verifyPin(admin, PIN))).toBe('OK');
    for (let i = 0; i < 4; i++) expect(await codeOf(verifyPin(admin, '0000'))).toBe('INVALID_PIN');
    expect(await codeOf(verifyPin(admin, PIN))).toBe('OK');
  });

  it('does not count a try when no PIN is set', async () => {
    const admin = newAdmin();
    findUnique.mockImplementation((() => Promise.resolve({ pinHash: null })) as never);
    for (let i = 0; i < 6; i++) expect(await codeOf(verifyPin(admin, '0000'))).toBe('PIN_NOT_SET');
  });

  // SEC-02: guesses sent all at once must not get past the limit.
  it('allows at most 5 guesses when they arrive at the same time', async () => {
    const admin = newAdmin();
    const codes = await Promise.all(
      Array.from({ length: 20 }, (_, i) => codeOf(verifyPin(admin, String(5000 + i)))),
    );
    expect(codes.filter((c) => c === 'INVALID_PIN')).toHaveLength(5);
    expect(codes.filter((c) => c === 'PIN_LOCKED')).toHaveLength(15);
  });
});
