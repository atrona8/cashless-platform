jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OfflinePolicyScreen } from '@/features/offline-policy/offline-policy';
import { OrganizerPolicyPanel } from '@/features/offline-policy/organizer-policy-panel';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '00000000-0000-4000-8000-0000000000e1';
const ORGA = '00000000-0000-4000-8000-0000000000a1';
const APPROVAL = '00000000-0000-4000-8000-0000000000aa';

const view = (level: string, scope: string, policy: object, version: number) => ({
  level,
  scope_id: scope,
  policy,
  version,
  updated_at: version ? '2026-12-01T10:00:00Z' : null,
  updated_by: null,
});
let organizerView: object;

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  organizerView = view('ORGANIZER', ORGA, { offline_enabled: true, max_per_sale: 8000 }, 4);
  get.mockImplementation(async (op: string) => {
    if (op === 'getOrganizerOfflinePolicy') return organizerView;
    if (op === 'getEventOfflinePolicy') return view('EVENT', EVENT, {}, 0);
    if (op === 'getEvent') return { event_id: EVENT, organizer_id: ORGA };
    throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
  });
});

const ORG = { roles: ['ORGANIZER_ADMIN'] } as const;

describe('politique de l’organisateur dans ORG-05', () => {
  it('le bloc est monté au-dessus du niveau de l’événement', async () => {
    renderWithShell(<OfflinePolicyScreen eventId={EVENT} />, ORG);
    const org = await screen.findByText("Politique de l'organisateur");
    const ev = await screen.findByText("Politique de l'événement");
    expect(org.compareDocumentPosition(ev) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(get).toHaveBeenCalledWith('getOrganizerOfflinePolicy', { organizer_id: ORGA });
  });
});

describe('panneau seul', () => {
  const panel = (o: Parameters<typeof renderWithShell>[1] = ORG) =>
    renderWithShell(<OrganizerPolicyPanel organizerId={ORGA} />, o);

  it('modifie avec la version lue', async () => {
    const user = userEvent.setup();
    panel();
    const f = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(f);
    await user.type(f, '6000');
    post.mockResolvedValueOnce(organizerView);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]!.slice(0, 3)).toEqual([
      'setOrganizerOfflinePolicy',
      { organizer_id: ORGA },
      { version: 4, offline_enabled: true, max_per_sale: 6000 },
    ]);
  });

  it('efface : seulement la version', async () => {
    const user = userEvent.setup();
    panel();
    post.mockResolvedValueOnce(view('ORGANIZER', ORGA, {}, 0));
    await user.click(await screen.findByRole('button', { name: 'Effacer le niveau' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toEqual({ version: 4 });
  });

  it('202 : valeur inchangée, jamais présenté comme appliqué', async () => {
    const user = userEvent.setup();
    panel();
    const f = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(f);
    await user.type(f, '1');
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
    expect(screen.queryByText(/Politique enregistrée/)).not.toBeInTheDocument();
    const read = screen.getByText('Valeurs posées à ce niveau').closest('div')!.parentElement!;
    expect(read.textContent).toMatch(/8\D?000/);
    expect(get.mock.calls.filter((c) => c[0] === 'getOrganizerOfflinePolicy')).toHaveLength(1);
  });

  it('409 : invitation à recharger', async () => {
    const user = userEvent.setup();
    panel();
    await screen.findByRole('button', { name: 'Enregistrer' });
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByText(/modifiée entre-temps/)).toBeInTheDocument());
  });

  it('autre rôle (superviseur) : rien ; prestataire : lecture sans bouton', async () => {
    const r = panel({ roles: ['SUPERVISOR'] });
    expect(r.container).toBeEmptyDOMElement();
    r.unmount();
    panel({ roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Valeurs posées à ce niveau');
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
  });
});
