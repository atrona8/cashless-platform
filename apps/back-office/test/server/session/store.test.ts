import { createSessionStore, type StaffSession } from '@/server/session/store';

const data = { accessToken: 'AT', accessTokenExpiresAt: 0, subject: 'sub-1' };

function make(opts: { idle?: number; max?: number } = {}) {
  let t = 1_000_000;
  const store = createSessionStore({
    idleMinutes: () => opts.idle ?? 30,
    now: () => t,
    maxSessions: opts.max,
    sessions: new Map<string, StaffSession>(),
  });
  return { store, advance: (ms: number) => (t += ms) };
}

describe('magasin de sessions', () => {
  it('crée et relit une session', () => {
    const { store } = make();
    const s = store.create(data);
    expect(store.get(s.id)?.subject).toBe('sub-1');
  });

  it('identifiant : 32 octets en base64url, unique', () => {
    const { store } = make();
    const ids = new Set(Array.from({ length: 50 }, () => store.create(data).id));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });

  it('expire par inactivité et supprime la session', () => {
    const { store, advance } = make({ idle: 30 });
    const s = store.create(data);
    advance(30 * 60_000 + 1);
    expect(store.get(s.id)).toBeUndefined();
    advance(-1_000_000_000);
    expect(store.get(s.id)).toBeUndefined();
  });

  it("l'activité repousse l'expiration", () => {
    const { store, advance } = make({ idle: 30 });
    const s = store.create(data);
    advance(20 * 60_000);
    expect(store.get(s.id)).toBeDefined();
    advance(20 * 60_000);
    expect(store.get(s.id)).toBeDefined();
  });

  it('inconnue : undefined ; suppression', () => {
    const { store } = make();
    expect(store.get('nope')).toBeUndefined();
    const s = store.create(data);
    store.delete(s.id);
    expect(store.get(s.id)).toBeUndefined();
  });

  it("update modifie sans changer l'identifiant", () => {
    const { store } = make();
    const s = store.create(data);
    store.update(s.id, { accessToken: 'AT2', id: 'x' } as Partial<StaffSession>);
    expect(store.get(s.id)?.accessToken).toBe('AT2');
    expect(store.get(s.id)?.id).toBe(s.id);
  });

  it('purge les sessions mortes à la création', () => {
    const sessions = new Map<string, StaffSession>();
    let t = 0;
    const store = createSessionStore({ idleMinutes: () => 5, now: () => t, sessions });
    store.create(data);
    t += 6 * 60_000;
    store.create(data);
    expect(sessions.size).toBe(1);
  });

  it('limite défensive : retire la plus ancienne', () => {
    const { store } = make({ max: 3 });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const first = store.create(data);
    store.create(data);
    store.create(data);
    const fourth = store.create(data);
    expect(store.get(first.id)).toBeUndefined();
    expect(store.get(fourth.id)).toBeDefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
