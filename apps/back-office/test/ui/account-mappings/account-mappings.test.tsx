jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { AccountMappingsScreen } from '@/features/account-mappings/account-mappings-screen';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const version = (n: number, from: string, debit = '4111', purpose = 'ORG_FPSP') => ({
  entity_party_id: DEMO_OPERATOR_ID,
  version: n,
  valid_from: from,
  created_by: '22222222-2222-4222-8222-222222222222',
  mappings: [{ purpose, transaction_type: null, debit_account: debit, credit_account: '7061' }],
});
const VERSIONS = [version(2, '2026-06-01', '4112'), version(1, '2026-01-01')];
const FUTURE = { ...version(3, '2099-01-01', '4999') };

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  get.mockResolvedValue({ data: VERSIONS, has_more: false, next_cursor: null });
});

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
  const dialog = screen.getByRole('dialog');
  await user.type(within(dialog).getByLabelText(/Date d'effet/), '2026-12-20');
  return dialog;
}

describe('lecture', () => {
  it('version courante et historique, libellés lisibles', async () => {
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const current = await screen.findByRole('region', { name: 'Version courante' });
    expect(within(current).getByText(/Version 2/)).toBeInTheDocument();
    expect(within(current).getByText('Courante')).toBeInTheDocument();
    expect(within(current).getByText('4112')).toBeInTheDocument();
    expect(within(current).queryByText('ORG_FPSP')).toBeNull(); // libellé, pas de code brut
    const history = screen.getByRole('region', { name: 'Historique des versions' });
    expect(within(history).getByText(/Version 1/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listAccountMappings',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID }),
    );
  });

  it('une version à date future n est pas la courante', async () => {
    get.mockResolvedValue({ data: [FUTURE, ...VERSIONS], has_more: false });
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const current = await screen.findByRole('region', { name: 'Version courante' });
    expect(within(current).getByText(/Version 2/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Historique des versions' })).getByText(
        /Version 3/,
      ),
    ).toBeInTheDocument();
  });

  it('vide : aucune version en vigueur, historique vide', async () => {
    get.mockResolvedValue({ data: [], has_more: false });
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    expect(await screen.findByText('Aucune version en vigueur à ce jour.')).toBeInTheDocument();
    expect(screen.getByText('Aucune version.')).toBeInTheDocument();
  });

  it('chargement', () => {
    get.mockReturnValue(new Promise(() => {}));
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    expect(screen.getByText(/Chargement/)).toBeInTheDocument();
  });

  it('erreur : nouvel essai', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    expect(await screen.findByRole('button', { name: /Réessayer/ })).toBeInTheDocument();
  });

  it('sans prestataire : aucune requête', () => {
    renderWithShell(<AccountMappingsScreen />, { ...OPERATOR, operatorId: null });
    expect(screen.getByText(/aucun prestataire/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('sans droit de lecture : accès refusé, aucune requête', () => {
    renderWithShell(<AccountMappingsScreen />, { roles: ['CASHIER'] });
    expect(get).not.toHaveBeenCalled();
  });

  it('organisateur : lecture seule, aucun bouton d écriture', async () => {
    renderWithShell(<AccountMappingsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByRole('region', { name: 'Version courante' });
    expect(screen.queryByRole('button', { name: 'Nouvelle version' })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('nouvelle version', () => {
  it('crée : corps du contrat, clé d idempotence, repris des lignes courantes, relecture', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ ...version(3, '2026-12-20') });
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const dialog = await fillAndSubmit(user);
    // Point de départ : la version courante.
    expect(within(dialog).getByLabelText(/Compte légal débité/)).toHaveValue('4112');
    await user.clear(within(dialog).getByLabelText(/Compte légal débité/));
    await user.type(within(dialog).getByLabelText(/Compte légal débité/), '4113');
    await user.click(within(dialog).getByRole('button', { name: 'Créer la version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'createAccountMappingVersion',
      { operator_id: DEMO_OPERATOR_ID },
      {
        entity_party_id: DEMO_OPERATOR_ID,
        valid_from: '2026-12-20',
        mappings: [
          {
            purpose: 'ORG_FPSP',
            transaction_type: null,
            debit_account: '4113',
            credit_account: '7061',
          },
        ],
      },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Version créée.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('champ manquant : aucun appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
    await user.click(screen.getByRole('button', { name: 'Créer la version' })); // sans date
    expect(await screen.findByText(/Renseignez la date d'effet/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('409 : message, saisie conservée, liste relue', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT' }));
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const dialog = await fillAndSubmit(user);
    const before = get.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Créer la version' }));
    expect(await within(dialog).findByText(/existe déjà pour cette date/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Date d'effet/)).toHaveValue('2026-12-20');
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('422 : message de refus, dialogue ouvert', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const dialog = await fillAndSubmit(user);
    await user.click(within(dialog).getByRole('button', { name: 'Créer la version' }));
    expect(await within(dialog).findByText(/correspondances sont refusées/)).toBeInTheDocument();
    expect(screen.queryByText('Version créée.')).toBeNull();
  });

  it('réauthentification requise : invite affichée', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    jest.spyOn(window, 'open').mockReturnValue(null);
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    const dialog = await fillAndSubmit(user);
    await user.click(within(dialog).getByRole('button', { name: 'Créer la version' }));
    expect(
      await within(dialog).findByRole('button', { name: /authentifier/i }),
    ).toBeInTheDocument();
  });

  it('ajouter et retirer une ligne', async () => {
    const user = userEvent.setup();
    renderWithShell(<AccountMappingsScreen />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter une ligne' }));
    expect(within(dialog).getAllByRole('group')).toHaveLength(2);
    await user.click(within(dialog).getByRole('button', { name: 'Retirer la ligne 2' }));
    expect(within(dialog).getAllByRole('group')).toHaveLength(1);
  });
});
