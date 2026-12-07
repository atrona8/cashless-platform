import { act, renderHook, waitFor } from '@testing-library/react';
import { ApiFailure } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';

const ORIGIN = window.location.origin;
const reauthFailure = () => new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' });

let openSpy: jest.SpyInstance;
beforeEach(() => {
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  openSpy = jest.spyOn(window, 'open').mockReturnValue({} as Window);
});
afterEach(() => jest.restoreAllMocks());

const message = (data: unknown, origin = ORIGIN) =>
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin }));
  });

describe('useWrite', () => {
  it('une clé par action, créée au montage et gardée pour tous les essais', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }))
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    expect(result.current.state.failure?.code).toBe('NETWORK_ERROR');
    await act(() => result.current.submit());
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
    expect(run.mock.calls[0][0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  // OP-N267 : un 4xx définitif est enregistré et rejoué par l'API sous sa clé ; la correction exige une nouvelle clé.
  it('refus définitif (422) : nouvelle clé à l’essai suivant, puis gardée', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }))
      .mockRejectedValueOnce(new ApiFailure({ status: 503, code: 'UNAVAILABLE' }))
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    await act(() => result.current.submit());
    await act(() => result.current.submit());
    expect(run.mock.calls[1][0]).not.toBe(run.mock.calls[0][0]);
    expect(run.mock.calls[2][0]).toBe(run.mock.calls[1][0]);
  });

  it.each([
    [409, 'IDEMPOTENCY_KEY_IN_PROGRESS'],
    [429, 'RATE_LIMITED'],
    [500, 'INTERNAL_ERROR'],
  ])('%i %s : même clé (l’écriture a pu avoir lieu ou est en cours)', async (status, code) => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new ApiFailure({ status, code }))
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    await act(() => result.current.submit());
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
  });

  it('un second submit pendant l’attente est ignoré (une seule écriture)', async () => {
    let release: (v: string) => void = () => undefined;
    const run = jest.fn(() => new Promise<string>((r) => (release = r)));
    const { result } = renderHook(() => useWrite(run));
    let first!: Promise<string | undefined>;
    act(() => {
      first = result.current.submit();
    });
    await act(async () => {
      expect(await result.current.submit()).toBeUndefined();
    });
    expect(run).toHaveBeenCalledTimes(1);
    expect(result.current.state.pending).toBe(true);
    await act(async () => {
      release('fini');
      expect(await first).toBe('fini');
    });
    expect(result.current.state.pending).toBe(false);
  });

  it('REAUTH_REQUIRED : ouvre /auth/reauth, needsReauth ; message de même origine → même clé', async () => {
    const run = jest.fn().mockRejectedValueOnce(reauthFailure()).mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    expect(openSpy).toHaveBeenCalledWith('/auth/reauth', expect.any(String), expect.any(String));
    expect(result.current.state.needsReauth).toBe(true);
    message({ type: 'bo-reauth-done' });
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
    await waitFor(() =>
      expect(result.current.state).toEqual({ pending: false, failure: null, needsReauth: false }),
    );
  });

  it('message d’une autre origine ou d’un autre type : ignoré', async () => {
    const run = jest.fn().mockRejectedValueOnce(reauthFailure()).mockResolvedValue('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    message({ type: 'bo-reauth-done' }, 'https://evil.example');
    message({ type: 'autre' });
    message('bo-reauth-done');
    message(null);
    await act(async () => undefined);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('message sans réauthentification en attente : aucune écriture', async () => {
    const run = jest.fn().mockResolvedValue('ok');
    renderHook(() => useWrite(run));
    message({ type: 'bo-reauth-done' });
    await act(async () => undefined);
    expect(run).not.toHaveBeenCalled();
  });

  it('fenêtre bloquée : needsReauth ; reauthenticate() rouvre sur le clic', async () => {
    openSpy.mockReturnValue(null);
    const run = jest.fn().mockRejectedValueOnce(reauthFailure()).mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    expect(result.current.state.needsReauth).toBe(true);
    openSpy.mockReturnValue({} as Window);
    act(() => result.current.reauthenticate());
    expect(openSpy).toHaveBeenCalledTimes(2);
    message({ type: 'bo-reauth-done' });
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
  });

  it('écouteur retiré au démontage ; aucun jeton ni stockage du navigateur', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const run = jest.fn().mockRejectedValueOnce(reauthFailure()).mockResolvedValue('ok');
    const { result, unmount } = renderHook(() => useWrite(run));
    await act(() => result.current.submit());
    unmount();
    message({ type: 'bo-reauth-done' });
    expect(run).toHaveBeenCalledTimes(1);
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
