import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{apps,packages}/*/src/**/*.test.ts'],
    environment: 'node',
    // The API validates its env on import. Tests never connect to a real database.
    env: { DATABASE_URL: 'postgresql://test:test@localhost:1/test', LOG_LEVEL: 'fatal' },
  },
});
