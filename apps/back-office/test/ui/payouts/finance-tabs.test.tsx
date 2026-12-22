// WP16 : sur un grand livre tenu par la plateforme, l'organisateur n'a pas l'écran des versements.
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

const serve = (funds_model: string) =>
  routeGet(get, {
    getEvent: { ...EVENT, funds_model },
    listPayouts: page([]),
    listPayoutEntitlements: page([]),
    getPartyStatement: page([]),
  });
const show = () =>
  renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
const tab = () => screen.queryByRole('link', { name: 'Versements' });

it('PLATFORM : l’onglet Versements disparaît', async () => {
  serve('PLATFORM');
  show();
  await screen.findByRole('heading', { name: new RegExp(EVENT.name) });
  expect(tab()).not.toBeInTheDocument();
});

it('PLATFORM, lien direct ?tab=payouts : explication, aucun appel de versement', async () => {
  navigationSpies.search = 'tab=payouts';
  serve('PLATFORM');
  show();
  expect(await screen.findByText(/suivis par le prestataire et la plateforme/)).toBeVisible();
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(get.mock.calls.filter((c) => PAYOUT_OPS.includes(c[0] as string))).toHaveLength(0);
});

it('LEGACY : inchangé', async () => {
  serve('LEGACY');
  show();
  await screen.findByRole('heading', { name: new RegExp(EVENT.name) });
  expect(tab()).toBeInTheDocument();
});
