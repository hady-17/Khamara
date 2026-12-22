import { Prisma, prisma } from '@abaya/db';
import type { Profile } from '@abaya/shared';
import type { AccessTokenClaims } from '../../lib/access-token';
import { HttpError } from '../../lib/http-error';

const include = { roleGroup: { select: { permissions: true } } } satisfies Prisma.UserInclude;
type UserRow = Prisma.UserGetPayload<{ include: typeof include }>;

/**
 * The store account behind a verified Supabase user. Created the first time
 * they sign in, always as a customer: roles are only ever granted separately.
 */
export async function loadUser(claims: AccessTokenClaims): Promise<Profile> {
  const user = (await findUser(claims.userId)) ?? (await createUser(claims));
  if (!user.isActive) throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account is disabled');
  return toProfile(user);
}

const findUser = (id: string) => prisma.user.findUnique({ where: { id }, include });

async function createUser({ userId, email, metadata }: AccessTokenClaims): Promise<UserRow> {
  try {
    return await prisma.user.create({
      data: { id: userId, email, fullName: displayName(metadata, email) },
      include,
    });
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') throw err;
    // Two first requests at once: the other one created the row.
    const user = await findUser(userId);
    if (user) return user;
    // The email belongs to an account with a different Supabase id. Never merge them silently.
    throw HttpError.conflict('Another account already uses this email');
  }
}

/** The name given at sign-up (ours, or Google/Apple's), else the part of the email before @. */
export function displayName(metadata: unknown, email: string | null): string {
  const data = (metadata ?? {}) as Record<string, unknown>;
  for (const value of [data.fullName, data.full_name, data.name, email?.split('@')[0]]) {
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 120);
  }
  return 'Customer';
}

const toProfile = (user: UserRow): Profile => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  fullName: user.fullName,
  preferredLocale: user.preferredLocale,
  permissions: user.roleGroup?.permissions ?? [],
});

export async function getProfile(id: string): Promise<Profile> {
  const user = await findUser(id);
  if (!user) throw HttpError.notFound();
  return toProfile(user);
}

export async function updateProfile(
  id: string,
  input: { fullName?: string; phone?: string; preferredLocale?: 'ar' | 'en' },
): Promise<Profile> {
  try {
    await prisma.user.update({ where: { id }, data: input });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw HttpError.conflict('That phone number belongs to another account');
    }
    throw err;
  }
  return getProfile(id);
}
