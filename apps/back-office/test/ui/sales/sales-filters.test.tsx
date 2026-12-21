jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { bffGet } from '@/lib/api/bff-client';
import { SalesList } from '@/features/sales/sales-list';
import { SaleDetail } from '@/features/sales/sale-detail';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

const EVENT_ID = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const PART_ID = 'cccccccc-1111-4111-8111-aaaaaaaaaaaa';
const MERCHANT_ID = 'mmmmmmmm-1111-4111-8111-aaaaaaaaaaaa';
const POS_A = 'pppppppp-1111-4111-8111-aaaaaaaaaaaa';
const POS_B = 'qqqqqqqq-1111-4111-8111-aaaaaaaaaaaa';
const VENDOR_ID = 'vvvvvvvv-1111-4111-8111-aaaaaaaaaaaa';

const sale = (n: number, over: Record<string, unknown> = {}) => ({
  transaction_id: `0000000${n}-1111-4111-8111-aaaaaaaaaaaa`,
  event_id: EVENT_ID,
  occurred_at: '2026-12-04T10:00:00Z',
  amount: 1500,
  currency: 'XOF',
  pos_id: POS_A,
  merchant_id: MERCHANT_ID,
  vendor_id: VENDOR_ID,
  device_id: 'dddddddd-1111-4111-8111-aaaaaaaaaaaa',
  pos_name: 'Bar nord',
  merchant_name: 'Chez Awa',
  vendor_name: 'Awa',
  device_name: 'Poste 1',
  source: 'ONLINE',
  channel: 'NFC',
  status: 'VALID',
  ...over,
});

const page = (data: unknown[], hasMore = false) => ({
  data,
  next_cursor: hasMore ? 'NEXT' : null,
  has_more: hasMore,
});

function route(sales: unknown) {
  mockGet.mockImplementation(async (op: string) => {
    switch (op) {
      case 'getEvent':
        return { event_id: EVENT_ID, name: 'Fête Été', timezone: 'Africa/Dakar' };
      case 'listParticipations':
        return page([{ participation_id: PART_ID, merchant_id: MERCHANT_ID }]);
      case 'listPointsOfSale':
        return page([
          { pos_id: POS_B, name: 'Zèbre', participation_id: PART_ID },
          { pos_id: POS_A, name: 'Bar nord', participation_id: PART_ID },
        ]);
      case 'listVendors':
        return page([{ vendor_id: VENDOR_ID, merchant_id: MERCHANT_ID, display_name: 'Awa' }]);
      case 'getSale':
        return { ...sale(1), reversal_transaction_id: null, lines: [] };
      default:
        return sales;
    }
  });
}

const calls = (op: string) => mockGet.mock.calls.filter((c) => c[0] === op);

describe('filtres de la liste des ventes', () => {
  it('organisateur : le point de vente est envoyé à l’API ; il lit les vendeurs de ses commerçants (ADR-377)', async () => {
    route(page([sale(1)]));
    renderWithShell(<SalesList eventId={EVENT_ID} />, { roles: ['ORGANIZER_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Point de vente' }));
    await screen.findByRole('option', { name: 'Bar nord' });
    const names = screen.getAllByRole('option').map((o) => o.textContent);
    expect(names.indexOf('Bar nord')).toBeLessThan(names.indexOf('Zèbre'));
    await userEvent.click(screen.getByRole('option', { name: 'Bar nord' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEventSales',
        expect.objectContaining({ pos_id: POS_A, cursor: undefined }),
      ),
    );
    // ADR-377 (mission AU, OP-N348) : l'organisateur lit les vendeurs de ses commerçants internes ; le filtre existe.
    expect(screen.getByRole('combobox', { name: 'Vendeur' })).toBeInTheDocument();
    expect(calls('listVendors').length).toBeGreaterThan(0);
    // La colonne affiche le nom connu.
    expect(
      (await screen.findAllByTitle(POS_A)).some((e) => /Bar nord/.test(e.textContent ?? '')),
    ).toBe(true);
  });

  it('prestataire : filtre vendeur présent, vendor_id envoyé, réinitialisation', async () => {
    route(page([sale(1)]));
    renderWithShell(<SalesList eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Vendeur' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Awa' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEventSales',
        expect.objectContaining({ vendor_id: VENDOR_ID }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Effacer la période' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        'listEventSales',
        expect.objectContaining({ vendor_id: undefined, pos_id: undefined }),
      ),
    );
  });
});

describe('export CSV', () => {
  let captured: Blob[];
  beforeEach(() => {
    captured = [];
    URL.createObjectURL = jest.fn((b: Blob) => {
      captured.push(b);
      return 'blob:x';
    });
    URL.revokeObjectURL = jest.fn();
  });

  const readBlob = (b: Blob) =>
    new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(b);
    });

  it('en-tête exact et une ligne par vente chargée, sans donnée de festivalier', async () => {
    route(page([sale(1), sale(2, { status: 'REVERSED', pos_id: POS_B, pos_name: 'Zèbre' })]));
    renderWithShell(<SalesList eventId={EVENT_ID} />, { roles: ['OPERATOR_ADMIN'] });
    await userEvent.click(await screen.findByRole('combobox', { name: 'Vendeur' }));
    await screen.findByRole('option', { name: 'Awa' });
    const before = calls('listEventSales').length;
    await userEvent.click(await screen.findByRole('button', { name: 'Exporter en CSV' }));
    expect(captured).toHaveLength(1);
    const text = (await readBlob(captured[0]!)).replace(/^\uFEFF/, '');
    const lines = text.trim().split('\r\n');
    expect(lines[0]).toBe('Date;Montant;Point de vente;Commerçant;Vendeur;Terminal;Canal;Statut');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain(';1500;Bar nord;Chez Awa;Awa;Poste 1;');
    expect(lines[2]).toContain(';Zèbre;');
    expect(lines[2]).toContain(';Annulée');
    expect(calls('listEventSales').length).toBe(before);
  });

  it('bouton désactivé sur liste vide ; mention quand il reste des lignes', async () => {
    route(page([]));
    const first = renderWithShell(<SalesList eventId={EVENT_ID} />);
    await screen.findByText('Aucune vente pour ces critères.');
    expect(screen.getByRole('button', { name: 'Exporter en CSV' })).toBeDisabled();
    // CSV et Excel au moins pour tout document généré (porteur, 10/12/2026).
    expect(screen.getByRole('button', { name: 'Exporter en Excel' })).toBeDisabled();
    first.unmount();

    route(page([sale(1)], true));
    renderWithShell(<SalesList eventId={EVENT_ID} />);
    expect(await screen.findByText('Export limité aux 1 lignes chargées')).toBeInTheDocument();
  });
});

describe('noms rendus avec la vente (ADR-410)', () => {
  it.each(['ORGANIZER_ADMIN', 'SUPERVISOR'] as const)(
    '%s : liste, le vendeur, le point de vente, le commerçant et le terminal par leur nom',
    async (role) => {
      route(page([sale(1)]));
      renderWithShell(<SalesList eventId={EVENT_ID} />, { roles: [role] });
      expect(await screen.findByTitle(VENDOR_ID)).toHaveTextContent(/^Awa$/);
      expect(screen.getByTitle(POS_A)).toHaveTextContent(/^Bar nord$/);
      expect(screen.getByTitle(MERCHANT_ID)).toHaveTextContent(/^Chez Awa$/);
      expect(screen.getByText('Poste 1')).toBeInTheDocument();
      expect(calls('getMerchant')).toHaveLength(0);
      expect(calls('getDevice')).toHaveLength(0);
    },
  );

  it('sans nom : identifiant court, jamais une cellule vide', async () => {
    route(page([sale(1, { vendor_name: null })]));
    renderWithShell(<SalesList eventId={EVENT_ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByTitle(VENDOR_ID)).toHaveTextContent('vvvvvvvv');
  });

  it('détail : noms de la vente, sans lecture de la liste des vendeurs', async () => {
    route(null);
    renderWithShell(<SaleDetail transactionId={sale(1).transaction_id} />, {
      roles: ['SUPERVISOR'],
    });
    expect(await screen.findByText('Awa')).toHaveAttribute('title', VENDOR_ID);
    expect(screen.getByText('Bar nord')).toBeInTheDocument();
    expect(calls('listVendors')).toHaveLength(0);
  });
});
