jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { EnrollmentCodesScreen } from '@/features/enrollment/enrollment-codes-screen';
import { EnrollmentDialog } from '@/features/enrollment/enrollment-dialog';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '44444444-4444-4444-8444-444444444444';
const CODE = 'ABCD-EFGH-JKLM';
const created = {
  enrollment_code_id: '55555555-5555-4555-8555-555555555555',
  code: CODE,
  expires_at: '2026-12-08T10:00:00Z',
  app_mode: 'CATALOG_POS',
};
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
  localStorage.clear();
  sessionStorage.clear();
  window.open = jest.fn();
  get.mockImplementation(async (op: string) =>
    op === 'listEvents'
      ? { data: [{ event_id: EVENT, name: 'Festival Dakar' }], has_more: false }
      : { data: [], has_more: false },
  );
});

async function openAndFill(user: ReturnType<typeof userEvent.setup>, phone: 'yes' | 'no' | null) {
  const utils = renderWithShell(<EnrollmentDialog onClose={jest.fn()} />, OPERATOR);
  await pick('Événement', /Festival Dakar/);
  if (phone === 'yes') await user.click(screen.getByLabelText('Oui'));
  if (phone === 'no') await user.click(screen.getByLabelText('Non'));
  return utils;
}

describe('code d’enrôlement (secret à affichage unique)', () => {
  // Demande du porteur du 10/12/2026 : le point de vente se choisit dans une liste, plus par son identifiant.
  it('le point de vente se choisit parmi ceux de l’événement et son identifiant part dans la demande', async () => {
    const POS = '66666666-6666-4666-8666-666666666666';
    get.mockImplementation(async (op: string) => {
      if (op === 'listEvents')
        return { data: [{ event_id: EVENT, name: 'Festival Dakar' }], has_more: false };
      if (op === 'listParticipations')
        return {
          data: [{ participation_id: '77777777-7777-4777-8777-777777777777', merchant_id: 'm1' }],
          has_more: false,
        };
      if (op === 'listPointsOfSale')
        return { data: [{ pos_id: POS, name: 'Bar principal' }], has_more: false };
      return { data: [], has_more: false };
    });
    post.mockResolvedValue(created);
    const user = userEvent.setup();
    renderWithShell(<EnrollmentDialog onClose={jest.fn()} />, OPERATOR);
    expect(screen.getByRole('combobox', { name: /Point de vente/ })).toBeDisabled();
    await pick('Événement', /Festival Dakar/);
    await pick(/Point de vente/, /Bar principal/);
    await user.click(screen.getByLabelText('Non'));
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toMatchObject({ event_id: EVENT, pos_id: POS });
  });

  it('affiche le code une fois, l’efface à la fermeture, et ne le laisse nulle part', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    post.mockResolvedValue(created);
    const user = userEvent.setup();
    const onClose = jest.fn();
    const { queryClient, container } = renderWithShell(
      <EnrollmentDialog onClose={onClose} />,
      OPERATOR,
    );
    await pick('Événement', /Festival Dakar/);
    await user.click(screen.getByLabelText('Non'));
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText(CODE)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'createDeviceEnrollmentCode',
      {},
      {
        event_id: EVENT,
        app_mode: 'CATALOG_POS',
        kind: 'POS',
        personal_phone: false,
        expires_in_seconds: 86400,
      },
      { idempotencyKey: expect.any(String) },
    );
    // Emplacements interdits : adresse, stockages, console, cache de requêtes.
    expect(window.location.href).not.toContain(CODE);
    expect(JSON.stringify({ ...localStorage })).not.toContain(CODE);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(CODE);
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(CODE);
    const cache = queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.state.data);
    expect(JSON.stringify(cache)).not.toContain(CODE);
    expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(CODE);
    expect(container.querySelector('[style]')).toBeNull();

    await user.click(screen.getByRole('button', { name: "J'ai noté le code" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(CODE)).toBeNull();
    expect(document.body.textContent).not.toContain(CODE);
    spies.forEach((s) => s.mockRestore());
  });

  it('personal_phone n’a aucun défaut : sans choix, aucun envoi', async () => {
    const user = userEvent.setup();
    await openAndFill(user, null);
    expect(screen.getByLabelText('Oui')).not.toBeChecked();
    expect(screen.getByLabelText('Non')).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText("Indiquez s'il s'agit d'un téléphone personnel.")).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it('téléphone personnel : mode verrouillé sur KEYPAD_TPE dans le corps', async () => {
    post.mockResolvedValue({ ...created, app_mode: 'KEYPAD_TPE' });
    const user = userEvent.setup();
    await openAndFill(user, 'yes');
    expect(screen.getByLabelText("Mode de l'application")).toBeDisabled();
    expect(screen.getByLabelText("Mode de l'application")).toHaveValue('KEYPAD_TPE');
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    await screen.findByText(CODE);
    expect(post.mock.calls[0]![2]).toMatchObject({ personal_phone: true, app_mode: 'KEYPAD_TPE' });
  });

  it('erreur réseau : message « créez-en un autre », aucun second envoi, nouveau formulaire', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    const user = userEvent.setup();
    await openAndFill(user, 'no');
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText(/créez-en un autre/)).toBeVisible();
    // Plus aucun bouton d'envoi : impossible de renvoyer avec la même clé.
    expect(screen.queryByRole('button', { name: 'Créer le code' })).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Créer un autre code' }));
    expect(screen.getByRole('button', { name: 'Créer le code' })).toBeEnabled();
    expect(screen.queryByText(/créez-en un autre/)).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('erreur 5xx : même traitement, pas de nouvel essai', async () => {
    post.mockRejectedValue(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }));
    const user = userEvent.setup();
    await openAndFill(user, 'no');
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText(/créez-en un autre/)).toBeVisible();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('refus 4xx : le formulaire reste, la correction repart sous une nouvelle clé', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 422, code: 'DEVICE_MODE_NOT_ALLOWED' }));
    post.mockResolvedValueOnce(created);
    const user = userEvent.setup();
    await openAndFill(user, 'no');
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/créez-en un autre/)).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Créer le code' }));
    await screen.findByText(CODE);
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it('Échap : ferme le formulaire, mais jamais l’écran du code (seul l’accusé le ferme)', async () => {
    post.mockResolvedValue(created);
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderWithShell(<EnrollmentDialog onClose={onClose} />, OPERATOR);
    await user.keyboard('{Escape}'); // formulaire : Échap ferme
    expect(onClose).toHaveBeenCalledTimes(1);
    onClose.mockClear();
    await pick('Événement', /Festival Dakar/);
    await user.click(screen.getByLabelText('Non'));
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText(CODE)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(CODE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "J'ai noté le code" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(CODE)).toBeNull();
  });

  it('Échap : bloqué pendant l’envoi, permis sur l’écran « en attente d’approbation »', async () => {
    let release!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (release = r)));
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderWithShell(<EnrollmentDialog onClose={onClose} />, OPERATOR);
    await pick('Événement', /Festival Dakar/);
    await user.click(screen.getByLabelText('Non'));
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => release({ approval_request_id: '66666666-6666-4666-8666-666666666666' }));
    expect(await screen.findByText(/attend une approbation/)).toBeVisible();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('double clic : un seul envoi', async () => {
    let release!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (release = r)));
    const user = userEvent.setup();
    await openAndFill(user, 'no');
    const button = screen.getByRole('button', { name: 'Créer le code' });
    await user.dblClick(button);
    expect(post).toHaveBeenCalledTimes(1);
    await act(async () => release(created));
    await screen.findByText(CODE);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('202 : bandeau avec lien vers la demande, pas de code', async () => {
    post.mockResolvedValue({ approval_request_id: '66666666-6666-4666-8666-666666666666' });
    const user = userEvent.setup();
    await openAndFill(user, 'no');
    await user.click(screen.getByRole('button', { name: 'Créer le code' }));
    expect(await screen.findByText(/attend une approbation/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      '/fr/approvals/66666666-6666-4666-8666-666666666666',
    );
  });
});

describe('codes en cours (ORG-09)', () => {
  it('liste des résumés sans code ; action visible selon le droit', async () => {
    get.mockResolvedValue({
      data: [
        {
          enrollment_code_id: '55555555-5555-4555-8555-555555555555',
          event_id: EVENT,
          pos_id: null,
          station_name: 'Caisse 1',
          app_mode: 'KEYPAD_TPE',
          kind: 'POS',
          personal_phone: true,
          created_by: '77777777-7777-4777-8777-777777777777',
          created_at: '2026-12-07T10:00:00Z',
          expires_at: '2026-12-08T10:00:00Z',
        },
      ],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<EnrollmentCodesScreen />, OPERATOR);
    expect(await screen.findByText('Caisse 1')).toBeInTheDocument();
    expect(screen.getByText('Clavier (TPE)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Code d'enrôlement" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listDeviceEnrollmentCodes', expect.any(Object));
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<EnrollmentCodesScreen />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
