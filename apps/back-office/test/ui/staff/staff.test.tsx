jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const USER = '88888888-8888-4888-8888-888888888888';
const ASSIGN = '99999999-9999-4999-8999-999999999999';
const EVENT = '44444444-4444-4444-8444-444444444444';
const person = {
  user_id: USER,
  operator_id: OP,
  issuer: 'https://id.test',
  subject: 'sub-1',
  email: 'awa.ndiaye@festival.test',
  phone: '+221771234567',
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  role_assignments: [
    {
      assignment_id: ASSIGN,
      role: 'CASHIER',
      scope_type: 'EVENT',
      scope_id: EVENT,
      granted_by: null,
      granted_at: '2026-12-02T08:00:00Z',
      revoked_at: null,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  window.open = jest.fn();
  get.mockResolvedValue({ data: [person], has_more: false, next_cursor: null });
});

describe('personnel (ORG-11)', () => {
  it('liste le nom, l’état et les rôles avec portée, sans e-mail ni téléphone', async () => {
    const { container } = renderWithShell(<StaffScreen />, OPERATOR);
    expect(await screen.findByText('Awa Ndiaye')).toBeInTheDocument();
    expect(screen.getByText('Caissier (événement)')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('listUsers', expect.objectContaining({ operator_id: OP }));
    expect(document.body.textContent).not.toContain('awa.ndiaye@festival.test');
    expect(document.body.textContent).not.toContain('+221771234567');
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('retrait d’un rôle : confirmation puis corps exact, liste relue', async () => {
    post.mockResolvedValue({ ...person.role_assignments[0], revoked_at: '2026-12-07T10:00:00Z' });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Retirer : Caissier/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/sera retiré à Awa Ndiaye/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Retirer le rôle' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'revokeRole',
      { operator_id: OP, assignment_id: ASSIGN },
      undefined,
      { idempotencyKey: expect.any(String) },
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('attribution : rôle, portée et identifiant dans le corps exact', async () => {
    post.mockResolvedValue({ ...person.role_assignments[0], assignment_id: 'x' });
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
    await user.selectOptions(screen.getByLabelText('Rôle'), 'SUPERVISOR');
    await user.selectOptions(screen.getByLabelText('Portée'), 'EVENT');
    await user.type(screen.getByLabelText('Identifiant de la portée'), EVENT);
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'grantRole',
      { operator_id: OP, user_id: USER },
      { role: 'SUPERVISOR', scope_type: 'EVENT', scope_id: EVENT },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('attribution : un refus 422 de l’API s’affiche, sans plantage', async () => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: /Attribuer un rôle : Awa/ }));
    await user.selectOptions(screen.getByLabelText('Rôle'), 'OPERATOR_ADMIN');
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(post.mock.calls[0]![2]).toEqual({
      role: 'OPERATOR_ADMIN',
      scope_type: 'OPERATOR',
      scope_id: OP,
    });
  });

  it('rôle sans droit : accès refusé, aucune lecture', () => {
    renderWithShell(<StaffScreen />, { roles: ['CASHIER'] });
    expect(screen.getByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('nouveau membre (ORG-12)', () => {
  it('crée la personne puis attribue un rôle, avec le texte d’aide sur le code d’activation', async () => {
    post.mockResolvedValueOnce({ ...person, role_assignments: [] });
    post.mockResolvedValueOnce(person.role_assignments[0]);
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    expect(screen.getByText(/code d'activation viendra avec la connexion/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Awa Ndiaye');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 'sub-1');
    await user.type(screen.getByLabelText('E-mail'), 'awa.ndiaye@festival.test');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    await screen.findByText(/Personne créée : Awa Ndiaye/);
    expect(post.mock.calls[0]).toEqual([
      'createUser',
      { operator_id: OP },
      {
        issuer: 'https://id.test',
        subject: 'sub-1',
        display_name: 'Awa Ndiaye',
        email: 'awa.ndiaye@festival.test',
      },
      { idempotencyKey: expect.any(String) },
    ]);
    await user.selectOptions(screen.getByLabelText('Rôle'), 'OPERATOR_ADMIN');
    await user.click(screen.getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('grantRole');
    expect(post.mock.calls[1]![1]).toEqual({ operator_id: OP, user_id: USER });
  });

  it('e-mail et téléphone absents : aucun envoi', async () => {
    const user = userEvent.setup();
    renderWithShell(<StaffScreen />, OPERATOR);
    await screen.findByText('Awa Ndiaye');
    await user.click(screen.getByRole('button', { name: 'Nouveau membre' }));
    await user.type(screen.getByLabelText("Nom d'affichage"), 'Moussa');
    await user.type(screen.getByLabelText('Émetteur du jeton (iss)'), 'https://id.test');
    await user.type(screen.getByLabelText('Sujet du jeton (sub)'), 's');
    await user.click(screen.getByRole('button', { name: 'Créer la personne' }));
    expect(await screen.findByText("Renseignez l'e-mail ou le téléphone.")).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });
});
