import { config } from '@repo/eslint-config/react-internal';
import tailwindCanonical from 'eslint-plugin-tailwind-canonical-classes';

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  ...tailwindCanonical.configs['flat/recommended'],
  {
    rules: {
      'tailwind-canonical-classes/tailwind-canonical-classes': [
        'warn',
        { cssPath: './src/index.css' },
      ],
    },
  },
  {
    ignores: ['dist/**', 'vite.config.ts'],
  },
];
