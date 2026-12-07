import { createMemorySessionStore } from '@/server/session/memory-store';
import { isSessionAlive, type StaffSession } from '@/server/session/store';

const data = { accessToken: 'AT', accessTokenExpiresAt: 0, subject: 'sub-1', authTime: 5 };
const HOUR = 3_600_000;

function make(opts: { idle?: number; max?: number } = {}) {
  let t = 1_000_000;
  const store = createMemorySessionStore({
    idleMinutes: () => opts.idle ?? 30,
    now: () => t,
    maxSessions: opts.max,
    sessions: new Map<string, StaffSession>(),
  });
  return { store, advance: (ms: number) => (t += ms) };
}

describe('magasin de sessions en mémoire', () => {
  it('crée et relit une session', async () => {
    const { store } = make();
    const s = await store.create(data);
    expect((await store.get(s.id))?.subject).toBe('sub-1');
    expect((await store.get(s.id))?.authTime).toBe(5);
  });

  it('identifiant : 32 octets en base64url, unique', async () => {
    const { store } = make();
    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) ids.add((await store.create(data)).id);
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('expire par inactivité et supprime la session', async () => {
    const { store, advance } = make({ idle: 30 });
    const s = await store.create(data);
    advance(30 * 60_000 + 1);
    expect(await store.get(s.id)).toBeUndefined();
    advance(-1_000_000_000);
    expect(await store.get(s.id)).toBeUndefined();
  });

  it("l'activité repousse l'inactivité", async () => {
    const { store, advance } = make({ idle: 30 });
    const s = await store.create(data);
    advance(20 * 60_000);
    expect(await store.get(s.id)).toBeDefined();
    advance(20 * 60_000);
    expect(await store.get(s.id)).toBeDefined();
  });

  it('durée absolue : fermée 12 h + 1 s après la connexion malgré une activité continue', async () => {
    const { store, advance } = make({ idle: 30 });
    const s = await store.create(data);
    for (let i = 0; i < 24; i++) {
      advance(29 * 60_000);
      expect(await store.get(s.id)).toBeDefined();
    }
    advance(12 * HOUR - 24 * 29 * 60_000 + 1_000); // 12 h + 1 s après la création, vue il y a 24 min
    expect(await store.get(s.id)).toBeUndefined();
  });

  it('inconnue : undefined ; suppression', async () => {
    const { store } = make();
    expect(await store.get('nope')).toBeUndefined();
    const s = await store.create(data);
    await store.delete(s.id);
    expect(await store.get(s.id)).toBeUndefined();
  });

  it("update modifie sans changer l'identifiant, createdAt ni subject", async () => {
    const { store, advance } = make();
    const s = await store.create(data);
    advance(1_000);
    await store.update(s.id, {
      accessToken: 'AT2',
      authTime: 99,
      id: 'x',
      createdAt: 1,
      subject: 'autre',
    } as Partial<StaffSession>);
    const got = await store.get(s.id);
    expect(got?.accessToken).toBe('AT2');
    expect(got?.authTime).toBe(99);
    expect(got?.id).toBe(s.id);
    expect(got?.createdAt).toBe(s.createdAt);
    expect(got?.subject).toBe('sub-1');
  });

  it('purge les sessions mortes à la création', async () => {
    const sessions = new Map<string, StaffSession>();
    let t = 0;
    const store = createMemorySessionStore({ idleMinutes: () => 5, now: () => t, sessions });
    await store.create(data);
    t += 6 * 60_000;
    await store.create(data);
    expect(sessions.size).toBe(1);
  });

  it('limite défensive : retire la plus ancienne', async () => {
    const { store } = make({ max: 3 });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const first = await store.create(data);
    await store.create(data);
    await store.create(data);
    const fourth = await store.create(data);
    expect(await store.get(first.id)).toBeUndefined();
    expect(await store.get(fourth.id)).toBeDefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('isSessionAlive', () => {
  it('morte à 12 h pile ou à l’inactivité pile, vivante juste avant', () => {
    const s = { createdAt: 0, lastSeenAt: 12 * HOUR - 60_000 };
    expect(isSessionAlive(s, 12 * HOUR - 1, 30)).toBe(true);
    expect(isSessionAlive(s, 12 * HOUR, 30)).toBe(false);
    expect(isSessionAlive({ createdAt: 0, lastSeenAt: 0 }, 30 * 60_000, 30)).toBe(false);
    expect(isSessionAlive({ createdAt: 0, lastSeenAt: 0 }, 30 * 60_000 - 1, 30)).toBe(true);
  });
});
