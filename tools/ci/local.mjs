// CI sur le poste (décision du porteur du 09/12/2026) : exécute ICI les étapes du workflow
// `.github/workflows/ledger-tests.yml`, lues dans le fichier (jamais recopiées : aucune dérive possible), dans l'ordre,
// avec les variables du workflow et de chaque étape.
//
//   node tools/ci/local.mjs                 # classe les changements (tools/ci/classer.mjs), lance `ledger` ou `leger`
//   node tools/ci/local.mjs --job ledger    # force le job complet (ou --job leger)
//   node tools/ci/local.mjs --liste         # numérote les étapes du job, sans rien lancer
//   node tools/ci/local.mjs --de 3 --a 12   # seulement les étapes 3 à 12 (la batterie complète dépasse la garde de
//                                           # 45 min des commandes d'agent : la lancer en plusieurs tranches)
//   node tools/ci/local.mjs --arreter       # supprime le conteneur de la CI locale
//   node tools/ci/local.mjs --verifier      # contrôle le poste (Docker, image, port, psql, Python, Dart, Node, git)
//   node tools/ci/local.mjs --reparer       # idem, et répare ce qui peut l'être (colima, image, git fetch)
//
// Réglages (option, sinon variable d'environnement, sinon défaut) : --port / CI_LOCAL_PORT (55433),
// --conteneur / CI_LOCAL_CONTENEUR (cashless-ci-local), --image / CI_LOCAL_IMAGE (image du service `postgres` du
// workflow), --max-connexions / CI_LOCAL_MAX_CONNEXIONS (300), --jest-workers / CI_LOCAL_JEST_WORKERS (2),
// CI_LOCAL_PG_BIN (dossier de psql et createdb, sinon
// cherché dans le PATH et les emplacements usuels de macOS et de Linux). La vérification tourne d'elle-même avant
// une tranche qui commence à l'étape 1.
//
// Adaptations au poste, seules différences avec GitHub :
//   - base : un PostgreSQL 17 NEUF, propre à la CI locale (conteneur `cashless-ci-local`, port 55433, mot de passe
//     `postgres`, `max_connections` 300, pgTAP installé comme le fait le workflow), créé quand la tranche commence à
//     l'étape 1 et gardé pour les tranches suivantes ; toute adresse `localhost:5432` du workflow vise 127.0.0.1:55433 ;
//     la base de développement (`cashless-platform-pg17`) et la démo ne sont jamais touchées ;
//   - étapes propres au runner sautées (elles nomment `${{ job.services… }}` : installation de pgTAP, renommage du
//     conteneur) ; `pg_dump` et `pg_prove` sont ceux du conteneur, par de petits relais ; `M8_PG_CONTAINER` désigne
//     le conteneur aux suites qui lisent son journal ;
//   - Python : un environnement virtuel dans `~/.cache/cashless-ci-local/` (le pip du système est géré par macOS) ;
//     `python` et `python3` y mènent, comme sur le runner.
// Journaux : ~/.cache/cashless-ci-local/<job>-<n°>.log ; résumé à la fin ; arrêt à la première étape en échec, comme
// GitHub ; code de sortie 1 en cas d'échec.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { complet } from './classer.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
// Hors du dépôt : lint, Prettier et Jest ne doivent jamais voir le venv ni les journaux.
const LOCAL = join(homedir(), '.cache', 'cashless-ci-local');
const { parse } = createRequire(import.meta.url)(join(RACINE, 'node_modules/yaml'));
export const WORKFLOW = parse(
  readFileSync(join(RACINE, '.github/workflows/ledger-tests.yml'), 'utf8'),
);

const arg = (nom) => {
  const i = process.argv.indexOf(nom);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const reglage = (option, variable, defaut) => arg(option) ?? process.env[variable] ?? defaut;

const CONTENEUR = reglage('--conteneur', 'CI_LOCAL_CONTENEUR', 'cashless-ci-local');
const PORT = String(reglage('--port', 'CI_LOCAL_PORT', '55433'));
/** Image du service du workflow (postgres:17) : la CI locale suit le workflow quand il change de version. */
const IMAGE = reglage(
  '--image',
  'CI_LOCAL_IMAGE',
  WORKFLOW.jobs?.ledger?.services?.postgres?.image ?? 'postgres:17',
);
const PG_MAJEURE = (IMAGE.match(/:(\d+)/) ?? [])[1] ?? '17';
const MAX_CONNEXIONS = String(reglage('--max-connexions', 'CI_LOCAL_MAX_CONNEXIONS', '300'));
/**
 * Processus Jest (JEST_MAX_WORKERS, lu par jest.preset.cjs). Le runner de GitHub a 2 cœurs (Jest y prend 1 processus) ;
 * sans limite, un poste à 8 cœurs en lance 7 et des suites cèdent à la charge (délais de 5 s, comptages sur la base
 * partagée). 2 approche le runner tout en tenant la tranche du Jest complet sous 45 min.
 */
const JEST_WORKERS = String(reglage('--jest-workers', 'CI_LOCAL_JEST_WORKERS', '2'));

/** Adresse du workflow → poste. */
export function versPoste(valeur) {
  return String(valeur).replaceAll('localhost:5432', `127.0.0.1:${PORT}`);
}

/** Variables du workflow et d'une étape, adaptées au poste. */
export function environnement(workflow, etape, base = process.env) {
  const env = { ...base };
  for (const [k, v] of Object.entries(workflow.env ?? {})) env[k] = versPoste(v);
  for (const [k, v] of Object.entries(etape.env ?? {})) env[k] = versPoste(v);
  // Parts de Jest (job jest-api, `${{ matrix.shard }}/N`) : le poste lance tout en une part.
  for (const [k, v] of Object.entries(env))
    if (/\$\{\{\s*matrix\.shard\s*\}\}\/\d+/.test(String(v))) env[k] = '1/1';
  env.PGHOST = '127.0.0.1';
  env.PGPORT = PORT;
  env.M8_PG_CONTAINER = CONTENEUR;
  env.JEST_MAX_WORKERS = JEST_WORKERS;
  return env;
}

/** Bases que crée une étape (`createdb [-O rôle] nom`) : effacées avant de la (re)jouer, comme sur un serveur neuf. */
export function basesCreees(run) {
  return [...String(run).matchAll(/\bcreatedb\s+(?:-O\s+\S+\s+)?([A-Za-z_][\w]*)/g)].map(
    (m) => m[1],
  );
}

/**
 * Mesures de capacité dont le seuil dépend de la machine (NFR-004 : instantané de 50 000 bracelets en 30 s, délai de
 * production des rôles de la base). Sur un poste plus lent que le runner (Mac Intel, base dans une VM de 3 Go, constat
 * du 09/12/2026), l'échec est signalé comme tel : il compte toujours comme un échec, jamais comme un succès.
 */
export const MESURES_DE_CAPACITE = [/Latence des lots et des snapshots hors ligne/];
export const estMesureDeCapacite = (etape) =>
  MESURES_DE_CAPACITE.some((m) => m.test(etape.name ?? ''));

/**
 * Suites Jest en échec d'un journal d'étape, par paquet (`> @cashless/<nom>@… test` précède les lignes `FAIL`).
 * Sert à les rejouer seules, en série, par le lanceur : le 10/12/2026, 5 suites rouges à 2 processus (comptages sur
 * la base partagée, droits des rôles modifiés en parallèle) étaient vertes seules, et leur relance à la main a visé
 * la base de développement (5433, `apps/api/test/support/db.ts`) au lieu de celle de la CI locale.
 */
export function suitesEnEchec(journal) {
  const vues = new Set();
  const suites = [];
  let paquet = null;
  for (const ligne of String(journal).split('\n')) {
    const entete = ligne.match(/^> (@[\w-]+\/[\w-]+)@\S+ test\b/);
    if (entete) paquet = entete[1];
    const echec = ligne.match(/^FAIL (\S+)/);
    if (echec && paquet && !vues.has(`${paquet} ${echec[1]}`)) {
      vues.add(`${paquet} ${echec[1]}`);
      suites.push({ paquet, fichier: echec[1] });
    }
  }
  return suites;
}

/** Étape de Jest en parallèle (« npm test » de tout le dépôt) : seule étape dont les échecs se rejouent seuls. */
export const jestEnParallele = (etape) =>
  /(^|\n)\s*SKIP_LATENCY=1 npm test\b/m.test(etape.run ?? '');

/** Étape propre au runner GitHub : elle nomme le conteneur du service. */
export const propreAuRunner = (etape) => /\$\{\{\s*job\.services/.test(etape.run ?? '');

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} : ${r.stderr || r.stdout}`);
  return r.stdout.trim();
}

const pret = () =>
  spawnSync('docker', ['exec', CONTENEUR, 'pg_isready', '-U', 'postgres', '-h', '127.0.0.1'])
    .status === 0;

function attendre() {
  for (let i = 0; i < 90 && !pret(); i++) spawnSync('sleep', ['1']);
  if (!pret()) throw new Error(`PostgreSQL du conteneur ${CONTENEUR} ne répond pas`);
}

/** PostgreSQL neuf, comme le service du runner (même image, mêmes réglages, pgTAP comme le workflow l'installe). */
function conteneurNeuf() {
  spawnSync('docker', ['rm', '-f', CONTENEUR]);
  sh('docker', [
    'run',
    '-d',
    '--name',
    CONTENEUR,
    '-e',
    'POSTGRES_PASSWORD=postgres',
    '-p',
    `${PORT}:5432`,
    IMAGE,
    '-c',
    `max_connections=${MAX_CONNEXIONS}`,
  ]);
  attendre();
  console.log('installation de pgTAP dans le conteneur…');
  sh('docker', [
    'exec',
    CONTENEUR,
    'bash',
    '-c',
    `apt-get update -qq && apt-get install -y -qq postgresql-${PG_MAJEURE}-pgtap libtap-parser-sourcehandler-pgtap-perl >/dev/null`,
  ]);
  // Comme le workflow : l'installation peut monter la version mineure sous le serveur en marche.
  sh('docker', ['restart', CONTENEUR]);
  attendre();
}

function relais(bin) {
  mkdirSync(bin, { recursive: true });
  // Dans le conteneur, le serveur écoute sur 5432 (55433 est le port vu du poste) : adresses réécrites.
  const reecrire = `args=()\nfor a in "$@"; do a="\${a//:${PORT}\\//:5432/}"; [ "$a" = ${PORT} ] && a=5432; args+=("$a"); done\n`;
  writeFileSync(
    join(bin, 'pg_dump'),
    `#!/bin/bash\n${reecrire}exec docker exec -e PGPASSWORD="$PGPASSWORD" ${CONTENEUR} pg_dump "\${args[@]}"\n`,
  );
  writeFileSync(
    join(bin, 'pg_prove'),
    `#!/bin/bash\n# Copie le dossier courant dans le conteneur puis y lance pg_prove sur les mêmes chemins.\n` +
      `set -e\n${reecrire}d=/tmp/ci-local-pgtap\ndocker exec ${CONTENEUR} rm -rf "$d"\n` +
      `docker cp "$PWD" ${CONTENEUR}:"$d"\n` +
      `exec docker exec -w "$d" -e PGOPTIONS="$PGOPTIONS" -e PGPASSWORD="$PGPASSWORD" ${CONTENEUR} ` +
      `pg_prove -h 127.0.0.1 -U postgres "\${args[@]}"\n`,
  );
  chmodSync(join(bin, 'pg_dump'), 0o755);
  chmodSync(join(bin, 'pg_prove'), 0o755);
  // Python : environnement virtuel ; `python` et `python3` : le même interpréteur, comme sur le runner.
  const venv = join(LOCAL, 'venv');
  if (!existsSync(join(venv, 'bin/python'))) sh('python3', ['-m', 'venv', venv]);
  for (const nom of ['python', 'python3']) {
    writeFileSync(join(bin, nom), `#!/bin/sh\nexec "${venv}/bin/python" "$@"\n`);
    chmodSync(join(bin, nom), 0o755);
  }
}

/** Dossier qui contient psql et createdb : CI_LOCAL_PG_BIN, le PATH, puis les emplacements usuels. */
export function dossierPsql(env = process.env) {
  const candidats = [];
  if (env.CI_LOCAL_PG_BIN) candidats.push(env.CI_LOCAL_PG_BIN);
  candidats.push(...(env.PATH ?? '').split(':'));
  const versions = (racine, motif) => {
    try {
      return readdirSync(racine)
        .filter((n) => motif.test(n))
        .sort((x, y) => Number(y.replace(/\D/g, '')) - Number(x.replace(/\D/g, '')))
        .map((n) => join(racine, n, 'bin'));
    } catch {
      return [];
    }
  };
  candidats.push(
    ...versions('/Library/PostgreSQL', /^\d+$/),
    '/opt/homebrew/opt/libpq/bin',
    '/usr/local/opt/libpq/bin',
    ...versions('/opt/homebrew/opt', /^postgresql@\d+$/),
    ...versions('/usr/local/opt', /^postgresql@\d+$/),
    ...versions('/usr/lib/postgresql', /^\d+$/),
    '/Applications/Postgres.app/Contents/Versions/latest/bin',
  );
  return candidats.find((d) => d && existsSync(join(d, 'psql')) && existsSync(join(d, 'createdb')));
}

const essai = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
const commande = (nom) => essai('sh', ['-c', `command -v ${nom}`]).status === 0;

/**
 * Contrôle du poste avant une CI locale ; `reparer` corrige ce qui peut l'être sans risque. Rend `true` si tout est
 * prêt. `job` : `ledger` exige aussi Dart (bibliothèque de format).
 */
export function verifier(reparer, job = 'ledger') {
  const lignes = [];
  let pret = true;
  const note = (ok, quoi, detail = '', remede = '') => {
    const fin = !ok && remede ? `  → ${remede}` : '';
    lignes.push(`${ok ? 'ok   ' : 'ÉCHEC'} ${quoi}${detail ? ` : ${detail}` : ''}${fin}`);
    if (!ok) pret = false;
  };
  // Node (le workflow installe Node 22).
  const majeure = Number(process.versions.node.split('.')[0]);
  note(majeure >= 22, 'Node', process.versions.node, 'installer Node 22 ou plus');
  // Docker (colima sur macOS).
  let docker = essai('docker', ['info']).status === 0;
  if (!docker && reparer && commande('colima')) {
    console.log('colima start --memory 3 …');
    essai('colima', ['start', '--memory', '3']);
    docker = essai('docker', ['info']).status === 0;
  }
  const remedeDocker = commande('colima')
    ? 'colima start --memory 3 (ou --reparer)'
    : 'démarrer Docker';
  note(docker, 'Docker', '', remedeDocker);
  if (docker) {
    const mem = Number(essai('docker', ['info', '--format', '{{.MemTotal}}']).stdout.trim());
    const go = mem ? `${(mem / 1e9).toFixed(1)} Go` : '?';
    note(!mem || mem >= 2.5e9, 'mémoire de Docker', go, '3 Go au moins (colima start --memory 3)');
    let image = essai('docker', ['image', 'inspect', IMAGE]).status === 0;
    if (!image && reparer) {
      console.log(`docker pull ${IMAGE} …`);
      image = essai('docker', ['pull', IMAGE]).status === 0;
    }
    note(image, `image ${IMAGE}`, '', `docker pull ${IMAGE} (ou --reparer)`);
    const occupe = essai('lsof', ['-nP', `-iTCP:${PORT}`, '-sTCP:LISTEN']).stdout.trim() !== '';
    const notre = essai('docker', ['port', CONTENEUR]).stdout.includes(`:${PORT}`);
    const etat = occupe ? (notre ? `pris par ${CONTENEUR}` : 'occupé') : 'libre';
    note(!occupe || notre, `port ${PORT}`, etat, 'choisir --port <n> ou CI_LOCAL_PORT');
  }
  // psql et createdb (les étapes de migration et de la passerelle les appellent sur le poste).
  const pg = dossierPsql();
  const remedePg = 'installer le client PostgreSQL (brew install libpq) ou poser CI_LOCAL_PG_BIN';
  note(Boolean(pg), 'psql et createdb', pg ?? 'introuvables', remedePg);
  // Python avec venv (vecteurs de la bibliothèque de format).
  const py = essai('python3', ['-c', 'import sys, venv; print("%d.%d" % sys.version_info[:2])']);
  note(
    py.status === 0,
    'Python 3 avec venv',
    py.stdout.trim(),
    'installer Python 3 (module venv compris)',
  );
  // Dart (bibliothèque de format, job complet seulement).
  if (job === 'ledger')
    note(commande('dart'), 'Dart', '', 'installer le SDK Dart (brew install dart-lang/dart/dart)');
  // git : origin/main pour le classement des changements.
  let main = essai('git', ['-C', RACINE, 'rev-parse', '--verify', 'origin/main']).status === 0;
  if (reparer)
    main = essai('git', ['-C', RACINE, 'fetch', '-q', 'origin', 'main']).status === 0 || main;
  note(main, 'origin/main', '', 'git fetch origin main (ou --reparer)');
  note(
    existsSync(join(RACINE, 'node_modules/yaml')),
    'node_modules',
    '',
    'npm ci --ignore-scripts',
  );
  console.log(
    `Poste pour la CI locale (conteneur ${CONTENEUR}, port ${PORT}, image ${IMAGE}) :\n${lignes.join('\n')}`,
  );
  return pret;
}

function principal() {
  if (process.argv.includes('--arreter')) {
    spawnSync('docker', ['rm', '-f', CONTENEUR], { stdio: 'inherit' });
    return;
  }
  const workflow = WORKFLOW;
  if (process.argv.includes('--verifier') || process.argv.includes('--reparer')) {
    process.exitCode = verifier(process.argv.includes('--reparer'), arg('--job') ?? 'ledger')
      ? 0
      : 1;
    return;
  }
  let job = arg('--job');
  if (!job) {
    const base = sh('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: RACINE });
    const fichiers = sh('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: RACINE })
      .split('\n')
      .filter(Boolean);
    job = complet({ evenement: 'pull_request', ref: '', fichiers }) ? 'ledger' : 'leger';
    console.log(`${fichiers.length} fichier(s) modifié(s) depuis origin/main : job ${job}`);
  }
  const etapes = (workflow.jobs[job]?.steps ?? []).filter((e) => e.run);
  if (!etapes.length) throw new Error(`job inconnu ou vide : ${job}`);
  if (process.argv.includes('--liste')) {
    etapes.forEach((e, i) =>
      console.log(`${String(i + 1).padStart(2)} ${propreAuRunner(e) ? '(sautée) ' : ''}${e.name}`),
    );
    return;
  }
  const de = Number(arg('--de') ?? 1);
  const a = Number(arg('--a') ?? etapes.length);
  mkdirSync(LOCAL, { recursive: true });
  if (de === 1) {
    if (!verifier(false, job))
      throw new Error("poste non prêt : voir ci-dessus (--reparer corrige ce qui peut l'être)");
    conteneurNeuf();
  } else if (!pret())
    throw new Error(
      `conteneur ${CONTENEUR} absent : relancer depuis l'étape 1 (base neuve, comme le runner)`,
    );
  const bin = join(LOCAL, 'bin');
  relais(bin);
  const runnerTemp = join(LOCAL, 'runner-temp');
  mkdirSync(runnerTemp, { recursive: true });
  const githubPath = join(runnerTemp, 'github-path');
  if (de === 1 || !existsSync(githubPath)) writeFileSync(githubPath, '');
  const resume = [];
  let echec = false;
  for (let i = de; i <= a && !echec; i++) {
    const etape = etapes[i - 1];
    if (propreAuRunner(etape)) {
      resume.push(`${i} sautée   ${etape.name}`);
      continue;
    }
    // Rejouer une tranche sur le même conteneur : les bases que l'étape crée sont d'abord effacées.
    for (const base of basesCreees(etape.run))
      spawnSync('docker', [
        'exec',
        CONTENEUR,
        'dropdb',
        '-U',
        'postgres',
        '--if-exists',
        '--force',
        base,
      ]);
    const env = environnement(workflow, etape);
    const ajouts = readFileSync(githubPath, 'utf8').split('\n').filter(Boolean);
    // psql et createdb du poste, après les relais du conteneur.
    const pgBin = dossierPsql();
    env.PATH = [bin, ...ajouts, ...(pgBin ? [pgBin] : []), env.PATH].join(':');
    env.RUNNER_TEMP = runnerTemp;
    env.GITHUB_PATH = githubPath;
    env.CI = 'true';
    const log = join(LOCAL, `${job}-${String(i).padStart(2, '0')}.log`);
    const fd = openSync(log, 'w');
    const debut = Date.now();
    process.stdout.write(`${i}/${etapes.length} ${etape.name} … `);
    const r = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', etape.run], {
      cwd: join(RACINE, etape['working-directory'] ?? '.'),
      env,
      stdio: ['ignore', fd, fd],
    });
    closeSync(fd);
    let ok = r.status === 0;
    console.log(`${ok ? 'ok' : 'ÉCHEC'} (${Math.round((Date.now() - debut) / 1000)} s)`);
    // Le runner lance Jest en 1 processus, le poste en JEST_MAX_WORKERS : chaque suite en échec est rejouée seule,
    // en série, sur une base recréée, avec le même environnement. Verte seule : effet du parallélisme du poste.
    let rejeu = '';
    const suites = !ok && jestEnParallele(etape) ? suitesEnEchec(readFileSync(log, 'utf8')) : [];
    if (suites.length) {
      const rouges = [];
      for (const { paquet, fichier } of suites) {
        process.stdout.write(`   rejeu seul : ${paquet} ${fichier} … `);
        const fdr = openSync(log, 'a');
        const opts = { cwd: RACINE, env, stdio: ['ignore', fdr, fdr] };
        const reset = spawnSync('npm', ['run', 'reset-db', '-w', '@cashless/ledger-sql'], opts);
        const seul = spawnSync('npm', ['test', '-w', paquet, '--', '--runInBand', fichier], opts);
        closeSync(fdr);
        const vert = reset.status === 0 && seul.status === 0;
        console.log(vert ? 'ok' : 'ÉCHEC');
        if (!vert) rouges.push(`${paquet} ${fichier}`);
      }
      ok = rouges.length === 0;
      rejeu = ok
        ? `\n         ${suites.length} suite(s) rouges à ${JEST_WORKERS} processus, vertes seules (effet du parallélisme du poste) :` +
          suites.map((s) => `\n           ${s.paquet} ${s.fichier}`).join('')
        : `\n         rouges même seules :${rouges.map((s) => `\n           ${s}`).join('')}`;
    }
    const duree = Math.round((Date.now() - debut) / 1000);
    resume.push(
      `${i} ${ok ? 'ok    ' : 'ÉCHEC '} ${String(duree).padStart(5)} s  ${etape.name}${ok ? '' : `  → ${log}`}` +
        rejeu +
        (!ok && estMesureDeCapacite(etape)
          ? '\n         (mesure de capacité de la machine : comparer avec la même étape sur GitHub avant de conclure)'
          : ''),
    );
    if (!ok) echec = true;
  }
  console.log(`\nRésumé du job ${job} (étapes ${de} à ${a}) :\n${resume.join('\n')}`);
  process.exitCode = echec ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
