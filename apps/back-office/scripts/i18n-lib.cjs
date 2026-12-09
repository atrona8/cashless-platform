// Contrôle des traductions : le français est la référence. Utilisé par `npm run i18n:status` et par le test
// `test/i18n/translations.test.ts`.
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.resolve(__dirname, '..', 'src');
const LANGS = ['en', 'es', 'it', 'pt'];
/** Toutes les langues sauf le français (référence) sont complètes : une clé manquante est une erreur. */
const REQUIRED = new Set(['en', 'es', 'it', 'pt']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.fr\.json$/.test(e.name) && /messages|i18n/.test(p)) out.push(p);
  }
  return out;
}

const placeholders = (s) =>
  [...String(s).matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',');

/** Un lot par fichier `*.fr.json` : clés manquantes, en trop, variables `{x}` différentes, valeurs vides. */
function analyse() {
  return walk(SRC)
    .sort()
    .map((frFile) => {
      const base = frFile.replace(/\.fr\.json$/, '');
      const fr = JSON.parse(fs.readFileSync(frFile, 'utf8'));
      const bundle = { name: path.relative(SRC, base), keys: Object.keys(fr).length, langs: {} };
      for (const lang of LANGS) {
        const file = `${base}.${lang}.json`;
        if (!fs.existsSync(file)) {
          bundle.langs[lang] = {
            present: false,
            missing: Object.keys(fr),
            extra: [],
            badVars: [],
            empty: [],
          };
          continue;
        }
        const tr = JSON.parse(fs.readFileSync(file, 'utf8'));
        bundle.langs[lang] = {
          present: true,
          missing: Object.keys(fr).filter((k) => !(k in tr)),
          extra: Object.keys(tr).filter((k) => !(k in fr)),
          badVars: Object.keys(tr).filter(
            (k) => k in fr && placeholders(tr[k]) !== placeholders(fr[k]),
          ),
          empty: Object.keys(tr).filter((k) => String(tr[k]).trim() === ''),
        };
      }
      return bundle;
    });
}

module.exports = { analyse, LANGS, REQUIRED };
