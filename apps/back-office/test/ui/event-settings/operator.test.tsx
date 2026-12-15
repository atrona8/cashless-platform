jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { EventSettings } from '@/features/event-settings/event-settings';
import { OPERATOR_KEYS } from '@/features/event-settings/diff';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT_ID = '55555555-5555-4555-8555-555555555555';
const APPROVAL_ID = '77777777-7777-4777-8777-777777777777';
const event = {
  event_id: EVENT_ID,
  name: 'Fête du fleuve',
  status: 'DRAFT',
  jurisdiction_id: '99999999-9999-4999-8999-999999999999',
  funds_holder: 'ORGANIZER',
  identity_mode: 'ANONYMOUS_ALLOWED',
  activation_modes: ['DESK'],
  lost_media_policy: 'END_OF_LIFE',
  deposit_cash_return_single_max: 10000,
  reversal_window_minutes: 5,
};
const entry = (value: unknown) => ({
  value,
  level: 'EVENT',
  version: 1,
  config_version_id: null,
  provisional: false,
});
const resolved = {
  identity_mode: entry('ANONYMOUS_ALLOWED'),
  heartbeat_seconds: entry(60),
  sync_deadline_hours: entry(48),
  tap_replay_window_seconds: entry(30),
  card_topup_daily_max_per_card: entry(100000),
  card_alert_cards_per_wallet: entry(5),
};
const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
  jest.spyOn(console, m).mockImplementation(() => undefined),
);
afterAll(() => consoleSpies.forEach((s) => s.mockRestore()));

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation((op: string) => Promise.resolve(op === 'getEvent' ? event : resolved));
});

const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
async function open(opts: Parameters<typeof renderWithShell>[1] = OPERATOR) {
  renderWithShell(<EventSettings eventId={EVENT_ID} />, opts);
  await screen.findByRole('tablist');
}
const tab = (name: string) => userEvent.click(screen.getByRole('tab', { name }));
const SAVE = 'Enregistrer les modifications';

describe('réglages du prestataire (OPE-07)', () => {
  it('ses clés sont éditables, celles de l organisateur restent en lecture seule', async () => {
    await open();
    expect(screen.queryByLabelText('Nom')).toBeNull();
    expect(screen.getByTestId('ro-name')).toHaveTextContent('Fête du fleuve');
    await tab('Synchronisation et terminaux');
    expect(screen.getByLabelText(/Signal de vie/)).toHaveValue('60');
    expect(screen.queryByTestId('ro-heartbeat_seconds')).toBeNull();
  });

  it('envoie seulement les clés du prestataire changées, jamais status ni une clé de l organisateur', async () => {
    post.mockResolvedValue(event);
    await open();
    await tab('Synchronisation et terminaux');
    const f = screen.getByLabelText(/Signal de vie/);
    await userEvent.clear(f);
    await userEvent.type(f, '90');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('updateEvent');
    expect(post.mock.calls[0][2]).toEqual({ heartbeat_seconds: 90 });
    const allowed = new Set<string>(OPERATOR_KEYS);
    for (const c of post.mock.calls) {
      const keys = Object.keys(c[2] as object);
      expect(keys).not.toContain('status');
      expect(keys.every((k) => allowed.has(k))).toBe(true);
    }
  });

  it('une saisie non numérique : aucun envoi', async () => {
    await open();
    await tab('Synchronisation et terminaux');
    const f = screen.getByLabelText(/Signal de vie/);
    await userEvent.clear(f);
    await userEvent.type(f, 'abc');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(post).not.toHaveBeenCalled();
    expect(await screen.findByText(/nombre entier/)).toBeInTheDocument();
  });

  it('202 (événement LIVE) : bandeau « en attente », jamais « enregistré »', async () => {
    post.mockResolvedValue({ approval_request_id: APPROVAL_ID, status: 'PENDING' });
    await open();
    await tab('Synchronisation et terminaux');
    const f = screen.getByLabelText(/Signal de vie/);
    await userEvent.clear(f);
    await userEvent.type(f, '90');
    await userEvent.click(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(screen.queryByText(/Réglages enregistrés/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL_ID}`,
    );
  });

  it('l organisateur ne reçoit pas les champs du prestataire en édition', async () => {
    await open({ roles: ['ORGANIZER_ADMIN'] });
    await tab('Synchronisation et terminaux');
    expect(screen.getByTestId('ro-heartbeat_seconds')).toBeInTheDocument();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
  });
});
