import { defineConfig } from 'vitest/config';

// Tests that need a real Postgres. Run with TEST_DATABASE_URL pointing at a throwaway database
// whose name contains "test": the suite empties its tables. Without it the tests skip themselves.
const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://test:test@localhost:1/test';

export default defineConfig({
  test: {
    include: ['apps/api/integration/**/*.test.ts'],
    setupFiles: ['apps/api/integration/setup.ts'],
    environment: 'node',
    // One database, so one file at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      DATABASE_URL,
      // Tokens are signed by a key server the tests start themselves, not by Supabase.
      SUPABASE_URL: 'http://localhost:47777',
      SUPABASE_SECRET_KEY: 'test',
      LOG_LEVEL: 'fatal',
    },
  },
});
