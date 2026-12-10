// Classement des changements pour la CI (décision du porteur du 09/12/2026, ADR-329, OP-N296).
//
// CI complète (job `ledger`, ~50 min) SAUF si TOUS les fichiers modifiés sont dans la liste blanche LEGER : alors
// job court (`leger`) : lint, types, Jest du back-office, et toutes les suites qui lisent la doc ou le back-office
// (choisies par `lecteursDoc`, jamais à la main). Un push sur main lance TOUJOURS la CI complète ; un diff vide ou
// illisible aussi (en cas de doute : complète). Élargir LEGER fait échouer `classer.test.mjs` (limite figée).
//
//   node tools/ci/classer.mjs                    # écrit complet=true|false dans $GITHUB_OUTPUT (ou sur la sortie)
//   node tools/ci/classer.mjs --lecteurs-doc api # suites de apps/api qui lisent la doc (chemins relatifs à apps/api)
//   node tools/ci/classer.mjs --lecteurs-doc tools
import { execFileSync } from 'node:child_process';
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Seuls préfixes admis en job court. Toute autre racine (API, base, contrat, passerelle, outils, CI) : complète. */
export const LEGER = Object.freeze([
  'apps/back-office/',
  'docs/',
  'kitty-specs/',
  'tools/demo-back-office/',
]);

/** Fichier admis en job court : sous un préfixe de LEGER, ou `.md` à la racine du dépôt (PRD.md, PROMPTS…). */
export function estLeger(fichier) {
  if (fichier.split('/').includes('..')) return false;
  return LEGER.some((p) => fichier.startsWith(p)) || /^[^/]+\.md$/.test(fichier);
}

/** `true` : CI complète. Push sur main, diff vide ou fichier hors liste blanche. */
export function complet({ evenement, ref, fichiers }) {
  if (evenement === 'push' && ref === 'refs/heads/main') return true;
  if (!Array.isArray(fichiers) || fichiers.length === 0) return true;
  return !fichiers.every(estLeger);
}

/**
 * Mesure de capacité des instantanés hors ligne (NFR-003 à NFR-005, 14 min) : toujours sur main, sur un diff vide ou
 * illisible, et sur une PR qui touche un chemin hors ligne ou instantané, le workflow, ou une migration qui en parle
 * (allègement du 10/12/2026, ADR-344). `lire(fichier)` rend le contenu d'un fichier modifié (vide s'il a disparu).
 */
export const CHEMIN_HORS_LIGNE = /offline|snapshot|\.github\/workflows\//i;
export function horsLigne({ evenement, ref, fichiers }, lire = () => '') {
  if (evenement === 'push' && ref === 'refs/heads/main') return true;
  if (!Array.isArray(fichiers) || fichiers.length === 0) return true;
  return fichiers.some(
    (f) =>
      CHEMIN_HORS_LIGNE.test(f) ||
      (/^packages\/ledger-sql\/migrations\/.*\.sql$/.test(f) && /offline|snapshot/i.test(lire(f))),
  );
}

/** Un fichier de test « lit la doc » s'il nomme docs, kitty-specs, un .md de la racine ou le back-office. */
export const LIT_LA_DOC =
  /docs|kitty-specs|PRD\.md|PROMPTS-A-ENVOYER|CLAUDE\.md|README\.md|apps\/back-office|\.md['`"]/;

function parcourir(dossier, filtre, sortie = []) {
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist') continue;
    const p = join(dossier, e.name);
    if (e.isDirectory()) parcourir(p, filtre, sortie);
    else if (filtre(p)) sortie.push(p);
  }
  return sortie;
}

/** Suites qui lisent la doc : `api` (chemins relatifs à apps/api) ou `tools` (relatifs à la racine). */
export function lecteursDoc(cible, racine = RACINE) {
  if (cible === 'api') {
    const base = join(racine, 'apps/api');
    return parcourir(join(base, 'test'), (p) => p.endsWith('.spec.ts'))
      .filter((p) => LIT_LA_DOC.test(readFileSync(p, 'utf8')))
      .map((p) => relative(base, p))
      .sort();
  }
  if (cible === 'tools') {
    return parcourir(join(racine, 'tools'), (p) => p.endsWith('.test.mjs'))
      .filter((p) => LIT_LA_DOC.test(readFileSync(p, 'utf8')))
      .map((p) => relative(racine, p))
      .sort();
  }
  throw new Error(`cible inconnue : ${cible} (api ou tools)`);
}

function fichiersModifies(evenement, baseSha) {
  const git = (...a) => execFileSync('git', a, { cwd: RACINE, encoding: 'utf8' }).trim();
  const base =
    evenement === 'pull_request' && baseSha ? baseSha : git('merge-base', 'HEAD', 'origin/main');
  return git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean);
}

function principal() {
  const i = process.argv.indexOf('--lecteurs-doc');
  if (i >= 0) {
    console.log(lecteursDoc(process.argv[i + 1]).join('\n'));
    return;
  }
  const evenement = process.env.GITHUB_EVENT_NAME ?? '';
  const ref = process.env.GITHUB_REF ?? '';
  let fichiers = [];
  try {
    fichiers = fichiersModifies(evenement, process.env.BASE_SHA);
  } catch (e) {
    console.error(`diff illisible (${e.message}) : CI complète`);
  }
  const c = complet({ evenement, ref, fichiers });
  const lire = (f) => {
    try {
      return readFileSync(join(RACINE, f), 'utf8');
    } catch {
      return '';
    }
  };
  const h = horsLigne({ evenement, ref, fichiers }, lire);
  const hors = fichiers.filter((f) => !estLeger(f));
  console.log(`${fichiers.length} fichier(s) modifié(s) ; hors liste blanche : ${hors.length}`);
  for (const f of hors.slice(0, 20)) console.log(`  ${f}`);
  console.log(`complet=${c}\nhors_ligne=${h}`);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `complet=${c}\nhors_ligne=${h}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
