// Chargeur SWC (comme le préréglage Jest du dépôt) pour les scripts de démo qui démarrent l'API de test :
// Nest lit les métadonnées de décorateurs, que tsx (esbuild) n'émet pas. Aucune dépendance nouvelle (@swc/core
// est déjà celle de Jest). Usage : node --require ./tools/demo-data/swc-register.cjs <script.ts>
const Module = require('node:module');
const fs = require('node:fs');
const swc = require('@swc/core');

const previous = Module._extensions['.ts'];

Module._extensions['.ts'] = function load(module, filename) {
  // Seuls les .ts du dépôt sont compilés ; ceux de node_modules gardent le chargeur de Node.
  if (filename.includes('/node_modules/') && previous) return previous(module, filename);
  const { code } = swc.transformSync(fs.readFileSync(filename, 'utf8'), {
    filename,
    sourceMaps: 'inline',
    jsc: {
      parser: { syntax: 'typescript', decorators: true },
      transform: { legacyDecorator: true, decoratorMetadata: true },
      target: 'es2022',
    },
    module: { type: 'commonjs' },
  });
  module._compile(code, filename);
};
