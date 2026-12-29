// Mission 14m, WP15 (règles 3 et 4 de CLAUDE.md) : OP-N303 à OP-N315 et ADR-332 à ADR-340. Aucune base : lit les
// documents et quelques fichiers de code dont l'état est une limite consignée. Échoue si :
//   - un OP ou un ADR de la 14m manque, n'a pas son risque, sa mission, sa condition de levée ou son test de borne ;
//   - un test ou un fichier cité n'existe plus sous ce chemin ;
//   - un OP ou un ADR n'est pas reporté dans PRD.md et PROMPTS-A-ENVOYER.md ;
//   - une limite consignée s'élargit (adaptateur SMS réel sans essai, droit sur `operator_sms_account`, limite d'essais
//     du code du caissier codée sans mise à jour du report à la mission E) ;
//   - une variable de déploiement nouvelle n'est pas documentée.
// La liste des contrôleurs à réauthentification (OP-N277) est vérifiée, exacte, par `consignation.spec.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const OPS_14M = Array.from({ length: 13 }, (_, i) => `OP-N${303 + i}`);
const ADRS_14M = Array.from({ length: 9 }, (_, i) => `ADR-${332 + i}`);
// Écarts qui affaiblissent la sécurité, élargissent un droit ou gardent un faux : OP -> ADR qui le porte.
const ADR_OF: Record<string, string> = {
  'OP-N303': 'ADR-333',
  'OP-N305': 'ADR-335',
  'OP-N306': 'ADR-336',
  'OP-N307': 'ADR-336',
  'OP-N308': 'ADR-335',
  'OP-N309': 'ADR-337',
  'OP-N310': 'ADR-338',
  'OP-N311': 'ADR-339',
  'OP-N313': 'ADR-340',
  'OP-N314': 'ADR-340',
};

const ops = read('docs/POINTS_OUVERTS.md');
const adr = read('docs/DECISIONS_ADR.md');
const prd = read('PRD.md');
const prompts = read('PROMPTS-A-ENVOYER.md');
const row = (op: string): string => ops.match(new RegExp(`^\\| ${op} \\|.*$`, 'm'))![0];
const adrSection = (id: string): string => {
  const match = adr.match(
    new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
  );
  expect(match).not.toBeNull();
  return match![0];
};
const flat = (text: string): string => text.replace(/\s*\n\s*/g, ' ');
// Chemins complets de fichiers de tests ou de code cités entre apostrophes inverses.
const citedPaths = (text: string): string[] => [
  ...new Set(
    [...text.matchAll(/`((?:apps|packages|tools)\/[\w./-]+\.(?:ts|tsx|sql|json|mjs|yml))`/g)].map(
      (m) => m[1]!,
    ),
  ),
];

describe('consignation de la mission 14m', () => {
  it.each(OPS_14M)('%s : ligne du tableau, une seule fois, avec une levée', (op) => {
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    expect(rows.filter((r) => r === op)).toHaveLength(1);
    expect(row(op).split(' | ').length).toBeGreaterThanOrEqual(4);
  });

  it.each([...OPS_14M, ...ADRS_14M])('%s : reporté dans PRD.md et PROMPTS-A-ENVOYER.md', (id) => {
    // Les ADR 332 à 339 sont cités par plage dans le report de WP01 ; chaque OP et ADR l'est par son numéro ici.
    const cited = (text: string) =>
      text.includes(id) ||
      (id.startsWith('ADR-33') &&
        /ADR-332 à (?:l')?ADR-339/.test(text) &&
        Number(id.slice(4)) <= 339);
    expect(cited(prd)).toBe(true);
    expect(cited(prompts)).toBe(true);
  });

  it.each(ADRS_14M)('%s : fiche présente, datée, rattachée à un OP', (id) => {
    const text = adrSection(id);
    expect(text).toMatch(/OP-N\d+/);
    expect(text).toMatch(/\*\*Statut\*\*/);
    expect(text).toMatch(/Décision du porteur|Constats des relectures/);
  });

  it('chaque écart qui affaiblit ou limite a un risque, une mission, une condition de levée et un test de borne', () => {
    for (const [op, id] of Object.entries(ADR_OF)) {
      const text = flat(adrSection(id));
      expect(text).toContain(op);
      expect(text).toMatch(/\*\*Risque[^*]*\*\*/);
      expect(text).toMatch(/\*\*Mission qui le lève\.\*\*/);
      expect(text).toMatch(/\*\*Condition de levée\.\*\*/);
      expect(text).toMatch(/\*\*Test de borne\.?\*\*/);
      // Le test de borne cite au moins un fichier de test existant.
      const bound = text.slice(text.search(/\*\*Test de borne/));
      expect(citedPaths(bound).filter((f) => /\/test\/|\/tests\//.test(f)).length).toBeGreaterThan(
        0,
      );
    }
  });

  it.each([...ADRS_14M, ...OPS_14M.slice(10)])('%s : chaque chemin cité existe', (id) => {
    const text = id.startsWith('ADR-') ? adrSection(id) : row(id);
    for (const file of citedPaths(text))
      expect([file, existsSync(join(ROOT, file))]).toEqual([file, true]);
  });

  it('ADR-332 porte la ligne lue par check-baseline-decision.mjs', () => {
    expect(adrSection('ADR-332')).toMatch(/^Décision du porteur : 10\/12\/2026 ADR-332$/m);
  });

  it('OP-N313 bloque la production ; OP-N314 et OP-N315 non tant que le fournisseur réel manque', () => {
    expect(row('OP-N313')).toMatch(/\| Non \| \*\*Oui\*\* \|/);
    expect(row('OP-N314')).toMatch(/\| Non \| Non tant que/);
    expect(row('OP-N315')).toMatch(/\| Non \| Non \|/);
    // Signalé comme bloquant partout où la limite est reportée.
    expect(flat(adrSection('ADR-340'))).toContain('API publique');
    expect(prd).toMatch(/OP-N313\)\*\* : aucun adaptateur SMS réel/);
    expect(prompts).toMatch(/OP-N313 bloque la production/);
  });

  it('OP-N313 : aucun adaptateur SMS réel, sms.operator hors PRODUCTION_ENABLED_SERVICES', () => {
    // Un adaptateur réel (nouveau fichier) fait échouer ce test : il faut alors lever OP-N313 (essai consigné, liste).
    const files = readdirSync(join(ROOT, 'apps/api/src/operator-settings/sms')).sort();
    expect(files).toEqual([
      'fake-sms-sender.ts',
      'sms-account.controller.ts',
      'sms-account.dto.ts',
      'sms-account.repository.ts',
      'sms-account.service.ts',
      // Mission AL, WP13 (ADR-434) : le réglage de la plateforme ; toujours aucun adaptateur réel.
      'sms-policy.controller.ts',
      'sms-policy.service.ts',
      'sms-sender.port.ts',
      'sms-vault.ts',
      'sms.module.ts',
    ]);
    expect(read('apps/api/src/operator-settings/sms/fake-sms-sender.ts')).toMatch(
      /isFake\s*[:=]\s*true/,
    );
    expect(read('apps/api/src/external-services/production-enabled.ts')).not.toContain(
      'sms.operator',
    );
    expect(read('apps/api/src/operator-settings/sms/sms.module.ts')).not.toMatch(
      /nodemailer|axios|fetch\(|isFake:\s*false/,
    );
  });

  it('OP-N314 : le secret SMS n’est relu que par l’essai, le droit de table de la plateforme ne s’élargit pas', () => {
    const repo = read('apps/api/src/operator-settings/sms/sms-account.repository.ts');
    // Une seule requête relit le secret scellé (l'essai, sous verrou de ligne) ; les lectures n'ont que `secret_set`.
    // Mission AL (ADR-434) : une seule lecture, par deux voies exclusives (plateforme : colonne ; prestataire : fonction
    // bornée à son compte, car le rôle applicatif n'a aucune lecture de la colonne).
    expect(repo.match(/secret_sealed AS sealed FROM operator_sms_account/g)).toHaveLength(1);
    expect(repo.match(/operator_sms_secret_for_test\(\)/g)).toHaveLength(1);
    expect(repo.match(/sealedForTest\(/g)).toHaveLength(1);
    // `secret_set` vient de `secret_set_at` (lié au secret par contrainte) : les colonnes lues ne nomment pas le secret.
    expect(repo).toMatch(/\(secret_set_at IS NOT NULL\) AS secret_set/);
    expect(repo.match(/const READ_COLUMNS = `([^`]*)`/)![1]).not.toContain('secret_sealed');
    const roles = read('packages/ledger-sql/post-roles.sql');
    expect(roles).toContain('GRANT SELECT, INSERT ON operator_sms_account TO cashless_platform;');
    expect(roles).not.toMatch(/GRANT[^;]*DELETE[^;]*ON operator_sms_account/);
    // ADR-434 : le rôle applicatif reçoit des droits par colonne, jamais un droit de table ni la lecture du secret.
    expect(roles).not.toMatch(/GRANT[^;]*ON operator_sms_account TO cashless_(?!platform\b|app\b)/);
    const app = [...roles.matchAll(/GRANT[^;]*ON operator_sms_account TO cashless_app;/g)].map(
      (m) => m[0],
    );
    expect(app.map((grant) => grant.split(/\s/, 2)[1])).toEqual(['SELECT', 'INSERT', 'UPDATE']);
    expect(app.every((grant) => grant.includes('('))).toBe(true);
    expect(app[0]).not.toContain('secret_sealed');
    // L'essai envoie sous le verrou (même transaction) ; `SmsVaultError` n'est pas rattrapé : 500 générique.
    const service = read('apps/api/src/operator-settings/sms/sms-account.service.ts');
    const test = service.slice(service.indexOf('async test('));
    expect(test.indexOf('findForTest')).toBeGreaterThan(-1);
    expect(test.indexOf('findForTest')).toBeLessThan(test.indexOf('this.sender.send('));
    expect(service).not.toContain('SmsVaultError');
    expect(read('apps/api/src/operator-settings/sms/sms-account.controller.ts')).not.toContain(
      'SmsVaultError',
    );
  });

  it('OP-N315 : le lien mène à l’écran des notifications et la langue reste fr', () => {
    const messages = read('apps/api/src/notifier/messages.ts');
    expect(messages).toContain('/notifications');
    expect(read('apps/api/src/notifier/deliveries.repository.ts')).not.toMatch(/event_id/);
    expect(read('docs/passation-bo14m/suivi-consignation.md')).toContain('OP-N315');
  });

  it('ORG-12 : empreinte liée à la personne ; aucune limite d’essais codée, reportée à la mission E', () => {
    const code = read('apps/api/src/identity/cashier-access/cashier-code.ts');
    expect(code).toMatch(/\.update\(`\$\{userId\.toLowerCase\(\)\}:\$\{code\}`/);
    for (const file of ['cashier-access.service.ts', 'cashier-access.controller.ts'])
      expect(read(`apps/api/src/identity/cashier-access/${file}`)).not.toMatch(/attempts/);
    for (const text of [prd, prompts]) {
      expect(text).toContain('à temps constant');
      expect(text).toMatch(/`attempts`/);
      expect(text).toMatch(/par `user_id`/);
    }
    expect(prd).toContain('un seul code ouvert de 72 h');
  });

  it('les variables de déploiement nouvelles sont documentées', () => {
    const vars = [
      'CASHIER_CODE_HMAC_KEY',
      'CASHLESS_NOTIFIER_PASSWORD',
      'DATABASE_URL_NOTIFIER',
      'NOTIFIER_BACKOFFICE_URL',
    ];
    const services = read('docs/SERVICES-EXTERNES.md');
    const prodVars = read('docs/passation-bo14m/suivi-consignation.md');
    for (const name of vars) {
      expect(services).toContain(name);
      expect(prodVars).toContain(name);
      expect(prd).toContain(name);
    }
    expect(read('.github/CI.md')).toContain('CASHLESS_NOTIFIER_PASSWORD');
    expect(read('.github/workflows/ledger-tests.yml')).toContain('CASHLESS_NOTIFIER_PASSWORD');
  });

  it('suivi-consignation.md liste les fichiers à faire relire, tous existants, et les renforcements', () => {
    const follow = read('docs/passation-bo14m/suivi-consignation.md');
    for (const file of [
      'packages/ledger-sql/migrations/0116_sale_reversal_requests.sql',
      'packages/ledger-sql/migrations/0121_reminders_fixes.sql',
      'packages/ledger-sql/post-roles.sql',
      'packages/ledger-sql/src/migrate.ts',
      'apps/api/src/operator-settings/sms/sms-vault.ts',
      'apps/api/src/identity/cashier-access/cashier-code.ts',
      'apps/api/src/audit/operator-audit-read.service.ts',
      'tools/contract-stability/contract-baseline.json',
    ])
      expect(follow).toContain(file);
    for (const file of citedPaths(follow))
      expect([file, existsSync(join(ROOT, file))]).toEqual([file, true]);
    for (const word of [
      'SUP-08',
      'OPE-14',
      'OP-N277',
      'OP-N313',
      'migration 0121',
      'cashless_notifier',
    ])
      expect(follow).toContain(word);
  });
});
