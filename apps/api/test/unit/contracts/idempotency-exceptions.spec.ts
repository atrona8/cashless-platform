// Liste fermée des écritures du contrat sans `Idempotency-Key` (SPECIFICATION §10.2 ; audit, C-D06-003). L'allonger est
// une décision : modifier ici ET le tableau du §10.2, avec la raison.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

interface Operation {
  operationId: string;
  parameters?: Array<{ $ref?: string; name?: string }>;
  'x-release'?: string;
}

const ROOT = join(__dirname, '../../../../..');
const contract = parse(readFileSync(join(ROOT, 'packages/contracts/openapi.yaml'), 'utf8'), {
  maxAliasCount: -1,
}) as {
  paths: Record<string, Record<string, Operation> & { parameters?: Operation['parameters'] }>;
  components: { parameters: Record<string, { name: string }> };
};

const EXCEPTIONS = [
  'ackOfflineSnapshot',
  'createPlatformAdmin',
  'createTap',
  'deletePhoneModel',
  'enrollDevice',
  'exchangeCustomerOtp',
  'getMediaAuthKey',
  'lookupBalanceByClaimCode',
  'postDeviceHeartbeat',
  'receivePspWebhook',
  'receiveWhatsAppWebhook',
  'refreshCustomerToken',
  'refreshDeviceToken',
  'requestCustomerOtp',
  'searchCustomerByPhone',
  'upsertPhoneModel',
];

function writesWithoutKey(): string[] {
  const found: string[] = [];
  for (const path of Object.values(contract.paths))
    for (const method of ['post', 'put', 'patch', 'delete']) {
      const operation = path[method];
      if (!operation || operation['x-release'] === 'V2') continue;
      const names = [...(path.parameters ?? []), ...(operation.parameters ?? [])].map((p) =>
        p.$ref ? contract.components.parameters[p.$ref.split('/').pop()!]!.name : p.name,
      );
      if (!names.includes('Idempotency-Key')) found.push(operation.operationId);
    }
  return found.sort();
}

describe('écritures sans clé d’idempotence', () => {
  it('le contrat n’en a pas d’autre que la liste fermée', () => {
    expect(writesWithoutKey()).toEqual(EXCEPTIONS);
  });

  it('la SPECIFICATION §10.2 les nomme toutes', () => {
    const spec = readFileSync(join(ROOT, 'docs/SPECIFICATION.md'), 'utf8');
    const section = spec.slice(spec.indexOf('### 10.2 '), spec.indexOf('### 10.3 '));
    expect(EXCEPTIONS.filter((id) => !section.includes(`\`${id}\``))).toEqual([]);
  });
});
