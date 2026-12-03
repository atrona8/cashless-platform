jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { renderHook, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { RequireOperation } from '@/components/require-operation';
import { DownloadLink } from '@/components/download-link';
import { renderWithShell } from '../support/render';

const mockGet = bffGet as jest.Mock;
beforeEach(() => mockGet.mockReset());

describe('ErrorBanner', () => {
  it('502 : bannière « service indisponible » et réessayer', async () => {
    const onRetry = jest.fn();
    renderWithShell(
      <ErrorBanner error={new ApiFailure({ status: 502, code: 'X' })} onRetry={onRetry} />,
    );
    expect(screen.getByText(/momentanément indisponible/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('erreur réseau (status 0) : même bannière', () => {
    renderWithShell(<ErrorBanner error={new ApiFailure({ status: 0, code: 'NETWORK_ERROR' })} />);
    expect(screen.getByText(/momentanément indisponible/)).toBeInTheDocument();
  });

  it('404 → NotFound ; 403 → AccessDenied + onForbidden', () => {
    const a = renderWithShell(
      <ErrorBanner error={new ApiFailure({ status: 404, code: 'NOT_FOUND' })} />,
      {
        locale: 'en',
      },
    );
    expect(screen.getByText('This item could not be found.')).toBeInTheDocument();
    a.unmount();
    const b = renderWithShell(
      <ErrorBanner error={new ApiFailure({ status: 403, code: 'FORBIDDEN' })} />,
      {
        locale: 'en',
      },
    );
    expect(screen.getByText('You do not have access to this page.')).toBeInTheDocument();
    expect(b.onForbidden).toHaveBeenCalledTimes(1);
  });

  it('code inconnu : message générique avec le code', () => {
    renderWithShell(<ErrorBanner error={new ApiFailure({ status: 500, code: 'ZZZ' })} />);
    expect(screen.getByText('Erreur ZZZ')).toBeInTheDocument();
  });
});

describe('composants communs', () => {
  it('DataTable : lignes, puis état vide propre', () => {
    const cols = [{ key: 'n', header: 'Nom', cell: (r: { n: string }) => r.n }];
    const { rerender } = renderWithShell(<DataTable columns={cols} rows={[{ n: 'Alice' }]} />);
    expect(screen.getByText('Alice')).toBeInTheDocument();
    rerender(<DataTable columns={cols} rows={[]} />);
    expect(screen.getByText('Rien à afficher pour le moment.')).toBeInTheDocument();
  });

  it('LoadMore : caché sans suite, bouton sinon', async () => {
    const onLoadMore = jest.fn();
    const { rerender } = renderWithShell(
      <LoadMore hasMore={false} onLoadMore={onLoadMore} loading={false} />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<LoadMore hasMore onLoadMore={onLoadMore} loading={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Charger la suite' }));
    expect(onLoadMore).toHaveBeenCalled();
  });

  it('Money suit la langue', () => {
    renderWithShell(<Money minor={1500} currency="XOF" />, { locale: 'en' });
    expect(screen.getByText(/1,500\sFCFA/)).toBeInTheDocument();
  });

  it('RequireOperation : AccessDenied sans le rôle, contenu avec', () => {
    const a = renderWithShell(<RequireOperation op="listAnomalies">secret</RequireOperation>, {
      roles: ['SUPERVISOR'],
    });
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.getByText(/pas accès/)).toBeInTheDocument();
    a.unmount();
    renderWithShell(<RequireOperation op="listAnomalies">secret</RequireOperation>, {
      roles: ['OPERATOR_ADMIN'],
    });
    expect(screen.getByText('secret')).toBeInTheDocument();
  });

  it('DownloadLink pointe vers le relais', () => {
    renderWithShell(
      <DownloadLink op="exportAccounting" params={{ format: 'csv' }}>
        Télécharger
      </DownloadLink>,
    );
    expect(screen.getByRole('link', { name: 'Télécharger' })).toHaveAttribute(
      'href',
      '/api/bff/exportAccounting?format=csv',
    );
  });
});

describe('useCursorList', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {children}
    </QueryClientProvider>
  );

  it('deux pages puis fin ; curseur rendu tel quel', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [1, 2], next_cursor: 'c1', has_more: true })
      .mockResolvedValueOnce({ data: [3], next_cursor: null, has_more: false });
    const { result } = renderHook(() => useCursorList<number>('listEvents', { operator_id: 'o' }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.items).toEqual([1, 2]));
    expect(result.current.hasMore).toBe(true);
    expect(mockGet).toHaveBeenNthCalledWith(1, 'listEvents', {
      operator_id: 'o',
      cursor: undefined,
      limit: 50,
    });
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toEqual([1, 2, 3]));
    expect(result.current.hasMore).toBe(false);
    expect(mockGet).toHaveBeenNthCalledWith(2, 'listEvents', {
      operator_id: 'o',
      cursor: 'c1',
      limit: 50,
    });
  });

  it('changement de params : liste repartie de zéro', async () => {
    mockGet.mockImplementation(async (_op, p: { status?: string }) => ({
      data: [p.status ?? 'tous'],
      has_more: false,
    }));
    const { result, rerender } = renderHook(
      ({ status }: { status?: string }) => useCursorList<string>('listAnomalies', { status }),
      { wrapper, initialProps: { status: 'a' } as { status?: string } },
    );
    await waitFor(() => expect(result.current.items).toEqual(['a']));
    rerender({ status: 'b' });
    await waitFor(() => expect(result.current.items).toEqual(['b']));
  });

  it('liste vide : items vide, pas de suite', async () => {
    mockGet.mockResolvedValue({ data: [], has_more: false });
    const { result } = renderHook(() => useCursorList<number>('listEvents', {}), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
    expect(result.current.hasMore).toBe(false);
  });
});
