// Génère docs/maquettes-backoffice-v2/carte-ecrans.md depuis src/lib/nav/screen-map.json.
// Usage : `node scripts/gen-screen-map-md.mjs [--stdout]` (npm run gen:screen-map). Sans dépendance.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const JSON_PATH = resolve(here, '../src/lib/nav/screen-map.json');
const MD_PATH = resolve(here, '../../../docs/maquettes-backoffice-v2/carte-ecrans.md');

const PROFILES = [
  ['COM', 'Communs'],
  ['PLT', 'Plateforme'],
  ['OPE', 'Prestataire'],
  ['ORG', 'Organisateur'],
  ['SUP', 'Superviseur'],
  ['MCH', 'Commerçant'],
];
const CLASSEMENTS = ['servi', 'partiel', 'manquant'];
// Les sept thèmes du menu, dans l'ordre de la barre (mission AU, FR-004) ; `NAV_THEMES` de nav-model.ts.
const THEMES = [
  ['main', 'Accueil'],
  ['event', 'Événement'],
  ['people', 'Personnes'],
  ['field', 'Terrain'],
  ['money', 'Argent'],
  ['control', 'Contrôle'],
  ['settings', 'Réglages'],
];
const themeOf = (e) =>
  e.nav ? (THEMES.find(([k]) => k === e.nav.group)?.[1] ?? e.nav.group) : '—';

const cell = (s) => String(s).replaceAll('|', '\\|');
const row = (cols) => `| ${cols.map(cell).join(' | ')} |`;

export function render(entries) {
  const out = [];
  out.push('# Carte des écrans des maquettes face au contrat');
  out.push('');
  out.push(
    '> Source : `apps/back-office/src/lib/nav/screen-map.json` (mission 14c, lot WP03), généré par',
    '> `npm run gen:screen-map` : ne pas modifier à la main. Document **non normatif** : la source de',
    '> vérité est le contrat (`openapi.yaml`) ; les routes sont celles du back-office actuel, pas les URL',
    "> proposées par les maquettes. Classement établi le 2026-12-06 ; la date n'est modifiée qu'à la main",
    '> avec la carte (le fichier doit rester reproductible).',
    '',
  );
  const maquette = entries.filter((e) => !e.hors_maquette);
  const hors = entries.filter((e) => e.hors_maquette);
  const ops = (e) => (e.operations.length ? e.operations.map((o) => `\`${o}\``).join(', ') : '—');
  const route = (e) => (e.route === null ? '—' : `\`${e.route}\``);

  out.push('## Synthèse', '');
  out.push(row(['Profil', 'Servis', 'Partiels', 'Manquants', 'Total']));
  out.push(row(['---', '---:', '---:', '---:', '---:']));
  const tot = { servi: 0, partiel: 0, manquant: 0 };
  for (const [p, label] of PROFILES) {
    const es = maquette.filter((e) => e.profile === p);
    const n = Object.fromEntries(
      CLASSEMENTS.map((c) => [c, es.filter((e) => e.classement === c).length]),
    );
    for (const c of CLASSEMENTS) tot[c] += n[c];
    out.push(row([`${p} ${label}`, n.servi, n.partiel, n.manquant, es.length]));
  }
  out.push(row(['**Total maquettes**', tot.servi, tot.partiel, tot.manquant, maquette.length]));
  out.push('', `Entrées hors maquette (pages servies sans écran équivalent) : ${hors.length}.`, '');

  for (const [p, label] of PROFILES) {
    out.push(`## ${p} ${label}`, '');
    out.push(
      row([
        'Id',
        'Titre',
        'Classement',
        'Thème du menu',
        'Route actuelle',
        'Opérations',
        'Manques',
      ]),
    );
    out.push(row(['---', '---', '---', '---', '---', '---', '---']));
    for (const e of maquette.filter((x) => x.profile === p)) {
      out.push(
        row([
          e.id,
          e.title_fr,
          e.classement,
          themeOf(e),
          route(e),
          ops(e),
          e.manques.join(' ; ') || '—',
        ]),
      );
    }
    out.push('');
  }

  out.push('## Hors maquette', '');
  out.push(row(['Id', 'Titre', 'Thème du menu', 'Route actuelle', 'Opérations', 'Barre latérale']));
  out.push(row(['---', '---', '---', '---', '---', '---']));
  for (const e of hors) {
    const nav = e.nav
      ? `${e.nav.group} ${e.nav.order} (${e.nav.profiles.join(', ')})`
      : e.fondu_dans
        ? `fondu dans ${e.fondu_dans.join(', ')}`
        : '—';
    out.push(row([e.id, e.title_fr, themeOf(e), route(e), ops(e), nav]));
  }
  out.push('');

  const absent = new Map();
  for (const e of maquette) {
    if (e.classement === 'servi') continue;
    for (const m of e.manques) {
      const list = absent.get(m) ?? [];
      list.push(e.id);
      absent.set(m, list);
    }
  }
  out.push('## Opérations ou données absentes du contrat, ou écarts à signaler', '');
  out.push('Liste dédoublonnée des manques, avec les écrans concernés.', '');
  for (const [m, ids] of [...absent].sort((a, b) => a[0].localeCompare(b[0], 'fr'))) {
    out.push(`- ${m} (${ids.join(', ')})`);
  }
  out.push('');
  out.push('## Menu en sept thèmes', '');
  out.push(
    'Le menu de gauche est groupé en sept thèmes, les mêmes et dans le même ordre pour tous les rôles :',
    `${THEMES.map(([, label]) => label).join(', ')}. « Mon compte » est le bloc fixe du bas. Un thème sans`,
    'entrée pour un rôle est masqué. « — » : sous-page, fenêtre ou écran fondu, sans entrée de menu propre.',
    '',
  );
  return out.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const entries = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const md = render(entries);
  // `--stdout` : affiche le contenu sans écrire (utilisé par le test de fraîcheur).
  if (process.argv.includes('--stdout')) process.stdout.write(md);
  else writeFileSync(MD_PATH, md);
}
