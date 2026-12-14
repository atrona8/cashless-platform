// FR-018 : un bouton n'existe que si l'API autorise l'action. L'écran lit `managed`, `can_disable` et
// `role_assignments[].managed` ; ce test rejoue la table « qui gère qui » (interfaces.md §2) comme SIMULATION de la
// réponse de l'API, puis exige : présence du bouton = autorisation. Aucune règle n'est recopiée dans l'écran.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { canCall } from '@/lib/roles';
import { StaffScreen } from '@/features/staff/staff-screen';
import { allowedActions, type StaffUser } from '@/features/staff/user-actions';
import { OperatorAdminsScreen } from '@/features/operator-admins/operator-admins-screen';
import { DEMO_OPERATOR_ID as OP, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ME = makeProfile().user_id;
const OTHER = '88888888-8888-4888-8888-888888888888';
const ORG = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const SCOPE_OF: Record<string, string> = {
  OPERATOR_ADMIN: 'OPERATOR',
  PERSONALIZER: 'OPERATOR',
  ORGANIZER_ADMIN: 'ORGANIZER',
  MERCHANT_ADMIN: 'MERCHANT',
  SUPERVISOR: 'EVENT',
  CASHIER: 'EVENT',
};
const assignment = (id: string, role: string, extra = {}) => ({
  assignment_id: id,
  role,
  scope_type: SCOPE_OF[role] ?? 'ORGANIZER',
  scope_id: SCOPE_OF[role] === 'OPERATOR' ? OP : ORG,
  granted_by: null,
  granted_at: '2026-12-02T08:00:00Z',
  revoked_at: null,
  ...extra,
});
const user = (user_id: string, display_name: string, role_assignments: unknown[], extra = {}) => ({
  user_id,
  operator_id: OP,
  issuer: 'https://id.test',
  subject: `sub-${user_id}`,
  display_name,
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  managed: true,
  can_disable: true,
  role_assignments,
  ...extra,
});
const serve = (users: unknown[]) =>
  get.mockImplementation(async (op: string) => {
    if (op === 'listUsers') return page(users);
    if (op === 'getUser') return users[0];
    return page([]);
  });

beforeEach(() => jest.clearAllMocks());

/** Table §2 : G (gère) ou L (lecture seule) ; absent = invisible (l'API ne renvoie pas la personne). */
const TABLE: Record<string, Record<string, 'G' | 'L'>> = {
  PLATFORM_ADMIN: {
    OPERATOR_ADMIN: 'G',
    ORGANIZER_ADMIN: 'L',
    PERSONALIZER: 'L',
    SUPERVISOR: 'L',
    CASHIER: 'L',
    MERCHANT_ADMIN: 'L',
  },
  OPERATOR_ADMIN: {
    OPERATOR_ADMIN: 'G',
    ORGANIZER_ADMIN: 'G',
    PERSONALIZER: 'G',
    SUPERVISOR: 'L',
    CASHIER: 'L',
    MERCHANT_ADMIN: 'L',
  },
  ORGANIZER_ADMIN: {
    ORGANIZER_ADMIN: 'L',
    SUPERVISOR: 'G',
    CASHIER: 'G',
    MERCHANT_ADMIN: 'G',
  },
  MERCHANT_ADMIN: { MERCHANT_ADMIN: 'G' },
};
/** Réponse simulée de l'API pour un couple (administrateur, rôle visé). */
function simulated(admin: string, target: string): StaffUser {
  const g = TABLE[admin]![target] === 'G';
  const canDisable =
    g || admin === 'OPERATOR_ADMIN' || (admin === 'PLATFORM_ADMIN' && target === 'OPERATOR_ADMIN');
  return user(OTHER, 'Awa Ndiaye', [assignment('a1', target, { managed: g })], {
    managed: g,
    can_disable: canDisable,
  }) as unknown as StaffUser;
}
const COUPLES = Object.entries(TABLE).flatMap(([admin, targets]) =>
  Object.keys(targets).map((target) => [admin, target] as const),
);
const has = (re: RegExp): boolean => screen.queryByRole('button', { name: re }) !== null;

describe('cohérence : présence du bouton = autorisation de l’API (table §2)', () => {
  it.each(COUPLES.filter(([a]) => a !== 'MERCHANT_ADMIN'))(
    '%s sur %s : boutons de la liste et de la fiche',
    async (admin, target) => {
      const row = simulated(admin, target);
      serve([row]);
      const g = TABLE[admin]![target] === 'G';
      const rights = new Set([admin]);
      renderWithShell(<StaffScreen />, { roles: [admin as 'OPERATOR_ADMIN'] });
      await screen.findByText('Awa Ndiaye');
      expect(has(/Attribuer un rôle : Awa/)).toBe(g && canCall(rights, 'grantRole'));
      expect(has(/^Retirer : .* — Awa/)).toBe(g && canCall(rights, 'revokeRole'));
      expect(has(/^Code d.activation : Awa/)).toBe(
        g &&
          (target === 'CASHIER' || target === 'SUPERVISOR') &&
          canCall(rights, 'resendCashierAccess'),
      );
      expect(
        screen.getByText(g ? 'Géré par moi' : 'Lecture seule', { selector: 'span' }),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Fiche : Awa/ }));
      await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
      const disable = row.can_disable === true && canCall(rights, 'disableUser');
      expect(has(/^Désactiver : Awa/)).toBe(disable);
      expect(has(/^Débloquer le caissier : Awa/)).toBe(
        g && target === 'CASHIER' && canCall(rights, 'unlockCashier'),
      );
      expect(has(/^Réactiver : Awa/)).toBe(false);
    },
  );

  it('MERCHANT_ADMIN : la même règle par la fonction pure (aucun bouton sans managed)', () => {
    const can = (op: never): boolean => canCall(new Set(['MERCHANT_ADMIN']), op);
    const mine = allowedActions(simulated('MERCHANT_ADMIN', 'MERCHANT_ADMIN'), ME, can);
    expect(mine.revoke.has('a1')).toBe(canCall(new Set(['MERCHANT_ADMIN']), 'revokeRole'));
    const none = allowedActions(
      user(OTHER, 'X', [assignment('a1', 'CASHIER', { managed: false })], {
        managed: false,
        can_disable: false,
      }) as unknown as StaffUser,
      ME,
      () => true,
    );
    expect(
      none.grant || none.disable || none.enable || none.resendAccess || none.unlockCashier,
    ).toBe(false);
    expect(none.revoke.size).toBe(0);
  });

  it('une réponse sans managed ni can_disable n’autorise aucun bouton', () => {
    const bare = {
      ...user(OTHER, 'X', [assignment('a1', 'CASHIER')]),
      managed: undefined,
      can_disable: undefined,
    };
    const all = allowedActions(bare as unknown as StaffUser, ME, () => true);
    expect([all.grant, all.disable, all.enable, all.resendAccess, all.unlockCashier]).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(all.revoke.size).toBe(0);
  });

  it('compte désactivé : Réactiver seulement si can_disable ; jamais Désactiver', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [assignment('a1', 'ORGANIZER_ADMIN')], { status: 'DISABLED' }),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    await userEvent.click(screen.getByRole('button', { name: /Fiche : Awa/ }));
    await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    expect(has(/^Réactiver : Awa/)).toBe(true);
    expect(has(/^Désactiver : Awa/)).toBe(false);
    expect(has(/Attribuer un rôle : Awa/)).toBe(false);
  });

  it('compte désactivé sans can_disable : aucun bouton de réactivation', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [assignment('a1', 'ORGANIZER_ADMIN')], {
        status: 'DISABLED',
        can_disable: false,
      }),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    await userEvent.click(screen.getByRole('button', { name: /Fiche : Awa/ }));
    await screen.findByRole('region', { name: /Fiche de Awa Ndiaye/ });
    expect(has(/^Réactiver : Awa/)).toBe(false);
  });
});

describe('personnel : retrait et attribution', () => {
  it('jamais sur sa propre ligne : ni « Retirer », ni « Attribuer », ni « Désactiver »', async () => {
    serve([
      user(ME, 'Moi-même', [assignment('a1', 'SUPERVISOR', { managed: true })]),
      user(OTHER, 'Awa Ndiaye', [assignment('a2', 'SUPERVISOR', { managed: true })]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /Retirer : .* — Moi-même/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Attribuer un rôle : Moi-même/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Retirer : .* — Awa Ndiaye/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Attribuer un rôle : Awa Ndiaye/ }),
    ).toBeInTheDocument();
  });

  it('ORGANIZER_ADMIN : « Retirer » seulement sur l’attribution gérée (managed)', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [
        assignment('a1', 'SUPERVISOR', { managed: true }),
        assignment('a2', 'ORGANIZER_ADMIN', { managed: false }),
        assignment('a3', 'OPERATOR_ADMIN', { managed: false }),
      ]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(await screen.findAllByRole('button', { name: /^Retirer : / })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Retirer : Superviseur/ })).toBeInTheDocument();
    expect(screen.getAllByText('lecture seule')).toHaveLength(2);
  });

  it('une attribution déjà retirée n’offre aucune action', async () => {
    serve([
      user(OTHER, 'Awa Ndiaye', [
        assignment('a1', 'SUPERVISOR', { revoked_at: '2026-12-03T08:00:00Z', managed: true }),
      ]),
    ]);
    renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /^Retirer : / })).toBeNull();
    expect(screen.getByText('Aucun rôle')).toBeInTheDocument();
  });
});

describe('administrateurs du prestataire', () => {
  it('pas de « Retirer » sur sa propre ligne', async () => {
    serve([
      user(ME, 'Moi-même', [assignment('a1', 'OPERATOR_ADMIN', { managed: true })]),
      user(OTHER, 'Awa Ndiaye', [assignment('a2', 'OPERATOR_ADMIN', { managed: true })]),
    ]);
    renderWithShell(<OperatorAdminsScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /à Moi-même/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Retirer le rôle .* à Awa Ndiaye/ })).toHaveLength(
      1,
    );
  });

  it('ORGANIZER_ADMIN : ni attribution ni retrait des rôles de niveau prestataire (managed faux)', async () => {
    serve([user(OTHER, 'Awa Ndiaye', [assignment('a2', 'OPERATOR_ADMIN', { managed: false })])]);
    renderWithShell(<OperatorAdminsScreen />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Awa Ndiaye');
    expect(screen.queryByRole('button', { name: /à Awa Ndiaye/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Attribuer/ })).toBeNull();
  });
});

describe('borne : la règle ne vit que dans l’API (E5)', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
    );
  it('ni GRANTERS ni canManageAssignment dans apps/back-office/src', () => {
    const src = join(__dirname, '../../../src');
    const hits = walk(src)
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => /GRANTERS|canManageAssignment/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
