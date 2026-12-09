// Préréglage Jest commun : TypeScript compilé par SWC (décorateurs NestJS pris en charge).
module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(t|j)s$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true, decoratorMetadata: true },
          target: 'es2022',
        },
        module: { type: 'commonjs' },
      },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  // Nombre de processus de test : absent, Jest choisit (cœurs - 1). La CI locale (tools/ci/local.mjs) le fixe pour
  // approcher le runner de GitHub (2 cœurs) : sans limite, les suites qui comptent sur une base partagée et les délais
  // de 5 s cèdent sous la charge d'un poste à 8 cœurs (constat du 09/12/2026).
  ...(process.env.JEST_MAX_WORKERS ? { maxWorkers: process.env.JEST_MAX_WORKERS } : {}),
};
