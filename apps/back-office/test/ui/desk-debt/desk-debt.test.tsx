jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { DeskDebtScreen, WRITEOFF_FROM_BACK_OFFICE } from '@/features/desk-debt/desk-debt-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP = '44444444-4444-4444-8444-444444444444';
const EV = '55555555-5555-4555-8555-555555555555';
const LEDGER = '66666666-6666-4666-8666-666666666666';
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;

let debt: Record<string, unknown>;
beforeEach(() => {
  jest.clearAllMocks();
  debt = {
    ledger_id: LEDGER,
    event_id: EV,
    desk_holder_id: null,
    in_cash_desks: 150000,
    in_transit: 62600,
    deposited: 0,
    written_off: 0,
    outstanding: 212600,
    currency: 'XOF',
    writeoff_opens_at: '2020-01-01T00:00:00Z',
  };
  get.mockImplementation((op: string) => {
    if (op === 'listOperators')
      return Promise.resolve({
        data: [{ operator_id: OP, legal_name: 'Teranga' }],
        has_more: false,
      });
    if (op === 'listEvents')
      return Promise.resolve({
        data: [{ event_id: EV, name: 'Sabar Night', ledger_id: LEDGER }],
        has_more: false,
      });
    return Promise.resolve(debt);
  });
});

async function open(
  user: ReturnType<typeof userEvent.setup>,
  roles: typeof PLATFORM | object = PLATFORM,
) {
  renderWithShell(<DeskDebtScreen />, roles as typeof PLATFORM);
  await user.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await user.click(await screen.findByRole('option', { name: /Teranga/ }));
  await user.click(await screen.findByRole('combobox', { name: 'Événement' }));
  await user.click(await screen.findByRole('option', { name: /Sabar Night/ }));
  await screen.findByText('Reste dû');
}

describe('dette du guichet (PLT-11)', () => {
  it('lit la dette par le grand livre de l événement choisi', async () => {
    await open(userEvent.setup());
    expect(get).toHaveBeenCalledWith('listEvents', expect.objectContaining({ operator_id: OP }));
    // ADR-350 : lecture par le prestataire choisi (getDeskDebt refuse la plateforme, 403).
    expect(get).toHaveBeenCalledWith('getOperatorDeskDebt', { operator_id: OP, ledger_id: LEDGER });
    expect(get).not.toHaveBeenCalledWith('getDeskDebt', expect.anything());
    expect(document.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('passage en créance fermé : une note à la place du bouton (la route refuse encore la plateforme)', async () => {
    expect(WRITEOFF_FROM_BACK_OFFICE).toBe(false);
    await open(userEvent.setup());
    expect(screen.queryByRole('button', { name: /Passer en créance/ })).toBeNull();
    expect(
      screen.getByText(
        'Passage en créance sur le prestataire : pas encore disponible depuis le back-office.',
      ),
    ).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });
});

// Dialogue du passage en créance, gardé derrière WRITEOFF_FROM_BACK_OFFICE (fermé) : ces cas reprendront quand
// l'API admettra la plateforme sur la demande (ADR-315, OP-N237).
(WRITEOFF_FROM_BACK_OFFICE ? describe : describe.skip)(
  'dette du guichet : passage en créance',
  () => {
    it('demande d abandon : 202, bandeau, rien présenté comme fait', async () => {
      const user = userEvent.setup();
      await open(user);
      post.mockResolvedValueOnce({ approval_request_id: 'ar-1' });
      await user.click(
        screen.getByRole('button', { name: 'Passer en créance sur le prestataire' }),
      );
      const dlg = screen.getByRole('dialog');
      await user.type(within(dlg).getByLabelText('Motif'), 'Non soldée');
      await user.click(within(dlg).getByRole('button', { name: 'Envoyer la demande' }));
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          'requestDeskDebtWriteoff',
          { ledger_id: LEDGER },
          { reason: 'Non soldée' },
          { idempotencyKey: expect.any(String) },
        ),
      );
      expect(await screen.findByText(/en attente d'une autre personne/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Demandes à approuver' })).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Passer en créance sur le prestataire' }),
      ).toBeDisabled();
    });

    it.each([
      [403, 'FORBIDDEN', /15 jours après la clôture/],
      [409, 'CONFLICT_STATE', /pas de dette à passer|déjà/],
    ])('refus %s affiché par son message', async (status, code, text) => {
      const user = userEvent.setup();
      await open(user);
      post.mockRejectedValueOnce(new ApiFailure({ status, code }));
      await user.click(
        screen.getByRole('button', { name: 'Passer en créance sur le prestataire' }),
      );
      const dlg = screen.getByRole('dialog');
      await user.type(within(dlg).getByLabelText('Motif'), 'x');
      await user.click(within(dlg).getByRole('button', { name: 'Envoyer la demande' }));
      expect(await within(dlg).findByText(text)).toBeInTheDocument();
    });

    it('avant l ouverture : bouton désactivé', async () => {
      debt.writeoff_opens_at = '2999-01-01T00:00:00Z';
      await open(userEvent.setup());
      expect(
        screen.getByRole('button', { name: 'Passer en créance sur le prestataire' }),
      ).toBeDisabled();
    });
  },
);

describe('dette du guichet (PLT-11) : prestataire', () => {
  it('sans droit d écriture (prestataire) : lecture seule, aucun bouton, pas de liste des prestataires', async () => {
    renderWithShell(<DeskDebtScreen />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Événement' }));
    await userEvent.click(await screen.findByRole('option', { name: /Sabar Night/ }));
    await screen.findByText('Reste dû');
    expect(screen.queryByRole('button', { name: /Passer en créance/ })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('listOperators', expect.anything());
  });
});
