jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { AnomaliesList } from '@/features/anomalies/anomalies-list';
import { renderWithShell } from '../support/render';

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

const base = {
  status: 'OPEN',
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  created_at: '2026-12-04T10:00:00Z',
  amount: 2500,
  currency: 'XOF',
  media_id: null,
  device_id: null,
  transaction_id: null,
};
const cash = {
  ...base,
  anomaly_id: 'c1111111-1111-4111-8111-aaaaaaaaaaaa',
  kind: 'CASH_DIFF',
  classifiable: true,
};
const gap = {
  ...base,
  anomaly_id: 'd2222222-1111-4111-8111-aaaaaaaaaaaa',
  kind: 'SEQ_GAP',
  classifiable: false,
};
const done = {
  ...base,
  anomaly_id: 'e3333333-1111-4111-8111-aaaaaaaaaaaa',
  kind: 'CASH_DIFF',
  status: 'RESOLVED',
  classifiable: true,
  classification: {
    reason: 'Erreur de comptage',
    classified_by: 'ffffffff-1111-4111-8111-aaaaaaaaaaaa',
    classified_at: '2026-12-04T11:00:00Z',
  },
};
const page = (...data: unknown[]) => ({ data, next_cursor: null, has_more: false });

describe('liste des anomalies', () => {
  it('bouton seulement pour classable et non classée ; classée : motif et auteur', async () => {
    mockGet.mockResolvedValue(page(cash, gap, done));
    renderWithShell(<AnomaliesList />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Trou de séquence', { selector: 'td' });
    expect(screen.getAllByRole('button', { name: 'Classer traitée' })).toHaveLength(1);
    expect(screen.getByText('Motif : Erreur de comptage')).toBeInTheDocument();
    expect(screen.getByText('ffffffff')).toBeInTheDocument();
    expect(screen.getByText(/^Par\s*$/)).toBeInTheDocument();
    expect(screen.getAllByText(/2\s500\sF\s?CFA/).length).toBeGreaterThan(0);
  });

  it('« À traiter » (or) seulement si la personne peut classer, sans attribut style', async () => {
    mockGet.mockResolvedValue(page(cash, gap, done));
    const { container } = renderWithShell(<AnomaliesList />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Trou de séquence', { selector: 'td' });
    expect(screen.getAllByText('À traiter')).toHaveLength(1);
    expect(screen.getByText('À traiter').className).toMatch(/goldink/);
    expect(screen.getByText('Ouverte', { selector: 'span' }).className).toMatch(/orange/); // gap : non classable
    expect(screen.getByText('Traitée', { selector: 'span' }).className).toMatch(/green/);
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('sans le rôle : accès refusé, aucun bouton, aucun appel', async () => {
    mockGet.mockResolvedValue(page(cash));
    renderWithShell(<AnomaliesList />, { roles: ['SUPERVISOR'] });
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Classer traitée' })).toBeNull();
  });

  it('liste vide : message', async () => {
    mockGet.mockResolvedValue(page());
    renderWithShell(<AnomaliesList />);
    expect(await screen.findByText('Aucune anomalie pour ces critères.')).toBeInTheDocument();
  });

  it('filtres statut, type et événement transmis', async () => {
    mockGet.mockImplementation(async (op: string) =>
      op === 'getEvent' ? { name: 'Fest', timezone: 'Africa/Dakar' } : page(),
    );
    renderWithShell(<AnomaliesList eventId={base.event_id} />);
    await screen.findByText('Aucune anomalie pour ces critères.');
    await pick('Type', /Écart de caisse/);
    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'OPEN');
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listAnomalies',
        expect.objectContaining({ event_id: base.event_id, kind: 'CASH_DIFF', status: 'OPEN' }),
      ),
    );
  });

  it('en anglais : types traduits, aucune clé brute', async () => {
    mockGet.mockResolvedValue(page(cash, { ...gap, kind: 'FUTURE_KIND' }));
    const { container } = renderWithShell(<AnomaliesList />, { locale: 'en' });
    await screen.findByText('Cash difference', { selector: 'td' });
    expect(screen.getByText('FUTURE_KIND')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(
      /\b(kind|col|status|classify|classifiable)\.[A-Za-z]+/,
    );
  });
});

describe('classement', () => {
  async function open() {
    mockGet.mockResolvedValue(page(cash));
    const shell = renderWithShell(<AnomaliesList />);
    await userEvent.click(await screen.findByRole('button', { name: 'Classer traitée' }));
    return shell;
  }

  it('403 au classement : profil relu (onForbidden, C2)', async () => {
    const { onForbidden } = await open();
    mockPost.mockRejectedValueOnce(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(onForbidden).toHaveBeenCalled());
  });

  it('motif vide : confirmation désactivée', async () => {
    await open();
    const confirm = screen.getByRole('button', { name: 'Confirmer' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Motif/), '   ');
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Motif/), 'ok');
    expect(confirm).toBeEnabled();
    expect(screen.getByText('5 / 500')).toBeInTheDocument();
  });

  it('succès : corps { reason }, clé présente, rechargement', async () => {
    await open();
    mockPost.mockResolvedValue({});
    await userEvent.type(screen.getByLabelText(/Motif/), 'Erreur de comptage');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith(
      'classifyAnomaly',
      { anomaly_id: cash.anomaly_id },
      { reason: 'Erreur de comptage' },
      { idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    );
    expect(await screen.findByText('Anomalie classée traitée.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockGet.mock.calls.filter((c) => c[0] === 'listAnomalies').length).toBeGreaterThan(1);
  });

  it("même clé d'idempotence au nouvel essai après échec réseau", async () => {
    await open();
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }))
      .mockResolvedValueOnce({});
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const k1 = mockPost.mock.calls[0][3].idempotencyKey;
    expect(mockPost.mock.calls[1][3].idempotencyKey).toBe(k1);
  });

  it('une réouverture du dialogue crée une nouvelle clé', async () => {
    await open();
    mockPost.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await userEvent.click(screen.getByRole('button', { name: 'Classer traitée' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][3].idempotencyKey).not.toBe(
      mockPost.mock.calls[0][3].idempotencyKey,
    );
  });

  it("pas de double envoi pendant l'attente", async () => {
    await open();
    let release: () => void = () => undefined;
    mockPost.mockReturnValue(new Promise<void>((r) => (release = r)));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    const confirm = screen.getByRole('button', { name: 'Confirmer' });
    await userEvent.click(confirm);
    await userEvent.click(screen.getByRole('button', { name: 'Envoi…' }));
    expect(mockPost).toHaveBeenCalledTimes(1);
    release();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('authentification ancienne : invite de réauthentification, puis reprise avec la même clé', async () => {
    await open();
    const openWindow = jest.spyOn(window, 'open').mockReturnValue({} as Window);
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce({});
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    expect(openWindow).toHaveBeenCalledWith('/auth/reauth', expect.any(String), expect.any(String));
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'bo-reauth-done' },
        origin: window.location.origin,
      }),
    );
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][3].idempotencyKey).toBe(mockPost.mock.calls[0][3].idempotencyKey);
    expect(await screen.findByText('Anomalie classée traitée.')).toBeInTheDocument();
    openWindow.mockRestore();
  });

  it('409 : « déjà traitée » et rechargement', async () => {
    await open();
    mockPost.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    const before = mockGet.mock.calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByText(/déjà été traitée par une autre personne/)).toBeInTheDocument();
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(before));
  });

  it('422 type non classable : message dédié ; erreur de champ sous le champ', async () => {
    await open();
    mockPost.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        reason: 'ANOMALY_KIND_NOT_CLASSIFIABLE',
      }),
    );
    await userEvent.type(screen.getByLabelText(/Motif/), 'Motif');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(
      await screen.findByText("Ce type d'anomalie ne peut pas être classé depuis le back-office."),
    ).toBeInTheDocument();
    mockPost.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/reason', message: 'Motif trop court' }],
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Motif trop court');
  });
});

describe('libellé des objets', () => {
  it('événement et terminal : identifiant abrégé, identifiant complet en title', async () => {
    const DEVICE = 'dddddddd-1111-4111-8111-aaaaaaaaaaaa';
    mockGet.mockResolvedValue(page({ ...cash, device_id: DEVICE }));
    renderWithShell(<AnomaliesList />, { roles: ['ORGANIZER_ADMIN'] });
    expect((await screen.findAllByTitle(base.event_id))[0]).toHaveTextContent('aaaaaaaa');
    expect(screen.getAllByTitle(DEVICE)[0]).toHaveTextContent('dddddddd');
  });
});
