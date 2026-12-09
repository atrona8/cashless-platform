// État des traductions : `npm run i18n:status` (liste) ; `-- --strict` échoue s'il manque une clé en es, it ou pt ;
// `-- --solder` (entrées soldées signalées sans échec) retire de la dette (`i18n-dette.json`) les clés traduites depuis (n'y ajoute jamais rien).
import { createRequire } from 'node:module';
const { analyse, LANGS, REQUIRED, checkDebt, settleDebt, debtSize } = createRequire(
  import.meta.url,
)('./i18n-lib.cjs');
const strict = process.argv.includes('--strict');
if (process.argv.includes('--solder')) settleDebt();
let bad = 0;
const total = Object.fromEntries(LANGS.map((l) => [l, { done: 0, all: 0 }]));
for (const b of analyse()) {
  const cells = LANGS.map((l) => {
    const r = b.langs[l];
    const done = b.keys - r.missing.length;
    total[l].done += done;
    total[l].all += b.keys;
    if (
      r.extra.length ||
      r.badVars.length ||
      r.empty.length ||
      (REQUIRED.has(l) && r.missing.length) ||
      (strict && r.missing.length)
    )
      bad++;
    return `${l} ${done}/${b.keys}${r.extra.length ? ` +${r.extra.length} en trop` : ''}${r.badVars.length ? ` ${r.badVars.length} variable(s) ≠` : ''}`;
  });
  console.log(`${b.name.padEnd(34)} ${cells.join('   ')}`);
}
console.log(
  LANGS.map((l) => `${l} ${Math.round((100 * total[l].done) / total[l].all)} %`).join('   '),
);
const { nouvelles, soldees } = checkDebt();
console.log(
  `dette (i18n-dette.json) : ${Object.entries(debtSize())
    .map(([l, n]) => `${l} ${n}`)
    .join('   ')}`,
);
if (nouvelles.length) {
  console.error(
    `${nouvelles.length} clé(s) non traduite(s) hors dette : les traduire en es, it et pt.`,
  );
  for (const k of nouvelles.slice(0, 30)) console.error(`  ${k}`);
  bad++;
}
if (soldees.length) {
  // Signalé sans échec : les lots de traduction de fin de mission ne possèdent pas le fichier de dette.
  console.warn(
    `${soldees.length} entrée(s) de dette soldée(s) : soldée : npm run i18n:status -- --solder`,
  );
}
if (bad) {
  console.error(`${bad} problème(s) de traduction`);
  process.exitCode = 1;
}
