// WP16, MU : l'organisateur n'a pas l'écran des versements.
jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { FinancePage } from '@/features/finance/finance-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT, EVENT_ID, page, routeGet } from '../finance/support';

const get = bffGet as jest.Mock;
const PAYOUT_OPS = ['listPayouts', 'listPayoutEntitlements'];

beforeEach(() => {
  get.mockReset();
  navigationSpies.search = '';
});

const serve = () =>
  routeGet(get, {
    getEvent: EVENT,
    listPayouts: page([]),
    listPayoutEntitlements: page([]),
    getPartyStatement: page([]),
  });
const show = () =>
  renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
const tab = () => screen.queryByRole('link', { name: 'Versements' });

it('l’onglet Versements n’existe pas pour l’organisateur', async () => {
  serve();
  show();
  await screen.findByRole('heading', { name: new RegExp(EVENT.name) });
  expect(tab()).not.toBeInTheDocument();
});

it('lien direct ?tab=payouts : accès refusé, aucun appel de versement', async () => {
  navigationSpies.search = 'tab=payouts';
  serve();
  show();
  expect(await screen.findByText("Vous n'avez pas accès à cette page.")).toBeVisible();
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(get.mock.calls.filter((c) => PAYOUT_OPS.includes(c[0] as string))).toHaveLength(0);
});
