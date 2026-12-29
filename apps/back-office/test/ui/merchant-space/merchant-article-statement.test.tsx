jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MerchantArticleStatement } from '@/features/merchant-payouts/merchant-article-statement';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { DEMO_OPERATOR_ID, makeProfile, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const MERCHANT = '66666666-6666-4666-8666-666666666666';
const EV = '16f8c5d4-0000-4000-8000-000000000001';
const profile = {
  ...makeProfile(['MERCHANT_ADMIN']),
  assignments: [
    { role: 'MERCHANT_ADMIN' as const, scope_type: 'MERCHANT' as const, scope_id: MERCHANT },
  ],
};
const line = (over: Record<string, unknown>) => ({
  item_id: 'cccccccc-0000-4000-8000-000000000001',
  label_fr: 'Bière',
  label_en: 'Beer',
  vat_rate_bps: 1800,
  sold_quantity: 3,
  sold_amount: 9000,
  voided_quantity: 1,
  voided_amount: 3000,
  net_quantity: 2,
  net_amount: 6000,
  net_tax_amount: 915,
  net_amount_excl_tax: 5085,
  ...over,
});
const noDetail = line({
  item_id: null,
  label_fr: null,
  label_en: null,
  vat_rate_bps: null,
  sold_quantity: null,
  sold_amount: 2500,
  voided_quantity: null,
  voided_amount: 0,
  net_quantity: null,
  net_amount: 2500,
  net_tax_amount: null,
  net_amount_excl_tax: null,
});
const show = () =>
  renderWithShell(
    <MerchantArticleStatement operator_id={DEMO_OPERATOR_ID} event_id={EV} party_id={MERCHANT} />,
    { profile },
  );
const digits = (el: HTMLElement) => el.textContent!.replace(/\D/g, '');

const ask = () =>
  userEvent.click(screen.getByRole('button', { name: 'Afficher le détail par article' }));
const row = (text: string) => screen.getByText(text).closest('tr') as HTMLElement;
const cellsOf = (text: string) => within(row(text)).getAllByRole('cell').slice(1);

beforeEach(() => get.mockReset());

describe('relevé par article (FR-027)', () => {
  it('articles, taux, ligne sans détail et total ; demande limitée au commerçant', async () => {
    get.mockResolvedValue({
      event_id: EV,
      party_id: MERCHANT,
      currency: 'XOF',
      data: [line({}), noDetail],
    });
    show();
    // Rien n'est demandé avant le clic.
    expect(get).not.toHaveBeenCalled();
    await ask();
    const beer = (await screen.findByText('Bière')).closest('tr') as HTMLElement;
    expect(within(beer).getByText('Taxe 18 %')).toBeInTheDocument();
    expect(within(beer).getByText('Quantité : 3')).toBeInTheDocument();
    const rest = screen.getByText('Ventes sans détail d’article').closest('tr') as HTMLElement;
    expect(within(rest).queryByText(/Quantité|Taxe/)).not.toBeInTheDocument();
    expect(cellsOf('Bière').slice(3).map(digits)).toEqual(['915', '5085']);
    expect(
      cellsOf('Ventes sans détail d’article')
        .slice(3)
        .map((c) => c.textContent),
    ).toEqual(['—', '—']);
    // Total de taxe jamais présenté comme complet quand une vente n'a pas de détail.
    expect(cellsOf('Total').slice(0, 3).map(digits)).toEqual(['11500', '3000', '8500']);
    expect(
      cellsOf('Total')
        .slice(3)
        .map((c) => c.textContent),
    ).toEqual(['—', '—']);
    expect(screen.getByText(/Total de la taxe non calculé/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getMerchantArticleStatement', {
      operator_id: DEMO_OPERATOR_ID,
      event_id: EV,
      party_id: MERCHANT,
    });
    expect(screen.getByRole('button', { name: 'Exporter par article (CSV)' })).toBeEnabled();
  });

  it('toutes les ventes détaillées : total de la taxe et du hors taxe donnés', async () => {
    get.mockResolvedValue({
      event_id: EV,
      party_id: MERCHANT,
      currency: 'XOF',
      data: [line({}), line({ vat_rate_bps: 0, net_tax_amount: 0, net_amount_excl_tax: 6000 })],
    });
    show();
    await ask();
    await screen.findByText('Total');
    expect(cellsOf('Total').slice(3).map(digits)).toEqual(['915', '11085']);
    expect(screen.queryByText(/Total de la taxe non calculé/)).not.toBeInTheDocument();
  });

  it('chargement puis erreur : « Réessayer » relance la lecture, une seule fois', async () => {
    let fail!: (error: unknown) => void;
    get.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    show();
    await ask();
    expect(screen.getByRole('status')).toHaveTextContent('Calcul en cours…');
    fail(new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }));
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(get).toHaveBeenCalledTimes(1);
    get.mockResolvedValueOnce({ event_id: EV, party_id: MERCHANT, currency: 'XOF', data: [] });
    await userEvent.click(retry);
    expect(await screen.findByText('Aucune vente pour cet événement.')).toBeInTheDocument();
  });

  const busy = () =>
    new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE', retryAfterSeconds: 0.05 });
  const empty = { event_id: EV, party_id: MERCHANT, currency: 'XOF', data: [] };

  it('503 : « préparation en cours », puis nouvel essai seul', async () => {
    get.mockRejectedValueOnce(
      new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE', retryAfterSeconds: 0.4 }),
    );
    get.mockResolvedValueOnce(empty);
    show();
    await ask();
    expect(await screen.findByText(/Préparation en cours/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Aucune vente pour cet événement.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('503 répété : 3 nouveaux essais au plus, puis « Réessayer »', async () => {
    get.mockRejectedValue(busy());
    show();
    await ask();
    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(get).toHaveBeenCalledTimes(4);
    get.mockResolvedValue(empty);
    await userEvent.click(retry);
    expect(await screen.findByText('Aucune vente pour cet événement.')).toBeInTheDocument();
  });

  describe('téléchargement CSV', () => {
    const realFetch = global.fetch;
    afterEach(() => {
      global.fetch = realFetch;
    });
    const refused = (retryAfter = '0') => ({
      ok: false,
      status: 503,
      headers: new Headers({ 'retry-after': retryAfter }),
      json: async () => ({ code: 'SERVICE_UNAVAILABLE' }),
    });
    const file = {
      ok: true,
      status: 200,
      headers: new Headers(),
      blob: async () => new Blob(['a']),
    };
    const exportCsv = () =>
      userEvent.click(screen.getByRole('button', { name: 'Exporter par article (CSV)' }));
    beforeAll(() => {
      URL.createObjectURL = () => 'blob:x';
      URL.revokeObjectURL = () => undefined;
    });

    it('503 puis fichier : préparation affichée, un seul fichier', async () => {
      const fetched = jest.fn().mockResolvedValueOnce(refused('0.4')).mockResolvedValue(file);
      global.fetch = fetched as never;
      show();
      await exportCsv();
      expect(await screen.findByText(/Préparation en cours/)).toBeInTheDocument();
      expect(await screen.findByText(/Fichier téléchargé/)).toBeInTheDocument();
      expect(fetched).toHaveBeenCalledTimes(2);
      expect(screen.queryByText(/Préparation en cours/)).not.toBeInTheDocument();
    });

    it('503 répété : 4 demandes, puis « Réessayer »', async () => {
      const fetched = jest.fn().mockResolvedValue(refused());
      global.fetch = fetched as never;
      show();
      await exportCsv();
      const retry = await screen.findByRole('button', { name: 'Réessayer' });
      expect(fetched).toHaveBeenCalledTimes(4);
      fetched.mockResolvedValue(file);
      await userEvent.click(retry);
      expect(await screen.findByText(/Fichier téléchargé/)).toBeInTheDocument();
    });

    it('page quittée pendant l’attente : plus aucun essai', async () => {
      const fetched = jest.fn().mockResolvedValue(refused('0.05'));
      global.fetch = fetched as never;
      const view = show();
      await exportCsv();
      await screen.findByText(/Préparation en cours/);
      view.unmount();
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(fetched).toHaveBeenCalledTimes(1);
    });
  });

  it('aucune vente : message, export inactif', async () => {
    get.mockResolvedValue({ event_id: EV, party_id: MERCHANT, currency: 'XOF', data: [] });
    show();
    await ask();
    expect(await screen.findByText('Aucune vente pour cet événement.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exporter par article (CSV)' })).toBeDisabled();
  });
});
