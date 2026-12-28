import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * Flat config, deliberately small. Nothing here is style — Prettier owns formatting.
 * These are the rules that have actually caught bugs in this codebase (a promise
 * nobody awaited, an effect that forgot a dependency and then polled forever, an
 * unused re-fetch that masks a stale-state bug). New rules go in only when they
 * cost zero false positives on the whole tree, because a lint that cries wolf is
 * a lint that gets `--fix`-d into a comment.
 */
export default [
  {
    ignores: ['node_modules/**', 'dist/**', 'shots/**', 'public/sw.js', 'coverage/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: {
        ...globals.browser,
        ...globals.node,
        localStorage: 'readonly',
        fetch: 'readonly',
        Response: 'readonly',
        Request: 'readonly',
        Headers: 'readonly',
        CryptoKey: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^[A-Z_]', caughtErrors: 'none' }],
      'no-async-promise-executor': 'error',
      'no-misleading-character-class': 'error',
      'no-prototype-builtins': 'off',
      'no-useless-escape': 'warn',
      // `let hit = false;` before a retry loop is overwritten on every pass — the rule reads
      // that as dead, and it is not: it is the loop's exit flag. Not worth a disable comment
      // in four test files, and not worth losing the rule.
      'no-useless-assignment': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-constant-condition': ['error', { checkLoops: false }],
      'require-await': 'off',
      'no-await-in-loop': 'off',
      eqeqeq: ['warn', 'smart'],
      'no-var': 'error',
      'prefer-const': ['warn', { destructuring: 'all' }],
      'object-shorthand': 'off',
      'no-param-reassign': 'off',
      'no-console': 'off',
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // the two hook rules that matter in an app that polls on a timer and caches per screen
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // (kept as a separate block so screen files can get their own rules later)
      // React hooks: the two rules that matter in an app that polls, caches and mounts
      // sheets inside portals. `exhaustive-deps` stays a warning until the tree is clean
      // of the calls that genuinely want eslint-disable comments with reasons.
      'no-import-assign': 'error',
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];
