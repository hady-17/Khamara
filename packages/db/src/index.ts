import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

function createPrismaClient() {
  // Connection is opened lazily on the first query, so importing this module
  // without DATABASE_URL (e.g. frontend-first development) doesn't fail.
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

// One client per process. In development, keep it on globalThis so
// tsx/Next hot reloads don't open a new connection pool each time.
const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient };

export const prisma = globalForPrisma.__prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.__prisma = prisma;

// Model types, enums and the Prisma namespace (Prisma.TransactionClient, errors, …)
export * from './generated/prisma/client';
