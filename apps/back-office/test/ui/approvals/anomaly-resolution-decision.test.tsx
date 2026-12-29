// Mission AL, lot WP09 (FR-006) : la seconde personne lit et valide une résolution d'anomalie.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ApprovalDetail } from '@/features/approvals/approval-detail';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = 'c1111111-1111-4111-8111-aaaaaaaaaaaa';
const REQUEST = 'd1111111-1111-4111-8111-aaaaaaaaaaaa';
const ME = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

const request = (over: Record<string, unknown> = {}) => ({
  approval_request_id: REQUEST,
  action: 'ADJUSTMENT',
  target_id: ID,
  payload: {
    anomaly_id: ID,
    reason: 'Tickets vérifiés',
    software_fault: false,
    amount: 9000,
    debits: [
      { party: 'WALLET', amount: 0 },
      { party: 'ORGANIZER', amount: 9000 },
    ],
    scope_type: 'OPERATOR',
    scope_id: OTHER,
  },
  requested_by: OTHER,
  requested_at: '2026-12-27T10:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  status: 'PENDING',
  ...over,
});

let value = request();
let kind = 'LATE_OFFLINE_SYNC';

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  value = request();
  kind = 'LATE_OFFLINE_SYNC';
  get.mockImplementation(async (op: string) => {
    if (op === 'getApprovalRequest') return value;
    if (op === 'listAnomalies')
      return {
        data: [{ anomaly_id: ID, kind, status: 'OPEN', currency: 'EUR', amount: 9000 }],
        next_cursor: null,
        has_more: false,
      };
    return {};
  });
});

const show = () =>
  renderWithShell(<ApprovalDetail approvalRequestId={REQUEST} />, { roles: ['OPERATOR_ADMIN'] });

test('montant dans la devise de l’anomalie, parties nommées, avertissement de vente tardive', async () => {
  show();
  expect(await screen.findAllByText(/90,00\s€/)).not.toHaveLength(0);
  expect(screen.getByText('Portefeuille du festivalier')).toBeInTheDocument();
  expect(screen.getByText(/^0,00\s€$/)).toBeInTheDocument();
  expect(screen.getByText(/entièrement synchronisé/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voir l’anomalie' })).toHaveAttribute(
    'href',
    `/fr/anomalies/${ID}`,
  );
});

test('auteur : pas de décision, une autre personne doit valider', async () => {
  value = request({ requested_by: ME });
  show();
  expect(await screen.findByText(/seul administrateur/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approuver' })).toBeNull();
});

test('403 à la validation : même personne expliquée, demande toujours en attente', async () => {
  post.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: /Approuver|Confirmer/ }));
  const alert = await within(dialog).findByTestId('write-failure');
  expect(alert.textContent).toMatch(/autre administrateur.*reste en attente/);
});

test('double clic sur « Approuver » : une seule validation', async () => {
  let done: (v: unknown) => void = () => undefined;
  post.mockImplementation(() => new Promise((resolve) => (done = resolve)));
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Approuver' }));
  const dialog = screen.getByRole('dialog');
  await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Approuver' }));
  expect(post).toHaveBeenCalledTimes(1);
  await act(async () => done(request({ status: 'EXECUTED', decided_by: ME })));
  expect(post).toHaveBeenCalledTimes(1);
});

test('échec « a changé » : à redemander depuis l’anomalie', async () => {
  value = request({
    status: 'FAILED',
    failure_code: 'CONFLICT_STATE',
    failure_reason: 'Le montant a changé.',
    decided_by: ME,
  });
  show();
  expect(await screen.findByText(/ou le contrat ont changé/)).toBeInTheDocument();
});

test('close sans écriture : dit avant la validation', async () => {
  kind = 'NON_COMPLIANT_OPERATION';
  value = request({ payload: { ...request().payload, debits: [] } });
  show();
  expect(await screen.findByText(/Aucune partie débitée/)).toBeInTheDocument();
  await screen.findAllByText(/90,00\s€/); // l'anomalie est lue : son type est connu
  expect(screen.queryByText(/entièrement synchronisé/)).toBeNull();
});

test('résultat : l’écriture d’une résolution n’est pas appelée « Vente »', async () => {
  value = request({
    status: 'EXECUTED',
    decided_by: ME,
    result: { amount: 9000, transaction_id: OTHER },
  });
  show();
  expect(await screen.findByText('Écriture')).toBeInTheDocument();
  expect(screen.queryByText('Vente')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /vente/i })).not.toBeInTheDocument();
});

// Le type de l'anomalie vient d'une lecture qui peut manquer : avertir quand même.
const UNKNOWN = /Type d’anomalie non vérifié.*entièrement synchronisé/;

test.each<[string, () => Promise<unknown>]>([
  ['en cours', () => new Promise(() => undefined)],
  ['en échec', () => Promise.reject(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }))],
  ['sans l’anomalie', async () => ({ data: [], next_cursor: null, has_more: false })],
])('lecture de l’anomalie %s : avertissement prudent, aussi à la validation', async (_n, read) => {
  get.mockImplementation((op: string) =>
    op === 'getApprovalRequest'
      ? Promise.resolve(value)
      : op === 'listAnomalies'
        ? read()
        : Promise.resolve({}),
  );
  show();
  expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Approuver' }));
  expect(within(screen.getByRole('dialog')).getByText(UNKNOWN)).toBeInTheDocument();
});

test('type connu sans vente tardive : aucun avertissement', async () => {
  kind = 'NON_COMPLIANT_OPERATION';
  show();
  await screen.findByRole('link', { name: 'Voir l’anomalie' });
  await screen.findAllByText(/90,00\s€/);
  expect(screen.queryByText(/synchronisé/)).not.toBeInTheDocument();
});

test('demande déjà exécutée : aucun avertissement, même sans type connu', async () => {
  value = request({ status: 'EXECUTED', decided_by: ME });
  get.mockImplementation(async (op: string) =>
    op === 'getApprovalRequest' ? value : { data: [], next_cursor: null, has_more: false },
  );
  show();
  await screen.findByRole('link', { name: 'Voir l’anomalie' });
  expect(screen.queryByText(/synchronisé/)).not.toBeInTheDocument();
});
