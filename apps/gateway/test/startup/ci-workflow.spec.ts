// T117 (WP25) puis WP05 de la mission A : le workflow de CI porte les étapes qui rendent les preuves
// opposables. Le job `gateway-e2e` est retiré (passerelle reportée en V2, décision S3 du 01/12/2026) ;
// cette garde tourne désormais dans `gateway-integration` (hors du dossier e2e). Le test lit
// `.github/workflows/ledger-tests.yml` et échoue si :
//   - le job `gateway-e2e` revient sans décision (ni lui, ni son balayage Trivy, ni ses réglages) ;
//   - l'étape « Stabilité du contrat (témoin positif) » manque, ou est tolérante ;
//   - les migrations de la passerelle ou l'étape `gateway-integration` manquent ;
//   - une étape de stabilité ou `gateway-integration` est affaiblie par la forme de sa commande
//     (`|| true`, `|| :`, `; true`, `set +e`, `--passWithNoTests`) ou porte un `if:` ;
//   - une action `uses:` n'est pas épinglée par SHA de commit, ou une écoute sur le port 80
//     apparaît (sur tout le workflow).
// Contrôle de sensibilité : les mêmes règles sont jouées sur des copies mutées du workflow et
// doivent toutes échouer (un contrôle qui ne peut pas échouer ne prouve rien).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const REPO = join(__dirname, '..', '..', '..', '..');
const WORKFLOW = join(REPO, '.github', 'workflows', 'ledger-tests.yml');

interface Step {
  name?: string;
  uses?: string;
  run?: string;
  if?: unknown;
  env?: Record<string, unknown>;
  'continue-on-error'?: unknown;
}
interface Job {
  needs?: string | string[];
  strategy?: { matrix?: Record<string, unknown> };
  'runs-on'?: string;
  'timeout-minutes'?: number;
  'continue-on-error'?: unknown;
  if?: unknown;
  services?: Record<string, { image?: string }>;
  env?: Record<string, unknown>;
  steps?: Step[];
}
interface Workflow {
  on?: Record<string, unknown> | string | string[];
  env?: Record<string, unknown>;
  jobs?: Record<string, Job>;
}

/** Formes d'une commande qui laissent passer un échec ou un lot de tests vide. */
const WEAKENING: Array<[RegExp, string]> = [
  [/\|\|\s*(true|:|exit\s+0)\b/, '`|| true` (ou `|| :`, `|| exit 0`)'],
  [/\|\|\s*:(\s|$)/, '`|| :`'],
  [/;\s*(true|:)\s*($|\n|;)/, '`; true`'],
  [/;\s*exit\s+0\b/, '`; exit 0`'],
  [/\|\s*tee\b/, '`| tee` (pas de pipefail par défaut : le code de sortie est celui de tee)'],
  [/\bset\s+\+[a-z]*e/, '`set +e`'],
  [/--passWithNoTests/, '`--passWithNoTests`'],
  [/--exit-code[ =]0\b/, '`--exit-code 0`'],
];

const SHA = /^[^@\s]+@[0-9a-f]{40}(\s|$)/;
/** Seules conditions admises sur les jobs `ledger` et `leger` (ADR-329). */
const LEDGER_IF = "needs.changes.outputs.complet == 'true'";
const LEGER_IF = "needs.changes.outputs.complet != 'true'";

const HORS_LIGNE_IF = "needs.changes.outputs.hors_ligne == 'true'";
/** Paquets du dépôt qui ont un script de test (lus dans package.json, jamais une liste tenue à la main). */
const PAQUETS_TESTES: string[] = (
  JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')) as { workspaces: string[] }
).workspaces
  .map(
    (d) =>
      JSON.parse(readFileSync(join(REPO, d, 'package.json'), 'utf8')) as {
        name: string;
        scripts?: Record<string, string>;
      },
  )
  .filter((p) => p.scripts?.['test'])
  .map((p) => p.name);

/** Violations des règles de la CI (liste vide = conforme). */
export function violations(doc: Workflow): string[] {
  const out: string[] = [];
  const jobs = doc.jobs ?? {};
  const ledger = jobs['ledger'];
  const steps = (job?: Job): Step[] => job?.steps ?? [];
  const named = (job: Job | undefined, text: string): Step | undefined =>
    steps(job).find((s) => (s.name ?? '').includes(text));

  if (!ledger) out.push('job ledger absent');
  if (jobs['gateway-e2e'])
    out.push('job gateway-e2e présent : retiré par la mission A, à ne rétablir que sur décision');

  // Stabilité du contrat : après « Types du contrat à jour », jamais tolérante.
  const names = steps(ledger).map((s) => s.name ?? '');
  const stab = named(ledger, 'Stabilité du contrat (témoin positif)');
  if (!stab) out.push('étape « Stabilité du contrat (témoin positif) » absente');
  else {
    if (!(stab.run ?? '').includes('node tools/contract-stability/check.mjs'))
      out.push('la stabilité du contrat ne lance pas tools/contract-stability/check.mjs');
    if (!(stab.run ?? '').includes('check.test.mjs'))
      out.push('la stabilité du contrat ne lance pas le test du comparateur');
    const at = names.indexOf(stab.name ?? '');
    const types = names.findIndex((n) => n.startsWith('Types du contrat à jour'));
    if (types < 0 || at < types) out.push('stabilité du contrat avant « Types du contrat à jour »');
  }

  // Migrations de la passerelle puis gateway-integration (hors e2e, en série).
  const mig = steps(ledger).findIndex(
    (s) => /@cashless\/gateway/.test(s.run ?? '') && /migrate/.test(s.run ?? ''),
  );
  const integ = steps(ledger).findIndex((s) => (s.name ?? '').includes('gateway-integration'));
  if (mig < 0) out.push('migrations de la passerelle absentes du job ledger');
  if (integ < 0) out.push('étape gateway-integration absente du job ledger');
  else {
    const run = steps(ledger)[integ]!.run ?? '';
    if (!run.includes('@cashless/gateway') || !run.includes('--runInBand'))
      out.push('gateway-integration : apps/gateway en série (--runInBand) attendu');
    if (mig >= 0 && mig > integ) out.push('migrations de la passerelle après gateway-integration');
  }

  // Étapes qui rendent les preuves opposables : aucune forme de commande tolérante, aucun `if:`.
  const critical: Array<[string, Step]> = [];
  if (stab) critical.push(['stabilité du contrat', stab]);
  if (integ >= 0) critical.push(['gateway-integration', steps(ledger)[integ]!]);
  for (const [where, s] of critical) {
    if (s.if !== undefined) out.push(`${where} : \`if:\` sur « ${s.name ?? '?'} »`);
    for (const [re, label] of WEAKENING)
      if (re.test(s.run ?? '')) out.push(`${where} : ${label} dans « ${s.name ?? '?'} »`);
  }
  // Rien de la passerelle de bout en bout ne revient en CI sans décision.
  {
    const all = JSON.stringify(doc);
    if (/jest\.e2e\.config\.cjs/.test(all)) out.push('preuves e2e de la passerelle lancées en CI');
    if (/M8_E2E_LONG|M8_MIN_DEBIT_RATE/.test(all))
      out.push('réglages du job gateway-e2e (M8_E2E_LONG, M8_MIN_DEBIT_RATE) présents');
    if (/apps\/gateway\/Dockerfile|aquasecurity\/trivy/.test(all))
      out.push('image de la passerelle ou balayage Trivy présents sans décision');
  }

  // Le contexte `job` n'existe pas dans l'`env` d'un job : GitHub rejette alors tout le fichier.
  for (const [k, v] of Object.entries(doc.env ?? {}))
    if (/\$\{\{[^}]*\bjob\./.test(String(v)))
      out.push(`workflow : contexte \`job\` dans l'env du workflow (${k})`);
  for (const [jobName, job] of Object.entries(jobs))
    for (const [k, v] of Object.entries(job.env ?? {}))
      if (/\$\{\{[^}]*\bjob\./.test(String(v)))
        out.push(`${jobName} : contexte \`job\` dans l'env du job (${k})`);
  // Le job `ledger` s'exécute toujours, sauf classement « léger » (ADR-329, décision du porteur du 09/12/2026) : sa
  // seule condition admise est la sortie du job `changes` (tools/ci/classer.mjs, liste blanche figée par
  // tools/ci/classer.test.mjs, push sur main toujours complet), et le job `leger` prend exactement le cas contraire.
  if (ledger && ledger.if !== undefined && ledger.if !== LEDGER_IF)
    out.push('ledger : `if:` sur le job autre que le classement des changements');
  if (ledger && ledger.if !== undefined) {
    const changes = jobs['changes'];
    const needs = ([] as string[]).concat((ledger as { needs?: string | string[] }).needs ?? []);
    if (!needs.includes('changes')) out.push('ledger : conditionné sans dépendre du job changes');
    if (!changes) out.push('job changes absent alors que ledger est conditionné');
    else {
      const run = steps(changes)
        .map((s) => s.run ?? '')
        .join('\n');
      if (!/^node tools\/ci\/classer\.mjs\s*$/m.test(run))
        out.push('changes : ne lance pas « node tools/ci/classer.mjs »');
      if (changes.if !== undefined) out.push('changes : `if:` sur le job');
    }
    const leger = jobs['leger'];
    if (leger && leger.if !== LEGER_IF)
      out.push('leger : condition autre que le contraire de ledger');
    if (
      leger &&
      !steps(leger).some((s) => (s.run ?? '').includes('node --test tools/ci/classer.test.mjs'))
    )
      out.push('leger : ne vérifie pas les limites du classement (classer.test.mjs)');
  }
  // Réglages locaux de charge : jamais dans la CI, sauf un débit offert d'au moins 100.
  {
    const all = JSON.stringify(doc);
    if (/M8_LOAD_WORKERS/.test(all)) out.push('M8_LOAD_WORKERS présent dans le workflow');
    if (/M8_OFFERED_RATE/.test(all)) {
      // Réglages communs au niveau du workflow (ADR-329) compris.
      const vals: unknown[] = [doc.env?.['M8_OFFERED_RATE']];
      for (const job of Object.values(jobs)) {
        vals.push(job.env?.['M8_OFFERED_RATE']);
        for (const s of steps(job)) vals.push(s.env?.['M8_OFFERED_RATE']);
      }
      const inRuns = Object.values(jobs).flatMap((j) =>
        steps(j).flatMap((s) =>
          [...(s.run ?? '').matchAll(/M8_OFFERED_RATE\s*=\s*"?([^\s"]*)/g)].map((m) => m[1]),
        ),
      );
      for (const v of [...vals.filter((x) => x !== undefined), ...inRuns])
        if (!(Number(v) >= 100)) out.push(`M8_OFFERED_RATE=${String(v)} < 100 dans le workflow`);
    }
  }

  // Allègement du 10/12/2026 (ADR-344). Une exécution par changement : `push` limité à main (sinon chaque push d'une
  // branche avec PR lance deux CI identiques) et `pull_request` présent.
  {
    const on = doc.on;
    const triggers =
      on && typeof on === 'object' && !Array.isArray(on) ? (on as Record<string, unknown>) : {};
    if (!('pull_request' in triggers))
      out.push('déclencheurs : pull_request absent (ou forme liste)');
    const push = triggers['push'] as { branches?: unknown } | null | undefined;
    if (!push || JSON.stringify(push.branches) !== JSON.stringify(['main']))
      out.push('déclencheurs : push non limité à main (deux CI par push sur une branche avec PR)');
  }
  // Tout paquet qui a des tests est lancé quelque part (`npm test -w <paquet>`), et l'API en toutes ses parts.
  {
    const runs = Object.values(jobs).flatMap((j) => steps(j).map((s) => s.run ?? ''));
    for (const nom of PAQUETS_TESTES)
      if (!runs.some((r) => new RegExp(`npm test[^\\n]*-w ${nom}(\\s|$)`).test(r)))
        out.push(`paquet ${nom} : aucun « npm test -w ${nom} » dans le workflow`);
    const api = jobs['jest-api'];
    const parts = api?.strategy?.matrix?.['shard'];
    const pas = steps(api).find((s) => /npm test -w @cashless\/api -- --shard=/.test(s.run ?? ''));
    const total = Number(/\/(\d+)$/.exec(String(pas?.env?.['JEST_SHARD'] ?? ''))?.[1]);
    if (!api || !pas) out.push('jest-api : Jest de l’API en parts (--shard) absent');
    else if (
      !Array.isArray(parts) ||
      !(total > 0) ||
      JSON.stringify(parts) !== JSON.stringify(Array.from({ length: total }, (_, i) => i + 1))
    )
      out.push(
        `jest-api : parts ${JSON.stringify(parts)} ≠ 1..${total} (des suites ne tournent pas)`,
      );
    if (api && api.if !== LEDGER_IF) out.push('jest-api : condition autre que celle du job ledger');
  }
  // Mesure de capacité des instantanés : seule condition admise, la sortie `hors_ligne` du classement.
  {
    const cap = named(ledger, 'Latence des lots et des snapshots hors ligne');
    if (!cap) out.push('étape de latence des lots et des snapshots hors ligne absente');
    else if (cap.if !== undefined && cap.if !== HORS_LIGNE_IF)
      out.push('latence des snapshots : `if:` autre que needs.changes.outputs.hors_ligne');
  }
  // Aucune tolérance d'échec, aucune action non épinglée, aucune écoute sur le port 80.
  for (const [jobName, job] of Object.entries(jobs)) {
    if (job['continue-on-error'] !== undefined)
      out.push(`${jobName} : continue-on-error au niveau du job`);
    for (const s of steps(job)) {
      if (s['continue-on-error'] !== undefined)
        out.push(`${jobName} : continue-on-error sur « ${s.name ?? s.uses ?? '?'} »`);
      if (s.uses !== undefined && !SHA.test(s.uses))
        out.push(`${jobName} : action non épinglée par SHA : ${s.uses}`);
      if (/(^|[\s"':=])80:80\b|--port[ =]80\b|:80\/|PORT[=:]\s*"?80"?\s*$/m.test(s.run ?? ''))
        out.push(`${jobName} : écoute sur le port 80`);
    }
  }
  return out;
}

const load = (): Workflow => parse(readFileSync(WORKFLOW, 'utf8')) as Workflow;
const clone = (): Workflow => JSON.parse(JSON.stringify(load())) as Workflow;

describe('T117 : le workflow de CI (ledger-tests.yml)', () => {
  it('le workflow du dépôt respecte toutes les règles (témoin positif)', () => {
    expect(violations(load())).toEqual([]);
  });

  it('le workflow est lisible, porte le job ledger et plus de job gateway-e2e', () => {
    const jobs = Object.keys(load().jobs ?? {});
    expect(jobs).toContain('ledger');
    expect(jobs).not.toContain('gateway-e2e');
  });

  describe('sensibilité : chaque mutation est détectée', () => {
    const cases: Array<[string, (d: Workflow) => void, RegExp]> = [
      [
        'étape de stabilité retirée',
        (d) => {
          d.jobs!['ledger']!.steps = d.jobs!['ledger']!.steps!.filter(
            (s) => !(s.name ?? '').startsWith('Stabilité du contrat'),
          );
        },
        /Stabilité du contrat \(témoin positif\)/,
      ],
      [
        'stabilité tolérante (continue-on-error)',
        (d) => {
          d.jobs!['ledger']!.steps!.find((s) => (s.name ?? '').startsWith('Stabilité du contrat'))![
            'continue-on-error'
          ] = true;
        },
        /continue-on-error/,
      ],
      [
        'migrations de la passerelle retirées',
        (d) => {
          d.jobs!['ledger']!.steps = d.jobs!['ledger']!.steps!.filter(
            (s) => !/@cashless\/gateway/.test(s.run ?? '') || !/migrate/.test(s.run ?? ''),
          );
        },
        /migrations de la passerelle/,
      ],
      [
        'gateway-integration retirée',
        (d) => {
          d.jobs!['ledger']!.steps = d.jobs!['ledger']!.steps!.filter(
            (s) => !(s.name ?? '').includes('gateway-integration'),
          );
        },
        /gateway-integration/,
      ],
      [
        'action non épinglée (tag flottant)',
        (d) => {
          d.jobs!['ledger']!.steps![0]!.uses = 'actions/checkout@v4';
        },
        /non épinglée par SHA/,
      ],
      [
        'stabilité du contrat suivie de || true',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').startsWith('Stabilité du contrat'),
          )!;
          st.run = st.run!.replace(
            'node tools/contract-stability/check.mjs',
            'node tools/contract-stability/check.mjs || true',
          );
        },
        /\|\| true/,
      ],
      [
        'stabilité du contrat suivie de || :',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').startsWith('Stabilité du contrat'),
          )!;
          st.run = st.run!.replace(
            'node tools/contract-stability/check.mjs',
            'node tools/contract-stability/check.mjs || :',
          );
        },
        /\|\| :/,
      ],
      [
        'stabilité du contrat avec ; true',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').startsWith('Stabilité du contrat'),
          )!;
          st.run = `${st.run!}\ntrue; true\nnode x ; true\n`;
        },
        /; true/,
      ],
      [
        'stabilité du contrat avec set +e',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').startsWith('Stabilité du contrat'),
          )!;
          st.run = `set +e\n${st.run!}`;
        },
        /set \+e/,
      ],
      [
        'if: sur l’étape de stabilité',
        (d) => {
          d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').startsWith('Stabilité du contrat'),
          )!.if = "github.ref == 'refs/heads/none'";
        },
        /`if:`/,
      ],
      [
        '--passWithNoTests sur gateway-integration',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').includes('gateway-integration'),
          )!;
          st.run = `${st.run!} --passWithNoTests`;
        },
        /passWithNoTests/,
      ],
      [
        '|| true sur gateway-integration',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').includes('gateway-integration'),
          )!;
          st.run = `${st.run!} || true`;
        },
        /\|\| true/,
      ],
      [
        'if: sur le job ledger',
        (d) => {
          d.jobs!['ledger']!.if = "github.ref == 'refs/heads/none'";
        },
        /ledger : `if:` sur le job autre que le classement/,
      ],
      [
        'classement retiré du job changes',
        (d) => {
          d.jobs!['changes']!.steps = d.jobs!['changes']!.steps!.filter(
            (s) => !(s.run ?? '').includes('classer.mjs'),
          );
        },
        /changes : ne lance pas/,
      ],
      [
        'classement tolérant (|| true) dans le job changes',
        (d) => {
          const st = d.jobs!['changes']!.steps!.find((s) => (s.run ?? '').includes('classer.mjs'))!;
          st.run = 'node tools/ci/classer.mjs || echo complet=false >> "$GITHUB_OUTPUT"';
        },
        /changes : ne lance pas/,
      ],
      [
        'job leger lancé aussi quand le classement dit complet',
        (d) => {
          d.jobs!['leger']!.if = 'always()';
        },
        /leger : condition autre/,
      ],
      [
        'ledger conditionné sans needs changes',
        (d) => {
          delete (d.jobs!['ledger'] as { needs?: unknown }).needs;
        },
        /sans dépendre du job changes/,
      ],
      [
        'limites du classement non vérifiées par le job leger',
        (d) => {
          d.jobs!['leger']!.steps = d.jobs!['leger']!.steps!.filter(
            (s) => !(s.run ?? '').includes('classer.test.mjs'),
          );
        },
        /classer\.test\.mjs/,
      ],
      [
        '; exit 0 sur gateway-integration',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').includes('gateway-integration'),
          )!;
          st.run = `${st.run!}; exit 0`;
        },
        /; exit 0/,
      ],
      [
        '| tee sur gateway-integration',
        (d) => {
          const st = d.jobs!['ledger']!.steps!.find((s) =>
            (s.name ?? '').includes('gateway-integration'),
          )!;
          st.run = `${st.run!} | tee gw.log`;
        },
        /\| tee/,
      ],
      [
        'M8_LOAD_WORKERS posé dans le job ledger',
        (d) => {
          (d.jobs!['ledger']!.env ??= {})['M8_LOAD_WORKERS'] = '1';
        },
        /M8_LOAD_WORKERS/,
      ],
      [
        'M8_OFFERED_RATE à 50 dans le job ledger',
        (d) => {
          (d.jobs!['ledger']!.env ??= {})['M8_OFFERED_RATE'] = '50';
        },
        /M8_OFFERED_RATE=50/,
      ],
      [
        'écoute sur le port 80',
        (d) => {
          d.jobs!['ledger']!.steps!.push({ name: 'x', run: 'docker run -p 80:80 nginx' });
        },
        /port 80/,
      ],

      [
        'job gateway-e2e rétabli',
        (d) => {
          d.jobs!['gateway-e2e'] = { 'runs-on': 'ubuntu-24.04', steps: [] };
        },
        /gateway-e2e présent/,
      ],
      [
        'preuves e2e de la passerelle relancées en CI',
        (d) => {
          d.jobs!['ledger']!.steps!.push({
            name: 'x',
            run: 'npx jest -c test/e2e/jest.e2e.config.cjs --runInBand',
          });
        },
        /preuves e2e de la passerelle/,
      ],
      [
        'M8_OFFERED_RATE à 50 au niveau du workflow',
        (d) => {
          (d.env ??= {})['M8_OFFERED_RATE'] = '50';
        },
        /M8_OFFERED_RATE=50/,
      ],
      [
        'réglage M8_E2E_LONG réapparu',
        (d) => {
          (d.jobs!['ledger']!.env ??= {})['M8_E2E_LONG'] = '1';
        },
        /réglages du job gateway-e2e/,
      ],
      [
        'image de la passerelle construite sans décision',
        (d) => {
          d.jobs!['ledger']!.steps!.push({
            name: 'x',
            run: 'docker build -f apps/gateway/Dockerfile .',
          });
        },
        /image de la passerelle/,
      ],
      [
        'push sur toutes les branches (deux CI par push)',
        (d) => {
          d.on = ['push', 'pull_request'];
        },
        /pull_request absent|push non limité à main/,
      ],
      [
        'une part de l’API oubliée',
        (d) => {
          d.jobs!['jest-api']!.strategy!.matrix!['shard'] = [1, 2, 3];
        },
        /jest-api : parts/,
      ],
      [
        'un paquet testé retiré du workflow',
        (d) => {
          for (const j of Object.values(d.jobs!))
            for (const st of j.steps ?? [])
              if (st.run) st.run = st.run.replace(' -w @cashless/edge-admin', '');
        },
        /paquet @cashless\/edge-admin/,
      ],
      [
        'mesure de capacité sous une autre condition',
        (d) => {
          d.jobs!['ledger']!.steps!.find((st) =>
            (st.name ?? '').startsWith('Latence des lots et des snapshots'),
          )!.if = "github.event_name == 'schedule'";
        },
        /latence des snapshots : `if:`/,
      ],
    ];
    it.each(cases)('%s', (_name, mutate, expected) => {
      const doc = clone();
      mutate(doc);
      const found = violations(doc);
      expect(found.length).toBeGreaterThan(0);
      expect(found.join('\n')).toMatch(expected);
    });
  });
});
