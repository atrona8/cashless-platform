// Marque « À synchroniser » de la fiche d'une personne (mission AU, WP18, FR-024, ADR-381, A16) : affichée seulement
// quand l'API rend `kc_sync_pending: true` ; jamais calculée par l'écran ; aucune marque en chargement, en erreur
// ni pour une personne introuvable (même texte 404/403, aucun oracle).
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { StaffScreen } from '@/features/staff/staff-screen';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const ID = '88888888-8888-4888-8888-888888888888';
const page = (data: unknown[]) => ({ data, has_more: false, next_cursor: null });
const base = {
  user_id: ID,
  operator_id: OP,
  issuer: 'i',
  subject: 's',
  display_name: 'Awa Ndiaye',
  status: 'ACTIVE',
  created_at: '2026-12-01T08:00:00Z',
  disabled_at: null,
  managed: true,
  can_disable: true,
  role_assignments: [],
  recent_audit: [],
};
const MARK = 'À synchroniser';
const HELP = 'La réactivation sera répercutée automatiquement dans quelques minutes.';
let getUser: () => Promise<unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  getUser = async () => base;
  get.mockImplementation(async (op: string) => {
    if (op === 'listUsers') return page([base]);
    if (op === 'getUser') return getUser();
    return page([]);
  });
});

async function openDetail() {
  renderWithShell(<StaffScreen />, { roles: ['OPERATOR_ADMIN'] });
  await screen.findByText('Awa Ndiaye');
  await userEvent.click(screen.getByRole('button', { name: /Fiche : Awa/ }));
  return screen.findByRole('region', { name: /^Fiche de/ });
}

describe('marque « À synchroniser »', () => {
  it('true : marque et phrase d’explication', async () => {
    getUser = async () => ({ ...base, kc_sync_pending: true });
    const region = await openDetail();
    expect(await within(region).findByText(MARK)).toBeInTheDocument();
    expect(within(region).getByText(HELP)).toBeInTheDocument();
  });

  it.each([false, undefined])('%s : aucune marque', async (value) => {
    getUser = async () => ({ ...base, kc_sync_pending: value });
    const region = await openDetail();
    await within(region).findByText('Aucune action enregistrée.');
    expect(within(region).queryByText(MARK)).toBeNull();
    expect(within(region).queryByText(HELP)).toBeNull();
  });

  it('chargement : aucune marque', async () => {
    getUser = () => new Promise(() => undefined);
    const region = await openDetail();
    expect(within(region).getByText(/Chargement/)).toBeInTheDocument();
    expect(within(region).queryByText(MARK)).toBeNull();
  });

  it('erreur : aucune marque', async () => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    getUser = async () => {
      throw new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' });
    };
    const region = await openDetail();
    await within(region).findByRole('alert');
    expect(within(region).queryByText(MARK)).toBeNull();
  });

  it.each([404, 403])('%i : « Personne introuvable », aucune marque', async (status) => {
    const { ApiFailure } = jest.requireActual('@/lib/api/bff-client');
    getUser = async () => {
      throw new ApiFailure({ status, code: status === 404 ? 'NOT_FOUND' : 'FORBIDDEN' });
    };
    const region = await openDetail();
    expect(await within(region).findByText('Personne introuvable.')).toBeInTheDocument();
    expect(within(region).queryByText(MARK)).toBeNull();
  });
});
