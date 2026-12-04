/** @type {import('jest').Config} */
const transform = {
  '^.+\\.(t|j)sx?$': [
    '@swc/jest',
    {
      jsc: {
        parser: { syntax: 'typescript', tsx: true },
        transform: { react: { runtime: 'automatic' } },
      },
      module: { type: 'commonjs' },
    },
  ],
};

const moduleNameMapper = {
  '\\.css$': '<rootDir>/test/css-stub.cjs',
  '^@/(.*)$': '<rootDir>/src/$1',
};

const setupFiles = ['<rootDir>/test/setup-env.cjs'];

module.exports = {
  projects: [
    {
      displayName: 'server',
      rootDir: __dirname,
      testEnvironment: 'node',
      testMatch: ['<rootDir>/test/server/**/*.test.ts'],
      setupFiles,
      transform,
      moduleNameMapper,
    },
    {
      displayName: 'ui',
      rootDir: __dirname,
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/test/ui/**/*.test.tsx', '<rootDir>/test/ui/**/*.test.ts'],
      setupFiles,
      setupFilesAfterEnv: ['<rootDir>/test/setup-ui.ts'],
      transform,
      moduleNameMapper,
    },
  ],
};
