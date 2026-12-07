jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen } from '@testing-library/react';
import { bffGet } from '@/lib/api/bff-client';
import { MediaDetail } from '@/features/media/media-detail';
import { MediaList } from '@/features/media/media-list';
import { MEDIA_ID, media } from './fixtures';
import { navigationSpies } from '../support/navigation';
import { DEMO_OPERATOR_ID, renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const BATCH = 'aaaaaaaa-0000-4000-8000-000000000001';
const ID = MEDIA_ID;

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.search = '';
  navigationSpies.pathname = '/fr/media';
});

describe('liste des bracelets', () => {
  it('appelle listMedia avec operator_id, batch_id et status', async () => {
    navigationSpies.search = `batch_id=${BATCH}&status=SUSPENDED`;
    get.mockResolvedValue({ data: [media('SUSPENDED')], has_more: false, next_cursor: null });
    renderWithShell(<MediaList />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText('Suspendu', { selector: 'span' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      'listMedia',
      expect.objectContaining({
        operator_id: DEMO_OPERATOR_ID,
        batch_id: BATCH,
        status: 'SUSPENDED',
      }),
    );
    expect(screen.getByRole('link', { name: 'bbbbbbbb' })).toHaveAttribute(
      'href',
      `/fr/media/${ID}`,
    );
  });

  it('un batch_id mal formé n envoie aucun appel de filtre', async () => {
    get.mockResolvedValue({ data: [], has_more: false, next_cursor: null });
    renderWithShell(<MediaList />, { roles: ['SUPERVISOR'] });
    await screen.findByText('Aucun bracelet pour ce filtre.');
    get.mockClear();
    fireEvent.change(screen.getByLabelText('Lot (identifiant)'), {
      target: { value: 'pas-un-uuid' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filtrer' }));
    expect(await screen.findByText("L'identifiant du lot est mal formé.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(navigationSpies.replace).not.toHaveBeenCalled();
  });

  it('la plateforme sans prestataire : message, aucun appel', () => {
    renderWithShell(<MediaList />, { roles: ['OPERATOR_ADMIN'], operatorId: null });
    expect(screen.getByText(/Aucun prestataire/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe('fiche d un bracelet', () => {
  it('état en mot coloré dans l en-tête, sans attribut style', async () => {
    get.mockResolvedValue({ ...media('BLACKLISTED'), status_history: [] });
    const { container } = renderWithShell(<MediaDetail mediaId={ID} />, { roles: ['SUPERVISOR'] });
    const word = await screen.findByText('En liste noire', { selector: 'span' });
    expect(word.className).toMatch(/text-red/);
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('rend l historique, sans identité', async () => {
    get.mockResolvedValue({
      ...media('BLACKLISTED'),
      status_history: [
        { from_status: null, to_status: 'ACTIVE', reason: null, at: '2026-12-01T10:00:00Z' },
        {
          from_status: 'ACTIVE',
          to_status: 'BLACKLISTED',
          reason: 'vol signalé',
          actor_id: '99999999-0000-4000-8000-000000000001',
          at: '2026-12-02T10:00:00Z',
        },
      ],
    });
    renderWithShell(<MediaDetail mediaId={ID} />, { roles: ['SUPERVISOR'] });
    expect(await screen.findByText(/vol signalé/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getMediaAdmin', {
      operator_id: DEMO_OPERATOR_ID,
      media_id: ID,
    });
    expect(screen.getByText('Historique des statuts')).toBeInTheDocument();
    expect(screen.queryByText(/uid|identité|mot de passe/i)).toBeNull();
  });
});

describe('libellé des objets', () => {
  it('événement du bracelet : identifiant abrégé, identifiant complet en title', async () => {
    const EVENT = 'eeeeeeee-0000-4000-8000-000000000001';
    get.mockResolvedValue({
      data: [{ ...media(), event_id: EVENT }],
      has_more: false,
      next_cursor: null,
    });
    renderWithShell(<MediaList />, { roles: ['SUPERVISOR'] });
    expect((await screen.findAllByTitle(EVENT))[0]).toHaveTextContent('eeeeeeee');
  });
});
