jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ContractsPanel } from '@/features/contracts/contracts-panel';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OP = '11111111-1111-4111-8111-111111111111';
const ORG = '33333333-3333-4333-8333-333333333333';
const C1 = '00000000-0000-4000-8000-0000000000c1';
const C2 = '00000000-0000-4000-8000-0000000000c2';
const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
const PLATFORM = { roles: ['PLATFORM_ADMIN'] } as const;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;

const platformV = (id: string, version: number, mode: string) => ({
  contract_id: id,
  operator_id: OP,
  kind: 'PLATFORM_OPERATOR',
  counterparty_id: '44444444-4444-4444-8444-444444444444',
  version,
  valid_from: '2026-12-01T00:00:00Z',
  platform_fee_mode: mode,
  operator_fee_basis: 'GROSS',
  chargeback_bearer: 'OPERATOR',
});
const organizerV = (id: string, version: number, extra: object = {}) => ({
  contract_id: id,
  operator_id: OP,
  kind: 'OPERATOR_ORGANIZER',
  counterparty_id: ORG,
  version,
  valid_from: '2026-11-01T00:00:00Z',
  offline_loss_bearer: 'OPERATOR',
  cash_diff_bearer: 'ORGANIZER',
  breakage_organizer_bps: 1250,
  operator_fee_basis: 'NET_OF_REFUNDS',
  chargeback_bearer: 'OPERATOR',
  ...extra,
});
const page = (data: object[]) => ({ data, has_more: false });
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
  window.open = jest.fn();
});

const setDate = (value = '2027-01-15T09:00') =>
  fireEvent.change(screen.getByLabelText(/Date d'effet/), { target: { value } });

describe('versions', () => {
  it('plateforme : liste des versions, filtrée par prestataire', async () => {
    get.mockResolvedValue(page([platformV(C2, 2, 'INVOICED'), platformV(C1, 1, 'IN_POOL')]));
    renderWithShell(<ContractsPanel kind="platform" operatorId={OP} />, PLATFORM);
    expect(await screen.findByText('Facturée')).toBeInTheDocument();
    expect(screen.getByText('Prélevée dans la cagnotte')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listPlatformContracts',
      expect.objectContaining({ operator_id: OP }),
    );
  });

  it('organisateur : pourcentage avec la valeur brute', async () => {
    get.mockResolvedValue(page([organizerV(C1, 1)]));
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    expect(await screen.findByText('12.5 % (1250 pb)')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listOrganizerContracts',
      expect.objectContaining({ operator_id: OP, organizer_id: ORG }),
    );
  });
});

describe('premier contrat', () => {
  it('état vide, création : corps exact, clé stable au second envoi, liste invalidée', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(<ContractsPanel kind="platform" operatorId={OP} />, PLATFORM);
    expect(await screen.findByText('Aucun contrat')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Créer le contrat' }));
    // La date d'effet est obligatoire : aucun appel sans elle.
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Créer le contrat' }),
    );
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText("La date d'effet est obligatoire.")).toBeVisible();
    setDate();
    await user.selectOptions(
      screen.getByLabelText('Mode de redevance de la plateforme'),
      'INVOICED',
    );
    post.mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Créer le contrat' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    post.mockResolvedValue(platformV(C1, 1, 'INVOICED'));
    get.mockResolvedValue(page([platformV(C1, 1, 'INVOICED')]));
    await user.click(within(dialog).getByRole('button', { name: 'Créer le contrat' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]![0]).toBe('createPlatformContract');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP });
    expect(post.mock.calls[0]![2]).toEqual({
      valid_from: new Date('2027-01-15T09:00').toISOString(),
      platform_fee_mode: 'INVOICED',
    });
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText('Contrat créé.')).toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('organisateur : énumérés en listes fermées, corps complet', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    await user.click(await screen.findByRole('button', { name: 'Créer le contrat' }));
    const dialog = screen.getByRole('dialog');
    for (const label of [
      'Pertes hors ligne à la charge de',
      'Écarts de caisse à la charge de',
      'Base des frais du prestataire',
      'Rétrofacturations à la charge de',
    ]) {
      expect(within(dialog).getByLabelText(label).tagName).toBe('SELECT');
    }
    expect(within(dialog).queryByLabelText('Mode de redevance de la plateforme')).toBeNull();
    setDate();
    await user.selectOptions(
      within(dialog).getByLabelText('Pertes hors ligne à la charge de'),
      'OPERATOR',
    );
    fireEvent.change(within(dialog).getByLabelText(/Part des soldes/), {
      target: { value: '300' },
    });
    post.mockResolvedValue(organizerV(C1, 1));
    await user.click(within(dialog).getByRole('button', { name: 'Créer le contrat' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('createOrganizerContract');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, organizer_id: ORG });
    expect(post.mock.calls[0]![2]).toEqual({
      valid_from: new Date('2027-01-15T09:00').toISOString(),
      offline_loss_bearer: 'OPERATOR',
      cash_diff_bearer: 'ORGANIZER',
      breakage_organizer_bps: 300,
      operator_fee_basis: 'GROSS',
      chargeback_bearer: 'ORGANIZER',
    });
  });

  it('points de base hors bornes : aucun appel', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([]));
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    await user.click(await screen.findByRole('button', { name: 'Créer le contrat' }));
    const dialog = screen.getByRole('dialog');
    setDate();
    fireEvent.change(within(dialog).getByLabelText(/Part des soldes/), {
      target: { value: '10001' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Créer le contrat' }));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText('Entrez un entier entre 0 et 10000.')).toBeVisible();
  });
});

describe('nouvelle version', () => {
  async function openVersion() {
    const user = userEvent.setup();
    get.mockResolvedValue(page([platformV(C2, 2, 'INVOICED'), platformV(C1, 1, 'IN_POOL')]));
    renderWithShell(<ContractsPanel kind="platform" operatorId={OP} />, PLATFORM);
    await screen.findByText('Facturée');
    await user.click(screen.getByRole('button', { name: 'Nouvelle version' }));
    return user;
  }

  it('préremplie, 202 : bandeau et lien, liste inchangée', async () => {
    const user = await openVersion();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Mode de redevance de la plateforme')).toHaveValue(
      'INVOICED',
    );
    // Sans date d'effet : aucun appel.
    await user.click(within(dialog).getByRole('button', { name: 'Envoyer la demande de version' }));
    expect(post).not.toHaveBeenCalled();
    setDate();
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.click(within(dialog).getByRole('button', { name: 'Envoyer la demande de version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'createPlatformContractVersion',
      { operator_id: OP, contract_id: C2 },
      { valid_from: new Date('2027-01-15T09:00').toISOString(), platform_fee_mode: 'INVOICED' },
      { idempotencyKey: expect.any(String) },
    );
    const link = await screen.findByRole('link', { name: 'Voir la demande' });
    expect(link).toHaveAttribute('href', `/fr/approvals/${APPROVAL}`);
    const banner = screen.getByText(/Demande créée, en attente d'une seconde personne/);
    expect(banner.closest('[role="status"]')?.className).toMatch(/gold/);
    // Aucune version 3 affichée comme faite.
    expect(screen.queryByText('Contrat créé.')).not.toBeInTheDocument();
    expect(screen.queryByText('3')).not.toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it("refus de l'API sous le champ de la date", async () => {
    const user = await openVersion();
    setDate('2020-01-01T00:00');
    post.mockRejectedValue(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [
          { pointer: '/valid_from', message: 'Date antérieure à la version en vigueur.' },
        ],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Envoyer la demande de version' }));
    const msg = await screen.findByText('Date antérieure à la version en vigueur.');
    expect(msg).toHaveAttribute('role', 'alert');
    expect(screen.getByLabelText(/Date d'effet/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('réauthentification puis reprise avec la même clé', async () => {
    const user = await openVersion();
    setDate();
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(screen.getByRole('button', { name: 'Envoyer la demande de version' }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByRole('link', { name: 'Voir la demande' })).toBeInTheDocument();
  });

  it('organisateur : version préremplie depuis la plus récente', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([organizerV(C2, 2)]));
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    await user.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Part des soldes/)).toHaveValue(1250);
    expect(within(dialog).getByLabelText('Base des frais du prestataire')).toHaveValue(
      'NET_OF_REFUNDS',
    );
    setDate();
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    await user.click(within(dialog).getByRole('button', { name: 'Envoyer la demande de version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![0]).toBe('createOrganizerContractVersion');
    expect(post.mock.calls[0]![1]).toEqual({ operator_id: OP, contract_id: C2 });
    expect(post.mock.calls[0]![2]).toMatchObject({
      breakage_organizer_bps: 1250,
      operator_fee_basis: 'NET_OF_REFUNDS',
    });
  });
});

describe('droits et apparence', () => {
  it('actions absentes sans le droit', async () => {
    get.mockResolvedValue(page([]));
    const a = renderWithShell(<ContractsPanel kind="platform" operatorId={OP} />, OPERATOR);
    await screen.findByText('Aucun contrat');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    a.unmount();
    get.mockResolvedValue(page([platformV(C1, 1, 'IN_POOL')]));
    renderWithShell(<ContractsPanel kind="platform" operatorId={OP} />, OPERATOR);
    await screen.findByText('Prélevée dans la cagnotte');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('aucun attribut style, ni dans la liste ni dans le formulaire', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(page([platformV(C1, 1, 'IN_POOL')]));
    const { container } = renderWithShell(
      <ContractsPanel kind="platform" operatorId={OP} />,
      PLATFORM,
    );
    await user.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
    expect(container.querySelector('[style]')).toBeNull();
    expect(document.body.querySelector('[style]')).toBeNull();
  });

  it('sources sans attribut style', () => {
    const dir = path.resolve(__dirname, '../../../src/features/contracts');
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
      expect(fs.readFileSync(path.join(dir, f), 'utf8')).not.toMatch(/\bstyle=/);
    }
  });
});

// WP16 (ADR-413) : délai de versement du contrat de l'organisateur.
describe('délai de versement', () => {
  it('liste : délai et type de jours, ou défaut du pays', async () => {
    get.mockResolvedValue(
      page([
        organizerV(C2, 2, { payout_delay: 5, payout_day_type: 'CALENDAR' }),
        organizerV(C1, 1),
      ]),
    );
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    expect(await screen.findByText('5 jours calendaires')).toBeInTheDocument();
    expect(screen.getByText('Défaut du pays')).toBeInTheDocument();
  });

  it.each([
    [1, 'BUSINESS', '1 jour ouvré'],
    [1, 'CALENDAR', '1 jour calendaire'],
    [1, undefined, '1 jour'],
    [0, 'CALENDAR', '0 jour calendaire'],
    [2, 'BUSINESS', '2 jours ouvrés'],
  ])('accord : %s %s', async (payout_delay, payout_day_type, text) => {
    get.mockResolvedValue(page([organizerV(C1, 1, { payout_delay, payout_day_type })]));
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('nouvelle version : prérempli, bornes affichées, envoyé', async () => {
    get.mockResolvedValue(page([organizerV(C1, 1, { payout_delay: 5 })]));
    post.mockResolvedValue({ approval_request_id: APPROVAL });
    renderWithShell(
      <ContractsPanel kind="organizer" operatorId={OP} organizerId={ORG} />,
      OPERATOR,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle version' }));
    setDate();
    expect(screen.getByText(/maximum du profil de législation/)).toBeInTheDocument();
    const delay = screen.getByLabelText('Délai de versement (jours)');
    expect(delay).toHaveValue(5);
    await userEvent.clear(delay);
    await userEvent.type(delay, '8');
    await userEvent.selectOptions(screen.getByLabelText('Type de jours du délai'), 'BUSINESS');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande de version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]![2]).toMatchObject({ payout_delay: 8, payout_day_type: 'BUSINESS' });
  });
});
