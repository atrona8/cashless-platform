jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});
jest.mock('@/features/contracts/contracts-panel', () => ({
  ContractsPanel: (p: { kind: string; operatorId: string }) => (
    <div data-testid="contracts">{`${p.kind}:${p.operatorId}`}</div>
  ),
}));

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { OperatorDetail } from '@/features/operators/operator-detail';
import { OperatorsList } from '@/features/operators/operators-list';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP = '00000000-0000-4000-8000-0000000000a1';
const NEW = '00000000-0000-4000-8000-0000000000a2';
const PLATFORM = { roles: ['PLATFORM_ADMIN'] } as const;
const operator = (extra: object = {}) => ({
  operator_id: OP,
  legal_name: 'Festival Events SARL',
  country_code: 'SN',
  tax_id: null,
  created_at: '2026-12-01T09:00:00Z',
  ...extra,
});
const organizer = {
  organizer_id: '00000000-0000-4000-8000-0000000000b1',
  operator_id: OP,
  legal_name: 'Association Jazz',
  country_code: 'SN',
  tax_id: null,
  created_at: '2026-12-02T09:00:00Z',
};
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
});

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  const box = screen.getByRole('combobox', { name });
  await userEvent.click(box);
  // La liste n'affiche que les 100 premiers résultats : on filtre en tapant le nom.
  if (!box.hasAttribute('readonly'))
    await userEvent.type(box, option instanceof RegExp ? option.source : option);
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('liste des prestataires', () => {
  it('lignes avec lien vers la fiche, aucun attribut style', async () => {
    get.mockResolvedValue({ data: [operator()], has_more: false });
    const r = renderWithShell(<OperatorsList />, PLATFORM);
    const link = await screen.findByRole('link', { name: 'Festival Events SARL' });
    expect(link).toHaveAttribute('href', `/fr/operators/${OP}`);
    expect(get).toHaveBeenCalledWith('listOperators', expect.objectContaining({ limit: 50 }));
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('un administrateur de prestataire : ni liste ni création', () => {
    renderWithShell(<OperatorsList />, { roles: ['OPERATOR_ADMIN'] });
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Nouveau prestataire' })).not.toBeInTheDocument();
  });
});

describe('création', () => {
  async function openForm() {
    get.mockResolvedValue({ data: [], has_more: false });
    const user = userEvent.setup();
    renderWithShell(<OperatorsList />, PLATFORM);
    await user.click(await screen.findByRole('button', { name: 'Nouveau prestataire' }));
    return user;
  }

  it('pays absent refusé avant l envoi, sous le champ', async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText('Raison sociale'), 'Acme');
    await user.click(screen.getByRole('button', { name: 'Créer le prestataire' }));
    expect(await screen.findByText(/Choisissez un pays/)).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it('pays choisi dans la liste, corps exact, clé stable, 201 : fiche ouverte', async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText('Raison sociale'), '  Acme  ');
    await pick('Pays', /Sénégal/);
    post.mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    const send = screen.getByRole('button', { name: 'Créer le prestataire' });
    await user.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    post.mockResolvedValueOnce(operator({ operator_id: NEW }));
    await user.click(await screen.findByRole('button', { name: 'Créer le prestataire' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post).toHaveBeenNthCalledWith(
      2,
      'createOperator',
      {},
      { legal_name: 'Acme', country_code: 'SN' },
      { idempotencyKey: expect.any(String) },
    );
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    await waitFor(() => expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/operators/${NEW}`));
  });

  it('réauthentification puis reprise avec la même clé', async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText('Raison sociale'), 'Acme');
    await pick('Pays', /Sénégal/);
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(screen.getByRole('button', { name: 'Créer le prestataire' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue(operator({ operator_id: NEW }));
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    await waitFor(() => expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/operators/${NEW}`));
  });

  it('refus de champ par l API : affiché sous le champ concerné', async () => {
    const user = await openForm();
    await user.type(screen.getByLabelText('Raison sociale'), 'Acme');
    await pick('Pays', /Sénégal/);
    post.mockRejectedValue(
      new ApiFailure({
        status: 400,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/country_code', message: 'texte de l API' }],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Créer le prestataire' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('texte de l API')).not.toBeInTheDocument();
    expect(navigationSpies.push).not.toHaveBeenCalled();
  });
});

describe('fiche', () => {
  const reads = (op: string): unknown => {
    if (op === 'getOperator') return operator();
    if (op === 'listOrganizers') return { data: [organizer], has_more: false };
    throw new Error(op);
  };

  it('plateforme : fiche, panneau de contrats, organisateurs en texte', async () => {
    get.mockImplementation((op: string) => Promise.resolve(reads(op)));
    const r = renderWithShell(<OperatorDetail operatorId={OP} />, PLATFORM);
    expect(await screen.findByRole('heading', { name: 'Festival Events SARL' })).toBeVisible();
    expect(screen.getByTestId('contracts')).toHaveTextContent(`platform:${OP}`);
    expect(await screen.findByText('Association Jazz')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Association Jazz' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour aux prestataires' })).toHaveAttribute(
      'href',
      '/fr/operators',
    );
    expect(get).toHaveBeenCalledWith(
      'listOrganizers',
      expect.objectContaining({ operator_id: OP }),
    );
    expect(r.container.querySelector('[style]')).toBeNull();
  });

  it('OPERATOR_ADMIN : sa fiche, retour vers l accueil, pas de liste de prestataires', async () => {
    get.mockImplementation((op: string) => Promise.resolve(reads(op)));
    renderWithShell(<OperatorDetail operatorId={OP} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByRole('heading', { name: 'Festival Events SARL' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Retour aux prestataires' })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('listOperators', expect.anything());
  });

  it('404 : élément introuvable', async () => {
    get.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<OperatorDetail operatorId={OP} />, PLATFORM);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });
});
