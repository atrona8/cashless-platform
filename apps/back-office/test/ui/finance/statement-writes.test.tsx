jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import {
  CSV_HEADER,
  CSV_MAX_BYTES,
  checkCsv,
  checkStatementDate,
  parseClosingBalance,
} from '@/features/finance/csv-check';
import { FinancePage } from '@/features/finance/finance-page';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';
import { EVENT_ID, LEDGER_ID, page, routeGet } from './support';

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

const mockGet = bffGet as jest.Mock;
const mockPost = bffPost as jest.Mock;

const ACCOUNT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TX = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ANOMALY = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const GOOD_CSV = `${CSV_HEADER}\nREF-1;2026-12-12;5000;XOF\nREF-2;2026-12-12;-300;XOF\n`;

const LINE = {
  statement_line_id: 7,
  ledger_id: LEDGER_ID,
  account_id: ACCOUNT,
  statement_import_id: null,
  source: 'banque',
  external_ref: 'REF-1',
  value_date: '2026-12-12',
  amount: 5000,
  currency: 'XOF',
  matched: false,
  matched_transaction_id: null,
  matched_anomaly_id: null,
  matched_by: null,
  matched_at: null,
};

const RECON = {
  data: [
    {
      account_id: ACCOUNT,
      currency: 'XOF',
      lines_total: 2,
      lines_unmatched: 1,
      statement_date: null,
      statement_balance: null,
      ledger_balance: 0,
      reconciled: false,
    },
  ],
};

let open: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = 'tab=reconciliation';
  open = jest.fn();
  window.open = open as unknown as typeof window.open;
  routeGet(mockGet, {
    getLedgerReconciliation: RECON,
    listStatementLines: (p: Record<string, unknown> | undefined) =>
      p?.matched === 'true' ? page([]) : page([LINE]),
    listAnomalies: (p: Record<string, unknown> | undefined) =>
      p?.kind === 'PSP_MISMATCH'
        ? page([{ anomaly_id: ANOMALY, kind: 'PSP_MISMATCH', status: 'OPEN' }])
        : page([]),
  });
});

const csvFile = (content: string) => new File([content], 'releve.csv', { type: 'text/csv' });

async function fillImport(
  over: { balance?: string; date?: string; content?: string; file?: File } = {},
) {
  renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
  await userEvent.click(await screen.findByRole('button', { name: 'Importer un relevé' }));
  await userEvent.type(screen.getByLabelText('Source du relevé'), 'Banque X');
  await userEvent.type(screen.getByLabelText('Date du relevé'), over.date ?? '2026-01-15');
  await userEvent.type(screen.getByLabelText(/Solde de clôture/), over.balance ?? '-12000');
  await userEvent.upload(
    screen.getByLabelText('Fichier CSV'),
    over.file ?? csvFile(over.content ?? GOOD_CSV),
  );
}

const importButton = () =>
  within(screen.getByRole('dialog')).getByRole('button', { name: 'Importer' });

describe('csv-check', () => {
  test('en-tête, taille, lignes de données', () => {
    expect(checkCsv(GOOD_CSV)).toBeUndefined();
    expect(checkCsv('')).toBe('empty');
    expect(checkCsv(`${CSV_HEADER}\n`)).toBe('noData');
    expect(checkCsv('external_ref,value_date,amount,currency\nA,2026-01-01,1,XOF')).toBe(
      'badHeader',
    );
    expect(checkCsv(String.fromCharCode(0xfeff) + GOOD_CSV)).toBe('badHeader');
    expect(checkCsv(`${CSV_HEADER}\n${'a'.repeat(CSV_MAX_BYTES)}`)).toBe('tooLarge');
    // 1 Mio exact accepté ; 1 octet de plus refusé (octets, pas caractères).
    const head = `${CSV_HEADER}\n`;
    expect(checkCsv(head + 'a'.repeat(CSV_MAX_BYTES - head.length))).toBeUndefined();
    expect(checkCsv(head + 'é'.repeat(CSV_MAX_BYTES / 2))).toBe('tooLarge');
  });
  test('solde et date', () => {
    expect(parseClosingBalance('-12000')).toBe(-12000);
    expect(parseClosingBalance('12,5')).toBeUndefined();
    expect(parseClosingBalance('12.5')).toBeUndefined();
    expect(parseClosingBalance('abc')).toBeUndefined();
    expect(checkStatementDate('2026-12-13', '2026-12-13')).toBe(true);
    expect(checkStatementDate('2026-12-14', '2026-12-13')).toBe(false);
    expect(checkStatementDate('2026-02-30', '2026-12-13')).toBe(false);
    expect(checkStatementDate('13/12/2026', '2026-12-13')).toBe(false);
  });
});

describe('import du relevé', () => {
  test('paramètres, CSV transmis tel quel, clé d’idempotence, trois compteurs', async () => {
    mockPost.mockResolvedValue({
      statement_import_id: ANOMALY,
      account_id: ACCOUNT,
      lines_created: 4,
      lines_matched: 3,
      lines_existing: 2,
    });
    await fillImport();
    await userEvent.click(importButton());
    expect(await screen.findByText(/4 ligne\(s\) créée\(s\), 3 rapprochée\(s\)/)).toBeVisible();
    expect(screen.getByText(/2 déjà présente\(s\)/)).toBeVisible();
    expect(screen.getByText(/ne crée aucune ligne en double/)).toBeVisible();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(
      'importAccountStatement',
      {
        ledger_id: LEDGER_ID,
        account_id: ACCOUNT,
        source: 'Banque X',
        statement_date: '2026-01-15',
        closing_balance: '-12000',
      },
      undefined,
      { csv: GOOD_CSV, idempotencyKey: expect.any(String) },
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('fichier de 1 Mio + 1 octet : aucun appel, message', async () => {
    await fillImport({ file: csvFile('a'.repeat(CSV_MAX_BYTES + 1)) });
    expect(screen.getByText(/dépasse 1 Mio/)).toBeVisible();
    await userEvent.click(importButton());
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('en-tête incorrect, vide ou séparateur virgule : aucun appel', async () => {
    await fillImport({ content: 'external_ref,value_date,amount,currency\nA,2026-01-01,1,XOF' });
    await userEvent.click(importButton());
    expect(await screen.findByText(/La première ligne doit être exactement/)).toBeVisible();
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('solde décimal ou texte refusé, date future refusée : aucun appel', async () => {
    await fillImport({ balance: '12,5', date: '2999-01-01' });
    await userEvent.click(importButton());
    expect(await screen.findByText(/entier en plus petite unité/)).toBeVisible();
    expect(screen.getByText(/date passée ou du jour/)).toBeVisible();
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('422 : message lisible FR puis EN, lignes désignées par l’API', async () => {
    const err = () =>
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/lines/1', message: 'ligne 2 mal formée' }],
      });
    mockPost.mockRejectedValue(err());
    await fillImport();
    await userEvent.click(importButton());
    expect(await screen.findByText(/Le relevé a été refusé/)).toBeVisible();
    expect(screen.getByText('ligne 2 mal formée')).toBeVisible();
    expect(screen.getByText(/Certaines informations sont invalides/)).toBeVisible();
  });

  test('422 en anglais', async () => {
    mockPost.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    renderWithShell(<FinancePage eventId={EVENT_ID} />, {
      roles: ['ORGANIZER_ADMIN'],
      locale: 'en',
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Import a statement' }));
    await userEvent.type(screen.getByLabelText('Statement source'), 'Bank');
    await userEvent.type(screen.getByLabelText('Statement date'), '2026-01-15');
    await userEvent.type(screen.getByLabelText(/Closing balance/), '10');
    await userEvent.upload(screen.getByLabelText('CSV file'), csvFile(GOOD_CSV));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Import' }),
    );
    expect(await screen.findByText(/The statement was rejected/)).toBeVisible();
    expect(screen.getByText(/Some information is invalid/)).toBeVisible();
  });

  test('409 : message local, aucune écriture hors clé', async () => {
    mockPost.mockRejectedValue(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await fillImport();
    await userEvent.click(importButton());
    expect(await screen.findByText(/L'état a changé/)).toBeVisible();
  });

  test('même clé sur un second envoi ; REAUTH_REQUIRED : reprise avec le même CSV', async () => {
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValue({
        statement_import_id: ANOMALY,
        account_id: ACCOUNT,
        lines_created: 2,
        lines_matched: 0,
        lines_existing: 0,
      });
    await fillImport();
    await userEvent.click(importButton());
    await waitFor(() => expect(open).toHaveBeenCalled());
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeVisible();
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/2 ligne\(s\) créée\(s\)/)).toBeVisible();
    expect(mockPost).toHaveBeenCalledTimes(2);
    type Opts = { csv: string; idempotencyKey: string };
    const first = mockPost.mock.calls[0]![3] as Opts;
    const second = mockPost.mock.calls[1]![3] as Opts;
    expect(second.csv).toBe(first.csv);
    expect(second.csv).toBe(GOOD_CSV);
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
  });

  test('double clic : un seul import', async () => {
    let release: (v: unknown) => void = () => undefined;
    mockPost.mockReturnValue(new Promise((r) => (release = r)));
    await fillImport();
    const btn = importButton();
    await userEvent.dblClick(btn);
    expect(mockPost).toHaveBeenCalledTimes(1);
    await act(async () => {
      release({
        statement_import_id: ANOMALY,
        account_id: ACCOUNT,
        lines_created: 1,
        lines_matched: 0,
        lines_existing: 0,
      });
    });
  });

  test('SUPERVISOR : aucun bouton d’écriture (ni import, ni rattacher)', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/Aucun compte|Rapproché|Non rapproché/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Importer un relevé' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rattacher' })).toBeNull();
  });
});

describe('rattachement', () => {
  async function openMatch(locale: 'fr' | 'en' = 'fr') {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'], locale });
    await userEvent.click(
      await screen.findByRole('button', { name: locale === 'fr' ? 'Rattacher' : 'Match' }),
    );
  }
  const confirmCheck = () => userEvent.click(screen.getByRole('checkbox'));
  const confirmBtn = () =>
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Rattacher définitivement',
    });

  test('la liste montre les lignes non rattachées par défaut', async () => {
    renderWithShell(<FinancePage eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    expect(await screen.findByText('REF-1')).toBeVisible();
    // Même condition que le bouton Rattacher : l'état « À rapprocher » est en or.
    expect(screen.getByText('À rapprocher')).toHaveClass('text-goldink');
    expect(mockGet).toHaveBeenCalledWith(
      'listStatementLines',
      expect.objectContaining({ ledger_id: LEDGER_ID, matched: 'false' }),
    );
  });

  test('transaction seule : seul transaction_id est envoyé, avec clé', async () => {
    mockPost.mockResolvedValue({
      ...LINE,
      matched: true,
      matched_transaction_id: TX,
      matched_by: ANOMALY,
    });
    await openMatch();
    expect(screen.getByText('Un rapprochement posé ne se défait pas.')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), TX);
    await confirmCheck();
    await userEvent.click(confirmBtn());
    expect(await screen.findByText(/La ligne REF-1 est rapprochée/)).toBeVisible();
    expect(mockPost).toHaveBeenCalledWith(
      'matchStatementLine',
      { statement_line_id: '7' },
      { transaction_id: TX },
      { idempotencyKey: expect.any(String) },
    );
  });

  test('anomalie seule : seul anomaly_id est envoyé (proposition choisie)', async () => {
    mockPost.mockResolvedValue({ ...LINE, matched: true, matched_anomaly_id: ANOMALY });
    await openMatch();
    await userEvent.click(screen.getByLabelText('Anomalie ouverte'));
    await screen.findByRole('combobox', { name: 'Anomalies ouvertes proposées' });
    await pick('Anomalies ouvertes proposées', new RegExp(ANOMALY));
    expect(screen.getByLabelText("Identifiant de l'anomalie")).toHaveValue(ANOMALY);
    await confirmCheck();
    await userEvent.click(confirmBtn());
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0]![2]).toStrictEqual({ anomaly_id: ANOMALY });
    expect(mockGet).toHaveBeenCalledWith(
      'listAnomalies',
      expect.objectContaining({ status: 'OPEN', kind: 'PSP_MISMATCH', event_id: EVENT_ID }),
    );
  });

  test('aucune cible, UUID mal formé ou confirmation absente : aucun appel', async () => {
    await openMatch();
    await confirmCheck();
    await userEvent.click(confirmBtn());
    expect(await screen.findByText('Saisissez un identifiant valide (UUID).')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), 'pas-un-uuid');
    await userEvent.click(confirmBtn());
    expect(mockPost).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText('Identifiant de la transaction'));
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), TX);
    await confirmCheck(); // décoche
    await userEvent.click(confirmBtn());
    expect(screen.getByText('Cochez la confirmation avant de rattacher.')).toBeVisible();
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('changer de type vide l’identifiant : jamais les deux cibles', async () => {
    mockPost.mockResolvedValue({ ...LINE, matched: true, matched_anomaly_id: ANOMALY });
    await openMatch();
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), TX);
    await userEvent.click(screen.getByLabelText('Anomalie ouverte'));
    expect(screen.getByLabelText("Identifiant de l'anomalie")).toHaveValue('');
    await userEvent.type(screen.getByLabelText("Identifiant de l'anomalie"), ANOMALY);
    await confirmCheck();
    await userEvent.click(confirmBtn());
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(Object.keys(mockPost.mock.calls[0]![2] as object)).toEqual(['anomaly_id']);
  });

  test('409 : message local, liste rechargée ; 422 en anglais', async () => {
    mockPost.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await openMatch();
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), TX);
    await confirmCheck();
    const before = mockGet.mock.calls.filter((c) => c[0] === 'listStatementLines').length;
    await userEvent.click(confirmBtn());
    expect(await screen.findByText(/déjà rapprochée : la liste a été rechargée/)).toBeVisible();
    await waitFor(() =>
      expect(
        mockGet.mock.calls.filter((c) => c[0] === 'listStatementLines').length,
      ).toBeGreaterThan(before),
    );
  });

  test('422 en anglais : message du code', async () => {
    mockPost.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    await openMatch('en');
    await userEvent.type(screen.getByLabelText('Transaction identifier'), TX);
    await confirmCheck();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Match permanently' }),
    );
    expect(await screen.findByText(/Some information is invalid/)).toBeVisible();
  });

  test('REAUTH_REQUIRED : reprise avec la même clé', async () => {
    mockPost
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValue({ ...LINE, matched: true, matched_transaction_id: TX });
    await openMatch();
    await userEvent.type(screen.getByLabelText('Identifiant de la transaction'), TX);
    await confirmCheck();
    await userEvent.click(confirmBtn());
    await waitFor(() => expect(open).toHaveBeenCalled());
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'bo-reauth-done' },
        }),
      );
    });
    expect(await screen.findByText(/La ligne REF-1 est rapprochée/)).toBeVisible();
    expect(mockPost.mock.calls[1]![3]).toEqual(mockPost.mock.calls[0]![3]);
  });
});
