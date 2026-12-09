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
 * manquante hors de cette liste fait échouer le test (une page nouvelle arrive dans les cinq langues), sauf pour un lot
 * noté `"*"` dans une langue (lot traduit à 0 % : toute clé, ancienne ou nouvelle, peut y manquer). Une entrée déjà
 * traduite (liste ou `"*"`) n'échoue pas le test : `npm run i18n:status` la signale (`-- --solder` la retire), car
 * les lots de traduction de fin de mission ne possèdent pas ce fichier.
 * Mission 14k (finition) : vider ce fichier, puis passer es, it, pt dans REQUIRED.
 */
const DEBT_FILE = path.resolve(__dirname, 'i18n-dette.json');
const PARTIAL = LANGS.filter((l) => !REQUIRED.has(l));
const ALL = '*';

function readDebt() {
  return fs.existsSync(DEBT_FILE) ? JSON.parse(fs.readFileSync(DEBT_FILE, 'utf8')) : {};
}

/**
 * Clés manquantes hors dette (`nouvelles`, font échouer le test) et entrées de dette déjà soldées (`soldees`,
 * signalées seulement), « lot (langue) : clé » ; pour `"*"` : « lot (langue) : * ».
 */
function checkDebt(bundles = analyse(), debt = readDebt()) {
  const nouvelles = [];
  const soldees = [];
  const seen = new Set();
  for (const b of bundles) {
    for (const lang of PARTIAL) {
      const entry = (debt[b.name] && debt[b.name][lang]) || [];
      const missing = new Set(b.langs[lang].missing);
      if (entry === ALL) {
        if (missing.size === 0) soldees.push(`${b.name} (${lang}) : ${ALL}`);
        continue;
      }
      const known = new Set(entry);
      for (const k of missing) if (!known.has(k)) nouvelles.push(`${b.name} (${lang}) : ${k}`);
      for (const k of known) if (!missing.has(k)) soldees.push(`${b.name} (${lang}) : ${k}`);
    }
    seen.add(b.name);
  }
  for (const name of Object.keys(debt))
    if (!seen.has(name))
      for (const lang of Object.keys(debt[name]))
        if (debt[name][lang] === ALL) soldees.push(`${name} (${lang}) : ${ALL}`);
        else for (const k of debt[name][lang]) soldees.push(`${name} (${lang}) : ${k}`);
  return { nouvelles, soldees };
}

/** Réécrit la dette en ne gardant que ce qui manque encore : ne fait que retirer, n'ajoute jamais rien. */
function settleDebt(bundles = analyse(), debt = readDebt()) {
  const out = {};
  for (const b of bundles) {
    for (const lang of PARTIAL) {
      const entry = (debt[b.name] && debt[b.name][lang]) || [];
      const missing = new Set(b.langs[lang].missing);
      if (entry === ALL) {
        if (missing.size) (out[b.name] = out[b.name] || {})[lang] = ALL;
        continue;
      }
      const keep = entry.filter((k) => missing.has(k)).sort();
      if (keep.length) (out[b.name] = out[b.name] || {})[lang] = keep;
    }
  }
  fs.writeFileSync(DEBT_FILE, JSON.stringify(out, null, 2) + '\n');
  return out;
}

/** Nombre de clés tolérées par langue (pour `"*"` : les clés manquantes du lot). */
function debtSize(debt = readDebt(), bundles = analyse()) {
  const missingOf = (name, lang) => {
    const b = bundles.find((x) => x.name === name);
    return b ? b.langs[lang].missing.length : 0;
  };
  return Object.fromEntries(
    PARTIAL.map((l) => [
      l,
      Object.entries(debt).reduce(
        (n, [name, d]) => n + (d[l] === ALL ? missingOf(name, l) : (d[l] || []).length),
        0,
      ),
    ]),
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
