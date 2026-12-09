// Contrôle des traductions : le français est la référence. Utilisé par `npm run i18n:status` et par le test
// `test/i18n/translations.test.ts`.
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.resolve(__dirname, '..', 'src');
const LANGS = ['en', 'es', 'it', 'pt'];
/** Anglais : complet obligatoire. Espagnol, italien, portugais : partiels admis (repli sur le français). */
const REQUIRED = new Set(['en']);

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

/**
 * Dette de traduction (cliquet, 09/12/2026) : clés connues comme non traduites en es, it, pt, par lot. Une clé
 * manquante hors de cette liste fait échouer le test (une page nouvelle arrive dans les cinq langues) ; une clé de la
 * liste déjà traduite (ou retirée du français) aussi (la liste ne fait que baisser : `npm run i18n:status -- --solder`).
 * Mission 14k (finition, ex-14l) : vider ce fichier, puis passer es, it, pt dans REQUIRED.
 */
const DEBT_FILE = path.resolve(__dirname, 'i18n-dette.json');
const PARTIAL = LANGS.filter((l) => !REQUIRED.has(l));

function readDebt() {
  return fs.existsSync(DEBT_FILE) ? JSON.parse(fs.readFileSync(DEBT_FILE, 'utf8')) : {};
}

/** Clés manquantes hors dette (`nouvelles`) et entrées de dette déjà soldées (`soldees`), « lot (langue) : clé ». */
function checkDebt(bundles = analyse(), debt = readDebt()) {
  const nouvelles = [];
  const soldees = [];
  const seen = new Set();
  for (const b of bundles) {
    for (const lang of PARTIAL) {
      const known = new Set((debt[b.name] && debt[b.name][lang]) || []);
      const missing = new Set(b.langs[lang].missing);
      for (const k of missing) if (!known.has(k)) nouvelles.push(`${b.name} (${lang}) : ${k}`);
      for (const k of known) if (!missing.has(k)) soldees.push(`${b.name} (${lang}) : ${k}`);
    }
    seen.add(b.name);
  }
  for (const name of Object.keys(debt))
    if (!seen.has(name))
      for (const lang of Object.keys(debt[name]))
        for (const k of debt[name][lang]) soldees.push(`${name} (${lang}) : ${k}`);
  return { nouvelles, soldees };
}

/** Réécrit la dette en ne gardant que ses clés encore manquantes : n'ajoute jamais rien. */
function settleDebt(bundles = analyse(), debt = readDebt()) {
  const out = {};
  for (const b of bundles) {
    for (const lang of PARTIAL) {
      const missing = new Set(b.langs[lang].missing);
      const keep = ((debt[b.name] && debt[b.name][lang]) || [])
        .filter((k) => missing.has(k))
        .sort();
      if (keep.length) (out[b.name] = out[b.name] || {})[lang] = keep;
    }
  }
  fs.writeFileSync(DEBT_FILE, JSON.stringify(out, null, 2) + '\n');
  return out;
}

function debtSize(debt = readDebt()) {
  return Object.fromEntries(
    PARTIAL.map((l) => [l, Object.values(debt).reduce((n, d) => n + (d[l] || []).length, 0)]),
  );
}

module.exports = {
  analyse,
  LANGS,
  REQUIRED,
  PARTIAL,
  DEBT_FILE,
  readDebt,
  checkDebt,
  settleDebt,
  debtSize,
};
