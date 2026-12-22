import { prisma } from '@abaya/db';
import { pinSchema } from '@abaya/shared';
import { hashPin } from '../src/lib/pin';

// npm run pin:set -w apps/api -- admin@example.com 1234
const [email, pin] = process.argv.slice(2);
const parsed = pinSchema.safeParse(pin);
if (!email || !parsed.success) {
  console.error('Usage: pin:set <admin email> <4-6 digit PIN>');
  process.exit(1);
}

const admin = await prisma.user.findUnique({ where: { email } });
if (!admin?.roleGroupId) {
  console.error('No admin account with that email');
  process.exit(1);
}
await prisma.user.update({
  where: { id: admin.id },
  data: { pinHash: await hashPin(parsed.data) },
});
console.log(`PIN set for ${email}`);
await prisma.$disconnect();
