jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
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

const USER = { user_id: ACTOR, display_name: 'Awa Diop' };
const EVENT = { event_id: 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', name: 'Festival du Lac' };

/** Relais simulé : l'audit répond `audit`, les listes de choix leurs objets. */
function serve(audit: unknown = page([row(1)])): void {
  mockGet.mockImplementation(async (op: string) => {
    if (op === 'listUsers') return page([USER]);
    if (op === 'listEvents') return page([EVENT]);
    return audit;
  });
}
const auditCalls = (): unknown[][] => mockGet.mock.calls.filter((c) => c[0] === 'listAuditEvents');
const lastAudit = (): unknown => auditCalls().at(-1)?.[1];

// Le Combobox n'affiche que 100 options (WP01) : une longue liste se filtre en tapant avant de choisir.
async function pick(label: string, option: RegExp | string, search?: string): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  if (search) await userEvent.type(screen.getByRole('combobox', { name: label }), search);
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('journal d’audit', () => {
  it('filtres par listes transmis à l’API ; effacement', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    await pick('Acteur', /Awa Diop/);
    await pick('Action', /Terminal suspendu/, 'Terminal susp');
    await pick("Type d'objet", /^Terminal/);
    await userEvent.type(screen.getByLabelText("Identifiant d'objet"), 'dev-1');
    await userEvent.type(screen.getByLabelText('Du'), '2026-12-01');
    await userEvent.type(screen.getByLabelText('Au (inclus)'), '2026-12-02');
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() =>
      expect(lastAudit()).toEqual(
        expect.objectContaining({
          actor_id: ACTOR,
          action: 'DEVICE_SUSPENDED',
          object_type: 'device',
          object_id: 'dev-1',
          from: new Date(2026, 11, 1).toISOString(),
          to: new Date(2026, 11, 3).toISOString(),
          cursor: undefined,
          limit: 50,
        }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }));
    await waitFor(() => expect(lastAudit()).toEqual({ cursor: undefined, limit: 50 }));
  });

  it('action et type d’objet : seulement des listes, jamais de saisie libre', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    for (const name of ['Action', "Type d'objet"]) {
      const box = screen.getByRole('combobox', { name });
      await userEvent.click(box);
      await userEvent.type(box, 'zzzzzz');
      await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    }
    expect(lastAudit()).toEqual({ cursor: undefined, limit: 50 });
  });

  it('type événement : l’objet se choisit dans la liste des événements', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    expect(screen.getByRole('textbox', { name: "Identifiant d'objet" })).toBeInTheDocument();
    await pick("Type d'objet", /^Événement event/);
    await pick('Objet', /Festival du Lac/);
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() =>
      expect(lastAudit()).toEqual(
        expect.objectContaining({ object_type: 'event', object_id: EVENT.event_id }),
      ),
    );
  });

  it('plateforme : acteur saisi comme identifiant (aucun prestataire à lire)', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    await screen.findByTitle('DEVICE_SUSPENDED');
    expect(mockGet.mock.calls.some((c) => c[0] === 'listUsers')).toBe(false);
    expect(screen.getByRole('textbox', { name: 'Acteur (identifiant)' })).toBeInTheDocument();
  });

  it('acteur invalide : message, aucun envoi', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['PLATFORM_ADMIN'], operatorId: null });
    await screen.findByTitle('DEVICE_SUSPENDED');
    const before = auditCalls().length;
    await userEvent.type(screen.getByLabelText('Acteur (identifiant)'), 'pas-un-uuid');
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    expect(await screen.findByText(/doit être un identifiant valide/)).toBeInTheDocument();
    expect(auditCalls().length).toBe(before);
  });

  it('ligne sans acteur : « exploitation »', async () => {
    serve(page([row(1, { actor_id: null, actor_role: null })]));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText('exploitation')).toBeInTheDocument();
  });

  it('détail : panneau champ / avant / après, champs modifiés signalés, texte non interprété', async () => {
    serve(
      page([
        row(1, {
          before: { status: 'ACTIVE', name: 'A', cfg: { a: 1 } },
          after: { status: '<b>SUSPENDED</b>', name: 'A', note: 'neuf', cfg: { a: 2 } },
          approver_id: null,
        }),
      ]),
    );
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Voir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Détail de la ligne du journal' });
    const rows = within(dialog).getAllByRole('row').slice(1);
    const byField = (f: string) => rows.find((r) => within(r).queryByText(f) !== null)!;
    expect(rows).toHaveLength(4); // cfg, name, note, status : union des clés
    expect(within(byField('status')).getByText('modifié')).toBeInTheDocument();
    expect(within(byField('note')).getByText('modifié')).toBeInTheDocument();
    expect(within(byField('cfg')).getByText(/"a": 2/)).toBeInTheDocument();
    expect(within(byField('name')).queryByText('modifié')).toBeNull();
    expect(within(dialog).getByText('<b>SUSPENDED</b>')).toBeInTheDocument();
    expect(dialog.querySelector('b')).toBeNull();
    expect(dialog.querySelector('[style]')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('détail : approbateur résolu par son nom', async () => {
    const APPROVER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
    mockGet.mockImplementation(async (op: string) => {
      if (op === 'listUsers')
        return page([USER, { user_id: APPROVER, display_name: 'Moussa Fall' }]);
      return page([row(1, { approver_id: APPROVER })]);
    });
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    await userEvent.click(await screen.findByRole('button', { name: 'Voir' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Moussa Fall · bbbbbbbb')).toBeInTheDocument();
  });

  it('code absent des listes (ligne ancienne) : affiché brut avec « code inconnu », CSV compris', async () => {
    serve(page([row(1, { action: 'ANCIEN_CODE', object_type: 'ancien_type' })]));
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByTitle('ANCIEN_CODE')).toHaveTextContent('ANCIEN_CODE (code inconnu)');
    expect(screen.getByTitle('ancien_type')).toHaveTextContent('ancien_type (code inconnu)');
  });

  it('en anglais : libellés traduits', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'], locale: 'en' });
    expect(await screen.findByTitle('DEVICE_SUSPENDED')).toHaveTextContent('Device suspended');
    expect(screen.getByRole('combobox', { name: 'Action' })).toBeInTheDocument();
  });

  it('422 : message lisible sous les filtres', async () => {
    mockGet.mockImplementation(async (op: string) => {
      if (op === 'listAuditEvents')
        throw new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' });
      return page([]);
    });
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    expect(await screen.findByText(/refusé par le serveur/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Action' })).toBeInTheDocument();
  });

  it('plateforme : mention des lignes de la plateforme ; absente pour un prestataire', async () => {
    serve();
    const first = renderWithShell(<AuditScreen />, { roles: ['PLATFORM_ADMIN'] });
    expect(await screen.findByText(/Journal de la plateforme/)).toBeInTheDocument();
    first.unmount();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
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
      serve(page([row(1, { object_id: '=1+1' })], true));
      renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
      await screen.findByText('Export limité aux 1 lignes chargées');
      const before = auditCalls().length;
      await userEvent.click(screen.getByRole('button', { name: 'Exporter en CSV' }));
      const text = (await readBlob(captured[0]!)).replace(/^\uFEFF/, '');
      const lines = text.trim().split('\r\n');
      expect(lines[0]).toBe("Date;Acteur;Rôle;Action;Type d'objet;Identifiant d'objet;Origine");
      expect(lines).toHaveLength(2);
      expect(lines[1]).toContain(";'=1+1;");
      expect(lines[1]).toContain(ACTOR);
      expect(text).not.toContain('SUSPENDED"');
      expect(auditCalls().length).toBe(before);
      expect(lines[1]).toContain('Terminal suspendu');
    });
  });
});

describe('journal d’audit : acteur nommé (WP20)', () => {
  it('la colonne acteur de la liste montre le nom, plus seulement 8 caractères', async () => {
    serve();
    renderWithShell(<AuditScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByTitle('DEVICE_SUSPENDED');
    expect(await screen.findAllByText(/Awa Diop · aaaaaaaa/)).not.toHaveLength(0);
  });
});
