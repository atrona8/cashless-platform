jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { AppLedgerScreen } from '@/features/app-ledger/app-ledger-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EV = '33333333-3333-4333-8333-333333333333';
const ledger = (over: Record<string, unknown> = {}) => ({
  generated_at: '2026-12-07T10:00:00Z',
  customer_app_mode: 'NONE',
  by_method: [
    { method: 'WAVE', currency: 'XOF', succeeded_amount: 750000, count: 31 },
    { method: 'CARD', currency: 'XOF', succeeded_amount: 120000, count: 4 },
  ],
  by_event: [
    {
      event_id: EV,
      name: 'Festival Dakar',
      status: 'LIVE',
      currency: 'XOF',
      succeeded_amount: 870000,
      pending_amount: 15000,
    },
  ],
  to_refund: {
    // Volontairement différent de la somme des lignes : rien n'est recalculé.
    total: [{ currency: 'XOF', amount: 99000 }],
    count: 120,
    items: [
      {
        anomaly_id: '55555555-5555-4555-8555-555555555555',
        topup_id: '66666666-6666-4666-8666-666666666666',
        event_id: EV,
        method: 'ORANGE_MONEY',
        currency: 'XOF',
        amount: 5000,
        confirmed_at: '2026-12-06T09:00:00Z',
        phone_masked: '+221 77 ••• 12 34',
        failure_reason: null,
      },
    ],
  },
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => (op === 'getOperatorAppLedger' ? ledger() : {}));
});

describe('grand livre de l app (OPE-12)', () => {
  it('rend les chiffres de l API, le numéro masqué tel quel, sans action', async () => {
    renderWithShell(<AppLedgerScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/750\D?000/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getOperatorAppLedger', { operator_id: DEMO_OPERATOR_ID });
    expect(screen.getByText('31 achat(s) réussi(s)')).toBeInTheDocument();
    expect(screen.getByText('Aucune application')).toBeInTheDocument();
    // À rembourser : total et nombre de l'API (120 > 1 ligne listée).
    expect(screen.getByText(/99\D?000/)).toBeInTheDocument();
    expect(screen.getByText('120 achat(s) à rembourser à la main')).toBeInTheDocument();
    expect(screen.getByText('Les 1 plus récents sur 120 sont listés.')).toBeInTheDocument();
    expect(screen.getByText('+221 77 ••• 12 34')).toBeInTheDocument();
    expect(screen.getByText('Les actions arrivent avec la mission H.')).toBeInTheDocument();
    // Pas de somme locale (870 000 + 99 000).
    expect(screen.queryByText(/969\D?000/)).toBeNull();
  });

  it('bandeau « mission H » en cinq langues', async () => {
    const texts = {
      fr: 'Les actions arrivent avec la mission H.',
      en: 'Actions are coming with mission H.',
      es: 'Las acciones llegarán con la misión H.',
      it: 'Le azioni arriveranno con la missione H.',
      pt: 'As ações chegarão com a missão H.',
    } as const;
    for (const [locale, text] of Object.entries(texts)) {
      const { unmount } = renderWithShell(<AppLedgerScreen />, {
        roles: ['OPERATOR_ADMIN'],
        locale: locale as keyof typeof texts,
      });
      expect(await screen.findByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  it('aucun bouton d action, aucune écriture', async () => {
    renderWithShell(<AppLedgerScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText(/750\D?000/);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(post).not.toHaveBeenCalled();
  });

  it('listes vides : messages lisibles', async () => {
    get.mockImplementation(async () =>
      ledger({
        by_method: [],
        by_event: [],
        to_refund: { total: [], count: 0, items: [] },
      }),
    );
    renderWithShell(<AppLedgerScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText("Aucun achat par l'application.")).toBeInTheDocument();
    expect(screen.getByText('Aucun achat à rembourser.')).toBeInTheDocument();
    expect(screen.getByText('Rien à rembourser')).toBeInTheDocument();
  });

  it('mode de l application affiché ; anglais', async () => {
    get.mockImplementation(async () => ledger({ customer_app_mode: 'APP_WALLET' }));
    renderWithShell(<AppLedgerScreen />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    const mode = (await screen.findByText('Wallet in the app')).closest('div');
    expect(within(mode as HTMLElement).getByText('App mode')).toBeInTheDocument();
  });

  it('rôle autre que prestataire : accès refusé, aucune lecture', () => {
    renderWithShell(<AppLedgerScreen />, { roles: ['SUPERVISOR'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
