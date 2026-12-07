jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ConfigHome } from '@/features/config/config-home';
import { ConfigLevel } from '@/features/config/config-level';
import ConfigLevelPage from '@/app/[locale]/(staff)/config/[level]/page';
import ConfigOrganizerPage from '@/app/[locale]/(staff)/config/[level]/[organizerId]/page';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ORG = '33333333-3333-4333-8333-333333333333';
const ORG2 = '44444444-4444-4444-8444-444444444444';

const version = (n: number, settings: Record<string, unknown>) => ({
  config_version_id: `00000000-0000-4000-8000-00000000000${n}`,
  operator_id: DEMO_OPERATOR_ID,
  scope_type: 'OPERATOR',
  scope_id: DEMO_OPERATOR_ID,
  version: n,
  valid_from: '2026-12-01T10:00:00Z',
  settings,
});
const page = (...v: unknown[]) => ({ data: v, has_more: false, next_cursor: null });

beforeEach(() => {
  jest.clearAllMocks();
  window.open = jest.fn();
});

const values = () => screen.getAllByLabelText('Valeur') as HTMLInputElement[];
const publishBtn = () => screen.getByRole('button', { name: 'Publier' });

async function openOperator(settings: Record<string, unknown> = { cap: 100, label: 'x' }, o = {}) {
  get.mockResolvedValue(page(version(3, settings)));
  const r = renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'], ...o });
  await screen.findByText(/Version en vigueur : 3/);
  return r;
}

describe('configuration', () => {
  it('préremplit depuis la première version de la page (première page seulement)', async () => {
    get.mockResolvedValue(page(version(3, { cap: 100, label: 'x' }), version(2, { cap: 1 })));
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/Version en vigueur : 3/)).toBeInTheDocument();
    expect(values().map((v) => v.value)).toEqual(['100', 'x']);
    expect(get).toHaveBeenCalledWith('listOperatorConfigVersions', {
      operator_id: DEMO_OPERATOR_ID,
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(publishBtn()).toBeDisabled();
    expect(screen.getByText(/Rien à publier/)).toBeInTheDocument();
  });

  it('publie le contenu complet, rien d’autre, avec aperçu ; recharge depuis la réponse', async () => {
    await openOperator();
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '150');
    // la seconde ligne (label) est retirée
    await userEvent.click(screen.getAllByRole('button', { name: 'Retirer' })[1]!);
    post.mockResolvedValue(version(4, { cap: 150 }));
    await userEvent.click(publishBtn());
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Modifiés (1)')).toBeInTheDocument();
    expect(within(dialog).getByText('Retirés (1)')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publier' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [op, params, body, opts] = post.mock.calls[0];
    expect(op).toBe('createOperatorConfigVersion');
    expect(params).toEqual({ operator_id: DEMO_OPERATOR_ID });
    expect(body).toEqual({ settings: { cap: 150 } });
    expect(Object.keys(body)).toEqual(['settings']);
    expect(typeof opts.idempotencyKey).toBe('string');
    expect(await screen.findByText('Version 4 publiée.')).toBeInTheDocument();
    expect(screen.getByText(/Version en vigueur : 4/)).toBeInTheDocument();
    expect(publishBtn()).toBeDisabled();
  });

  it('valeur inchangée : un nombre reste un nombre', async () => {
    await openOperator({ cap: 100, label: 'x' });
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter un réglage' }));
    await userEvent.type(screen.getAllByLabelText('Clé')[2]!, 'n');
    await userEvent.type(values()[2]!, 'abc');
    await userEvent.selectOptions(screen.getAllByLabelText('Type')[2]!, 'number');
    expect(screen.getByText('Valeur invalide pour ce type.')).toBeInTheDocument();
    expect(publishBtn()).toBeDisabled();
    await userEvent.clear(values()[2]!);
    await userEvent.type(values()[2]!, '7');
    post.mockResolvedValue(version(4, {}));
    await userEvent.click(publishBtn());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][2]).toEqual({ settings: { cap: 100, label: 'x', n: 7 } });
  });

  it('clé vide et clé en double bloquées', async () => {
    await openOperator();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter un réglage' }));
    expect(screen.getByText('La clé est obligatoire.')).toBeInTheDocument();
    await userEvent.type(screen.getAllByLabelText('Clé')[2]!, 'cap');
    expect(screen.getAllByText('Cette clé existe déjà.')).toHaveLength(2);
    expect(publishBtn()).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('422 avec violations sur deux clés : chaque message sous sa clé ; ligne retirée : bandeau', async () => {
    await openOperator({ a: 1, b: 2, c: 3 });
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '99');
    await userEvent.clear(values()[1]!);
    await userEvent.type(values()[1]!, '88');
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        violations: [
          { field: 'a', rule: 'catalog.range', requested: 99, limit: 50, source: 'catalog' },
          { field: 'b', rule: 'operator.b_cap', requested: 88, limit: 10, source: 'SN v1' },
          { field: 'c', rule: 'catalog.range', requested: 3, limit: 1, source: 'catalog' },
        ],
      }),
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Retirer' })[2]!);
    await userEvent.click(publishBtn());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/catalog\.range\) : demandé 99, limite 50/)).toBeInTheDocument();
    expect(screen.getByText(/operator\.b_cap\) : demandé 88, limite 10/)).toBeInTheDocument();
    // c n'est plus dans la table : bandeau
    expect(screen.getByText(/ne figurent plus dans la table/)).toBeInTheDocument();
    expect(values()[0]).toHaveFocus();
  });

  it('409 : message, rechargement, modifications gardées, clé renouvelée au nouvel essai', async () => {
    await openOperator({ a: 1, b: 2 });
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '5');
    get.mockResolvedValue(page(version(4, { a: 1, b: 20 }), version(3, { a: 1, b: 2 })));
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(publishBtn());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    expect(await screen.findByText(/Une autre version a été publiée/)).toBeInTheDocument();
    await screen.findByText(/Version en vigueur : 4/);
    await waitFor(() => expect(values().map((v) => v.value)).toEqual(['5', '20']));
    post.mockResolvedValue(version(5, { a: 5, b: 20 }));
    await userEvent.click(publishBtn());
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Modifiés (1)')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publier' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][2]).toEqual({ settings: { a: 5, b: 20 } });
    expect(post.mock.calls[1][3].idempotencyKey).not.toBe(post.mock.calls[0][3].idempotencyKey);
  });

  it('409 en anglais', async () => {
    get.mockResolvedValue(page(version(3, { a: 1 })));
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    await screen.findByText(/Current version: 3/);
    await userEvent.clear(screen.getAllByLabelText('Value')[0]!);
    await userEvent.type(screen.getAllByLabelText('Value')[0]!, '2');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }),
    );
    expect(await screen.findByText(/Another version was published/)).toBeInTheDocument();
  });

  it('REAUTH_REQUIRED : reprise avec la même clé et le même contenu', async () => {
    await openOperator({ a: 1 });
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '2');
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(version(4, { a: 2 }));
    await userEvent.click(publishBtn());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    await screen.findByRole('button', { name: 'Se réauthentifier' });
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'bo-reauth-done' },
          origin: window.location.origin,
        }),
      );
    });
    expect(await screen.findByText('Version 4 publiée.')).toBeInTheDocument();
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(post.mock.calls[1][2]).toEqual(post.mock.calls[0][2]);
  });

  it('403 au niveau organisateur : message dédié, rien n’est écrit', async () => {
    get.mockImplementation((op: string) =>
      Promise.resolve(
        op === 'listOrganizers'
          ? page({ organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga' })
          : page({ ...version(1, { a: 1 }), scope_type: 'ORGANIZER' }),
      ),
    );
    renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    await screen.findByText(/Version en vigueur : 1/);
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '2');
    post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(publishBtn());
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Publier' }),
    );
    expect(
      await screen.findByText(/réglage que votre rôle ne peut pas modifier/),
    ).toBeInTheDocument();
    expect(post.mock.calls[0][0]).toBe('createOrganizerConfigVersion');
    expect(post.mock.calls[0][1]).toEqual({ operator_id: DEMO_OPERATOR_ID, organizer_id: ORG });
  });

  it('niveau organisateur : liste des organisateurs, sélection reflétée dans l’URL', async () => {
    get.mockResolvedValue(
      page(
        { organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga A' },
        { organizer_id: ORG2, operator_id: DEMO_OPERATOR_ID, legal_name: 'Orga B' },
      ),
    );
    renderWithShell(<ConfigLevel level="organizer" />, { roles: ['OPERATOR_ADMIN'] });
    const select = await screen.findByLabelText('Organisateur');
    expect(get).toHaveBeenCalledWith('listOrganizers', { operator_id: DEMO_OPERATOR_ID });
    expect(get).toHaveBeenCalledTimes(1); // aucune version lue avant le choix
    await userEvent.selectOptions(select, ORG2);
    expect(navigationSpies.push).toHaveBeenCalledWith(`/fr/config/organizer/${ORG2}`);
  });

  it('organisateur changé : le contenu de l’ancien n’est pas repris chez le nouveau', async () => {
    get.mockImplementation((op: string, p: Record<string, string>) =>
      Promise.resolve(
        op === 'listOrganizers'
          ? page({ organizer_id: ORG, operator_id: DEMO_OPERATOR_ID, legal_name: 'A' })
          : page(version(1, p.organizer_id === ORG ? { fromA: 1 } : { fromB: 2 })),
      ),
    );
    const { rerender } = renderWithShell(<ConfigLevel level="organizer" organizerId={ORG} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    await screen.findByDisplayValue('fromA');
    rerender(<ConfigLevel level="organizer" organizerId={ORG2} />);
    await screen.findByDisplayValue('fromB');
    expect(screen.queryByDisplayValue('fromA')).toBeNull();
  });

  it('rôle en lecture seule : ni Publier, ni ajout, champs inertes', async () => {
    get.mockResolvedValue(page(version(3, { a: 1 })));
    renderWithShell(<ConfigLevel level="operator" />, { roles: ['PLATFORM_ADMIN'] });
    await screen.findByText(/Version en vigueur : 3/);
    expect(screen.queryByRole('button', { name: 'Publier' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ajouter un réglage' })).toBeNull();
    expect(values()[0]).toBeDisabled();
    expect(screen.getByText(/pas le modifier/)).toBeInTheDocument();
  });

  it('aucune version : table vide, première publication', async () => {
    get.mockResolvedValue(page());
    renderWithShell(<ConfigLevel level="platform" />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    expect(await screen.findByText('Aucun réglage.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listPlatformConfigVersions', {});
    expect(screen.getByText(/première version|premier réglage/i)).toBeInTheDocument();
  });

  it('plateforme sans prestataire : pas de niveau prestataire ni organisateur', async () => {
    renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    expect(screen.getByRole('link', { name: 'Plateforme' })).toHaveAttribute(
      'href',
      '/fr/config/platform',
    );
    expect(screen.queryByRole('link', { name: 'Prestataire' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Organisateur' })).toBeNull();
  });

  it('accueil : niveaux selon les droits, lecture seule signalée', async () => {
    renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'] });
    expect(screen.getByRole('link', { name: 'Prestataire' })).toBeInTheDocument();
    expect(screen.getAllByText('Lecture seule').length).toBeGreaterThan(0);
  });

  it('pages : niveau inconnu ou identifiant non UUID : introuvable', async () => {
    await expect(
      ConfigLevelPage({ params: Promise.resolve({ level: 'inconnu' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      ConfigOrganizerPage({ params: Promise.resolve({ level: 'operator', organizerId: ORG }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      ConfigOrganizerPage({ params: Promise.resolve({ level: 'organizer', organizerId: 'x' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('apparence (CSP)', () => {
  it('accueil, table et aperçu des différences : aucun attribut style', async () => {
    const home = renderWithShell(<ConfigHome />, { roles: ['PLATFORM_ADMIN'] });
    expect(home.container.querySelector('[style]')).toBeNull();
    home.unmount();
    await openOperator();
    await userEvent.clear(values()[0]!);
    await userEvent.type(values()[0]!, '150');
    await userEvent.click(publishBtn());
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Avant', { selector: 'th' })).toBeInTheDocument();
    expect(document.body.querySelector('[style]')).toBeNull();
  });
});
