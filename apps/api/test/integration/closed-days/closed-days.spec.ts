// Jours fermés (`listClosedDays`, `addClosedDay`, `removeClosedDay` ; mission 14i, WP05 ; FR-016, FR-017) :
// trois natures, doublons, pays invalide, rôles refusés, réauthentification récente, audit, idempotence.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ISO_3166_ALPHA2 } from '../../../src/platform/closed-days/iso3166';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const COUNTRY = 'SN';
const year = new Date().getUTCFullYear();

describe('jours fermés', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const nowS = () => Math.floor(Date.now() / 1000);
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const list = (token: string, query: string) =>
    request(app.getHttpServer()).get(`/v1/platform/closed-days?${query}`).set(auth(token));
  const add = (token: string, body: unknown, key: string = randomUUID()) =>
    request(app.getHttpServer())
      .post('/v1/platform/closed-days')
      .set({ ...auth(token), 'Idempotency-Key': key })
      .send(body as object);
  const remove = (token: string, id: string, key: string = randomUUID()) =>
    request(app.getHttpServer())
      .delete(`/v1/platform/closed-days/${id}`)
      .set({ ...auth(token), 'Idempotency-Key': key });
  const count = async () =>
    Number((await ownerRows<{ n: string }>(`SELECT count(*)::text AS n FROM closed_day`))[0]!.n);
  const audits = (action: string) =>
    ownerRows<{ operator_id: string | null; object_id: string; t: string }>(
      `SELECT operator_id, object_id::text, a::text AS t FROM audit_log a WHERE action = $1`,
      [action],
    );

  beforeAll(async () => {
    w = await createMediaWorld();
    await ownerRows(`DELETE FROM closed_day`);
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('la liste ISO embarquée compte 249 codes', () => {
    expect(ISO_3166_ALPHA2.size).toBe(249);
    for (const code of ['SN', 'FR', 'CI', 'ML', 'GB', 'US'])
      expect(ISO_3166_ALPHA2.has(code)).toBe(true);
    for (const code of ['XX', 'ZZ', 'AA', 'UK', 'sn'])
      expect(ISO_3166_ALPHA2.has(code)).toBe(false);
  });

  it('pays sans ligne : liste vide, bandeau de dates manquantes', async () => {
    const res = await list(w.platformAdmin.token, `country_code=${COUNTRY}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], missing_dated_for_year: true });
    expect(contractViolations('ClosedDayList', res.body)).toEqual([]);
  });

  it('ajoute les trois natures (201, forme du contrat), journalisées dans la chaîne de la plateforme', async () => {
    const weekly = await add(w.platformAdmin.token, {
      country_code: COUNTRY,
      kind: 'WEEKLY',
      weekday: 7,
      label: '  Dimanche  ',
    });
    expect(weekly.status).toBe(201);
    expect(contractViolations('ClosedDay', weekly.body)).toEqual([]);
    expect(weekly.body).toMatchObject({
      country_code: COUNTRY,
      kind: 'WEEKLY',
      weekday: 7,
      month_day: null,
      on_date: null,
      label: 'Dimanche',
    });
    const fixed = await add(w.platformAdmin.token, {
      country_code: COUNTRY,
      kind: 'FIXED',
      month_day: '04-04',
      label: 'Fête de l’indépendance',
    });
    expect(fixed.status).toBe(201);
    expect(fixed.body).toMatchObject({ kind: 'FIXED', month_day: '04-04', weekday: null });
    const dated = await add(w.platformAdmin.token, {
      country_code: COUNTRY,
      kind: 'DATED',
      on_date: `${year}-06-15`,
      label: 'Tabaski',
    });
    expect(dated.status).toBe(201);
    expect(dated.body).toMatchObject({ kind: 'DATED', on_date: `${year}-06-15`, month_day: null });
    expect(contractViolations('ClosedDay', dated.body)).toEqual([]);

    const ids = [weekly, fixed, dated].map((r) => r.body.closed_day_id as string);
    // Le journal est commun à la base : seules les trois lignes de ce test sont lues.
    const trail = (await audits('CLOSED_DAY_ADDED')).filter((row) => ids.includes(row.object_id));
    expect(trail).toHaveLength(3);
    expect(trail.every((row) => row.operator_id === null)).toBe(true);
    expect(trail.map((row) => row.object_id).sort()).toEqual(ids.sort());
  });

  it('liste : trois natures dans l’ordre, dates de l’année seulement, bandeau selon l’année', async () => {
    await add(w.platformAdmin.token, {
      country_code: COUNTRY,
      kind: 'DATED',
      on_date: `${year - 1}-01-01`,
      label: 'Autre année',
    });
    await add(w.platformAdmin.token, {
      country_code: 'FR',
      kind: 'WEEKLY',
      weekday: 1,
      label: 'Autre pays',
    });
    const res = await list(w.platformAdmin.token, `country_code=${COUNTRY}&year=${year}`);
    expect(res.status).toBe(200);
    expect(contractViolations('ClosedDayList', res.body)).toEqual([]);
    expect(res.body.data.map((d: { kind: string }) => d.kind)).toEqual([
      'WEEKLY',
      'FIXED',
      'DATED',
    ]);
    expect(res.body.missing_dated_for_year).toBe(false);
    const past = await list(w.platformAdmin.token, `country_code=${COUNTRY}&year=${year - 1}`);
    expect(past.body.data.map((d: { label: string }) => d.label)).toEqual([
      'Dimanche',
      'Fête de l’indépendance',
      'Autre année',
    ]);
    const empty = await list(w.platformAdmin.token, `country_code=${COUNTRY}&year=${year + 5}`);
    expect(empty.body.missing_dated_for_year).toBe(true);
    expect(empty.body.data).toHaveLength(2);
    const fr = await list(w.platformAdmin.token, 'country_code=FR');
    expect(fr.body.data).toHaveLength(1);
    expect(fr.body.missing_dated_for_year).toBe(true);
  });

  it('doublon de chaque nature : 409 « Ce jour est déjà fermé. », rien d’ajouté ni journalisé', async () => {
    const before = await count();
    const auditsBefore = (await audits('CLOSED_DAY_ADDED')).length;
    const bodies = [
      { country_code: COUNTRY, kind: 'WEEKLY', weekday: 7, label: 'Encore' },
      { country_code: COUNTRY, kind: 'FIXED', month_day: '04-04', label: 'Encore' },
      { country_code: COUNTRY, kind: 'DATED', on_date: `${year}-06-15`, label: 'Encore' },
    ];
    for (const body of bodies) {
      const res = await add(w.platformAdmin.token, body);
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('CONFLICT_STATE');
      expect(res.body.detail).toBe('Ce jour est déjà fermé.');
    }
    expect(await count()).toBe(before);
    expect((await audits('CLOSED_DAY_ADDED')).length).toBe(auditsBefore);
  });

  it('pays invalide ou année invalide : 422 en lecture', async () => {
    for (const query of [
      'country_code=XX',
      'country_code=sn',
      'country_code=SEN',
      '',
      `country_code=${COUNTRY}&year=1999`,
      `country_code=${COUNTRY}&year=abc`,
      `country_code=${COUNTRY}&year=2101`,
    ]) {
      const res = await list(w.platformAdmin.token, query);
      expect({ query, status: res.status }).toEqual({ query, status: 422 });
      expect(res.body.code).toBe('VALIDATION_FAILED');
    }
  });

  it('formes invalides à l’ajout : 422, rien d’écrit', async () => {
    const before = await count();
    const base = { country_code: COUNTRY, label: 'Test' };
    const bodies: unknown[] = [
      { ...base, country_code: 'XX', kind: 'WEEKLY', weekday: 1 },
      { ...base, kind: 'WEEKLY' },
      { ...base, kind: 'WEEKLY', weekday: 0 },
      { ...base, kind: 'WEEKLY', weekday: 8 },
      { ...base, kind: 'WEEKLY', weekday: 1.5 },
      { ...base, kind: 'WEEKLY', weekday: '3' },
      { ...base, kind: 'WEEKLY', weekday: 3, month_day: '01-01' },
      { ...base, kind: 'WEEKLY', weekday: 3, on_date: `${year}-01-01` },
      { ...base, kind: 'FIXED', weekday: 3 },
      { ...base, kind: 'FIXED', month_day: '13-01' },
      { ...base, kind: 'FIXED', month_day: '02-30' },
      { ...base, kind: 'FIXED', month_day: '1-1' },
      { ...base, kind: 'FIXED', month_day: '04-04', on_date: `${year}-04-04` },
      { ...base, kind: 'DATED', on_date: '2026-02-30' },
      { ...base, kind: 'DATED', on_date: '2026-1-1' },
      { ...base, kind: 'DATED', month_day: '04-04' },
      { ...base, kind: 'DATED' },
      { ...base, kind: 'MONTHLY', weekday: 1 },
      { ...base, kind: 'WEEKLY', weekday: 1, label: '' },
      { ...base, kind: 'WEEKLY', weekday: 1, label: '   ' },
      { ...base, kind: 'WEEKLY', weekday: 1, label: 'x'.repeat(81) },
      { country_code: COUNTRY, kind: 'WEEKLY', weekday: 1 },
      { ...base, kind: 'WEEKLY', weekday: 1, inconnu: true },
      { ...base, kind: 'WEEKLY', weekday: null },
      [],
      'texte',
    ];
    for (const body of bodies) {
      const res = await add(w.platformAdmin.token, body);
      expect({ body, status: res.status }).toEqual({ body, status: 422 });
      expect(res.body.code).toBe('VALIDATION_FAILED');
    }
    expect(await count()).toBe(before);
  });

  it('29 février accepté en jour fixe ; 80 caractères de libellé acceptés', async () => {
    const res = await add(w.platformAdmin.token, {
      country_code: 'ML',
      kind: 'FIXED',
      month_day: '02-29',
      label: 'x'.repeat(80),
    });
    expect(res.status).toBe(201);
  });

  it('retrait : 204 puis 404, journalisé avec l’état d’avant ; identifiant mal formé ou inconnu : 404', async () => {
    const created = await add(w.platformAdmin.token, {
      country_code: 'CI',
      kind: 'WEEKLY',
      weekday: 5,
      label: 'Vendredi',
    });
    const id = created.body.closed_day_id as string;
    const before = await count();
    const res = await remove(w.platformAdmin.token, id);
    expect(res.status).toBe(204);
    expect(await count()).toBe(before - 1);
    const trail = (await audits('CLOSED_DAY_REMOVED')).filter((row) => row.object_id === id);
    expect(trail).toHaveLength(1);
    expect(trail[0]!.operator_id).toBeNull();
    expect(trail[0]!.t).toContain('Vendredi');
    expect((await remove(w.platformAdmin.token, id)).status).toBe(404);
    expect((await remove(w.platformAdmin.token, randomUUID())).status).toBe(404);
    expect((await remove(w.platformAdmin.token, 'pas-un-uuid')).status).toBe(404);
    // Le jour peut être refermé après retrait.
    const again = await add(w.platformAdmin.token, {
      country_code: 'CI',
      kind: 'WEEKLY',
      weekday: 5,
      label: 'Vendredi',
    });
    expect(again.status).toBe(201);
  });

  it('idempotence : même clé, même réponse sans seconde écriture ; Idempotency-Key obligatoire', async () => {
    const key = randomUUID();
    const body = { country_code: 'GB', kind: 'WEEKLY', weekday: 6, label: 'Samedi' };
    const first = await add(w.platformAdmin.token, body, key);
    const replay = await add(w.platformAdmin.token, body, key);
    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    expect((await ownerRows(`SELECT 1 FROM closed_day WHERE country_code = 'GB'`)).length).toBe(1);
    const none = await request(app.getHttpServer())
      .post('/v1/platform/closed-days')
      .set(auth(w.platformAdmin.token))
      .send(body);
    expect(none.status).toBeGreaterThanOrEqual(400);
    expect(none.status).toBeLessThan(500);
  });

  it('autres rôles : 403 en lecture et en écriture, rien de modifié ; sans jeton : 401', async () => {
    const id = (
      await ownerRows<{ id: string }>(`SELECT id FROM closed_day WHERE country_code = 'SN' LIMIT 1`)
    )[0]!.id;
    const before = await count();
    // L'administrateur prestataire a ses propres jours (ADR-413) : voir payout-schedule.spec.ts.
    for (const who of [w.organizerAdminA, w.supervisorA, w.cashierA, w.cashierB]) {
      expect((await list(who.token, `country_code=${COUNTRY}`)).status).toBe(403);
      expect(
        (await add(who.token, { country_code: COUNTRY, kind: 'WEEKLY', weekday: 1, label: 'x' }))
          .status,
      ).toBe(403);
      expect((await remove(who.token, id)).status).toBe(403);
    }
    expect(await count()).toBe(before);
    const anon = await request(app.getHttpServer()).get(
      `/v1/platform/closed-days?country_code=${COUNTRY}`,
    );
    expect(anon.status).toBe(401);
  });

  describe('réauthentification récente (écritures)', () => {
    const tokenWith = (authTime: number | undefined) =>
      w.idp.accessToken(w.platformAdmin.subject, { auth_time: authTime as number });
    const refusals: Array<[string, () => number | undefined]> = [
      ['sans auth_time', () => undefined],
      ['auth_time trop vieux (301 s)', () => nowS() - 301],
      ['auth_time dans le futur (+120 s)', () => nowS() + 120],
    ];

    it.each(refusals)(
      'ajout %s : 401 REAUTH_REQUIRED, rien d’écrit, clé non consommée',
      async (_n, at) => {
        const key = randomUUID();
        const before = await count();
        const res = await add(
          await tokenWith(at()),
          { country_code: 'TG', kind: 'WEEKLY', weekday: 1, label: 'x' },
          key,
        );
        expect(res.status).toBe(401);
        expect(res.body.code).toBe('REAUTH_REQUIRED');
        expect(await count()).toBe(before);
        expect(
          (await ownerRows(`SELECT 1 FROM api_idempotency r WHERE r::text LIKE $1`, [`%${key}%`]))
            .length,
        ).toBe(0);
      },
    );

    it.each(refusals)('retrait %s : 401 REAUTH_REQUIRED, rien de retiré', async (_n, at) => {
      const id = (await ownerRows<{ id: string }>(`SELECT id FROM closed_day LIMIT 1`))[0]!.id;
      const before = await count();
      const res = await remove(await tokenWith(at()), id);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
      expect(await count()).toBe(before);
    });

    it('lecture : aucune réauthentification exigée ; jeton à auth_time récent (borne) : l’écriture passe', async () => {
      expect((await list(await tokenWith(nowS() - 3600), `country_code=${COUNTRY}`)).status).toBe(
        200,
      );
      const res = await add(await tokenWith(nowS() - 299), {
        country_code: 'TG',
        kind: 'WEEKLY',
        weekday: 1,
        label: 'Lundi',
      });
      expect(res.status).toBe(201);
    });
  });
});
