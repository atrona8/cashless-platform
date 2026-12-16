// WP10 / T043 : modifier la fiche d'un organisateur (`updateOrganizer`, OPERATOR_ADMIN).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
jest.mock('@/features/contracts/contracts-panel', () => ({ ContractsPanel: () => null }));
jest.mock('@/features/staff/entity-admins', () => ({ EntityAdmins: () => null }));

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OrganizerDetail } from '@/features/organizers/organizer-detail';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '33333333-3333-4333-8333-333333333333';
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const organizer = (extra: object = {}) => ({
  organizer_id: ORG,
  operator_id: OP,
  legal_name: 'Festival Events SARL',
  country_code: 'SN',
  tax_id: 'TX-1',
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const reauthDone = () =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });

beforeEach(() => {
  jest.resetAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  window.open = jest.fn();
  get.mockImplementation((op: string) =>
    Promise.resolve(op === 'getOrganizer' ? organizer() : { data: [], has_more: false }),
  );
});

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Modifier' }));
  return screen.findByRole('dialog', { name: "Modifier l'organisateur" });
};

describe('écriture', () => {
  it('envoie le seul champ changé, avec une clé d’idempotence, puis relit la fiche', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    const name = screen.getByLabelText('Raison sociale');
    expect(name).toHaveValue('Festival Events SARL');
    await user.clear(name);
    await user.type(name, '  Festival Events SA ');
    post.mockResolvedValue(organizer({ legal_name: 'Festival Events SA' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('updateOrganizer');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, organizer_id: ORG });
    expect(post.mock.calls[0]![2]).toEqual({ legal_name: 'Festival Events SA' });
    expect(post.mock.calls[0]![3].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(get.mock.calls.filter((c) => c[0] === 'getOrganizer').length).toBeGreaterThan(1);
  });

  it('un champ vidé part en null ; rien de changé : aucun appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
    await open(user);
    await user.clear(screen.getByLabelText('Identifiant fiscal (facultatif)'));
    post.mockResolvedValue(organizer({ tax_id: null }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ tax_id: null });
  });

  it('409 : message, fiche relue, saisie gardée dans le dialogue', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    const name = screen.getByLabelText('Raison sociale');
    await user.clear(name);
    await user.type(name, 'Ma saisie');
    const before = get.mock.calls.filter((c) => c[0] === 'getOrganizer').length;
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/La fiche a changé entre-temps/)).toBeVisible();
    expect(screen.getByLabelText('Raison sociale')).toHaveValue('Ma saisie');
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'getOrganizer').length).toBeGreaterThan(before),
    );
  });

  it('422 : refus sous le champ, saisie gardée', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    await user.type(screen.getByLabelText('Raison sociale'), ' bis');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/legal_name', message: 'refus' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
    expect(screen.getByLabelText('Raison sociale')).toHaveValue('Festival Events SARL bis');
  });

  it('réauthentification puis reprise avec la même clé', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    await user.type(screen.getByLabelText('Raison sociale'), ' bis');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue(organizer());
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
  });
});

describe('droits et états', () => {
  it('lecture seule : aucun bouton pour un rôle que le contrat n’autorise pas (ORGANIZER_ADMIN)', async () => {
    renderWithShell(<OrganizerDetail organizerId={ORG} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByRole('heading', { name: 'Festival Events SARL' });
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull();
  });

  it('chargement : message, aucun bouton', () => {
    get.mockReturnValue(new Promise(() => undefined));
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    expect(screen.getByText('Chargement…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull();
  });

  it('erreur : bandeau avec reprise ; 404 : « introuvable » (autre organisateur)', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 500, code: 'INTERNAL' }));
    const first = renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    first.unmount();
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull();
  });

  it('404 à l’écriture : « introuvable » dans le dialogue, saisie gardée', async () => {
    const user = userEvent.setup();
    renderWithShell(<OrganizerDetail organizerId={ORG} />, OPERATOR);
    await open(user);
    await user.type(screen.getByLabelText('Raison sociale'), ' bis');
    post.mockRejectedValueOnce(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByLabelText('Raison sociale')).toHaveValue('Festival Events SARL bis');
  });
});
