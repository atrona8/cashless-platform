// Redevance de la plateforme (mission 14i, WP04 ; FR-008 à FR-014, NFR-002, NFR-003 ; ADR-328) : naissance de la ligne
// au passage CLOSED, lectures cloisonnées, transitions et refus, échéance de contestation, délai par prestataire,
// aucune écriture au grand livre, réauthentification récente, audit.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { closeEventWithRoyalty, confirmedRoyaltyPayout } from './royalty-fixtures';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

describe('redevance de la plateforme (listRoyaltyLines … setRoyaltyContestDelay)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let adminB: TestPerson;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const get = (p: TestPerson, path: string) =>
    request(app.getHttpServer()).get(`/v1${path}`).set(bearer(p));
  const send = (
    method: 'post' | 'put',
    p: TestPerson,
    path: string,
    body?: unknown,
    key: string = randomUUID(),
    token: string = p.token,
  ) =>
    request(app.getHttpServer())
      [method](`/v1${path}`)
      .set({ Authorization: `Bearer ${token}`, 'Idempotency-Key': key })
      .send((body ?? {}) as object);
  const post = (p: TestPerson, path: string, body?: unknown, key?: string) =>
    send('post', p, path, body, key);
  const staleToken = (p: TestPerson) =>
    w.idp.accessToken(p.subject, { auth_time: Math.floor(Date.now() / 1000) - 1000 });

  const REASON = 'Le montant ne correspond pas à mon relevé';

  const closedEvent = (operator: string, organizer: string, redev: number, tax: number) =>
    closeEventWithRoyalty(w, operator, organizer, redev, tax);
  const lineFor = async (operator: string, organizer: string, redev = 10_000, tax = 1_800) =>
    (await closedEvent(operator, organizer, redev, tax)).lineId!;
  const lineA = () => lineFor(w.ops.a, w.ids.organizerA);
  const ledgerCounts = async () =>
    (
      await ownerRows<{ p: string; j: string }>(
        // Prestataires de cette suite seulement : la base est partagée avec les suites parallèles.
        `SELECT (SELECT count(*) FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
                  WHERE t.operator_id = ANY($1::uuid[]))::text AS p,
                (SELECT count(*) FROM journal_transaction
                  WHERE operator_id = ANY($1::uuid[]))::text AS j`,
        [[w.ops.a, w.ops.b]],
      )
    )[0]!;
  const row = async (id: string) =>
    (
      await ownerRows<Record<string, unknown>>('SELECT * FROM royalty_line WHERE id = $1', [id])
    )[0]!;
  const audits = async (action: string, objectId: string) =>
    ownerRows<{ operator_id: string | null }>(
      `SELECT operator_id FROM audit_log WHERE action = $1 AND object_id = $2`,
      [action, objectId],
    );

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      adminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  describe('naissance de la ligne (déclencheur au passage CLOSED)', () => {
    it('ligne au montant des écritures PLT_REDEV + PLT_TAX, figée, aucune écriture ajoutée', async () => {
      const before = await ledgerCounts();
      const { eventId, lineId } = await closedEvent(w.ops.a, w.ids.organizerA, 10_000, 1_800);
      const after = await ledgerCounts();
      expect(lineId).not.toBeNull();
      expect(Number(after.p) - Number(before.p)).toBe(2); // les seules écritures du test, aucune de la redevance
      expect(after.j).toBe(String(Number(before.j) + 1));
      const res = await get(w.operatorAdminA, `/royalty-lines/${lineId}`);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        line_id: lineId,
        operator_id: w.ops.a,
        event_id: eventId,
        currency: 'XOF',
        amount_ttc: 11_800,
        amount_ht: 10_000,
        amount_tax: 1_800,
        status: 'TO_VALIDATE',
        contest_expired: false,
        block_reason: null,
        paid_on: null,
      });
      expect(res.body).not.toHaveProperty('status_before_block');
      expect(res.body).not.toHaveProperty('paid_by');
    });

    it('somme nulle : aucune ligne', async () => {
      const { lineId } = await closedEvent(w.ops.a, w.ids.organizerA, 0, 0);
      expect(lineId).toBeNull();
    });
  });

  describe('lectures et cloisonnement', () => {
    it('le prestataire ne voit que ses lignes, la plateforme les voit toutes (filtre operator_id)', async () => {
      const a = await lineA();
      const b = await lineFor(w.ops.b, w.ids.organizerB);
      const listA = await get(w.operatorAdminA, '/royalty-lines?limit=200');
      expect(listA.status).toBe(200);
      const idsA = listA.body.data.map((l: { line_id: string }) => l.line_id);
      expect(idsA).toContain(a);
      expect(idsA).not.toContain(b);
      expect(listA.body.data.every((l: { operator_id: string }) => l.operator_id === w.ops.a)).toBe(
        true,
      );
      const listB = await get(adminB, '/royalty-lines?limit=200');
      const idsB = listB.body.data.map((l: { line_id: string }) => l.line_id);
      expect(idsB).toContain(b);
      expect(idsB).not.toContain(a);
      const all = await get(w.platformAdmin, '/royalty-lines?limit=200');
      const idsAll = all.body.data.map((l: { line_id: string }) => l.line_id);
      expect(idsAll).toEqual(expect.arrayContaining([a, b]));
      const onlyB = await get(w.platformAdmin, `/royalty-lines?operator_id=${w.ops.b}&limit=200`);
      expect(onlyB.body.data.every((l: { operator_id: string }) => l.operator_id === w.ops.b)).toBe(
        true,
      );
      expect(onlyB.body.data.map((l: { line_id: string }) => l.line_id)).toContain(b);
    });

    it('autre prestataire : 404 sur la lecture et sur chaque écriture, sans effet', async () => {
      const a = await lineA();
      expect((await get(adminB, `/royalty-lines/${a}`)).status).toBe(404);
      expect((await get(w.operatorAdminA, `/royalty-lines/${randomUUID()}`)).status).toBe(404);
      expect((await get(w.operatorAdminA, '/royalty-lines/pas-un-uuid')).status).toBe(404);
      expect((await post(adminB, `/royalty-lines/${a}/contest`, { reason: REASON })).status).toBe(
        404,
      );
      expect(
        (
          await post(adminB, `/royalty-lines/${a}/confirm-payment`, {
            paid_on: '2026-12-01',
            reference: 'VIR-1',
          })
        ).status,
      ).toBe(404);
      expect((await row(a)).status).toBe('TO_VALIDATE');
    });

    it('filtres et pagination : refus 422, curseur, filtre status', async () => {
      await lineA();
      await lineA();
      expect((await get(w.operatorAdminA, '/royalty-lines?status=INCONNU')).status).toBe(422);
      expect((await get(w.platformAdmin, '/royalty-lines?operator_id=zzz')).status).toBe(422);
      expect((await get(w.platformAdmin, '/royalty-lines?cursor=!!!')).status).toBe(422);
      // le prestataire ne désigne pas un prestataire (contrat)
      expect((await get(w.operatorAdminA, `/royalty-lines?operator_id=${w.ops.b}`)).status).toBe(
        422,
      );
      const page1 = await get(w.operatorAdminA, '/royalty-lines?limit=1');
      expect(page1.status).toBe(200);
      expect(page1.body.data).toHaveLength(1);
      expect(page1.body.has_more).toBe(true);
      const page2 = await get(
        w.operatorAdminA,
        `/royalty-lines?limit=1&cursor=${page1.body.next_cursor}`,
      );
      expect(page2.body.data[0].line_id).not.toBe(page1.body.data[0].line_id);
      const paid = await get(w.operatorAdminA, '/royalty-lines?status=PAID&limit=200');
      expect(paid.body.data.every((l: { status: string }) => l.status === 'PAID')).toBe(true);
    });

    it('rôles : un CASHIER ou un SUPERVISOR n’a aucun accès (403), sans jeton 401', async () => {
      const a = await lineA();
      for (const p of [w.cashierA, w.supervisorA]) {
        expect((await get(p, '/royalty-lines')).status).toBe(403);
        expect((await get(p, `/royalty-lines/${a}`)).status).toBe(403);
        expect((await post(p, `/royalty-lines/${a}/contest`, { reason: REASON })).status).toBe(403);
      }
      const anon = await request(app.getHttpServer()).get('/v1/royalty-lines');
      expect(anon.status).toBe(401);
    });
  });

  describe('transitions', () => {
    it('valider (plateforme), rejeu idempotent, confirmer le paiement (prestataire) ; aucune écriture au grand livre', async () => {
      const a = await lineA();
      const payout = await confirmedRoyaltyPayout(w, a);
      const counts = await ledgerCounts();
      const key = randomUUID();
      const validated = await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {}, key);
      expect(validated.status).toBe(200);
      expect(validated.body.status).toBe('TO_PAY');
      const replay = await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {}, key);
      expect(replay.status).toBe(200);
      expect(replay.body).toEqual(validated.body);
      expect((await audits('ROYALTY_LINE_VALIDATED', a)).length).toBe(1);

      const payment = { paid_on: '2026-12-05', reference: 'VIR-2026-0001' };
      // ADR-413 : sans le versement confirmé qui la paie, la ligne ne passe pas PAID.
      const bare = await post(w.operatorAdminA, `/royalty-lines/${a}/confirm-payment`, payment);
      expect([bare.status, bare.body.code]).toEqual([409, 'ROYALTY_PAYOUT_MISMATCH']);
      const paid = await post(w.operatorAdminA, `/royalty-lines/${a}/confirm-payment`, {
        ...payment,
        payout_id: payout,
      });
      expect(paid.status).toBe(200);
      expect(paid.body).toMatchObject({
        status: 'PAID',
        paid_on: '2026-12-05',
        payment_reference: 'VIR-2026-0001',
      });
      expect(await ledgerCounts()).toEqual(counts); // NFR-002
      expect((await audits('ROYALTY_PAYMENT_CONFIRMED', a))[0]!.operator_id).toBe(w.ops.a);
      expect((await audits('ROYALTY_LINE_VALIDATED', a))[0]!.operator_id).toBeNull();

      // Refus d'état : 409
      expect((await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {})).status).toBe(409);
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: REASON })).status,
      ).toBe(409);
      expect(
        (await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, { reason: REASON })).status,
      ).toBe(409);
      expect(
        (
          await post(w.operatorAdminA, `/royalty-lines/${a}/confirm-payment`, {
            paid_on: '2026-12-06',
            reference: 'VIR-2',
          })
        ).status,
      ).toBe(409);
    });

    it('confirmer un paiement hors TO_PAY : 409 ; données invalides : 422', async () => {
      const a = await lineA();
      const confirm = (body: unknown) =>
        post(w.operatorAdminA, `/royalty-lines/${a}/confirm-payment`, body);
      expect((await confirm({ paid_on: '2026-12-05', reference: 'VIR-1' })).status).toBe(409);
      await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {});
      expect((await confirm({ paid_on: '2026-02-30', reference: 'VIR-1' })).status).toBe(422);
      expect((await confirm({ paid_on: 'demain', reference: 'VIR-1' })).status).toBe(422);
      expect((await confirm({ paid_on: '2026-12-05', reference: '' })).status).toBe(422);
      expect((await confirm({ paid_on: '2026-12-05', reference: 'x'.repeat(65) })).status).toBe(
        422,
      );
      expect((await confirm({ reference: 'VIR-1' })).status).toBe(422);
      expect((await row(a)).status).toBe('TO_PAY');
    });

    it('bloquer (motif), débloquer : retour à l’état d’avant ; refus 422 sans motif', async () => {
      const a = await lineA();
      await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {});
      expect((await post(w.platformAdmin, `/royalty-lines/${a}/block`, {})).status).toBe(422);
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: 'court' })).status,
      ).toBe(422);
      const blocked = await post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: REASON });
      expect(blocked.status).toBe(200);
      expect(blocked.body).toMatchObject({ status: 'BLOCKED', block_reason: REASON });
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: REASON })).status,
      ).toBe(409);
      const unblocked = await post(w.platformAdmin, `/royalty-lines/${a}/unblock`);
      expect(unblocked.status).toBe(200);
      expect(unblocked.body.status).toBe('TO_PAY');
      expect((await post(w.platformAdmin, `/royalty-lines/${a}/unblock`)).status).toBe(409);
      expect((await audits('ROYALTY_LINE_BLOCKED', a)).length).toBe(1);
      expect((await audits('ROYALTY_LINE_UNBLOCKED', a)).length).toBe(1);
    });

    it('rôles : le prestataire ne valide, ne bloque ni ne débloque ; la plateforme ne conteste ni ne confirme', async () => {
      const a = await lineA();
      for (const path of ['validate', 'block', 'unblock'])
        expect(
          (await post(w.operatorAdminA, `/royalty-lines/${a}/${path}`, { reason: REASON })).status,
        ).toBe(403);
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${a}/contest`, { reason: REASON })).status,
      ).toBe(403);
      expect(
        (
          await post(w.platformAdmin, `/royalty-lines/${a}/confirm-payment`, {
            paid_on: '2026-12-05',
            reference: 'VIR-1',
          })
        ).status,
      ).toBe(403);
      expect((await row(a)).status).toBe('TO_VALIDATE');
    });

    it('contester (délai par défaut 15 jours), valider une ligne contestée : note obligatoire', async () => {
      const a = await lineA();
      expect((await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, {})).status).toBe(422);
      expect(
        (await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, { reason: 'court' })).status,
      ).toBe(422);
      const contested = await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, {
        reason: REASON,
      });
      expect(contested.status).toBe(200);
      expect(contested.body).toMatchObject({
        status: 'CONTESTED',
        contest_reason: REASON,
        contest_expired: false,
      });
      const days =
        (new Date(contested.body.contest_deadline).getTime() -
          new Date(contested.body.contested_at).getTime()) /
        86_400_000;
      expect(Math.round(days)).toBe(15);
      expect(
        (await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, { reason: REASON })).status,
      ).toBe(409);
      expect((await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {})).status).toBe(422);
      const validated = await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {
        note: 'Relevé vérifié, le montant est exact',
      });
      expect(validated.status).toBe(200);
      expect(validated.body).toMatchObject({
        status: 'TO_PAY',
        validation_note: 'Relevé vérifié, le montant est exact',
      });
      expect((await audits('ROYALTY_LINE_CONTESTED', a)).length).toBe(1);
    });

    it('échéance passée : lue TO_VALIDATE avec contest_expired, validée sans note', async () => {
      const a = await lineA();
      await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, { reason: REASON });
      await ownerRows(
        `UPDATE royalty_line SET contested_at = now() - interval '20 days', contest_deadline = now() - interval '5 days' WHERE id = $1`,
        [a],
      );
      const read = await get(w.operatorAdminA, `/royalty-lines/${a}`);
      expect(read.body).toMatchObject({ status: 'TO_VALIDATE', contest_expired: true });
      const listed = await get(w.platformAdmin, '/royalty-lines?status=TO_VALIDATE&limit=200');
      expect(listed.body.data.find((l: { line_id: string }) => l.line_id === a)).toMatchObject({
        contest_expired: true,
      });
      const contested = await get(w.platformAdmin, '/royalty-lines?status=CONTESTED&limit=200');
      expect(contested.body.data.map((l: { line_id: string }) => l.line_id)).not.toContain(a);
      const validated = await post(w.platformAdmin, `/royalty-lines/${a}/validate`, {});
      expect(validated.status).toBe(200);
      expect(validated.body).toMatchObject({ status: 'TO_PAY', contest_expired: false });
    });
  });

  describe('aucune écriture au grand livre, aucun texte libre dans l’audit', () => {
    it('les six écritures (valider, bloquer, débloquer, confirmer, contester, délai) laissent posting et journal_transaction inchangés (NFR-002)', async () => {
      const a = await lineA();
      const b = await lineA();
      const payout = await confirmedRoyaltyPayout(w, a);
      const counts = await ledgerCounts();
      const steps: Array<[string, () => Promise<{ status: number }>]> = [
        ['valider', () => post(w.platformAdmin, `/royalty-lines/${a}/validate`, {})],
        ['bloquer', () => post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: REASON })],
        ['débloquer', () => post(w.platformAdmin, `/royalty-lines/${a}/unblock`)],
        [
          'confirmer',
          () =>
            post(w.operatorAdminA, `/royalty-lines/${a}/confirm-payment`, {
              paid_on: '2026-12-05',
              reference: 'VIR-NFR002',
              payout_id: payout,
            }),
        ],
        [
          'contester',
          () => post(w.operatorAdminA, `/royalty-lines/${b}/contest`, { reason: REASON }),
        ],
        [
          'délai',
          () =>
            send('put', w.platformAdmin, `/operators/${w.ops.a}/royalty-contest-delay`, {
              days: 20,
            }),
        ],
      ];
      for (const [name, step] of steps) {
        const res = await step();
        expect([name, res.status]).toEqual([name, 200]);
        expect([name, await ledgerCounts()]).toEqual([name, counts]);
      }
      // Remet le prestataire A au délai par défaut (le test du délai attend l'état initial).
      await ownerRows('DELETE FROM royalty_contest_delay WHERE operator_id = $1', [w.ops.a]);
    });

    it('le motif et la note (texte libre) n’apparaissent pas dans audit_log après block, contest et validate avec note', async () => {
      const blockedReason = 'Motif de blocage confidentiel ZX-BLOC-4471';
      const contestReason = 'Motif de contestation confidentiel ZX-CONT-8820';
      const validateNote = 'Note de validation confidentielle ZX-NOTE-3359';
      const a = await lineA();
      const c = await lineA();
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${a}/block`, { reason: blockedReason }))
          .status,
      ).toBe(200);
      expect(
        (await post(w.operatorAdminA, `/royalty-lines/${c}/contest`, { reason: contestReason }))
          .status,
      ).toBe(200);
      expect(
        (await post(w.platformAdmin, `/royalty-lines/${c}/validate`, { note: validateNote }))
          .status,
      ).toBe(200);
      const rows = await ownerRows<{ t: string }>(
        `SELECT row_to_json(a)::text AS t FROM audit_log a WHERE object_id = ANY($1::text[])`,
        [[a, c]],
      );
      expect(rows.length).toBeGreaterThanOrEqual(3);
      const dump = rows.map((r) => r.t).join('\n');
      for (const secret of ['ZX-BLOC-4471', 'ZX-CONT-8820', 'ZX-NOTE-3359'])
        expect(dump).not.toContain(secret);
      // Les valeurs lues par l'API, elles, portent bien le texte (la ligne le garde, l'audit non).
      expect((await row(a)).block_reason).toBe(blockedReason);
    });
  });

  describe('délai de contestation', () => {
    it('défaut 15 jours provisoire ; fixé par la plateforme seule, 1 à 90 ; appliqué à la contestation suivante', async () => {
      const path = (operator: string) => `/operators/${operator}/royalty-contest-delay`;
      const initial = await get(w.operatorAdminA, path(w.ops.a));
      expect(initial.status).toBe(200);
      expect(initial.body).toEqual({
        operator_id: w.ops.a,
        days: 15,
        provisional: true,
        confirm_by: 'porteur du projet',
      });
      expect((await get(adminB, path(w.ops.a))).status).toBe(404);
      expect((await get(w.platformAdmin, path(randomUUID()))).status).toBe(404);

      for (const days of [0, 91, 1.5, '30', null])
        expect((await send('put', w.platformAdmin, path(w.ops.a), { days })).status).toBe(422);
      expect((await send('put', w.operatorAdminA, path(w.ops.a), { days: 30 })).status).toBe(403);
      expect((await send('put', w.platformAdmin, path(w.ops.a), {})).status).toBe(422);

      const auditsBefore = (await audits('ROYALTY_CONTEST_DELAY_SET', w.ops.a)).length;
      const set = await send('put', w.platformAdmin, path(w.ops.a), { days: 30 });
      expect(set.status).toBe(200);
      expect(set.body).toEqual({
        operator_id: w.ops.a,
        days: 30,
        provisional: false,
        confirm_by: null,
      });
      expect((await get(w.operatorAdminA, path(w.ops.a))).body.days).toBe(30);
      expect((await audits('ROYALTY_CONTEST_DELAY_SET', w.ops.a)).length).toBe(auditsBefore + 1);
      expect((await send('put', w.platformAdmin, path(w.ops.a), { days: 45 })).body.days).toBe(45);
      expect((await get(adminB, path(w.ops.b))).body.days).toBe(15); // l'autre prestataire garde le défaut

      const a = await lineA();
      const contested = await post(w.operatorAdminA, `/royalty-lines/${a}/contest`, {
        reason: REASON,
      });
      const days =
        (new Date(contested.body.contest_deadline).getTime() -
          new Date(contested.body.contested_at).getTime()) /
        86_400_000;
      expect(Math.round(days)).toBe(45);
    });
  });

  describe('réauthentification récente (NFR-003)', () => {
    it('auth_time ancien ou absent : 401 REAUTH_REQUIRED, aucun effet, aucune clé consommée', async () => {
      const a = await lineA();
      const key = randomUUID();
      const calls: Array<[TestPerson, 'post' | 'put', string, unknown]> = [
        [w.platformAdmin, 'post', `/royalty-lines/${a}/validate`, {}],
        [w.platformAdmin, 'post', `/royalty-lines/${a}/block`, { reason: REASON }],
        [w.platformAdmin, 'post', `/royalty-lines/${a}/unblock`, {}],
        [
          w.operatorAdminA,
          'post',
          `/royalty-lines/${a}/confirm-payment`,
          { paid_on: '2026-12-05', reference: 'VIR-1' },
        ],
        [w.operatorAdminA, 'post', `/royalty-lines/${a}/contest`, { reason: REASON }],
        [w.platformAdmin, 'put', `/operators/${w.ops.a}/royalty-contest-delay`, { days: 20 }],
      ];
      const before = await row(a);
      const delayBefore = await ownerRows(
        'SELECT * FROM royalty_contest_delay WHERE operator_id = $1',
        [w.ops.a],
      );
      for (const [person, method, path, body] of calls) {
        const stale = await staleToken(person);
        // auth_time absent : refusé aussi (la garde d'authentification ou celle de réauthentification), jamais accepté.
        for (const token of [
          stale,
          await w.idp.accessToken(person.subject, { auth_time: undefined }),
        ]) {
          const res = await send(method, person, path, body, key, token);
          expect([path, res.status]).toEqual([path, 401]);
          if (token === stale) expect(JSON.stringify(res.body)).toContain('REAUTH_REQUIRED');
        }
      }
      expect(await row(a)).toEqual(before);
      expect(
        await ownerRows('SELECT * FROM royalty_contest_delay WHERE operator_id = $1', [w.ops.a]),
      ).toEqual(delayBefore);
      const used = await ownerRows(`SELECT 1 FROM api_idempotency r WHERE r::text LIKE $1`, [
        `%${key}%`,
      ]);
      expect(used).toHaveLength(0);
    });
  });
});
