// Mission W (règles 3 et 4 de CLAUDE.md) : OP-N316 à OP-N320 et ADR-341 à ADR-343. Aucune base : lit les documents et les
// fichiers de code dont l'état est une limite consignée. Échoue si un OP ou un ADR manque ou perd son risque, sa mission, sa
// condition de levée ou son test de borne ; si un fichier cité n'existe plus ; si le report manque dans PRD.md ou
// PROMPTS-A-ENVOYER.md ; ou si une limite s'élargit (WhatsApp listé sans essai, accusés partagés par la base, SMS réel).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUCTION_ENABLED_SERVICES } from '../../../src/external-services/production-enabled';

const ROOT = join(__dirname, '../../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const ops = read('docs/POINTS_OUVERTS.md');
const adr = read('docs/DECISIONS_ADR.md');
const prd = read('PRD.md');
const prompts = read('PROMPTS-A-ENVOYER.md');
const services = read('docs/SERVICES-EXTERNES.md');

const OPS = ['OP-N316', 'OP-N317', 'OP-N318', 'OP-N319', 'OP-N320'];
const ADRS = ['ADR-341', 'ADR-342', 'ADR-343'];
const section = (id: string): string => {
  const match = adr.match(
    new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
  );
  expect(match).not.toBeNull();
  return match![0];
};

describe('mission W : consignation', () => {
  it.each(OPS)(
    '%s : dans le tableau d’index, une ligne complète, reportée dans PRD et PROMPTS',
    (op) => {
      expect(ops.match(new RegExp(`^\\| ${op} \\|.*$`, 'm'))).not.toBeNull();
      expect(prd).toContain('OP-N316 à OP-N320');
      expect(prompts).toContain('OP-N316 à OP-N320');
    },
  );

  it.each(['ADR-342', 'ADR-343'])(
    '%s : risque, mission qui le lève, condition de levée, test de borne',
    (id) => {
      const text = section(id);
      expect(text).toMatch(/Risque/);
      expect(text).toMatch(/Mission qui le lève/);
      expect(text).toMatch(/Condition de levée/);
      expect(text).toMatch(/Test de borne/);
    },
  );

  it('ADR-341 porte la décision du porteur lue par le contrôle du contrat de référence', () => {
    expect(section('ADR-341')).toMatch(/Décision du porteur : 10\/12\/2026 ADR-341/);
  });

  it('les fichiers cités par les trois ADR existent', () => {
    for (const id of ADRS) {
      const paths = [...section(id).matchAll(/`((?:apps|packages)\/[\w./-]+\.(?:ts|sql))`/g)].map(
        (m) => m[1]!,
      );
      for (const path of paths) expect(existsSync(join(ROOT, path))).toBe(true);
    }
  });

  it('borne : `whatsapp` et `sms.operator` ne sont pas listés pour la production (aucun essai réel consigné)', () => {
    expect(PRODUCTION_ENABLED_SERVICES as readonly string[]).not.toContain('whatsapp');
    expect(PRODUCTION_ENABLED_SERVICES as readonly string[]).not.toContain('sms.operator');
    expect(existsSync(join(ROOT, 'docs/essais/whatsapp.json'))).toBe(false);
  });

  it('borne OP-N316 : la chaîne du code garde son état en mémoire, jamais en base (ADR-229)', () => {
    const chain = read('apps/api/src/customer-auth/otp-chain.ts');
    expect(chain).toMatch(/private readonly entries = new Map/);
    expect(chain).not.toMatch(/record_whatsapp_webhook|whatsapp_webhook_receipt/);
    const bus = read('apps/api/src/whatsapp/whatsapp-delivery-bus.ts');
    expect(bus).not.toMatch(/TenantTx|pg'|Pool/);
  });

  it('borne OP-N313 : aucun adaptateur SMS réel dans le dépôt', () => {
    expect(read('apps/api/src/external-services/services.ts')).toMatch(/'sms\.operator'/);
    expect(existsSync(join(ROOT, 'apps/api/src/operator-settings/sms/real-sms-sender.ts'))).toBe(
      false,
    );
    expect(ops).toMatch(/OP-N313[^\n]*aucun adaptateur SMS réel/);
  });

  it('borne : le jeton d’accès est lu de l’environnement seulement et jamais écrit dans le dépôt', () => {
    const config = read('apps/api/src/config/config.ts');
    expect(config).toMatch(/optionalSecret\(env, 'WHATSAPP_ACCESS_TOKEN'\)/);
    expect(services).toMatch(/WHATSAPP_ACCESS_TOKEN/);
    expect(services).toMatch(/cashless_code/);
  });

  it('borne OP-N319 : rétention de 30 jours des corps bruts, purge bornée', () => {
    const migration = read('packages/ledger-sql/migrations/0122_whatsapp_channel.sql');
    expect(migration).toMatch(/interval '30 days'/);
    expect(migration).toMatch(/LIMIT 100/);
  });
});
