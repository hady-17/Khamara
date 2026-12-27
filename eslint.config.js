// ESLint 9 flat config for the whole monorepo.
import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const WEB = 'apps/web/**/*.{ts,tsx,js,mjs}';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.next-e2e/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/coverage/**',
      '**/next-env.d.ts',
      'packages/db/prisma/migrations/**',
      'packages/db/src/generated/**',
    ],
  },

  // Base rules for every file
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
  },

  // TypeScript, type-aware (catches unawaited promises, unsafe any, etc.)
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['vitest.config.ts', 'vitest.integration.config.ts'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      // Express 5 handles promise-returning handlers, so passing async functions is fine.
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false } },
      ],
      // Express/Node augmentation uses namespaces.
      '@typescript-eslint/no-namespace': ['error', { allowDeclarations: true }],
    },
  },

  // Plain JS config files aren't in any tsconfig: skip type-aware rules there.
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // Next.js app: Next's rules (React, hooks, a11y, core web vitals), scoped to apps/web
  ...nextVitals.map((config) => ({ ...config, files: [WEB] })),
  {
    files: [WEB],
    languageOptions: { globals: { ...globals.browser } },
    settings: { next: { rootDir: 'apps/web' } },
  },

  // Backend & packages: no console (use @abaya/logger)
  {
    files: ['apps/api/src/**/*.ts', 'packages/*/src/**/*.ts'],
    rules: { 'no-console': 'error' },
  },
  {
    // env.ts validates config before the logger exists
    files: ['apps/api/src/config/env.ts'],
    rules: { 'no-console': 'off' },
  },

  // Tests
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },

  // Must be last: turns off rules that conflict with Prettier
  prettier,
);
