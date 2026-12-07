jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OrganizerDetail } from '@/features/organizers/organizer-detail';
import { OrganizersList } from '@/features/organizers/organizers-list';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';
const reauthDone = () =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '33333333-3333-4333-8333-333333333333';
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] } as const;
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const org = (extra: object = {}) => ({
  organizer_id: ORG,
  operator_id: OP,
  legal_name: 'Festival SA',
  country_code: 'SN',
  tax_id: null,
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const page = (data: object[]) => ({ data, has_more: false });

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
});

describe('liste', () => {
  it('lit les organisateurs du prestataire et lie vers la fiche', async () => {
    get.mockResolvedValue(page([org()]));
    renderWithShell(<OrganizersList />, OPERATOR);
    const link = await screen.findByRole('link', { name: 'Festival SA' });
    expect(link).toHaveAttribute('href', `/fr/organizers/${ORG}`);
    expect(get).toHaveBeenCalledWith(
      'listOrganizers',
      expect.objectContaining({ operator_id: OP }),
    );
  });

  it('plateforme : accès refusé, aucune requête', async () => {
    renderWithShell(<OrganizersList />, PLATFORM);
    expect(await screen.findByText(/accès|droit/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('la création n’est pas proposée sans le droit', async () => {
    get.mockResolvedValue(page([org()]));
    renderWithShell(<OrganizersList />, ORGANIZER);
    await screen.findByRole('link', { name: 'Festival SA' });
    expect(screen.queryByRole('button', { name: 'Nouvel organisateur' })).toBeNull();
  });
});

describe('création', () => {
  it('corps exact, nouvelle clé après un refus 422, refus sous le champ, puis fiche', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(<OrganizersList />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Nouvel organisateur' }));
    // Raison sociale requise : aucun appel sans elle.
    await user.click(screen.getByRole('button', { name: "Créer l'organisateur" }));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText(/La raison sociale est requise/)).toBeVisible();
    await user.type(screen.getByLabelText('Raison sociale'), '  Festival SA ');
    await user.type(screen.getByLabelText(/Pays/), 'SN');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/country_code', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: "Créer l'organisateur" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
    post.mockResolvedValue(org());
    await user.click(screen.getByRole('button', { name: "Créer l'organisateur" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]![0]).toBe('createOrganizer');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP });
    expect(post.mock.calls[0]![2]).toEqual({ legal_name: 'Festival SA', country_code: 'SN' });
    // OP-N267 : un 422 est enregistré et rejoué par l'API sous sa clé ; le renvoi part sous une nouvelle clé.
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
    await waitFor(() => expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/organizers/${ORG}`));
  });

  it('réauthentification puis reprise avec la même clé', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(<OrganizersList />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Nouvel organisateur' }));
    await user.type(screen.getByLabelText('Raison sociale'), 'Festival SA');
    await user.type(screen.getByLabelText(/Pays/), 'SN');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(screen.getByRole('button', { name: "Créer l'organisateur" }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue(org());
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    await waitFor(() => expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/organizers/${ORG}`));
  });

  it('pays mal formé : refus local, aucun appel', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(<OrganizersList />, OPERATOR);
    await user.click(await screen.findByRole('button', { name: 'Nouvel organisateur' }));
    await user.type(screen.getByLabelText('Raison sociale'), 'X');
    await user.type(screen.getByLabelText(/Pays/), 'sn');
    await user.click(screen.getByRole('button', { name: "Créer l'organisateur" }));
    expect(await screen.findByText(/Deux lettres majuscules/)).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('fiche', () => {
  it('affiche l’organisateur et le panneau de contrat de l’organisateur', async () => {
    get.mockImplementation(async (op: string) => (op === 'getOrganizer' ? org() : page([])));
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    expect(await screen.findByRole('heading', { name: 'Festival SA' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getOrganizer', { operator_id: OP, organizer_id: ORG });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        'listOrganizerContracts',
        expect.objectContaining({ operator_id: OP, organizer_id: ORG }),
      ),
    );
  });

  it('plateforme : accès refusé, aucune requête', async () => {
    renderWithShell(<OrganizerDetail organizerId={ORG} />, PLATFORM);
    expect(await screen.findByText(/accès|droit/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('apparence', () => {
  it('aucun attribut style', async () => {
    get.mockResolvedValue(page([org()]));
    const { container } = renderWithShell(<OrganizersList />, OPERATOR);
    await screen.findByRole('link', { name: 'Festival SA' });
    expect(container.querySelector('[style]')).toBeNull();
  });
});
