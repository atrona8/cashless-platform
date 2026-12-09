jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { ApprovalsScreen } from '@/features/approvals/approvals-screen';
import { navigationSpies } from '../support/navigation';
import { makeProfile, renderWithShell } from '../support/render';

// Les demandes de ces tests (levée de trou de séquence, versement, dépôt) se décident par ces rôles (SPEC §3.2).
const ROLES = ['SUPERVISOR', 'ORGANIZER_ADMIN'] as const;

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const get = bffGet as jest.Mock;
const ME = makeProfile().user_id;
const OTHER = '77777777-7777-4777-8777-777777777777';
const EVENT = '55555555-5555-4555-8555-555555555555';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const base = {
  target_id: null,
  payload: {},
  requested_at: '2026-12-01T10:00:00Z',
  expires_at: inHours(23),
  decided_by: null,
  decided_at: null,
  decision_note: null,
  executed_tx_id: null,
  result: null,
  failure_code: null,
  failure_reason: null,
};
const toValidate = {
  ...base,
  approval_request_id: 'a1',
  action: 'WAIVE_SEQ_GAP',
  requested_by: OTHER,
  status: 'PENDING',
  target_id: EVENT,
};
const mine = {
  ...base,
  approval_request_id: 'a2',
  action: 'PAYOUT',
  requested_by: ME,
  status: 'PENDING',
};
const decided = {
  ...base,
  approval_request_id: 'a3',
  action: 'CASH_DEPOSIT',
  requested_by: OTHER,
  status: 'EXECUTED',
};

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
  get.mockResolvedValue({
    data: [toValidate, mine, decided],
    has_more: false,
    next_cursor: null,
  });
});

const tab = (name: string) => userEvent.click(screen.getByRole('tab', { name }));
const link = (name: string) => screen.queryByRole('link', { name });

describe('onglets de la liste des demandes', () => {
  it('« À valider » : demandes en attente décidables par la personne, statut PENDING demandé', async () => {
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    expect(
      await screen.findByRole('link', { name: 'Renonciation à un trou de séquence' }),
    ).toBeVisible();
    expect(link('Versement')).toBeNull();
    expect(link("Dépôt d'espèces")).toBeNull();
    expect(get).toHaveBeenCalledWith(
      'listApprovalRequests',
      expect.objectContaining({ status: 'PENDING' }),
    );
  });

  it('« Mes demandes » : seulement celles de la personne, avec la limite du contrat dite à l écran', async () => {
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    await screen.findByRole('link', { name: 'Renonciation à un trou de séquence' });
    await tab('Mes demandes');
    expect(await screen.findByRole('link', { name: 'Versement' })).toBeVisible();
    expect(link('Renonciation à un trou de séquence')).toBeNull();
    expect(screen.getByText(/ne filtre pas par demandeur/)).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith(
      'listApprovalRequests',
      expect.not.objectContaining({ status: expect.anything() }),
    );
  });

  it('« Décidées » : les demandes qui ne sont plus en attente', async () => {
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    await screen.findByRole('link', { name: 'Renonciation à un trou de séquence' });
    await tab('Décidées');
    expect(await screen.findByRole('link', { name: "Dépôt d'espèces" })).toBeVisible();
    expect(link('Versement')).toBeNull();
    expect(link('Renonciation à un trou de séquence')).toBeNull();
  });

  it('filtre action envoyé à l API ; filtre événement sur les pages chargées', async () => {
    renderWithShell(<ApprovalsScreen />, { roles: ROLES });
    await screen.findByRole('link', { name: 'Renonciation à un trou de séquence' });
    await tab('Décidées');
    expect(await screen.findByRole('link', { name: "Dépôt d'espèces" })).toBeVisible();
    // Les choix d'événement viennent des demandes chargées ; la demande décidée n'en a pas.
    await pick('Événement (identifiant)', EVENT.slice(0, 8));
    expect(link("Dépôt d'espèces")).toBeNull();
    expect(screen.getByText(/ne filtre pas par événement/)).toBeInTheDocument();
    await pick('Événement (identifiant)', 'Tous');
    expect(link("Dépôt d'espèces")).not.toBeNull();
    await pick('Action', 'Renonciation à un trou de séquence');
    expect(get).toHaveBeenLastCalledWith(
      'listApprovalRequests',
      expect.objectContaining({ action: 'WAIVE_SEQ_GAP' }),
    );
  });
});
