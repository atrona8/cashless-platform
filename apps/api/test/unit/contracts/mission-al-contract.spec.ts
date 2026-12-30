// Contrat de la mission AL (WP02 ; FR-022, FR-023, FR-031, C-002) : la liste acceptée
// (`contracts/contract-delta.md`, R1, E1 à E3, A1 à A10), rien de plus.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { contractViolations } from '../../support/contract-schema';
import { withoutMissionAl } from './mission-al-strip';
import { withoutMissionPe } from './mission-pe-strip';

type Obj = Record<string, unknown>;

const ROOT = join(__dirname, '../../../../..');
// Sans les changements de la mission PE, postérieure (`mission-pe-strip.ts`).
const spec = withoutMissionPe(
  parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8')) as Obj,
);
const at = (doc: Obj, ...path: string[]): Obj =>
  path.reduce<Obj>((node, key) => node[key] as Obj, doc);
const paths = at(spec, 'paths') as Record<string, Record<string, Obj>>;
const operation = (id: string): Obj => {
  const found = Object.values(paths)
    .flatMap((item) => Object.values(item))
    .find((op) => op?.operationId === id);
  if (!found) throw new Error(`opération absente : ${id}`);
  return found;
};
const schema = (name: string): Obj => at(spec, 'components', 'schemas', name);
const body = (id: string): Obj =>
  at(operation(id), 'requestBody', 'content', 'application/json', 'schema');

describe('contrat de la mission AL : rétrécissement et étiquettes', () => {
  it('R1 : ttl_seconds vaut 60 seulement, facultatif', () => {
    expect(at(body('createPaymentRequest'), 'properties', 'ttl_seconds')).toEqual({
      type: 'integer',
      minimum: 60,
      maximum: 60,
      default: 60,
    });
    expect(body('createPaymentRequest').required).toEqual(['amount', 'currency']);
  });

  it.each([
    ['receivePspWebhook', ['PUBLIC']],
    ['verifyWhatsAppWebhook', ['PUBLIC']],
    ['receiveWhatsAppWebhook', ['PUBLIC']],
    ['getDebitAuthority', ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN']],
  ])('E1, E2 : %s porte %j', (id, roles) => {
    expect(operation(id)['x-roles']).toEqual(roles);
  });

  it('E1, E2 : la sécurité des routes ne change pas (signature, mTLS)', () => {
    expect(operation('receivePspWebhook').security).toEqual([{ pspHmac: [] }]);
    expect(
      (operation('receiveWhatsAppWebhook').parameters as Obj[]).find(
        (p) => p.name === 'X-Hub-Signature-256',
      ),
    ).toMatchObject({ required: true });
    expect(operation('getDebitAuthority').security).toEqual([
      { humanBearer: [] },
      { edgeMtls: [] },
    ]);
  });
});

describe('contrat de la mission AL : ajouts', () => {
  it.each([
    ['requestAnomalyResolution', ['OPERATOR_ADMIN']],
    ['setVendorPosAccess', ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN']],
    // Les lecteurs d'un relevé commerçant, sans PLATFORM_ADMIN (porteur, 28/12, A6).
    ['getMerchantArticleStatement', ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN']],
    ['getPlatformSmsPolicy', ['PLATFORM_ADMIN']],
    ['setPlatformSmsPolicy', ['PLATFORM_ADMIN']],
  ])('%s : humain seul, rôles exacts', (id, roles) => {
    expect(operation(id).security).toEqual([{ humanBearer: [] }]);
    expect(operation(id)['x-roles']).toEqual(roles);
  });

  it.each(['requestAnomalyResolution', 'getPlatformSmsPolicy', 'setPlatformSmsPolicy'])(
    '%s : reconnexion annoncée',
    (id) => {
      expect(String(operation(id).description)).toContain('401 REAUTH_REQUIRED');
    },
  );

  it('A1 : reconnexion exigée de l’auteur et du valideur (SPEC §3.4, ADR-433)', () => {
    const text = String(operation('requestAnomalyResolution').description).replace(/\s+/g, ' ');
    expect(text).toContain("L'auteur et le valideur doivent tous deux");
  });

  it('A1 : aucun montant dans la demande', () => {
    const request = schema('AnomalyResolutionRequest');
    expect(Object.keys(request.properties as Obj)).toEqual(['reason', 'software_fault']);
    expect(request.additionalProperties).toBe(false);
    expect(contractViolations('AnomalyResolutionRequest', { reason: 'vu', amount: 5 })).not.toEqual(
      [],
    );
  });

  // `contractViolations` ne lit ni `if` ni les bornes de tableau : la forme est lue dans le schéma.
  it('A3 : ALL sans liste, ou SELECTED avec 1 à 100 points de vente distincts', () => {
    const access = schema('VendorPosAccess');
    expect(access.required).toEqual(['access']);
    expect(access.additionalProperties).toBe(false);
    expect(at(access, 'properties', 'access').enum).toEqual(['ALL', 'SELECTED']);
    expect(at(access, 'properties', 'pos_ids')).toMatchObject({
      minItems: 1,
      maxItems: 100,
      uniqueItems: true,
    });
    expect({ if: access.if, then: access.then, else: access.else }).toEqual({
      if: { properties: { access: { const: 'SELECTED' } } },
      then: { required: ['pos_ids'] },
      else: { not: { required: ['pos_ids'] } },
    });
  });

  it('A4, A5, A9, A10 : propriétés facultatives et borne', () => {
    for (const [name, property] of [
      ['Vendor', 'pos_access'],
      ['Anomaly', 'resolvable'],
      ['Anomaly', 'resolution'],
      ['OperatorSmsAccount', 'sms_mode'],
    ] as const) {
      expect(at(schema(name), 'properties')).toHaveProperty(property);
      expect(schema(name).required).not.toContain(property);
    }
    expect(at(schema('TerminalVendorList'), 'properties', 'data').maxItems).toBe(100);
    const desk = (schema('DeskTopupResult').allOf as Obj[])[1]!;
    expect(at(desk, 'properties', 'media_activated').type).toBe('boolean');
    expect(desk.required).toEqual(['method']);
  });

  it('A8 : les quatre opérations du compte SMS', () => {
    for (const id of [
      'getOperatorSmsAccount',
      'setOperatorSmsAccount',
      'setOperatorSmsAccountState',
      'testOperatorSmsAccount',
    ]) {
      expect(operation(id)['x-roles']).toEqual(['PLATFORM_ADMIN', 'OPERATOR_ADMIN']);
      expect(String(operation(id).description)).toContain('OPERATOR_CHOICE');
    }
  });

  // ADR-441 (WP20, exception acceptée par le porteur le 26/12/2026) : un seul code nouveau.
  it('un seul ProblemCode nouveau : TOPUP_BELOW_MINIMUM', () => {
    const codes = (doc: Obj) => at(doc, 'components', 'schemas', 'ProblemCode').enum as string[];
    const before = codes(withoutMissionAl(spec));
    expect(codes(spec).filter((code) => !before.includes(code))).toEqual(['TOPUP_BELOW_MINIMUM']);
  });

  it('ADR-441 : minimum du premier crédit et frais pris, tous facultatifs', () => {
    for (const [name, property] of [
      ['Problem', 'minimum_amount'],
      ['TapResponse', 'minimum_first_credit'],
      ['Wallet', 'minimum_first_credit'],
    ] as const) {
      expect(at(schema(name), 'properties')).toHaveProperty(property);
      expect(schema(name).required ?? []).not.toContain(property);
    }
    const desk = (schema('DeskTopupResult').allOf as Obj[])[1]!;
    expect(at(desk, 'properties')).toHaveProperty('activation_fee');
  });
});

describe('withoutMissionAl', () => {
  it('rend le contrat d’avant la mission : plus aucune opération ajoutée', () => {
    const before = JSON.stringify(withoutMissionAl(spec));
    for (const id of [
      'requestAnomalyResolution',
      'setVendorPosAccess',
      'getMerchantArticleStatement',
      'getPlatformSmsPolicy',
      'setPlatformSmsPolicy',
    ])
      expect(before).not.toContain(`"${id}"`);
  });

  it('un ajout absent ou un changement différent lève une erreur', () => {
    const missing = structuredClone(spec);
    delete at(missing, 'paths')['/platform/sms-policy'];
    expect(() => withoutMissionAl(missing)).toThrow(/ajout introuvable/);
    const other = structuredClone(spec);
    at(other, 'components', 'schemas', 'ApprovalAction').description = 'autre';
    expect(() => withoutMissionAl(other)).toThrow(/changement introuvable/);
  });
});
