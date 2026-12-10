jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

jest.mock('@/lib/staff/staff-context', () => {
  const actual = jest.requireActual('@/lib/staff/staff-context');
  return {
    ...actual,
    useStaff: () => {
      const s = actual.useStaff();
      return { ...s, can: (op: string) => !mockDenied.includes(op) && s.can(op) };
    },
  };
});
const mockDenied: string[] = [];

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { IdentityChecksScreen } from '@/features/identity-checks/identity-checks-screen';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '33333333-3333-4333-8333-333333333333';
const KYC = '44444444-4444-4444-8444-444444444444';
const KYC2 = '44444444-4444-4444-8444-555555555555';
const APPROVAL = '99999999-9999-4999-8999-999999999999';
const FULL_NUMBER = 'AB1234567890';

const row = (over: Record<string, unknown> = {}) => ({
  kyc_verification_id: KYC,
  customer_id: '55555555-5555-4555-8555-555555555555',
  wallet_id: null,
  method: 'DESK',
  agent_id: '66666666-6666-4666-8666-666666666666',
  id_type: 'PASSPORT',
  id_country: 'SN',
  id_last4: '7890',
  id_expires_on: '2030-12-31',
  status: 'VERIFIED',
  verified_at: '2026-12-01T10:00:00Z',
  revoked_at: null,
  ...over,
});
const OPERATOR = { roles: ['OPERATOR_ADMIN'] as const };
const ORGANIZER = { roles: ['ORGANIZER_ADMIN'] as const };

beforeEach(() => {
  jest.clearAllMocks();
  mockDenied.length = 0;
  navigationSpies.search = '';
  get.mockImplementation(async (op: string) => {
    if (op === 'listKycVerifications')
      return {
        data: [row(), row({ kyc_verification_id: KYC2, status: 'REVOKED', id_last4: 'ZZ99' })],
        has_more: false,
        next_cursor: null,
      };
    if (op === 'listEvents')
      return {
        data: [{ event_id: EVENT, name: 'Festival Dakar', ledger_id: 'l', currency: 'XOF' }],
        has_more: false,
        next_cursor: null,
      };
    return { data: [], has_more: false };
  });
});

describe('prestataire', () => {
  it("liste ses identifications, 4 derniers caractères seulement, sans filtre d'événement", async () => {
    const { queryClient } = renderWithShell(<IdentityChecksScreen />, OPERATOR);
    expect(await screen.findByText('•••• 7890')).toBeInTheDocument();
    expect(screen.getByText('•••• ZZ99')).toBeInTheDocument();
    expect(screen.getAllByText('Passeport')).toHaveLength(2);
    expect(screen.queryByRole('columnheader', { name: /numéro/i })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain(FULL_NUMBER);
    const call = get.mock.calls.find((c) => c[0] === 'listKycVerifications')!;
    expect(call[1]).not.toHaveProperty('event_id', expect.anything());
    // Aucune donnée de pièce dans le cache des requêtes ni dans l'adresse.
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('7890');
    expect(window.location.href).not.toContain('7890');
  });

  it('filtre par statut', async () => {
    renderWithShell(<IdentityChecksScreen />, OPERATOR);
    await screen.findByText('•••• 7890');
    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'REVOKED');
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        'listKycVerifications',
        expect.objectContaining({ status: 'REVOKED' }),
      ),
    );
  });

  it('révoque avec un motif de 10 caractères au moins : 202, bandeau et lien', async () => {
    renderWithShell(<IdentityChecksScreen />, OPERATOR);
    await screen.findByText('•••• 7890');
    // Seule l'identification vérifiée propose la révocation.
    const buttons = screen.getAllByRole('button', { name: 'Révoquer' });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]!);
    await userEvent.type(screen.getByLabelText(/Motif/), 'court');
    await userEvent.click(screen.getByRole('button', { name: 'Demander la révocation' }));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText(/au moins 10 caractères/)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/Motif/));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Pièce signalée volée');
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await userEvent.click(screen.getByRole('button', { name: 'Demander la révocation' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        'revokeKycVerification',
        { kyc_verification_id: KYC },
        { reason: 'Pièce signalée volée' },
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
    expect(await screen.findByText('Demande créée')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ouvrir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(document.body.textContent).not.toContain('Pièce signalée volée');
  });

  it('après une demande de révocation, la ligne n’offre plus de seconde demande (une seule ouverte, 409 sinon)', async () => {
    renderWithShell(<IdentityChecksScreen />, OPERATOR);
    await screen.findByText('•••• 7890');
    await userEvent.click(screen.getByRole('button', { name: 'Révoquer' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Pièce signalée volée');
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    await userEvent.click(screen.getByRole('button', { name: 'Demander la révocation' }));
    await screen.findByText('Demande créée');
    expect(screen.queryByRole('button', { name: 'Révoquer' })).not.toBeInTheDocument();
    expect(
      screen.getByText(/Révocation demandée, en attente d'une seconde personne/),
    ).toBeVisible();
  });

  it("409 déjà révoquée : le refus de l'API est affiché", async () => {
    renderWithShell(<IdentityChecksScreen />, OPERATOR);
    await screen.findByText('•••• 7890');
    await userEvent.click(screen.getByRole('button', { name: 'Révoquer' }));
    await userEvent.type(screen.getByLabelText(/Motif/), 'Pièce signalée volée');
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.click(screen.getByRole('button', { name: 'Demander la révocation' }));
    expect(
      await screen.findByText("Cet élément a déjà changé d'état. Rechargez la page."),
    ).toBeInTheDocument();
    expect(screen.queryByText('Demande créée')).not.toBeInTheDocument();
  });
});

describe('organisateur', () => {
  it("exige l'événement avant tout appel, puis le passe à l'API", async () => {
    renderWithShell(<IdentityChecksScreen />, ORGANIZER);
    expect(await screen.findByText(/Choisissez un événement pour afficher/)).toBeInTheDocument();
    expect(get.mock.calls.some((c) => c[0] === 'listKycVerifications')).toBe(false);
    const box = screen.getByRole('combobox', { name: 'Événement' });
    await userEvent.click(box);
    await userEvent.type(box, 'Festival');
    await userEvent.click(await screen.findByRole('option', { name: /Festival Dakar/ }));
    await screen.findByText('•••• 7890');
    expect(get).toHaveBeenCalledWith(
      'listKycVerifications',
      expect.objectContaining({ event_id: EVENT }),
    );
  });

  it("reprend l'événement de ?event=", async () => {
    navigationSpies.search = `event=${EVENT}`;
    renderWithShell(<IdentityChecksScreen />, ORGANIZER);
    await screen.findByText('•••• 7890');
    expect(get).toHaveBeenCalledWith(
      'listKycVerifications',
      expect.objectContaining({ event_id: EVENT }),
    );
  });

  it('affiche le refus 404 hors périmètre', async () => {
    navigationSpies.search = `event=${EVENT}`;
    get.mockImplementation(async (op: string) => {
      if (op === 'listKycVerifications') throw new ApiFailure({ status: 404, code: 'NOT_FOUND' });
      return { data: [], has_more: false };
    });
    renderWithShell(<IdentityChecksScreen />, ORGANIZER);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('listKycVerifications', expect.anything()),
    );
    expect(screen.queryByText('•••• 7890')).not.toBeInTheDocument();
  });
});

describe('sans droit', () => {
  it("sans le droit de révoquer : la liste reste lisible, aucun bouton d'écriture", async () => {
    mockDenied.push('revokeKycVerification');
    renderWithShell(<IdentityChecksScreen />, OPERATOR);
    await screen.findByText('•••• 7890');
    expect(screen.queryByRole('button', { name: 'Révoquer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
  });

  it('un rôle sans la lecture voit un refus et aucun appel', () => {
    renderWithShell(<IdentityChecksScreen />, { roles: ['SUPERVISOR'] });
    expect(get.mock.calls.some((c) => c[0] === 'listKycVerifications')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Révoquer' })).not.toBeInTheDocument();
  });
});

describe('langues', () => {
  it('rend les libellés en anglais', async () => {
    renderWithShell(<IdentityChecksScreen />, { ...OPERATOR, locale: 'en' });
    expect(await screen.findByText('Customer identity checks')).toBeInTheDocument();
    expect(screen.getAllByText('Passport')).toHaveLength(2);
  });
});
