jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ClosedDaysScreen } from '@/features/closed-days/closed-days-screen';
import { buildBody, isMonthDay } from '@/features/closed-days/add-dialog';
import { renderWithShell, DEMO_OPERATOR_ID } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const PLATFORM = { roles: ['PLATFORM_ADMIN'], operatorId: null } as const;
const ID1 = '00000000-0000-4000-8000-0000000000a1';
const ID2 = '00000000-0000-4000-8000-0000000000a2';
const ID3 = '00000000-0000-4000-8000-0000000000a3';

const day = (extra: object) => ({
  closed_day_id: ID1,
  country_code: 'SN',
  weekday: null,
  month_day: null,
  on_date: null,
  created_at: '2026-01-01T00:00:00Z',
  ...extra,
});
const LIST = (missing: boolean) => ({
  data: [
    day({ kind: 'WEEKLY', weekday: 7, label: 'Dimanche chômé' }),
    day({ closed_day_id: ID2, kind: 'FIXED', month_day: '12-25', label: 'Noël' }),
    day({ closed_day_id: ID3, kind: 'DATED', on_date: '2027-03-31', label: 'Korité' }),
  ],
  missing_dated_for_year: missing,
});

let missing = false;
beforeEach(() => {
  jest.clearAllMocks();
  missing = false;
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  get.mockImplementation((op: string) =>
    op === 'listClosedDays'
      ? Promise.resolve(LIST(missing))
      : Promise.resolve({ data: [{ country_code: 'SN' }], has_more: false }),
  );
});

async function openCountry(user: ReturnType<typeof userEvent.setup>) {
  renderWithShell(<ClosedDaysScreen />, PLATFORM);
  await user.click(screen.getByRole('combobox', { name: 'Pays' }));
  await user.keyboard('Sénégal'); // la liste n'affiche que les 100 premiers résultats
  await user.click(await screen.findByRole('option', { name: /Sénégal/ }));
  await screen.findByText('Noël');
}

describe('jours fermés', () => {
  it('liste les trois sections et appelle avec pays et année', async () => {
    const user = userEvent.setup();
    await openCountry(user);
    expect(screen.getByText('Dimanche chômé')).toBeInTheDocument();
    expect(screen.getByText('Dimanche')).toBeInTheDocument();
    expect(screen.getByText('12-25')).toBeInTheDocument();
    expect(screen.getByText('2027-03-31')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listClosedDays',
      expect.objectContaining({ country_code: 'SN' }),
    );
    expect(screen.queryByText(/ne sont pas renseignées/)).not.toBeInTheDocument();
  });

  it('bandeau si les fêtes datées manquent', async () => {
    missing = true;
    await openCountry(userEvent.setup());
    expect(await screen.findByText(/ne sont pas renseignées/)).toBeInTheDocument();
  });

  it('ajoute une date : un seul champ de date dans le corps, réauthentification comprise', async () => {
    const user = userEvent.setup();
    await openCountry(user);
    await user.click(screen.getByRole('button', { name: 'Ajouter un jour fermé' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Libellé'), 'Tabaski');
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(
      await within(dialog).findByText('Date invalide : AAAA-MM-JJ attendu.'),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText('Date (AAAA-MM-JJ)'), '2027-06-16');
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText(/confirmez votre identité/i)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      'addClosedDay',
      {},
      { country_code: 'SN', kind: 'DATED', on_date: '2027-06-16', label: 'Tabaski' },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('doublon : 409 affiche « Ce jour est déjà fermé. »', async () => {
    const user = userEvent.setup();
    await openCountry(user);
    await user.click(screen.getByRole('button', { name: 'Ajouter un jour fermé' }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Nature'), 'FIXED');
    await user.type(within(dialog).getByLabelText('Mois-jour (MM-JJ)'), '12-25');
    await user.type(within(dialog).getByLabelText('Libellé'), 'Noël');
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(await within(dialog).findByText('Ce jour est déjà fermé.')).toBeInTheDocument();
    expect(post.mock.calls[0]?.[2]).toEqual({
      country_code: 'SN',
      kind: 'FIXED',
      month_day: '12-25',
      label: 'Noël',
    });
  });

  it('retire après confirmation et recharge', async () => {
    const user = userEvent.setup();
    await openCountry(user);
    post.mockResolvedValueOnce(undefined);
    await user.click(screen.getByRole('button', { name: 'Retirer Noël' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/ne sera plus un jour fermé/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    const calls = get.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Retirer' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('removeClosedDay', { closed_day_id: ID2 }, undefined, {
        idempotencyKey: expect.any(String),
      }),
    );
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // Constat du porteur du 10/12/2026 : la liste des jours de la semaine proposait « Choisir un pays ».
  it('la liste des jours de la semaine invite à choisir un jour, pas un pays', async () => {
    const user = userEvent.setup();
    await openCountry(user);
    await user.click(screen.getByRole('button', { name: 'Ajouter un jour fermé' }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Nature'), 'WEEKLY');
    const jours = within(dialog).getByLabelText('Jour de la semaine');
    const textes = within(jours)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(textes[0]).toBe('Choisir un jour');
    expect(textes.join(' ')).not.toMatch(/pays/i);
  });

  it('aucun attribut style ; corps par nature ; mois-jour valide', async () => {
    await openCountry(userEvent.setup());
    expect(document.querySelectorAll('[style]')).toHaveLength(0);
    const base = {
      kind: 'WEEKLY' as const,
      weekday: '6',
      monthDay: '',
      onDate: '',
      label: ' Sam ',
    };
    expect(buildBody('SN', base)).toEqual({
      country_code: 'SN',
      kind: 'WEEKLY',
      weekday: 6,
      label: 'Sam',
    });
    expect(isMonthDay('02-29')).toBe(true);
    expect(isMonthDay('04-31')).toBe(false);
    expect(isMonthDay('13-01')).toBe(false);
  });
});

// WP16 (ADR-413) : le prestataire tient ses propres jours fermés et lit ceux du pays.
describe('jours fermés du prestataire', () => {
  const OPERATOR = { roles: ['OPERATOR_ADMIN'] } as const;
  const mine = day({
    closed_day_id: ID2,
    kind: 'DATED',
    on_date: '2027-04-02',
    label: 'Inventaire',
    operator_id: DEMO_OPERATOR_ID,
  });
  const country = day({ kind: 'FIXED', month_day: '12-25', label: 'Noël', operator_id: null });

  async function open(user: ReturnType<typeof userEvent.setup>) {
    get.mockImplementation((op: string) =>
      op === 'listClosedDays'
        ? Promise.resolve({ data: [country, mine], missing_dated_for_year: false })
        : Promise.resolve({ data: [{ country_code: 'SN' }], has_more: false }),
    );
    renderWithShell(<ClosedDaysScreen />, OPERATOR);
    await user.click(screen.getByRole('combobox', { name: 'Pays' }));
    await user.keyboard('Sénégal');
    await user.click(await screen.findByRole('option', { name: /Sénégal/ }));
    await screen.findByText('Inventaire');
  }

  it('« Mes jours fermés » : les siens seulement, avec ajout et retrait', async () => {
    const user = userEvent.setup();
    await open(user);
    expect(screen.getByRole('tab', { name: 'Mes jours fermés' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByText('Noël')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retirer Inventaire' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ajouter un jour fermé' }));
    expect(
      within(screen.getByRole('dialog')).getByText(/vos seuls versements/),
    ).toBeInTheDocument();
  });

  it('« Jours du pays » : lecture seule', async () => {
    const user = userEvent.setup();
    await open(user);
    await user.click(screen.getByRole('tab', { name: 'Jours du pays' }));
    expect(screen.getByText('Noël')).toBeInTheDocument();
    expect(screen.queryByText('Inventaire')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Retirer/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter un jour fermé' })).not.toBeInTheDocument();
  });

  it('retrait refusé (409) : le motif est affiché clairement', async () => {
    const user = userEvent.setup();
    await open(user);
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CLOSED_DAY_LOCKED' }));
    await user.click(screen.getByRole('button', { name: 'Retirer Inventaire' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }));
    expect(
      await screen.findByText(/est passé ou a servi à dater un versement/),
    ).toBeInTheDocument();
  });
});
