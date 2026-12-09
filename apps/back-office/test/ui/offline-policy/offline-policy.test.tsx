jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OfflinePolicyScreen } from '@/features/offline-policy/offline-policy';
import { LevelPanel } from '@/features/offline-policy/level-panel';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '00000000-0000-4000-8000-0000000000e1';
const OTHER_EVENT = '00000000-0000-4000-8000-0000000000e2';
const DEV = '00000000-0000-4000-8000-0000000000d1';
const DEV_OTHER = '00000000-0000-4000-8000-0000000000d2';
const ORG = { roles: ['ORGANIZER_ADMIN'] } as const;

const level = (policy: object, version: number, extra: object = {}) => ({
  level: 'EVENT',
  scope_id: EVENT,
  policy,
  version,
  updated_at: version ? '2026-12-01T10:00:00Z' : null,
  updated_by: null,
  ...extra,
});
const risk = {
  event_id: EVENT,
  currency: 'XOF',
  max_total_risk: 500000,
  offline_devices: 2,
  devices: [],
  computed_at: '2026-12-01T10:00:00Z',
};
const device = (id: string, serial: string, eventId: string) => ({
  device_id: id,
  serial,
  event_id: eventId,
});

let eventView: object;
let deviceView: object;

function routes(): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'getEventOfflinePolicy') return eventView;
    if (op === 'getDeviceOfflinePolicy') return deviceView;
    if (op === 'listDevices')
      return {
        data: [device(DEV, 'SN-001', EVENT), device(DEV_OTHER, 'SN-OTHER', OTHER_EVENT)],
        has_more: false,
      };
    throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
  });
}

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
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  eventView = level({ offline_enabled: true, max_per_sale: 10000 }, 3, { risk });
  deviceView = level({}, 0, {
    level: 'DEVICE',
    scope_id: DEV,
    effective: {
      offline_enabled: true,
      max_per_sale: 10000,
      max_per_media_per_device: 20000,
      max_total_per_device: 100000,
      max_snapshot_age_seconds: 3600,
      cash_topup_offline: false,
      capped: false,
    },
  });
  routes();
});

const render = (opts: Parameters<typeof renderWithShell>[1] = ORG) =>
  renderWithShell(<OfflinePolicyScreen eventId={EVENT} />, opts);

describe('lecture', () => {
  it('affiche les valeurs de l’API et l’exposition maximale', async () => {
    render();
    expect(await screen.findByText("Politique de l'événement")).toBeInTheDocument();
    expect(screen.getByText(/Version\s+3/)).toBeInTheDocument();
    expect(await screen.findByText('Exposition maximale hors ligne')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getEventOfflinePolicy', { event_id: EVENT });
  });

  it('autre rôle : accès refusé, aucune lecture', () => {
    render({ roles: ['OPERATOR_ADMIN'] });
    expect(screen.queryByText("Politique de l'événement")).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('getEventOfflinePolicy', expect.anything());
  });

  it('lecture seule quand l’écriture n’est pas permise (aucun formulaire)', async () => {
    renderWithShell(<LevelPanel kind="event" id={EVENT} canWrite={false} />, ORG);
    await screen.findByText('Valeurs posées à ce niveau');
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
  });

  it('le style inline est absent', async () => {
    const r = render();
    await screen.findByText('Exposition maximale hors ligne');
    expect(r.container.querySelector('[style]')).toBeNull();
  });
});

describe('écriture de l’événement', () => {
  it('modifie puis relit : la valeur affichée est celle relue, pas la saisie', async () => {
    const user = userEvent.setup();
    render();
    const field = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(field);
    await user.type(field, '99999');
    // L'API relue rend une valeur différente de la saisie (bornée côté serveur).
    post.mockResolvedValueOnce(level({ offline_enabled: true, max_per_sale: 5000 }, 4, { risk }));
    eventView = level({ offline_enabled: true, max_per_sale: 5000 }, 4, { risk });
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Politique enregistrée/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      'setEventOfflinePolicy',
      { event_id: EVENT },
      expect.objectContaining({ version: 3, max_per_sale: 99999 }),
      expect.objectContaining({ idempotencyKey: expect.any(String) }),
    );
    // Relecture : GET refait ; la lecture montre 5000, jamais 99999 hors du champ.
    await waitFor(() =>
      expect(
        get.mock.calls.filter((c) => c[0] === 'getEventOfflinePolicy').length,
      ).toBeGreaterThanOrEqual(2),
    );
    const readCard = screen.getByText('Valeurs posées à ce niveau').closest('div')!.parentElement!;
    expect(readCard.textContent).toMatch(/5\D000/);
    expect(readCard.textContent).not.toMatch(/99\D?999/);
  });

  it('REAUTH_REQUIRED : reprise avec la même clé (NFR-002)', async () => {
    const user = userEvent.setup();
    jest.spyOn(window, 'open').mockReturnValue(null);
    render();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce(level({ offline_enabled: true }, 4, { risk }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it('422 : message sous le champ, saisie conservée', async () => {
    const user = userEvent.setup();
    render();
    const field = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(field);
    await user.type(field, '777');
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/max_per_sale', message: 'trop haut' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/refusée/));
    expect(screen.getByLabelText(/Plafond par vente/)).toHaveValue('777');
  });

  it('409 : invitation à recharger', async () => {
    const user = userEvent.setup();
    render();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByText(/modifiée entre-temps/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeInTheDocument();
  });

  it('202 : bandeau, rien présenté comme appliqué', async () => {
    const user = userEvent.setup();
    render();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockResolvedValueOnce({ approval_request_id: '00000000-0000-4000-8000-0000000000aa' });
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
    expect(screen.queryByText(/Politique enregistrée/)).not.toBeInTheDocument();
  });
});

/** Choisit le terminal dans la liste de choix : ouvre la liste puis clique l'option. */
async function pickDevice(): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name: 'Terminal' }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(DEV.slice(0, 8)) }));
}

describe('terminal', () => {
  it('ne propose que les terminaux de l’événement ; hérite quand rien n’est posé', async () => {
    render();
    await screen.findByRole('combobox', { name: 'Terminal' });
    expect(screen.queryByText(/SN-OTHER/)).not.toBeInTheDocument();
    await pickDevice();
    expect(await screen.findByText("Hérite de l'événement")).toBeInTheDocument();
    expect(screen.getByText('Politique effective du terminal')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getDeviceOfflinePolicy', { device_id: DEV });
  });

  it('surcharge quand le niveau pose une valeur ; écriture avec réauthentification', async () => {
    const user = userEvent.setup();
    jest.spyOn(window, 'open').mockReturnValue(null);
    deviceView = level({ max_per_sale: 2000 }, 2, { level: 'DEVICE', scope_id: DEV });
    render();
    await pickDevice();
    expect(await screen.findByText("Surcharge l'événement")).toBeInTheDocument();
    const buttons = await screen.findAllByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce(deviceView);
    await user.click(buttons[buttons.length - 1]!);
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('setDeviceOfflinePolicy');
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
  });
});

describe('clé d’idempotence', () => {
  const refuse422 = () =>
    new ApiFailure({
      status: 422,
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ pointer: '/max_per_sale', message: 'trop haut' }],
    });

  it('nouvelle clé après un 422 corrigé, saisie et message conservés avant le renvoi', async () => {
    const user = userEvent.setup();
    render();
    const field = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(field);
    await user.type(field, '777');
    post.mockRejectedValueOnce(refuse422());
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/refusée/));
    expect(screen.getByLabelText(/Plafond par vente/)).toHaveValue('777');
    await user.clear(screen.getByLabelText(/Plafond par vente/));
    await user.type(screen.getByLabelText(/Plafond par vente/), '500');
    post.mockResolvedValueOnce(level({ offline_enabled: true, max_per_sale: 500 }, 4, { risk }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(post.mock.calls[1]![2].max_per_sale).toBe(500);
  });

  it('409 : le renvoi suivant utilise une nouvelle clé', async () => {
    const user = userEvent.setup();
    render();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByText(/modifiée entre-temps/)).toBeInTheDocument());
    post.mockResolvedValueOnce(level({ offline_enabled: true }, 4, { risk }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it('5xx et erreur réseau : même clé au renvoi', async () => {
    const user = userEvent.setup();
    render();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    post.mockResolvedValueOnce(level({ offline_enabled: true }, 4, { risk }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    const keys = post.mock.calls.map((c) => c[3].idempotencyKey);
    expect(new Set(keys).size).toBe(1);
  });
});

describe('corps du PUT', () => {
  const ALLOWED = [
    'version',
    'offline_enabled',
    'max_per_sale',
    'max_per_media_per_device',
    'max_total_per_device',
    'max_snapshot_age_seconds',
  ];

  it('événement : aucune clé hors contrat', async () => {
    const user = userEvent.setup();
    render();
    const f = await screen.findByLabelText(/Âge maximal/);
    await user.type(f, '3600');
    post.mockResolvedValueOnce(eventView);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0]![2];
    expect(Object.keys(body).every((k) => ALLOWED.includes(k))).toBe(true);
    expect(body).toEqual({
      version: 3,
      offline_enabled: true,
      max_per_sale: 10000,
      max_snapshot_age_seconds: 3600,
    });
  });

  it('terminal : corps exact, sans version pour un niveau jamais posé', async () => {
    const user = userEvent.setup();
    render();
    await pickDevice();
    await screen.findByText("Hérite de l'événement");
    const fields = await screen.findAllByLabelText(/Plafond total par terminal/);
    await user.type(fields[fields.length - 1]!, '40000');
    post.mockResolvedValueOnce(deviceView);
    const buttons = screen.getAllByRole('button', { name: 'Enregistrer' });
    await user.click(buttons[buttons.length - 1]!);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('setDeviceOfflinePolicy');
    expect(post.mock.calls[0]![1]).toEqual({ device_id: DEV });
    expect(post.mock.calls[0]![2]).toEqual({ max_total_per_device: 40000 });
  });
});

describe('anglais', () => {
  it('textes en anglais', async () => {
    render({ roles: ['ORGANIZER_ADMIN'], locale: 'en' });
    expect(await screen.findByText('Event policy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });
});
