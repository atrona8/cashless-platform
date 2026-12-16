jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OperatorCeilingPanel } from '@/features/offline-policy/operator-ceiling-panel';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const APPROVAL = '00000000-0000-4000-8000-0000000000aa';

const view = (policy: object, version: number) => ({
  level: 'OPERATOR_CEILING',
  scope_id: DEMO_OPERATOR_ID,
  policy,
  version,
  updated_at: version ? '2026-12-01T10:00:00Z' : null,
  updated_by: null,
});
let current: object;

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  current = view({ offline_enabled: true, max_per_sale: 10000 }, 2);
  get.mockImplementation(async (op: string) => {
    if (op === 'getOfflineCeiling') return current;
    throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
  });
});

const render = (roles: Parameters<typeof renderWithShell>[1] = { roles: ['OPERATOR_ADMIN'] }) =>
  renderWithShell(<OperatorCeilingPanel />, roles);

describe('plafond du prestataire', () => {
  it('lit le niveau du prestataire de la session, sans propriété', async () => {
    render();
    expect(await screen.findByText('Plafond hors ligne du prestataire')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getOfflineCeiling', { operator_id: DEMO_OPERATOR_ID });
    expect(screen.getByText(/Version\s+2/)).toBeInTheDocument();
  });

  it('modifie : corps avec la version, clé d’idempotence', async () => {
    const user = userEvent.setup();
    render();
    const f = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(f);
    await user.type(f, '5000');
    post.mockResolvedValueOnce(view({ offline_enabled: true, max_per_sale: 5000 }, 3));
    current = view({ offline_enabled: true, max_per_sale: 5000 }, 3);
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'setOfflineCeiling',
      { operator_id: DEMO_OPERATOR_ID },
      { version: 2, offline_enabled: true, max_per_sale: 5000 },
      expect.objectContaining({ idempotencyKey: expect.any(String) }),
    );
    expect(await screen.findByText(/Politique enregistrée/)).toBeInTheDocument();
  });

  it('efface : corps avec seulement la version', async () => {
    const user = userEvent.setup();
    render();
    post.mockResolvedValueOnce(view({}, 0));
    await user.click(await screen.findByRole('button', { name: 'Effacer le niveau' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('setOfflineCeiling');
    expect(post.mock.calls[0]![2]).toEqual({ version: 2 });
  });

  it('202 : demande envoyée, valeur affichée inchangée, rien présenté comme appliqué', async () => {
    const user = userEvent.setup();
    render();
    const f = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(f);
    await user.type(f, '777');
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL });
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/Demande créée/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir la demande' })).toHaveAttribute(
      'href',
      expect.stringContaining(APPROVAL),
    );
    expect(screen.queryByText(/Politique enregistrée/)).not.toBeInTheDocument();
    const read = screen.getByText('Valeurs posées à ce niveau').closest('div')!.parentElement!;
    expect(read.textContent).toMatch(/10\D?000/);
    expect(read.textContent).not.toMatch(/777/);
    expect(get.mock.calls.filter((c) => c[0] === 'getOfflineCeiling')).toHaveLength(1);
  });

  it('409 : message, bouton de rechargement, saisie gardée', async () => {
    const user = userEvent.setup();
    render();
    const f = await screen.findByLabelText(/Plafond par vente/);
    await user.clear(f);
    await user.type(f, '777');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.getByText(/modifiée entre-temps/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Plafond par vente/)).toHaveValue('777');
  });

  it('la recharge en espèces hors ligne n’est pas proposée', async () => {
    render();
    await screen.findByLabelText(/Plafond par vente/);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByText(/Jamais autorisée/, { selector: 'p' })).toBeInTheDocument();
  });

  it('autre rôle : aucune lecture ; lecture seule : aucun bouton', async () => {
    const r = render({ roles: ['SUPERVISOR'] });
    expect(r.container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
    r.unmount();
    render({ roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Valeurs posées à ce niveau');
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Effacer le niveau' })).not.toBeInTheDocument();
  });

  it('textes en anglais', async () => {
    render({ roles: ['OPERATOR_ADMIN'], locale: 'en' });
    expect(await screen.findByText('Operator offline ceiling')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear this level' })).toBeInTheDocument();
  });
});
