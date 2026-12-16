jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { DeviceDetail } from '@/features/devices/device-detail';
import { JournalImport, summarize } from '@/features/devices/journal-import';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const DEVICE = '00000000-0000-4000-8000-000000000001';
const IMPORT = '77777777-7777-4777-8777-777777777777';

const request = (status: string, over: Record<string, unknown> = {}) => ({
  approval_request_id: '66666666-6666-4666-8666-666666666666',
  action: 'DEVICE_JOURNAL_IMPORT',
  target_id: IMPORT,
  payload: { device_id: DEVICE, import_id: IMPORT },
  requested_by: 'u1',
  requested_at: '2026-12-10T10:00:00Z',
  expires_at: '2026-12-11T10:00:00Z',
  status,
  ...over,
});
const op = (status: string, reject_reason?: string) => ({
  seq: 1,
  idempotency_key: 'k',
  status,
  effect: 'LEDGER_WRITTEN',
  retryable: false,
  ...(reject_reason ? { reject_reason } : {}),
});

function serve(requests: unknown[], imported?: unknown | Error): void {
  get.mockImplementation(async (name: string) => {
    if (name === 'listApprovalRequests')
      return { data: requests, has_more: false, next_cursor: null };
    if (name === 'getDeviceJournalImport') {
      if (imported instanceof Error) throw imported;
      return imported;
    }
    return {};
  });
}
const SUP = { roles: ['SUPERVISOR'] } as const;
beforeEach(() => get.mockReset());

describe('résultat de l’import de journal (SUP-04)', () => {
  it('terminé : comptes et motifs de refus, jamais le contenu d’une vente', async () => {
    serve([request('EXECUTED')], {
      device_id: DEVICE,
      status: 'APPLIED',
      results: [
        {
          batch_id: 'b1',
          processed_at: '2026-12-10T11:00:00Z',
          results: [op('ACCEPTED'), op('REJECTED', 'MEDIA_NOT_IN_SNAPSHOT'), op('DUPLICATE')],
          contiguous_acked_seq: 3,
          missing_seqs: [4],
          server_time: '2026-12-10T11:00:00Z',
        },
      ],
    });
    renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    expect(
      await screen.findByText(
        /1 lot\(s\), 3 opération\(s\) traitée\(s\), dont 2 acceptée\(s\) et 1 refusée\(s\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('MEDIA_NOT_IN_SNAPSHOT : 1')).toBeInTheDocument();
    expect(screen.getByText('1 numéro(s) manquant(s) restant(s).')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getDeviceJournalImport', {
      device_id: DEVICE,
      import_id: IMPORT,
    });
  });

  it('en cours', async () => {
    serve([request('EXECUTED')], { device_id: DEVICE, status: 'PROCESSING', results: [] });
    renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    expect(await screen.findByText('Import en cours de traitement.')).toBeInTheDocument();
  });

  it('refusé', async () => {
    serve([request('EXECUTED')], { device_id: DEVICE, status: 'FAILED', results: [] });
    renderWithShell(<JournalImport deviceId={DEVICE} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText(/Import refusé/)).toBeInTheDocument();
  });

  it('demande en attente de la seconde personne : aucune lecture de l’import', async () => {
    serve([request('PENDING')]);
    renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    expect(await screen.findByText(/en attente de validation/)).toBeInTheDocument();
    expect(get.mock.calls.some((c) => c[0] === 'getDeviceJournalImport')).toBe(false);
  });

  it('aucune demande pour ce terminal (celles des autres sont ignorées) ; 404 neutre', async () => {
    serve([request('EXECUTED', { payload: { device_id: 'autre' } })]);
    const { unmount } = renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    expect(
      await screen.findByText('Aucun import de journal pour ce terminal.'),
    ).toBeInTheDocument();
    unmount();
    serve([request('EXECUTED')], new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    expect(
      await screen.findByText('Aucun import de journal pour ce terminal.'),
    ).toBeInTheDocument();
  });

  it('rafraîchissement manuel : relit la demande', async () => {
    serve([request('EXECUTED')], { device_id: DEVICE, status: 'PROCESSING', results: [] });
    const user = userEvent.setup();
    renderWithShell(<JournalImport deviceId={DEVICE} />, SUP);
    await screen.findByText('Import en cours de traitement.');
    const before = get.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Rafraîchir' }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(before));
  });

  it('réservé à SUPERVISOR et ORGANIZER_ADMIN : un autre rôle ne voit rien et ne lit rien', () => {
    serve([]);
    const { container } = renderWithShell(<JournalImport deviceId={DEVICE} />, {
      roles: ['OPERATOR_ADMIN'],
    });
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });

  it('monté dans la fiche d’un terminal révoqué seulement', async () => {
    const device = (status: string) => ({
      device_id: DEVICE,
      serial: 'TPE-1',
      status,
      kind: 'POS',
      app_mode: 'POS',
      nfc_enabled: true,
      nfc_level: 'FULL',
      os: 'ANDROID',
      personal_phone: false,
      status_history: [],
      event_id: null,
    });
    get.mockImplementation(async (name: string) => {
      if (name === 'getDevice') return device('REVOKED');
      if (name === 'listApprovalRequests') return { data: [], has_more: false, next_cursor: null };
      return {};
    });
    const { unmount } = renderWithShell(<DeviceDetail deviceId={DEVICE} />, SUP);
    expect(await screen.findByText('Import du journal')).toBeInTheDocument();
    unmount();
    get.mockImplementation(async (name: string) => (name === 'getDevice' ? device('ACTIVE') : {}));
    renderWithShell(<DeviceDetail deviceId={DEVICE} />, SUP);
    await screen.findByText(/TPE-1/);
    expect(screen.queryByText('Import du journal')).toBeNull();
  });

  it('summarize : comptes par motif', () => {
    const s = summarize({
      device_id: DEVICE,
      status: 'APPLIED',
      results: [
        {
          batch_id: 'b',
          processed_at: 't',
          results: [op('REJECTED', 'A'), op('REJECTED', 'A'), op('ACCEPTED')],
          contiguous_acked_seq: 1,
          missing_seqs: [],
          abandoned: true,
          server_time: 't',
        },
      ],
    } as never);
    expect(s).toMatchObject({
      ops: 3,
      accepted: 1,
      rejected: 2,
      abandoned: 1,
      reasons: [['A', 2]],
    });
  });
});
