import { screen, waitFor } from '@testing-library/react';
import { ObjectLabel } from '@/components/object-label';
import { bffGet } from '@/lib/api/bff-client';
import * as names from '@/lib/names/use-object-name';
import { renderWithShell } from '../support/render';

jest.mock('@/lib/api/bff-client');
const get = bffGet as jest.Mock;
const uuid = (n: number) => `${String(n).padStart(8, '0')}-aaaa-4bbb-8ccc-0123456789ab`;

beforeEach(() => get.mockReset());

describe('NFR-004 : une lecture par objet', () => {
  it('50 objets distincts : 50 lectures au plus', async () => {
    get.mockImplementation((_op: string, p: { event_id: string }) =>
      Promise.resolve({ name: `E${p.event_id.slice(0, 8)}` }),
    );
    renderWithShell(
      <>
        {Array.from({ length: 50 }, (_, i) => (
          <ObjectLabel key={i} type="event" id={uuid(i + 1)} />
        ))}
      </>,
    );
    expect(await screen.findByText('E00000050 · 00000050')).toBeInTheDocument();
    expect(get.mock.calls.length).toBeLessThanOrEqual(50);
    expect(get).toHaveBeenCalledTimes(50);
  });

  it('10 libellés du même objet : 1 lecture', async () => {
    get.mockResolvedValue({ name: 'Gala' });
    renderWithShell(
      <>
        {Array.from({ length: 10 }, (_, i) => (
          <ObjectLabel key={i} type="event" id={uuid(1)} />
        ))}
      </>,
    );
    await waitFor(() => expect(screen.getAllByText('Gala · 00000001')).toHaveLength(10));
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('personnes : une lecture de listUsers pour tous les libellés', async () => {
    get.mockResolvedValue({
      data: [
        { user_id: uuid(1), display_name: 'Awa' },
        { user_id: uuid(2), display_name: 'Moussa' },
      ],
      has_more: false,
    });
    renderWithShell(
      <>
        <ObjectLabel type="user" id={uuid(1)} />
        <ObjectLabel type="user" id={uuid(2)} />
      </>,
    );
    expect(await screen.findByText('Moussa · 00000002')).toBeInTheDocument();
    expect(screen.getByText('Awa · 00000001')).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('personnes : page suivante seulement si le curseur existe, jamais plus de 5 pages', async () => {
    get.mockImplementation((_op: string, p: { cursor?: string }) =>
      Promise.resolve({ data: [], has_more: true, next_cursor: `c${p.cursor ?? ''}x` }),
    );
    renderWithShell(<ObjectLabel type="user" id={uuid(9)} />);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(5));
    await new Promise((r) => setTimeout(r, 30));
    expect(get).toHaveBeenCalledTimes(5);
    expect(get.mock.calls.every((c) => c[1].limit === 100)).toBe(true);
    expect(screen.getByText('00000009')).toBeInTheDocument();
  });
});

describe('NFR-007 : aucune fuite', () => {
  it('seul display_name apparaît ; rien dans le stockage, la console ni l’URL', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    localStorage.clear();
    sessionStorage.clear();
    get.mockResolvedValue({
      data: [
        {
          user_id: uuid(1),
          display_name: 'Awa Diop',
          email: 'awa@example.org',
          phone: '+221700000000',
        },
      ],
      has_more: false,
    });
    const { container, queryClient } = renderWithShell(<ObjectLabel type="user" id={uuid(1)} />);
    expect(await screen.findByText('Awa Diop · 00000001')).toBeInTheDocument();
    const html = container.innerHTML;
    expect(html).not.toContain('awa@example.org');
    expect(html).not.toContain('+221700000000');
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toMatch(/awa@example|221700000000/);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    expect(window.location.href).not.toContain('Awa');
    for (const c of get.mock.calls) expect(JSON.stringify(c)).not.toContain('Awa');
    spies.forEach((s) => s.mockRestore());
  });

  it('expose useObjectName avec la signature attendue', () => {
    expect(typeof names.useObjectName).toBe('function');
  });
});
