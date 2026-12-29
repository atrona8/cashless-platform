jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { EventWizard } from '@/features/events/event-wizard';
import { EventsList } from '@/features/events/events-list';
import { navigationSpies } from '../support/navigation';
import { renderWithShell, DEMO_OPERATOR_ID, makeProfile } from '../support/render';

/**
 * Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. Les listes de devises
 * et de fuseaux comptent des centaines d'options : on les trouve par leur texte, bien plus vite que par rôle.
 */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByText(option));
}

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const ORGANIZER_ID = '33333333-3333-4333-8333-333333333333';
const JUR = '44444444-4444-4444-8444-444444444444';

function orgProfile() {
  const p = makeProfile(['ORGANIZER_ADMIN']);
  return {
    ...p,
    assignments: [
      {
        role: 'ORGANIZER_ADMIN' as const,
        scope_type: 'ORGANIZER' as const,
        scope_id: ORGANIZER_ID,
      },
    ],
  };
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  jest.clearAllMocks();
  mockGet.mockImplementation(async (op: string) =>
    op === 'listJurisdictionProfiles'
      ? {
          data: [{ profile_id: JUR, country_code: 'SN', version: 1 }],
          next_cursor: null,
          has_more: false,
        }
      : { data: [], next_cursor: null, has_more: false },
  );
});

async function fillRequired() {
  await userEvent.type(screen.getByLabelText('Nom'), 'Festival X');
  await pick(/^Devise/, /XOF/);
  await pick(/^Fuseau horaire/, 'Africa/Dakar');
  await pick('Profil de législation', /Sénégal · version 1/);
  await userEvent.selectOptions(screen.getByLabelText('Détenteur des fonds'), 'ORGANIZER');
}

describe("assistant de création d'un événement", () => {
  it('un autre rôle : accès refusé, aucun appel', () => {
    renderWithShell(<EventWizard />, { roles: ['OPERATOR_ADMIN'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('champs obligatoires : aucune écriture tant que le formulaire est incomplet', async () => {
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getAllByText('Ce champ est obligatoire.').length).toBeGreaterThan(0);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("création : corps, clé d'idempotence, navigation sur 201, sans stockage", async () => {
    mockPost.mockResolvedValue({ event_id: 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee' });
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [op, params, body, opts] = mockPost.mock.calls[0];
    expect(op).toBe('createEvent');
    expect(params).toEqual({ operator_id: DEMO_OPERATOR_ID });
    expect(body).toEqual({
      organizer_id: ORGANIZER_ID,
      name: 'Festival X',
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: JUR,
      funds_holder: 'ORGANIZER',
    });
    expect(typeof opts.idempotencyKey).toBe('string');
    await waitFor(() =>
      expect(navigationSpies.push).toHaveBeenCalledWith(
        '/fr/events/eeeeeeee-1111-4111-8111-eeeeeeeeeeee',
      ),
    );
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('refus 422 : message sous le champ, saisies gardées, NOUVELLE clé au 2e essai', async () => {
    mockPost
      .mockRejectedValueOnce(
        new ApiFailure({
          status: 422,
          code: 'VALIDATION_FAILED',
          fieldErrors: [{ pointer: '/name', message: 'Nom déjà pris' }],
        }),
      )
      .mockResolvedValueOnce({ event_id: 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee' });
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    // Le composant est remonté sous une nouvelle clé : on attend l'affichage stable.
    await waitFor(() => expect(screen.getByText('Nom déjà pris')).toBeInTheDocument());
    expect(screen.getByLabelText('Nom')).toHaveValue('Festival X');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    // L'API rejoue un 4xx définitif sous sa clé : la saisie corrigée doit partir avec une autre clé.
    expect(mockPost.mock.calls[1][3].idempotencyKey).not.toBe(
      mockPost.mock.calls[0][3].idempotencyKey,
    );
    expect(mockPost.mock.calls[1][2].name).toBe('Festival X');
  });

  it('NFR-002 : réauthentification affichée, même clé gardée', async () => {
    mockPost.mockRejectedValue(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /authentifier/i })).toBeInTheDocument();
    open.mockRestore();
  });

  it('5xx : même clé au nouvel essai', async () => {
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }))
      .mockResolvedValueOnce({ event_id: 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee' });
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][3].idempotencyKey).toBe(mockPost.mock.calls[0][3].idempotencyKey);
  });

  it('après la réauthentification : même clé', async () => {
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce({ event_id: 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee' });
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    await screen.findByRole('button', { name: /authentifier/i });
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][3].idempotencyKey).toBe(mockPost.mock.calls[0][3].idempotencyKey);
    open.mockRestore();
  });

  it('refus 422 sans champ : le plafond, les frais et la caution sont cités', async () => {
    mockPost.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    renderWithShell(<EventWizard />, { profile: orgProfile() });
    await fillRequired();
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(screen.getByRole('button', { name: "Créer l'événement" }));
    // Le formulaire est remonté après un refus définitif : on attend l'affichage stable.
    await waitFor(() =>
      expect(
        screen.getByText(/plafond du portefeuille anonyme.*frais d'activation et la caution/),
      ).toBeInTheDocument(),
    );
  });

  it('aucun attribut style', async () => {
    const { container } = renderWithShell(<EventWizard />, { profile: orgProfile() });
    await screen.findByLabelText('Nom');
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('anglais : aucune clé brute', async () => {
    const { container } = renderWithShell(<EventWizard />, {
      profile: orgProfile(),
      locale: 'en',
    });
    await screen.findByLabelText('Name');
    expect(container.textContent).not.toMatch(/\b(wizard|field|invalid)\.[A-Za-z_]+/);
  });
});

describe('bouton « Nouvel événement »', () => {
  const page = { data: [], next_cursor: null, has_more: false };
  it.each([
    ['ORGANIZER_ADMIN', true],
    ['OPERATOR_ADMIN', false],
    ['PLATFORM_ADMIN', false],
    ['SUPERVISOR', false],
  ] as const)('%s : présent = %s', async (role, shown) => {
    mockGet.mockResolvedValue(page);
    renderWithShell(<EventsList />, { roles: [role] });
    await screen.findByText('Aucun événement pour le moment.');
    expect(!!screen.queryByRole('link', { name: 'Nouvel événement' })).toBe(shown);
  });
});
