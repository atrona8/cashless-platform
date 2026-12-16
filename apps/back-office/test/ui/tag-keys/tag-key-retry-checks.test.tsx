jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { TagKeyCheckRuns } from '@/features/tag-keys/tag-key-checks';
import { TagKeysList } from '@/features/tag-keys/tag-keys-list';
import { TagKeyJobsTable } from '@/features/tag-keys/tag-key-jobs';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
const JOB_ID = '00000000-0000-4000-8000-0000000000f1';
const job = (status: string, id = JOB_ID) => ({
  job_id: id,
  operator_id: DEMO_OPERATOR_ID,
  key_index: 2,
  kind: 'CREATE_KEY',
  status,
  attempts: 3,
  last_error: status === 'FAILED' ? 'Délai dépassé' : null,
  approval_request_id: null,
  created_at: '2026-12-02T09:00:00Z',
  finished_at: null,
});
const run = (id: string, status: string, mismatches: number, detail: string | null = null) => ({
  run_id: id,
  operator_id: DEMO_OPERATOR_ID,
  started_at: '2026-12-10T02:00:00Z',
  finished_at: '2026-12-10T02:01:00Z',
  sampled: 40,
  mismatches,
  status,
  detail,
});

type Handlers = Record<string, unknown>;
function mockApi(h: Handlers = {}) {
  get.mockImplementation(async (op: string) => {
    const v = h[op] ?? { data: [], has_more: false };
    if (v instanceof ApiFailure) throw v;
    return v;
  });
}
const page = (data: unknown[]) => ({ data, has_more: false });

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

describe('relance d un travail (OPE-08)', () => {
  it('bouton sur un travail en échec seulement, confirmation, appel et relecture', async () => {
    mockApi({ listTagKeyJobs: page([job('FAILED'), job('DONE', 'x2')]) });
    post.mockResolvedValue(job('PENDING'));
    renderWithShell(<TagKeysList />, OPERATOR);
    const open = await screen.findByRole('button', { name: /Relancer : Création de clé 2/ });
    expect(screen.getAllByRole('button', { name: /Relancer :/ })).toHaveLength(1);
    await userEvent.click(open);
    expect(post).not.toHaveBeenCalled(); // confirmation d'abord
    const callsBefore = get.mock.calls.filter((c) => c[0] === 'listTagKeyJobs').length;
    await userEvent.click(screen.getByRole('button', { name: 'Relancer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'retryTagKeyJob',
      { operator_id: DEMO_OPERATOR_ID, job_id: JOB_ID },
      undefined,
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText('Travail relancé.')).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'listTagKeyJobs').length).toBeGreaterThan(
        callsBefore,
      ),
    );
  });

  it('annuler : aucun appel', async () => {
    mockApi({ listTagKeyJobs: page([job('FAILED')]) });
    renderWithShell(<TagKeysList />, OPERATOR);
    await userEvent.click(await screen.findByRole('button', { name: /Relancer :/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(post).not.toHaveBeenCalled();
  });

  it('409 : message, liste relue, pas de succès affiché', async () => {
    mockApi({ listTagKeyJobs: page([job('FAILED')]) });
    post.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT' }));
    renderWithShell(<TagKeysList />, OPERATOR);
    await userEvent.click(await screen.findByRole('button', { name: /Relancer :/ }));
    const callsBefore = get.mock.calls.filter((c) => c[0] === 'listTagKeyJobs').length;
    await userEvent.click(screen.getByRole('button', { name: 'Relancer' }));
    expect(await screen.findByText(/n'est plus relançable/)).toBeInTheDocument();
    expect(screen.queryByText('Travail relancé.')).toBeNull();
    await waitFor(() =>
      expect(get.mock.calls.filter((c) => c[0] === 'listTagKeyJobs').length).toBeGreaterThan(
        callsBefore,
      ),
    );
  });

  it('autre échec : message dans le dialogue, rien de relancé', async () => {
    mockApi({ listTagKeyJobs: page([job('FAILED')]) });
    post.mockRejectedValue(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
    renderWithShell(<TagKeysList />, OPERATOR);
    await userEvent.click(await screen.findByRole('button', { name: /Relancer :/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Relancer' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Travail relancé.')).toBeNull();
  });

  it('rôle sans le droit : aucun bouton (mutation can)', () => {
    renderWithShell(<TagKeyJobsTable jobs={[job('FAILED') as never]} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(screen.getByText('Délai dépassé')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Relancer/ })).toBeNull();
  });
});

describe('contrôles quotidiens (OPE-08)', () => {
  it('date, résultat, écarts et détail', async () => {
    mockApi({
      listTagKeyCheckRuns: page([run('r1', 'OK', 0), run('r2', 'MISMATCH', 3, 'clé 2 : 3 écarts')]),
    });
    renderWithShell(<TagKeysList />, OPERATOR);
    expect(await screen.findByText('Contrôles quotidiens')).toBeInTheDocument();
    expect(await screen.findByText('Conforme')).toBeInTheDocument();
    expect(screen.getByText('Écarts constatés')).toBeInTheDocument();
    expect(screen.getByText('clé 2 : 3 écarts')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listTagKeyCheckRuns',
      expect.objectContaining({ operator_id: DEMO_OPERATOR_ID }),
    );
  });

  it('vide : message', async () => {
    mockApi();
    renderWithShell(<TagKeysList />, OPERATOR);
    expect(await screen.findByText('Aucun contrôle.')).toBeInTheDocument();
  });

  it('chargement puis erreur avec nouvel essai', async () => {
    mockApi({ listTagKeyCheckRuns: new ApiFailure({ status: 500, code: 'INTERNAL' }) });
    renderWithShell(<TagKeysList />, OPERATOR);
    expect(await screen.findByText('Contrôles quotidiens')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /Réessayer/ }).length).toBe(1),
    );
  });
});

describe('contrôles : droit', () => {
  it('rôle sans le droit : bloc absent, aucun appel', () => {
    renderWithShell(<TagKeyCheckRuns operatorId={DEMO_OPERATOR_ID} />, {
      roles: ['ORGANIZER_ADMIN'],
    });
    expect(screen.queryByText('Contrôles quotidiens')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
