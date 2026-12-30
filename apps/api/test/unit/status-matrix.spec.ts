// Matrice statut de l'événement × type de transaction (SPECIFICATION §12.1), cellule par cellule.
// Les attendus sont écrits ici en clair, recopiés de §12.1 — jamais dérivés de l'implémentation.
import { matchAccounts, type AccountRow } from '../../src/ledger/ports/account-resolver';
import {
  EVENT_STATUSES,
  isAccepted,
  type EventStatus,
  type LedgerStatus,
  type StatusCheckInput,
} from '../../src/ledger/status-matrix';
import {
  BuildError,
  SOURCES,
  TRANSACTION_TYPES,
  type Source,
  type TransactionType,
} from '../../src/ledger/types';

/** Cellule acceptée : la commande type qui doit passer (source et paramètres). */
type Accepted = Partial<Omit<StatusCheckInput, 'eventStatus' | 'ledgerStatus' | 'type'>>;

const ANY: Accepted = { source: 'ONLINE' };
const SYNC: Accepted = { source: 'OFFLINE_SYNC' };
const BO: Accepted = { source: 'BACKOFFICE' };
/** Casse du guichet de retour (ADR-302) : seule cette clé est admise hors étape de clôture. */
const COUNTER_BREAKAGE: Accepted = {
  source: 'ONLINE',
  idempotencyKey: 'breakage:3f2b8c1e-aaaa-4bbb-8ccc-0123456789ab:1',
};
const CLOSING_BREAKAGE: Accepted = { source: 'BATCH', idempotencyKey: 'closing:ev-1:BREAKAGE' };

/** Pour chaque statut : les types acceptés (avec un contexte valide) ; tous les autres sont refusés. */
const EXPECTED: [EventStatus, LedgerStatus, Partial<Record<TransactionType, Accepted>>][] = [
  [
    'DRAFT',
    'OPEN',
    {
      PROMO_CREDIT: { source: 'BATCH', variant: 'PRELOAD' },
      DEPOSIT_TAKEN: { source: 'ONLINE', depositMode: 'SEPARATE' },
      DEPOSIT_REFUNDED: { source: 'ONLINE', depositMode: 'SEPARATE' },
    },
  ],
  [
    'LIVE',
    'OPEN',
    {
      TOPUP: { source: 'PSP_WEBHOOK' },
      TOPUP_CASH: ANY,
      TOPUP_OTHER: ANY,
      PROMO_CREDIT: BO,
      PROMO_EXPIRY: ANY,
      ACTIVATION_FEE: ANY,
      DEPOSIT_TAKEN: ANY,
      DEPOSIT_REFUNDED: ANY,
      DEPOSIT_FORFEITED: ANY,
      PURCHASE: ANY,
      REVERSAL: ANY,
      PITCH_FEE: ANY,
      OPERATOR_FEE: ANY,
      PLATFORM_FEE: ANY,
      ANOMALY_RESOLUTION: BO,
      CASH_CLOSE: BO,
      CASH_DEPOSIT: ANY,
      PSP_SETTLEMENT: ANY,
      CHARGEBACK: ANY,
      PAYOUT_INITIATED: ANY,
      PAYOUT_CONFIRMED: ANY,
      PAYOUT_FAILED: ANY,
      ADJUSTMENT: BO,
      MERCHANT_DEBT_TRANSFER: ANY,
      // ADR-302 : seule la casse du guichet de retour (clé `breakage:<portefeuille>:<n°>`).
      BREAKAGE: COUNTER_BREAKAGE,
    },
  ],
  [
    'CLOSING',
    'CLOSING',
    {
      PURCHASE: SYNC,
      TOPUP_CASH: SYNC,
      DEPOSIT_TAKEN: { source: 'EDGE_SYNC' },
      TOPUP: { source: 'PSP_WEBHOOK' },
      REVERSAL: ANY,
      CASH_CLOSE: BO,
      DEPOSIT_REFUNDED: ANY,
      PROMO_EXPIRY: ANY,
      CHARGEBACK: ANY,
      BREAKAGE: COUNTER_BREAKAGE,
    },
  ],
  [
    'RECONCILING',
    'CLOSING',
    {
      PURCHASE: SYNC,
      TOPUP_CASH: SYNC,
      DEPOSIT_TAKEN: SYNC,
      // FR-024: « les synchronisations et leurs REVERSAL » : seules les annulations synchronisées sont acceptées.
      REVERSAL: SYNC,
      CASH_CLOSE: BO,
      CASH_DEPOSIT: ANY,
      DESK_DEBT_TO_OPERATOR: BO,
      PSP_SETTLEMENT: ANY,
      ANOMALY_RESOLUTION: BO,
      ADJUSTMENT: BO,
      DEPOSIT_REFUNDED: ANY,
      PROMO_EXPIRY: ANY,
      CHARGEBACK: ANY,
      BREAKAGE: COUNTER_BREAKAGE,
    },
  ],
  [
    'SETTLING',
    'CLOSING',
    {
      PITCH_FEE: ANY,
      MERCHANT_DEBT_TRANSFER: ANY,
      DESK_DEBT_TO_OPERATOR: BO,
      OPERATOR_FEE: ANY,
      PLATFORM_FEE: ANY,
      PAYOUT_INITIATED: ANY,
      PAYOUT_CONFIRMED: ANY,
      PAYOUT_FAILED: ANY,
      DEPOSIT_REFUNDED: ANY,
      DEPOSIT_FORFEITED: ANY,
      PROMO_EXPIRY: ANY,
      CHARGEBACK: ANY,
      ADJUSTMENT: BO,
      // Étape de clôture seule (clé `closing:…`) : la casse du guichet n’y passe plus (§12.1).
      BREAKAGE: CLOSING_BREAKAGE,
    },
  ],
  [
    'CLOSED',
    'CLOSING',
    {
      PAYOUT_INITIATED: { source: 'BATCH', debitPurposes: ['LEGAL_BREAKAGE'] },
      // FR-024: confirmer / constater l'échec d'un versement débite L-VERS-ENCOURS, pas L-LEGAL-CASSE : accepté,
      // sinon le versement légal initié à CLOSED ne pourrait jamais aboutir.
      PAYOUT_CONFIRMED: { source: 'PSP_WEBHOOK', debitPurposes: ['PAYOUT_PENDING'] },
      PAYOUT_FAILED: { source: 'PSP_WEBHOOK', debitPurposes: ['PAYOUT_PENDING'] },
      // FR-024: absent du tableau de §12.1 mais le texte (ADR-77) dit qu'une contestation « reçue entre CLOSED et
      // le verrouillage est écrite normalement » : acceptée.
      CHARGEBACK: { source: 'PSP_WEBHOOK' },
    },
  ],
  // Grand livre verrouillé : fermé à toute écriture (ADR-307, CL003 en base), aucune cellule acceptée.
  ['CLOSED', 'LOCKED', {}],
];

/** Contexte le plus permissif pour vérifier qu'un refus ne dépend d'aucun paramètre. */
const PERMISSIVE = {
  variant: 'PRELOAD',
  depositMode: 'SEPARATE',
  debitPurposes: ['LEGAL_BREAKAGE', 'PAYOUT_PENDING'],
} as const;

describe('matrice statuts × types (§12.1)', () => {
  for (const [eventStatus, ledgerStatus, accepted] of EXPECTED) {
    describe(`${eventStatus} (grand livre ${ledgerStatus})`, () => {
      it.each([...TRANSACTION_TYPES])('%s', (type) => {
        const cell = accepted[type];
        if (cell) {
          expect(
            isAccepted({ eventStatus, ledgerStatus, type, source: 'ONLINE', ...cell }),
          ).toEqual({ ok: true });
        } else {
          for (const source of SOURCES) {
            const result = isAccepted({ eventStatus, ledgerStatus, type, source, ...PERMISSIVE });
            expect(result.ok).toBe(false);
          }
        }
      });
    });
  }
});

describe('sources, variantes et cas obligatoires', () => {
  const check = (
    eventStatus: EventStatus,
    type: TransactionType,
    source: Source,
    extra: Accepted = {},
    ledgerStatus: LedgerStatus = 'CLOSING',
  ) => isAccepted({ eventStatus, ledgerStatus, type, source, ...extra }).ok;

  it('types retirés (ADR-302) : jamais acceptés, dans aucun statut ni source', () => {
    const removed = ['WALLET_REFUND', 'BREAKAGE_REVERSAL'] as unknown as TransactionType[];
    expect(TRANSACTION_TYPES).not.toContain('WALLET_REFUND');
    expect(TRANSACTION_TYPES).not.toContain('BREAKAGE_REVERSAL');
    for (const type of removed)
      for (const [eventStatus, ledgerStatus] of EXPECTED)
        for (const source of SOURCES)
          expect(isAccepted({ eventStatus, ledgerStatus, type, source, ...PERMISSIVE }).ok).toBe(
            false,
          );
  });

  it('REFUND_WINDOW n’existe plus parmi les statuts', () => {
    expect(EVENT_STATUSES).not.toContain('REFUND_WINDOW');
    expect(EVENT_STATUSES).toEqual([
      'DRAFT',
      'LIVE',
      'CLOSING',
      'RECONCILING',
      'SETTLING',
      'CLOSED',
    ]);
  });

  it('BREAKAGE du guichet : admis en LIVE, CLOSING, RECONCILING sous sa clé seulement', () => {
    const ok = 'breakage:3f2b8c1e-aaaa-4bbb-8ccc-0123456789ab:2';
    const statuses: [EventStatus, LedgerStatus][] = [
      ['LIVE', 'OPEN'],
      ['CLOSING', 'CLOSING'],
      ['RECONCILING', 'CLOSING'],
    ];
    for (const [e, l] of statuses) {
      expect(check(e, 'BREAKAGE', 'ONLINE', { idempotencyKey: ok }, l)).toBe(true);
      // Sans la clé du guichet : refusé (clé absente, clé d'une autre opération, clé mal formée).
      expect(check(e, 'BREAKAGE', 'ONLINE', {}, l)).toBe(false);
      expect(check(e, 'BREAKAGE', 'ONLINE', { idempotencyKey: 'promo-expiry:w:1' }, l)).toBe(false);
      expect(check(e, 'BREAKAGE', 'ONLINE', { idempotencyKey: 'breakage:w1:1' }, l)).toBe(false);
    }
    // SETTLING : plus de casse au guichet (SPEC §12.1, AL-080) ; DRAFT et CLOSED : jamais.
    expect(check('SETTLING', 'BREAKAGE', 'ONLINE', { idempotencyKey: ok }, 'CLOSING')).toBe(false);
    expect(check('DRAFT', 'BREAKAGE', 'ONLINE', { idempotencyKey: ok }, 'OPEN')).toBe(false);
    expect(check('CLOSED', 'BREAKAGE', 'ONLINE', { idempotencyKey: ok }, 'CLOSING')).toBe(false);
    expect(check('CLOSED', 'BREAKAGE', 'ONLINE', { idempotencyKey: ok }, 'LOCKED')).toBe(false);
  });

  it('BREAKAGE de l’étape de clôture : SETTLING seulement, sous la clé closing:…', () => {
    expect(
      check('SETTLING', 'BREAKAGE', 'BATCH', { idempotencyKey: 'closing:ev-1:BREAKAGE' }),
    ).toBe(true);
    expect(
      check('LIVE', 'BREAKAGE', 'BATCH', { idempotencyKey: 'closing:ev-1:BREAKAGE' }, 'OPEN'),
    ).toBe(false);
  });

  it('PURCHASE ONLINE refusé en CLOSING, accepté en OFFLINE_SYNC', () => {
    expect(check('CLOSING', 'PURCHASE', 'ONLINE')).toBe(false);
    expect(check('CLOSING', 'PURCHASE', 'OFFLINE_SYNC')).toBe(true);
    expect(check('CLOSING', 'PURCHASE', 'EDGE_SYNC')).toBe(true);
  });

  it('TOPUP en CLOSING : seulement PSP_WEBHOOK', () => {
    expect(check('CLOSING', 'TOPUP', 'PSP_WEBHOOK')).toBe(true);
    expect(check('CLOSING', 'TOPUP', 'ONLINE')).toBe(false);
  });

  it('DESK_DEBT_TO_OPERATOR : RECONCILING et SETTLING, source BACKOFFICE seulement (mission J)', () => {
    const statuses: [EventStatus, LedgerStatus][] = [
      ['DRAFT', 'OPEN'],
      ['LIVE', 'OPEN'],
      ['CLOSING', 'CLOSING'],
      ['RECONCILING', 'CLOSING'],
      ['SETTLING', 'CLOSING'],
      ['CLOSED', 'CLOSING'],
      ['CLOSED', 'LOCKED'],
    ];
    expect(
      statuses
        .filter(([e, l]) => check(e, 'DESK_DEBT_TO_OPERATOR', 'BACKOFFICE', {}, l))
        .map(([e]) => e),
    ).toEqual(['RECONCILING', 'SETTLING']);
    for (const source of SOURCES.filter((src) => src !== 'BACKOFFICE'))
      for (const [e, l] of statuses)
        expect(check(e, 'DESK_DEBT_TO_OPERATOR', source, {}, l)).toBe(false);
  });

  it('PITCH_FEE accepté en SETTLING seulement (hors LIVE)', () => {
    const statuses: [EventStatus, LedgerStatus][] = [
      ['DRAFT', 'OPEN'],
      ['CLOSING', 'CLOSING'],
      ['RECONCILING', 'CLOSING'],
      ['SETTLING', 'CLOSING'],
      ['CLOSED', 'CLOSING'],
      ['CLOSED', 'LOCKED'],
    ];
    expect(
      statuses.filter(([e, l]) => check(e, 'PITCH_FEE', 'BATCH', {}, l)).map(([e]) => e),
    ).toEqual(['SETTLING']);
  });

  it('LOCKED : fermé à toute écriture, même un ADJUSTMENT BACKOFFICE', () => {
    expect(check('CLOSED', 'ADJUSTMENT', 'BACKOFFICE', {}, 'LOCKED')).toBe(false);
    expect(check('CLOSED', 'ADJUSTMENT', 'BATCH', {}, 'LOCKED')).toBe(false);
  });

  it('DRAFT : PROMO_CREDIT hors préchargement refusé ; caution FROM_BALANCE refusée', () => {
    expect(check('DRAFT', 'PROMO_CREDIT', 'BACKOFFICE', {}, 'OPEN')).toBe(false);
    expect(check('DRAFT', 'DEPOSIT_TAKEN', 'ONLINE', { depositMode: 'FROM_BALANCE' }, 'OPEN')).toBe(
      false,
    );
  });

  it('CLOSED avec soldes : PAYOUT_INITIATED hors compte légal refusé', () => {
    expect(check('CLOSED', 'PAYOUT_INITIATED', 'BATCH', { debitPurposes: ['MERCHANT'] })).toBe(
      false,
    );
  });

  it('le motif nomme le statut et le type, sans SQL', () => {
    const result = isAccepted({
      eventStatus: 'LIVE',
      ledgerStatus: 'OPEN',
      type: 'BREAKAGE',
      source: 'BATCH',
    });
    expect(result).toEqual({ ok: false, reason: expect.stringContaining('BREAKAGE') });
    expect(result.ok === false && result.reason).toContain('LIVE');
  });
});

describe('résolution des comptes (correspondance en mémoire)', () => {
  const row = (
    id: string,
    code: string,
    purpose: string,
    extra: Partial<AccountRow> = {},
  ): AccountRow => ({
    id,
    code,
    purpose,
    owner_party_id: null,
    wallet_id: null,
    participation_id: null,
    ...extra,
  });
  const rows = [
    row('a1', 'A-PSP-WAVE', 'PSP', { owner_party_id: 'org' }),
    row('a2', 'L-ORG-COM', 'ORG_COM', { owner_party_id: 'org' }),
    row('a3', 'L-WAL-1-P', 'WALLET_PAID', { wallet_id: 'w1' }),
    row('a4', 'L-WAL-2-P', 'WALLET_PAID', { wallet_id: 'w2' }),
    row('a5', 'L-MCH-FOOD', 'MERCHANT', { owner_party_id: 'food', participation_id: 'p-food' }),
  ];

  it('par code, par fonction et titulaire, par portefeuille, par participation', () => {
    const refs = [
      { code: 'A-PSP-WAVE' },
      { purpose: 'ORG_COM', ownerPartyId: 'org' },
      { purpose: 'WALLET_PAID', walletId: 'w2' },
      { purpose: 'MERCHANT', participationId: 'p-food' },
    ];
    expect([...matchAccounts(rows, refs).values()]).toEqual(['a1', 'a2', 'a4', 'a5']);
  });

  it('introuvable ou ambigu : VALIDATION_FAILED', () => {
    expect(() => matchAccounts(rows, [{ code: 'A-BANQUE' }])).toThrow(BuildError);
    expect(() => matchAccounts(rows, [{ purpose: 'WALLET_PAID' }])).toThrow(/ambigu/);
  });
});

// ADR-477 : seule l'annulation d'un `ADJUSTMENT` (perte « Autre ») a sa règle propre.
describe('REVERSAL selon le type contre-passé', () => {
  const ask = (
    eventStatus: (typeof EVENT_STATUSES)[number],
    source: (typeof SOURCES)[number],
    reversesType?: (typeof TRANSACTION_TYPES)[number],
    ledgerStatus: 'OPEN' | 'CLOSING' | 'LOCKED' = 'CLOSING',
  ) =>
    isAccepted({
      eventStatus,
      ledgerStatus,
      type: 'REVERSAL',
      source,
      ...(reversesType ? { reversesType } : {}),
    }).ok;
  const cells = EVENT_STATUSES.flatMap((status) =>
    SOURCES.flatMap((source) =>
      (['OPEN', 'CLOSING', 'LOCKED'] as const).map((ledger) => ({ status, source, ledger })),
    ),
  );

  it('ADJUSTMENT : source BACKOFFICE, en LIVE et RECONCILING seulement', () => {
    for (const { status, source, ledger } of cells)
      expect([status, source, ask(status, source, 'ADJUSTMENT', ledger)]).toEqual([
        status,
        source,
        source === 'BACKOFFICE' && (status === 'LIVE' || status === 'RECONCILING'),
      ]);
  });

  it.each(TRANSACTION_TYPES.filter((type) => type !== 'ADJUSTMENT'))(
    '%s : aucune cellule élargie ni resserrée',
    (reversed) => {
      for (const { status, source, ledger } of cells)
        expect([status, source, ask(status, source, reversed, ledger)]).toEqual([
          status,
          source,
          ask(status, source, undefined, ledger),
        ]);
    },
  );
});
