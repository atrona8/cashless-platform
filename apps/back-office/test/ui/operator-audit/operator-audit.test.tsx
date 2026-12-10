jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { AuditScreen } from '@/features/audit/audit-screen';
import { OperatorAuditReader } from '@/features/operator-audit/operator-audit-reader';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const OP = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const ACTOR = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const row = (n: number, over: Record<string, unknown> = {}) => ({
  audit_id: String(n),
  occurred_at: '2026-12-04T10:00:00Z',
  actor_id: ACTOR,
  actor_role: 'OPERATOR_ADMIN',
  action: 'DEVICE_SUSPENDED',
  object_type: 'DEVICE',
  object_id: `dev-${n}`,
  before: null,
  after: null,
  approver_id: null,
  origin: 'BACKOFFICE',
  request_id: null,
  ...over,
});
const page = (data: unknown[], more = false) => ({
  data,
  has_more: more,
  next_cursor: more ? 'NEXT' : null,
});
const REASON = 'Demande du support n° 42, vérification';
const crossCalls = () => get.mock.calls.filter((c) => c[0] === 'listOperatorAuditEvents');

function serve(cross: unknown = page([row(1)])): void {
  get.mockImplementation(async (op: string) => {
    if (op === 'listOperators') return page([{ operator_id: OP, legal_name: 'Festivals Sahel' }]);
    if (op === 'listOperatorAuditEvents') return cross;
    return page([]);
  });
}
async function openDialog(): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name: 'Prestataire' }));
  await userEvent.click(await screen.findByRole('option', { name: /Festivals Sahel/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Lire le journal' }));
}

beforeEach(() => jest.resetAllMocks());

describe('COM-06 : lecture du journal d un prestataire par la plateforme', () => {
  it('motif trop court : aucun appel ; motif valide : appel avec l en-tête encodé, jamais dans les paramètres', async () => {
    serve();
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    expect(await screen.findByText(/inscrite dans le journal du prestataire/)).toBeInTheDocument();
    await openDialog();
    await userEvent.type(screen.getByLabelText(/Motif de la lecture/), 'court');
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(await screen.findByText('Le motif doit compter de 10 à 500 caractères.')).toBeVisible();
    expect(crossCalls()).toHaveLength(0);

    await userEvent.clear(screen.getByLabelText(/Motif de la lecture/));
    await userEvent.type(screen.getByLabelText(/Motif de la lecture/), REASON);
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(await screen.findByText('Journal de Festivals Sahel')).toBeInTheDocument();
    expect(crossCalls()).toHaveLength(1);
    const [, params, opts] = crossCalls()[0]!;
    expect(params).toEqual(expect.objectContaining({ operator_id: OP }));
    expect(JSON.stringify(params)).not.toContain('support');
    expect(opts).toEqual({ headers: { 'X-Audit-Reason': encodeURIComponent(REASON) } });
  });

  it('motif trop long une fois encodé : message clair, aucun appel ; à la borne : appel', async () => {
    serve();
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    await openDialog();
    const field = screen.getByLabelText(/Motif de la lecture/);
    // « é » vaut %C3%A9 : 6 caractères encodés ; 251 dépassent les 1 500 du relais bien que sous les 500 saisis.
    await userEvent.click(field);
    await userEvent.paste('é'.repeat(251));
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(await screen.findByText(/trop long une fois encodé/)).toBeVisible();
    expect(crossCalls()).toHaveLength(0);

    await userEvent.clear(field);
    await userEvent.click(field);
    await userEvent.paste('é'.repeat(250));
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(await screen.findByText('Journal de Festivals Sahel')).toBeInTheDocument();
    expect(crossCalls()).toHaveLength(1);
    expect(crossCalls()[0]![2].headers['X-Audit-Reason']).toHaveLength(1500);
  });

  it('page suivante : le même motif repart en en-tête avec le curseur', async () => {
    serve(page([row(1)], true));
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    await openDialog();
    await userEvent.type(screen.getByLabelText(/Motif de la lecture/), REASON);
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    await screen.findByText('Journal de Festivals Sahel');
    serve(page([row(2)]));
    await userEvent.click(screen.getByRole('button', { name: 'Charger la suite' }));
    await waitFor(() => expect(crossCalls()).toHaveLength(2));
    expect(crossCalls()[1]![1]).toEqual(expect.objectContaining({ cursor: 'NEXT' }));
    expect(crossCalls()[1]![2]).toEqual({
      headers: { 'X-Audit-Reason': encodeURIComponent(REASON) },
    });
  });

  it('réauthentification requise : invite, aucune ligne lue', async () => {
    serve();
    get.mockImplementation(async (op: string) => {
      if (op === 'listOperators') return page([{ operator_id: OP, legal_name: 'Festivals Sahel' }]);
      if (op === 'listOperatorAuditEvents')
        throw new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' });
      return page([]);
    });
    jest.spyOn(window, 'open').mockReturnValue(null);
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, {
      roles: ['PLATFORM_ADMIN'],
      operatorId: null,
    });
    await openDialog();
    await userEvent.type(screen.getByLabelText(/Motif de la lecture/), REASON);
    await userEvent.click(screen.getByRole('button', { name: 'Lire' }));
    expect(await screen.findByRole('button', { name: /réauthentifier/i })).toBeInTheDocument();
    expect(screen.queryByText('Journal de Festivals Sahel')).not.toBeInTheDocument();
  });

  it('un administrateur de prestataire ne voit pas la lecture croisée', async () => {
    serve();
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByRole('combobox', { name: 'Action' });
    expect(screen.queryByRole('button', { name: 'Lire le journal' })).not.toBeInTheDocument();
    expect(crossCalls()).toHaveLength(0);
  });

  it('chez le prestataire, la lecture de la plateforme s affiche « Plateforme », sans nom ni rôle', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'listAuditEvents'
        ? page([
            row(9, {
              action: 'AUDIT_READ_BY_PLATFORM',
              actor_id: ACTOR,
              actor_role: 'PLATFORM_ADMIN',
              object_type: 'OPERATOR',
            }),
          ])
        : page([]),
    );
    renderWithShell(<AuditScreen extra={<OperatorAuditReader />} />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('Lecture du journal par la plateforme')).toBeInTheDocument();
    expect(screen.getByText('Plateforme')).toBeInTheDocument();
    expect(screen.queryByText('Administrateur de la plateforme')).not.toBeInTheDocument();
    expect(screen.queryByText('PLATFORM_ADMIN')).not.toBeInTheDocument();
  });
});
