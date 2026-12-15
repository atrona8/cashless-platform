jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { CashierAccessDialog } from '@/features/cashier-access/cashier-access-dialog';
import { DEMO_OPERATOR_ID as OP, renderWithShell } from '../support/render';

// Bornes de NFR-002 : le code d'activation n'existe que dans le DOM tant que le dialogue est ouvert.
const post = bffPost as jest.Mock;
const CODE = '48271950';
let spies: jest.SpyInstance[] = [];

beforeEach(() => {
  jest.resetAllMocks();
  (bffGet as jest.Mock).mockResolvedValue({ data: [], has_more: false, next_cursor: null });
  window.localStorage.clear();
  window.sessionStorage.clear();
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
});
afterEach(() => spies.forEach((s) => s.mockRestore()));

function expectNoTrace(
  queryClient: import('@tanstack/react-query').QueryClient,
  inDom: boolean,
): void {
  expect(window.location.href).not.toContain(CODE);
  expect(window.location.search + window.location.hash).not.toContain(CODE);
  expect(JSON.stringify({ ...localStorage })).not.toContain(CODE);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(CODE);
  expect(document.cookie).not.toContain(CODE);
  expect(document.title).not.toContain(CODE);
  for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(CODE);
  expect(
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state),
    ),
  ).not.toContain(CODE);
  expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(CODE);
  expect(document.body.textContent?.includes(CODE)).toBe(inDom);
}

describe('ORG-12 : le code d activation ne laisse aucune trace', () => {
  it('présent dans le DOM seulement ; absent partout après la fermeture', async () => {
    post.mockResolvedValue({ user_id: 'u', code: CODE, expires_at: '2026-12-20T12:00:00Z' });
    const onClose = jest.fn();
    const { queryClient } = renderWithShell(
      <CashierAccessDialog operatorId={OP} userId="u" userName="Awa" onClose={onClose} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Émettre le code' }));
    await screen.findByTestId('cashier-code');
    expectNoTrace(queryClient, true);
    await userEvent.click(screen.getByRole('button', { name: "J'ai transmis le code" }));
    await waitFor(() => expect(screen.queryByTestId('cashier-code')).toBeNull());
    expect(onClose).toHaveBeenCalled();
    expectNoTrace(queryClient, false);
  });

  it('le code n est jamais affiché deux fois dans la page', async () => {
    post.mockResolvedValue({ user_id: 'u', code: CODE, expires_at: '2026-12-20T12:00:00Z' });
    renderWithShell(
      <CashierAccessDialog operatorId={OP} userId="u" userName="Awa" onClose={() => undefined} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Émettre le code' }));
    await screen.findByTestId('cashier-code');
    expect(document.body.textContent?.split(CODE).length).toBe(2);
  });
});
