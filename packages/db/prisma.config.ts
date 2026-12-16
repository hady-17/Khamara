import { defineConfig } from 'prisma/config';

// Prisma 7 doesn't load .env files itself. Load the repo root .env if present
// (CI and hosts set the variables directly).
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  // no .env file: rely on the environment
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Migrations need a direct (non-pooled) connection; fall back to DATABASE_URL.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  },
});
