// Mission 9b, règle 3 de CLAUDE.md : tests qui échouent si la limite d'un écart accepté s'élargit.
//   - OP-N140 levé (mission 11a, WP08/WP09) : `redact.ts` masque l'IBAN, les IBAN sont chiffrés ;
//   - OP-N145 (droits d'écriture de `refund_request`) : sans objet, la table est supprimée (mission B, C-006).
import { REDACTED, REDACTED_FIELDS, redactSecrets } from '../../../src/errors/redact';

jest.setTimeout(300_000);

describe('OP-N140 levé : errors/redact.ts masque l’IBAN', () => {
  const iban = 'SN08SN0100152000048500003035';
  it('l’IBAN est masqué (JSON, clé=valeur) ; liste de WP08 (ancienne + iban)', () => {
    expect(redactSecrets(`{"iban":"${iban}"}`)).not.toContain(iban);
    expect(redactSecrets(`{"iban":"${iban}"}`)).toContain(REDACTED);
    expect(redactSecrets(`iban=${iban}`)).not.toContain(iban);
    expect([...REDACTED_FIELDS]).toEqual([
      'pin',
      'token',
      'customer_qr_token',
      'qr_payload',
      'x-approval-token',
      'iban',
      'id_last4',
    ]);
  });
  it('les secrets déjà couverts restent masqués', () => {
    expect(redactSecrets('"pin":"123456"')).toBe(`"pin":"${REDACTED}"`);
  });
});
