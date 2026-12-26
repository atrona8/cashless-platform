// Rôle des versements (mission 9b, lot WP08 ; mission MU : `OPERATOR_ADMIN` seul) : liste figée.
import {
  PAYOUT_ROLES,
  PAYOUT_ROLES_BY_BENEFICIARY,
  missingRole,
  validatePayload,
} from '../../../src/payouts/payout-action';
import { maskIban } from '../../../src/common/iban';
import { maskPaymentData } from '../../../src/approval/approval.mapper';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const chain = [
  { scope: { type: 'ORGANIZER' as const, id: id(1) } },
  { scope: { type: 'OPERATOR' as const, id: id(2) } },
];

describe('rôles des versements', () => {
  it('liste figée : tout ajout ou retrait fait échouer ce test', () => {
    expect(PAYOUT_ROLES_BY_BENEFICIARY).toEqual({
      OPERATOR: 'OPERATOR_ADMIN',
      PLATFORM: 'OPERATOR_ADMIN',
      // ADR-420 : compte légal.
      LEGAL: 'OPERATOR_ADMIN',
    });
    expect(Object.isFrozen(PAYOUT_ROLES_BY_BENEFICIARY)).toBe(true);
    expect([...PAYOUT_ROLES]).toEqual(['OPERATOR_ADMIN']);
  });

  const org = {
    assignments: [
      { role: 'ORGANIZER_ADMIN' as const, scopeType: 'ORGANIZER' as const, scopeId: id(1) },
    ],
  };
  const ope = {
    assignments: [
      { role: 'OPERATOR_ADMIN' as const, scopeType: 'OPERATOR' as const, scopeId: id(2) },
    ],
  };
  const both = { assignments: [...org.assignments, ...ope.assignments] };

  it('OPERATOR_ADMIN seul ; l’organisateur ne tient aucune classe', () => {
    for (const kind of ['OPERATOR', 'PLATFORM', 'LEGAL']) {
      expect(missingRole(ope, [kind], chain)).toBeUndefined();
      expect(missingRole(org, [kind], chain)).toBe('OPERATOR_ADMIN');
    }
  });

  it('commerçant ou organisateur : plus payable, refusé à tout détenteur (403)', () => {
    for (const who of [org, ope, both])
      for (const kinds of [['MERCHANT'], ['ORGANIZER'], ['PLATFORM', 'MERCHANT'], ['toString']])
        expect(() => missingRole(who, kinds, chain)).toThrow(
          expect.objectContaining({ code: 'FORBIDDEN' }),
        );
  });

  it('un rôle tenu sur une autre portée ne vaut pas', () => {
    const other = {
      assignments: [
        { role: 'OPERATOR_ADMIN' as const, scopeType: 'OPERATOR' as const, scopeId: id(9) },
      ],
    };
    expect(missingRole(other, ['PLATFORM'], chain)).toBe('OPERATOR_ADMIN');
  });
});

describe('charge figée', () => {
  const line = {
    beneficiary_party_id: id(5),
    beneficiary_kind: 'OPERATOR',
    amount: 1000,
    method: 'WAVE',
    msisdn: '+221770000001',
  };
  const payload = { ledger_id: id(3), scope_type: 'EVENT', scope_id: id(4), lines: [line] };

  it('refuse montant nul, négatif, décimal, au-delà de 2^53, IBAN faux, doublon et champ étranger', () => {
    expect(() => validatePayload(payload)).not.toThrow();
    for (const beneficiary_kind of ['MERCHANT', 'ORGANIZER'])
      expect(() =>
        validatePayload({ ...payload, lines: [{ ...line, beneficiary_kind }] }),
      ).toThrow();
    for (const amount of [0, -5, 1.5, 2 ** 53])
      expect(() => validatePayload({ ...payload, lines: [{ ...line, amount }] })).toThrow();
    expect(() =>
      validatePayload({
        ...payload,
        lines: [
          {
            ...line,
            method: 'BANK_TRANSFER',
            msisdn: undefined,
            iban: 'SN08SN0100152000048500003036',
          },
        ],
      }),
    ).toThrow();
    expect(() => validatePayload({ ...payload, lines: [line, line] })).toThrow();
    expect(() => validatePayload({ ...payload, extra: 1 })).toThrow();
    expect(() => validatePayload({ ...payload, lines: [{ ...line, extra: 1 }] })).toThrow();
    expect(() => validatePayload({ ...payload, lines: [{ ...line, method: 'CASH' }] })).toThrow();
  });
});

describe('masque des données de paiement', () => {
  it('masque iban et msisdn à toute profondeur, sans toucher le reste', () => {
    const out = maskPaymentData({
      note: 'x',
      lines: [{ iban: 'SN08SN0100152000048500003035', msisdn: '+221770000001', amount: 5 }],
    }) as { lines: Array<Record<string, unknown>>; note: string };
    expect(out.note).toBe('x');
    expect(out.lines[0]!.iban).toBe(maskIban('SN08SN0100152000048500003035'));
    expect(out.lines[0]!.msisdn).toBe('**********001');
    expect(out.lines[0]!.amount).toBe(5);
    expect(JSON.stringify(out)).not.toContain('770000001');
  });
  const ENVELOPE = 'enc:v1:test:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

  it('enveloppe + iban_mask : iban_mask rendu, enveloppe absente (toute profondeur)', () => {
    const mask = maskIban('SN08SN0100152000048500003035');
    const out = maskPaymentData({
      destination: { method: 'BANK_TRANSFER', iban: ENVELOPE, iban_mask: mask },
      lines: [{ iban: ENVELOPE, iban_mask: mask, amount: 5 }],
    }) as {
      destination: Record<string, unknown>;
      lines: Array<Record<string, unknown>>;
    };
    expect(out.destination.iban).toBe(mask);
    expect(out.destination.iban_mask).toBe(mask);
    expect(out.lines[0]!.iban).toBe(mask);
    expect(JSON.stringify(out)).not.toContain('enc:v1:');
  });

  it('enveloppe sans iban_mask (ou non chaîne) : [masqué], jamais l’enveloppe', () => {
    for (const extra of [{}, { iban_mask: 12 }]) {
      const out = maskPaymentData({ iban: ENVELOPE, ...extra }) as Record<string, unknown>;
      expect(out.iban).toBe('[masqué]');
      expect(JSON.stringify(out)).not.toContain('enc:v1:');
    }
  });

  it('iban en clair (ancienne ligne) : maskIban', () => {
    const out = maskPaymentData({ iban: 'SN08SN0100152000048500003035' }) as Record<
      string,
      unknown
    >;
    expect(out.iban).toBe(maskIban('SN08SN0100152000048500003035'));
  });
});
