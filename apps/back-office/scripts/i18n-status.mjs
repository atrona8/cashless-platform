// État des traductions : `npm run i18n:status` (liste) ; `-- --strict` échoue s'il manque une clé en es, it ou pt.
import { createRequire } from 'node:module';
const { analyse, LANGS, REQUIRED } = createRequire(import.meta.url)('./i18n-lib.cjs');
const strict = process.argv.includes('--strict');
let bad = 0;
const total = Object.fromEntries(LANGS.map((l) => [l, { done: 0, all: 0 }]));
for (const b of analyse()) {
  const cells = LANGS.map((l) => {
    const r = b.langs[l];
    const done = b.keys - r.missing.length;
    total[l].done += done;
    total[l].all += b.keys;
    if (r.extra.length || r.badVars.length || r.empty.length || (REQUIRED.has(l) && r.missing.length) || (strict && r.missing.length)) bad++;
    return `${l} ${done}/${b.keys}${r.extra.length ? ` +${r.extra.length} en trop` : ''}${r.badVars.length ? ` ${r.badVars.length} variable(s) ≠` : ''}`;
  });
  console.log(`${b.name.padEnd(34)} ${cells.join('   ')}`);
}
console.log(LANGS.map((l) => `${l} ${Math.round((100 * total[l].done) / total[l].all)} %`).join('   '));
if (bad) {
  console.error(`${bad} problème(s) de traduction`);
  process.exitCode = 1;
}
