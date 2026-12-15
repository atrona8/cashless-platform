// Mission E (WP11, T055/T057) : réplication de la liaison jeton de session / terminal vers
// `edge_staff_session` (page de référence, champ `staff_sessions`, migration centrale 0130).
import { makeRep, q, uid, type Rep } from './_support/harness';
import { STAFF_SESSION_RETENTION_HOURS } from '../../src/replication/delta-purge';

let r: Rep | undefined;
afterEach(async () => {
  await r?.close();
  r = undefined;
});

const HOUR = 3_600_000;
const iso = (offsetMs: number): string => new Date(Date.now() + offsetMs).toISOString();
const session = (jti: string, o: { expires?: number; revoked?: number | null } = {}) => ({
  jti,
  user_id: uid(),
  device_id: uid(),
  expires_at: iso(o.expires ?? 6 * HOUR),
  revoked_at: o.revoked === undefined || o.revoked === null ? null : iso(o.revoked),
});
const rows = (rep: Rep) =>
  q<{ jti: string; revoked_at: Date | null }>(
    rep,
    'SELECT jti, revoked_at FROM edge_staff_session ORDER BY jti',
  );

describe('liaison des sessions du personnel', () => {
  it('la page applique la liaison', async () => {
    r = await makeRep();
    r.feed.queue.push(
      r.page({}, { to_change_seq: 1, staff_sessions: [session('j-1'), session('j-2')] }),
    );
    await r.svc.pullOnce();
    expect((await rows(r)).map((x) => x.jti)).toEqual(['j-1', 'j-2']);
  });

  it('une page sans le champ n’efface rien', async () => {
    r = await makeRep();
    r.feed.queue.push(r.page({}, { to_change_seq: 1, staff_sessions: [session('j-1')] }));
    r.feed.queue.push(r.page({}, { to_change_seq: 2 }));
    await r.svc.pullOnce();
    await r.svc.pullOnce();
    expect(await rows(r)).toHaveLength(1);
  });

  it('la révocation propagée à la page suivante ferme l’accès', async () => {
    r = await makeRep();
    const s = session('j-1');
    r.feed.queue.push(r.page({}, { to_change_seq: 1, staff_sessions: [s] }));
    r.feed.queue.push(
      r.page({}, { to_change_seq: 2, staff_sessions: [{ ...s, revoked_at: iso(-1000) }] }),
    );
    await r.svc.pullOnce();
    expect((await rows(r))[0]!.revoked_at).toBeNull();
    await r.svc.pullOnce();
    expect((await rows(r))[0]!.revoked_at).not.toBeNull();
  });

  it('une page rejouée (plus ancienne) ne remet jamais revoked_at à NULL', async () => {
    r = await makeRep();
    const s = session('j-1');
    r.feed.queue.push(
      r.page({}, { to_change_seq: 1, staff_sessions: [{ ...s, revoked_at: iso(-1000) }] }),
    );
    r.feed.queue.push(r.page({}, { to_change_seq: 2, staff_sessions: [s] }));
    await r.svc.pullOnce();
    await r.svc.pullOnce();
    expect((await rows(r))[0]!.revoked_at).not.toBeNull();
  });

  it('une ligne mal formée refuse la page entière', async () => {
    r = await makeRep();
    r.feed.queue.push(
      r.page({}, { to_change_seq: 1, staff_sessions: [{ ...session('j-1'), user_id: 'x' }] }),
    );
    await r.svc.pullOnce().catch(() => undefined);
    expect(await rows(r)).toHaveLength(0);
  });
});

describe('purge des liaisons expirées', () => {
  it(`garde ${STAFF_SESSION_RETENTION_HOURS} h après l'expiration, jamais une session ouverte`, async () => {
    r = await makeRep();
    const old = session('j-old', { expires: -(STAFF_SESSION_RETENTION_HOURS + 1) * HOUR });
    const recent = session('j-recent', { expires: -2 * HOUR });
    const open = session('j-open');
    r.feed.queue.push(r.page({}, { to_change_seq: 1, staff_sessions: [old, recent, open] }));
    r.feed.queue.push(r.page({}, { to_change_seq: 2 }));
    await r.svc.pullOnce(); // la purge passe après l'écriture de la page
    await r.svc.pullOnce();
    expect((await rows(r)).map((x) => x.jti)).toEqual(['j-open', 'j-recent']);
  });

  it('une session révoquée mais non expirée n’est pas purgée', async () => {
    r = await makeRep();
    r.feed.queue.push(
      r.page({}, { to_change_seq: 1, staff_sessions: [session('j-rev', { revoked: -1000 })] }),
    );
    await r.svc.pullOnce();
    expect(await rows(r)).toHaveLength(1);
  });
});
