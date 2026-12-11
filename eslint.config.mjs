// ESLint (flat config) — monorepo cashless.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

const NO_FLOAT_MESSAGE =
  'Montants en bigint uniquement (SPECIFICATION §5.5) : pas de flottant ni de conversion Number.';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      'packages/contracts/generated/**',
      'tools/nfc-bench/**',
      '.worktrees/**',
      // Dossiers locaux ignorés par git (copies des agents, exports de l'API partagée) : la CI locale les verrait.
      '.claude/**',
      'exports/**',
      '.kittify/**',
      'kitty-specs/**',
      'apps/back-office/.next/**',
      'apps/back-office/next-env.d.ts',
      'apps/back-office/playwright-report/**',
      'apps/back-office/test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Prettier (largeur 100) met `[method](…)` à la ligne ; la règle ci-dessous le refuserait alors que le code n'est
  // pas ambigu. C'est la seule règle que `eslint-config-prettier` désactiverait ici.
  { rules: { 'no-unexpected-multiline': 'off' } },
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: {
      globals: {
        require: 'readonly',
        module: 'writable',
        process: 'readonly',
        console: 'readonly',
        __dirname: 'readonly',
      },
    },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.ts', 'apps/back-office/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Back-office : code navigateur (composants) et crochets React.
    files: ['apps/back-office/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    files: ['apps/back-office/src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        window: 'readonly',
        document: 'readonly',
        fetch: 'readonly',
        navigator: 'readonly',
      },
    },
  },
  {
    // Moteur d'écritures : aucun calcul monétaire hors bigint.
    files: ['apps/api/src/ledger/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "CallExpression[callee.name='Number']", message: NO_FLOAT_MESSAGE },
        { selector: "CallExpression[callee.name='parseFloat']", message: NO_FLOAT_MESSAGE },
        { selector: "CallExpression[callee.name='parseInt']", message: NO_FLOAT_MESSAGE },
        { selector: "MemberExpression[object.name='Math']", message: NO_FLOAT_MESSAGE },
        // Littéraux numériques décimaux ou à exposant négatif seulement (pas les chaînes : chemins d'import, textes).
        { selector: 'Literal[raw=/^[0-9_]*\\.[0-9]/]', message: NO_FLOAT_MESSAGE },
        { selector: 'Literal[raw=/^[0-9_]+[eE]-/]', message: NO_FLOAT_MESSAGE },
      ],
    },
  },
);
