/**
 * Gives an existing Supabase Auth user the Owner role (full admin access).
 * Run from the repo root: npm run db:make-owner -- you@example.com
 *
 * Deliberately a command rather than an API route: only someone with the
 * database password can create the first admin.
 */
import { OWNER_ROLE } from '@abaya/shared';
import { prisma } from '../src/index';

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run db:make-owner -- you@example.com');

  const [authUser] = await prisma.$queryRaw<{ id: string; confirmed: boolean }[]>`
    SELECT id::text, email_confirmed_at IS NOT NULL AS confirmed
    FROM auth.users WHERE lower(email) = ${email} AND deleted_at IS NULL`;
  if (!authUser) {
    throw new Error(
      `No Supabase user has the email ${email}. Add one under Authentication > Users.`,
    );
  }
  if (!authUser.confirmed) throw new Error(`${email} hasn't confirmed their email yet.`);

  const role = await prisma.roleGroup.findUnique({ where: { name: OWNER_ROLE.name } });
  if (!role) throw new Error('The Owner role is missing. Run npm run db:seed first.');

  await prisma.user.upsert({
    where: { id: authUser.id },
    update: { roleGroupId: role.id },
    create: {
      id: authUser.id,
      email,
      fullName: email.split('@')[0] ?? 'Owner',
      roleGroupId: role.id,
    },
  });
  console.log(`${email} is now an ${OWNER_ROLE.name}.`);
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
