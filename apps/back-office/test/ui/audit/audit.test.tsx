jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { AuditScreen } from '@/features/audit/audit-screen';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

const ACTOR = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';

const row = (n: number, over: Record<string, unknown> = {}) => ({
  audit_id: String(n),
  occurred_at: '2026-12-04T10:00:00Z',
  actor_id: ACTOR,
  actor_role: 'OPERATOR_ADMIN',
  action: 'DEVICE_SUSPENDED',
  object_type: 'DEVICE',
  object_id: `dev-${n}`,
  before: { status: 'ACTIVE' },
  after: { status: '<b>SUSPENDED</b>' },
  approver_id: null,
  origin: 'BACKOFFICE',
  request_id: 'rrrrrrrr-1111-4111-8111-aaaaaaaaaaaa',
  ...over,
});
const page = (data: unknown[], hasMore = false) => ({
  data,
  next_cursor: hasMore ? 'NEXT' : null,
  has_more: hasMore,
});

describe('journal d’audit', () => {
  it('filtres transmis à l’API ; effacement', async () => {
    mockGet.mockResolvedValue(page([row(1)]));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('DEVICE_SUSPENDED');
    await userEvent.type(screen.getByLabelText('Acteur (identifiant)'), ACTOR);
    await userEvent.type(screen.getByLabelText('Action'), 'DEVICE_SUSPENDED');
    await userEvent.type(screen.getByLabelText("Type d'objet"), 'DEVICE');
    await userEvent.type(screen.getByLabelText("Identifiant d'objet"), 'dev-1');
    await userEvent.type(screen.getByLabelText('Du'), '2026-12-01');
    await userEvent.type(screen.getByLabelText('Au (inclus)'), '2026-12-02');
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listAuditEvents',
        expect.objectContaining({
          actor_id: ACTOR,
          action: 'DEVICE_SUSPENDED',
          object_type: 'DEVICE',
          object_id: 'dev-1',
          from: new Date(2026, 11, 1).toISOString(),
          to: new Date(2026, 11, 3).toISOString(),
          cursor: undefined,
          limit: 50,
        }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith('listAuditEvents', { cursor: undefined, limit: 50 }),
    );
  });

  it('acteur invalide : message, aucun envoi', async () => {
    mockGet.mockResolvedValue(page([row(1)]));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('DEVICE_SUSPENDED');
    const before = mockGet.mock.calls.length;
    await userEvent.type(screen.getByLabelText('Acteur (identifiant)'), 'pas-un-uuid');
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    expect(await screen.findByText(/doit être un identifiant valide/)).toBeInTheDocument();
    expect(mockGet.mock.calls.length).toBe(before);
  });

  it('ligne sans acteur : « exploitation »', async () => {
    mockGet.mockResolvedValue(page([row(1, { actor_id: null, actor_role: null })]));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('exploitation')).toBeInTheDocument();
  });

  it('détail : avant et après affichés comme texte, sans balise interprétée', async () => {
    mockGet.mockResolvedValue(page([row(1)]));
    const { container } = renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('DEVICE_SUSPENDED');
    const pres = Array.from(container.querySelectorAll('pre')).map((p) => p.textContent);
    expect(pres.some((p) => p?.includes('"status": "ACTIVE"'))).toBe(true);
    expect(pres.some((p) => p?.includes('<b>SUSPENDED</b>'))).toBe(true);
    expect(container.querySelector('pre b')).toBeNull();
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('422 : message lisible sous les filtres', async () => {
    mockGet.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/refusé par le serveur/)).toBeInTheDocument();
    expect(screen.getByLabelText('Action')).toBeInTheDocument();
  });

  it('plateforme : mention des lignes de la plateforme ; absente pour un prestataire', async () => {
    mockGet.mockResolvedValue(page([row(1)]));
    const first = renderWithShell(<AuditScreen />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText(/Journal de la plateforme/)).toBeInTheDocument();
    first.unmount();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('DEVICE_SUSPENDED');
    expect(screen.queryByText(/Journal de la plateforme/)).toBeNull();
  });

  describe('export CSV', () => {
    let captured: Blob[];
    beforeEach(() => {
      captured = [];
      URL.createObjectURL = jest.fn((b: Blob) => {
        captured.push(b);
        return 'blob:x';
      });
      URL.revokeObjectURL = jest.fn();
    });
    const readBlob = (b: Blob) =>
      new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsText(b);
      });

    it('en-têtes, cellule de formule neutralisée, mention du plafond', async () => {
      mockGet.mockResolvedValue(page([row(1, { object_id: '=1+1' })], true));
      renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
      await screen.findByText('Export limité aux 1 lignes chargées');
      const before = mockGet.mock.calls.length;
      await userEvent.click(screen.getByRole('button', { name: 'Exporter en CSV' }));
      const text = (await readBlob(captured[0]!)).replace(/^\uFEFF/, '');
      const lines = text.trim().split('\r\n');
      expect(lines[0]).toBe("Date;Acteur;Rôle;Action;Type d'objet;Identifiant d'objet;Origine");
      expect(lines).toHaveLength(2);
      expect(lines[1]).toContain(";'=1+1;");
      expect(lines[1]).toContain(ACTOR);
      expect(text).not.toContain('SUSPENDED"');
      expect(mockGet.mock.calls.length).toBe(before);
    });
  });
});
