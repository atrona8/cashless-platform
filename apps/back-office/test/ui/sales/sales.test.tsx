jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { SalesList } from '@/features/sales/sales-list';
import { SaleDetail } from '@/features/sales/sale-detail';
import { localToUtcIso } from '@/features/events/zoned';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

const EVENT_ID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const sale = (n: number, status = 'VALID') => ({
  transaction_id: `0000000${n}-1111-4111-8111-aaaaaaaaaaaa`,
  event_id: EVENT_ID,
  occurred_at: '2026-12-04T10:00:00Z',
  amount: 1500,
  currency: 'XOF',
  pos_id: 'pppppppp-1111-4111-8111-aaaaaaaaaaaa',
  merchant_id: null,
  vendor_id: null,
  device_id: 'dddddddd-1111-4111-8111-aaaaaaaaaaaa',
  source: 'ONLINE',
  channel: 'NFC',
  status,
});

function route(pages: Record<string, unknown>) {
  mockGet.mockImplementation(async (op: string, p: { cursor?: string; status?: string }) => {
    if (op === 'getEvent') return { event_id: EVENT_ID, name: 'Fest', timezone: 'Africa/Dakar' };
    return pages[p.cursor ?? 'first'];
  });
}

describe('liste des ventes', () => {
  it('sans eventId : message et lien vers les événements', () => {
    renderWithShell(<SalesList />);
    expect(screen.getByText('Choisissez un événement pour voir ses ventes.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /liste des événements/ })).toHaveAttribute(
      'href',
      '/fr/events',
    );
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('deux pages puis fin ; curseur rendu tel quel ; montants en UV', async () => {
    route({
      first: { data: [sale(1)], next_cursor: 'CUR/opaque==', has_more: true },
      'CUR/opaque==': { data: [sale(2, 'REVERSED')], next_cursor: null, has_more: false },
    });
    renderWithShell(<SalesList eventId={EVENT_ID} />);
    await screen.findAllByText(/1\s500\sUV/);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.queryByText('Fin de la liste.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Charger la suite' }));
    expect(await screen.findByText('Fin de la liste.')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(
      within(screen.getByRole('table')).getByText('Annulée', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(
      'listEventSales',
      expect.objectContaining({ event_id: EVENT_ID, cursor: 'CUR/opaque==', limit: 50 }),
    );
    expect(screen.getAllByTitle('dddddddd-1111-4111-8111-aaaaaaaaaaaa')[0]).toHaveTextContent(
      'dddddddd',
    );
  });

  it('le filtre de statut repart de zéro (sans curseur)', async () => {
    route({
      first: { data: [sale(1)], next_cursor: 'C2', has_more: true },
      C2: { data: [sale(2)], next_cursor: null, has_more: false },
    });
    renderWithShell(<SalesList eventId={EVENT_ID} />);
    await screen.findAllByText(/1\s500\sUV/);
    await userEvent.click(screen.getByRole('button', { name: 'Charger la suite' }));
    await screen.findByText('Fin de la liste.');
    await userEvent.click(screen.getByRole('combobox', { name: 'Statut' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Annulée' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEventSales',
        expect.objectContaining({ status: 'REVERSED', cursor: undefined }),
      ),
    );
  });

  it("période : heure locale de l'événement convertie en UTC", async () => {
    route({ first: { data: [], next_cursor: null, has_more: false } });
    renderWithShell(<SalesList eventId={EVENT_ID} />);
    expect(await screen.findByText('Aucune vente pour ces critères.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Du'), '2026-12-04T10:00');
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEventSales',
        expect.objectContaining({ from: '2026-12-04T10:00:00.000Z' }),
      ),
    );
    expect(localToUtcIso('2026-12-04T10:00', 'Asia/Tokyo')).toBe('2026-12-04T01:00:00.000Z');
    expect(localToUtcIso('', 'Asia/Tokyo')).toBeUndefined();
  });

  it('en anglais : aucune clé brute', async () => {
    route({ first: { data: [sale(1)], next_cursor: null, has_more: false } });
    const { container } = renderWithShell(<SalesList eventId={EVENT_ID} />, { locale: 'en' });
    await screen.findByText('End of the list.');
    expect(screen.getByText('NFC')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\b(list|col|status|channel|filter)\.[A-Za-z]+/);
  });
});

describe("détail d'une vente", () => {
  const detail = {
    ...sale(1, 'REVERSED'),
    reversal_transaction_id: 'rrrrrrrr-1111-4111-8111-aaaaaaaaaaaa',
    lines: [
      {
        line_no: 1,
        item_id: null,
        label_fr: 'Bière',
        label_en: 'Beer',
        quantity: 2,
        unit_price: 500,
        vat_rate_bps: 1800,
        line_total: 1000,
      },
    ],
  };

  it("rend les lignes en UV et l'annulation", async () => {
    mockGet.mockImplementation(async (op: string) =>
      op === 'getSale' ? detail : { event_id: EVENT_ID, name: 'Fest', timezone: 'Africa/Dakar' },
    );
    renderWithShell(<SaleDetail transactionId={detail.transaction_id} />);
    expect(await screen.findByText('Bière')).toBeInTheDocument();
    expect(screen.getByText(/1\s000\sUV/)).toBeInTheDocument();
    expect(screen.getByText(/Annulée par la transaction rrrrrrrr/)).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('getSale', { transaction_id: detail.transaction_id });
  });

  it('404 : « introuvable »', async () => {
    mockGet.mockRejectedValue(new ApiFailure({ status: 404, code: 'NOT_FOUND' }));
    renderWithShell(<SaleDetail transactionId="x" />);
    expect(await screen.findByText('Cet élément est introuvable.')).toBeInTheDocument();
  });

  it('en anglais : libellé anglais', async () => {
    mockGet.mockImplementation(async (op: string) => (op === 'getSale' ? detail : {}));
    renderWithShell(<SaleDetail transactionId={detail.transaction_id} />, { locale: 'en' });
    expect(await screen.findByText('Beer')).toBeInTheDocument();
  });
});

describe('libellé des objets', () => {
  it('terminal : identifiant abrégé, identifiant complet en title', async () => {
    route({ first: { data: [sale(1)], next_cursor: null, has_more: false } });
    renderWithShell(<SalesList eventId={EVENT_ID} />);
    const label = (await screen.findAllByTitle('dddddddd-1111-4111-8111-aaaaaaaaaaaa'))[0];
    expect(label?.textContent).toBe('dddddddd');
  });
});
