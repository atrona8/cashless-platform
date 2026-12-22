// UX-054 : une demande se lit sans code ni champ brut, et rien de la charge ne disparaît.
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { PayloadSummary, TECHNICAL } from '@/features/approvals/payload-summary';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const EVENT = 'eeeeeeee-1111-4111-8111-aaaaaaaaaaaa';
const ID = 'bbbbbbbb-1111-4111-8111-aaaaaaaaaaaa';

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (op: string) => {
    if (op === 'getEvent') return { name: 'Fest', currency: 'XOF', timezone: 'Africa/Dakar' };
    if (op === 'getMerchant') return { legal_name: 'Chez Fatou' };
    return {};
  });
});

const show = (action: string, payload: unknown) =>
  renderWithShell(<PayloadSummary action={action} payload={payload} />, {
    roles: ['ORGANIZER_ADMIN'],
  });
/** Texte montré hors du volet technique. */
const visible = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('details').forEach((d) => d.remove());
  return copy.textContent ?? '';
};

describe('résumé d’une demande', () => {
  it('versement : bénéficiaire nommé, montant en FCFA, moyen en clair, IBAN masqué seulement', async () => {
    const { container } = show('PAYOUT', {
      ledger_id: ID,
      scope_type: 'EVENT',
      scope_id: EVENT,
      lines: [
        {
          beneficiary_party_id: ID,
          beneficiary_kind: 'MERCHANT',
          amount: 125000,
          method: 'BANK_TRANSFER',
          iban: 'enc:v1:secret',
          iban_mask: 'SN08************3035',
        },
      ],
    });
    expect(await screen.findByText(/Chez Fatou/)).toBeInTheDocument();
    expect(await screen.findByText(/125\s000\sFCFA/)).toBeInTheDocument();
    const text = visible(container);
    expect(text).toContain('Virement bancaire');
    expect(text).toContain('SN08************3035');
    expect(text).not.toMatch(/BANK_TRANSFER|MERCHANT|enc:v1|ledger_id|beneficiary|scope/);
    // La charge entière reste consultable.
    expect(within(container.querySelector('details')!).getByText(/enc:v1:secret/)).toBeTruthy();
  });

  // ADR-420 : la charge du compte légal porte l'identifiant du prestataire.
  it('versement du compte légal : « Compte légal », jamais le prestataire', async () => {
    const { container } = show('PAYOUT', {
      lines: [
        { beneficiary_party_id: ID, beneficiary_kind: 'LEGAL', amount: 1200, method: 'CASH' },
      ],
    });
    const text = visible(container);
    expect(text).toContain('Compte légal');
    expect(text).not.toContain(ID.slice(0, 8));
    expect(text).not.toContain('LEGAL');
  });

  it('délai de versement demandé : libellés et valeurs en clair', () => {
    const { container } = show('CONTRACT_VERSION', {
      payout_delay: 5,
      payout_day_type: 'BUSINESS',
      default_payout_delay: 3,
      default_payout_day_type: 'CALENDAR',
      payout_delay_max: 30,
    });
    const text = visible(container);
    expect(text).toContain('Jours ouvrés');
    expect(text).toContain('Jours calendaires');
    expect(text).not.toMatch(/payout_|BUSINESS|CALENDAR/);
  });

  it('champ et valeur inconnus : montrés tels quels, jamais retirés', () => {
    const { container } = show('PAYOUT', { brand_new_field: 'NEW_CODE', nested: { other: 7 } });
    const text = visible(container);
    expect(text).toContain('brand_new_field');
    expect(text).toContain('NEW_CODE');
    expect(text).toContain('other');
    expect(text).toContain('7');
  });

  it('réglages en cours d’événement : libellés des réglages, héritage, oui ou non', async () => {
    const { container } = show('OFFLINE_LIMITS_CHANGE', {
      level: 'EVENT',
      scope_id: EVENT,
      version: 3,
      values: { offline_enabled: false, max_per_sale: 5000, max_total_per_device: null },
    });
    expect(await screen.findByText(/5\s000\sFCFA/)).toBeInTheDocument();
    const text = visible(container);
    expect(text).toContain('Plafond par vente');
    expect(text).toContain('Hors ligne autorisé');
    expect(text).toContain('Non');
    expect(text).not.toMatch(/max_per_sale|offline_enabled|version/);
  });

  it.each([
    ['EVENT_GO_LIVE', { event_id: EVENT, to: 'LIVE', config_version_id: ID }],
    ['EVENT_CLOSE', { event_id: EVENT, to: 'CLOSED' }],
    [
      'SALE_REVERSAL',
      { transaction_id: ID, reason: 'DUPLICATE', scope_type: 'EVENT', scope_id: EVENT },
    ],
    [
      'CASH_DEPOSIT',
      { ledger_id: ID, amount: 10, bank_reference: 'B1', scope_type: 'EVENT', scope_id: EVENT },
    ],
    ['TAG_KEY_CREATE', { operator_id: ID, scope: 'SHARED', dedicated_event_id: null }],
    [
      'FEE_RULE_CHANGE',
      {
        event_id: EVENT,
        mode: 'create',
        input: {
          scope_type: 'EVENT',
          scope_id: EVENT,
          basis: 'SALE_AMOUNT',
          rate_bps: 250,
          fixed_amount: '0',
          min_amount: null,
          tax_inclusive: true,
          trigger: 'REALTIME',
          valid_from: null,
        },
      },
    ],
    [
      'DEVICE_JOURNAL_IMPORT',
      {
        import_id: ID,
        device_id: ID,
        batches_sha256: 'ab',
        summary: {
          batch_count: 1,
          operation_count: 2,
          sales_total: '300',
          seq_min: 1,
          seq_max: 2,
          last_seen_at: null,
          after_last_seen: { count: 0, seqs: [] },
        },
        reason: 'perdu',
        scope_type: 'EVENT',
        scope_id: EVENT,
      },
    ],
  ] as const)('%s : aucun nom de champ technique ni code à l’écran', (action, payload) => {
    const { container } = show(action, payload);
    const text = visible(container);
    expect(text).not.toMatch(/[a-z]+_[a-z]+/);
    expect(text).not.toMatch(
      /\b[A-Z]{2,}_[A-Z_]+\b|\b(LIVE|CLOSED|SHARED|EVENT|DUPLICATE|REALTIME)\b/,
    );
  });

  it('les champs laissés au volet technique sont une liste fermée de repères', () => {
    expect([...TECHNICAL].sort()).toEqual([
      'batches_sha256',
      'blacklist_history_id',
      'config_version_id',
      'contract_id',
      'import_id',
      'ledger_id',
      'profile_id',
      'scope_type',
      'version',
    ]);
  });
});
