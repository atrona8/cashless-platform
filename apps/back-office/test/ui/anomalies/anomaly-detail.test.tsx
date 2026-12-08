jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { AnomalyDetail } from '@/features/anomalies/anomaly-detail';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;
const ID = 'c1111111-1111-4111-8111-aaaaaaaaaaaa';
const OTHER = 'd2222222-1111-4111-8111-aaaaaaaaaaaa';
const row = (id: string, over: Record<string, unknown> = {}) => ({
  anomaly_id: id,
  kind: 'CASH_DIFF',
  status: 'OPEN',
  event_id: 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa',
  created_at: '2026-12-04T10:00:00Z',
  amount: 2500,
  currency: 'XOF',
  media_id: null,
  device_id: null,
  transaction_id: null,
  classifiable: true,
  ...over,
});

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

test('trouvée dans une page suivante : détail et classement', async () => {
  mockGet
    .mockResolvedValueOnce({ data: [row(OTHER)], next_cursor: 'c2', has_more: true })
    .mockResolvedValueOnce({ data: [row(ID)], next_cursor: null, has_more: false })
    .mockResolvedValue({ data: [row(ID, { status: 'RESOLVED' })], has_more: false });
  mockPost.mockResolvedValue(row(ID, { status: 'RESOLVED' }));
  renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
  expect(await screen.findByText('Écart de caisse')).toBeInTheDocument();
  expect(mockGet.mock.calls[1]![1]).toMatchObject({ cursor: 'c2' });
  await userEvent.click(screen.getByRole('button', { name: 'Classer traitée' }));
  await userEvent.type(screen.getByLabelText('Motif (obligatoire)'), 'Expliqué');
  await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
  await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
  expect(mockPost.mock.calls[0]!.slice(0, 3)).toEqual([
    'classifyAnomaly',
    { anomaly_id: ID },
    { reason: 'Expliqué' },
  ]);
  expect(await screen.findByText('Anomalie classée traitée.')).toBeInTheDocument();
});

test('202 : bandeau d’attente avec lien, pas de « classée »', async () => {
  mockGet.mockResolvedValue({ data: [row(ID)], next_cursor: null, has_more: false });
  mockPost.mockResolvedValue({ approval_request_id: 'eeeeeeee-1111-4111-8111-aaaaaaaaaaaa' });
  renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['OPERATOR_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Classer traitée' }));
  await userEvent.type(screen.getByLabelText('Motif (obligatoire)'), 'Ok');
  await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
  expect(await screen.findByText(/pas encore classée/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
    'href',
    '/fr/approvals/eeeeeeee-1111-4111-8111-aaaaaaaaaaaa',
  );
  expect(screen.queryByText('Anomalie classée traitée.')).not.toBeInTheDocument();
});

test('introuvable : message, recherche bornée à 5 pages', async () => {
  mockGet.mockImplementation(async () => ({
    data: [row(OTHER)],
    next_cursor: 'next',
    has_more: true,
  }));
  renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['ORGANIZER_ADMIN'] });
  expect(await screen.findByText(/Anomalie introuvable/)).toBeInTheDocument();
  expect(mockGet).toHaveBeenCalledTimes(5);
});

test('aucun bouton de classement sans droit ni pour une anomalie déjà classée', async () => {
  mockGet.mockResolvedValue({
    data: [
      row(ID, {
        status: 'RESOLVED',
        classification: {
          reason: 'Déjà',
          classified_by: 'ffffffff-1111-4111-8111-aaaaaaaaaaaa',
          classified_at: '2026-12-04T11:00:00Z',
        },
      }),
    ],
    has_more: false,
  });
  const { container } = renderWithShell(<AnomalyDetail anomalyId={ID} />, {
    roles: ['ORGANIZER_ADMIN'],
  });
  expect(await screen.findByText(/Déjà/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Classer traitée' })).not.toBeInTheDocument();
  expect(container.querySelector('[style]')).toBeNull();
});

test('rôle sans droit de lecture : accès refusé, aucun appel', async () => {
  renderWithShell(<AnomalyDetail anomalyId={ID} />, { roles: ['SUPERVISOR'] });
  await waitFor(() => expect(mockGet).not.toHaveBeenCalled());
  expect(screen.queryByText('Écart de caisse')).not.toBeInTheDocument();
});
