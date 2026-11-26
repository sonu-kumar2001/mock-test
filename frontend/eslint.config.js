import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/http/**', 'src/lib/realtime/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use the HTTP adapter in src/lib/http.' },
        {
          name: 'WebSocket',
          message: 'Use the socket adapter in src/lib/realtime.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name=/^(window|globalThis)$/][callee.property.name='fetch']",
          message: 'Use the HTTP adapter.',
        },
        {
          selector:
            "NewExpression[callee.object.name=/^(window|globalThis)$/][callee.property.name='WebSocket']",
          message: 'Use the socket adapter.',
        },
      ],
    },
  },
])
