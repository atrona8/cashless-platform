// Générateur d'activité simulée (mission AS, décision du porteur du 11/12/2026) : six mois de vie du système écrits
// dans la base DÉDIÉE `cashless_demo` (conteneur `cashless-activite-pg`, horloge libfaketime), à l'heure simulée.
//
// Règles : toute opération passe par les ROUTES de l'API (lancée dans ce processus, comme `seed-backoffice-demo.ts`)
// ou par les fonctions de la base ; aucun INSERT dans le grand livre, aucune date corrigée après coup, aucune garde
// suspendue. Amorçage par le rôle propriétaire, comme tous les scripts de démo et les tests d'intégration, seulement
// pour ce qui n'a pas de route : personnes du faux fournisseur d'identité, lots de bracelets, bracelets personnalisés
// et leurs portefeuilles, terminaux enrôlés, vendeurs, articles de catalogue (fonctions de la base), festivaliers
// payant en ligne (partie CUSTOMER). PSP SIMULÉS seulement (chemin de réception des paiements, aucun appel réseau).
//
// Lancement : `bash tools/activite-simulee/generer.sh` (conteneur, schéma, scripts de démo de base, générateur).
// Refusé en production (NODE_ENV, configuration, base hors liste : `seed-guard.ts`).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { loadConfig } from '../../apps/api/src/config/config';
import { FakeDeviceCa } from '../../apps/api/src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../apps/api/src/device-tokens/device-token.service';
import { TenantTx } from '../../apps/api/src/db/tenant-tx';
import { LedgerEngineService } from '../../apps/api/src/ledger/ledger-engine.service';
import { PspPaymentProcessor } from '../../apps/api/src/topups/psp/psp-payment-processor';
import { PspTopupLookup } from '../../apps/api/src/topups/psp/psp-topup-lookup';
import type { NormalizedNotification } from '../../apps/api/src/psp/psp.types';
import { startHttpsApp, testPinDigester } from '../../apps/api/test/support/app';
import * as dbSupport from '../../apps/api/test/support/db';
import { FakeIdp, type TestPerson } from '../../apps/api/test/support/fake-idp';
import { createBatch, type MediaWorld } from '../../apps/api/test/support/media-fixtures';
import { send, type TestTerminal } from '../../apps/api/test/support/test-terminal';
import {
  PaymentWorld,
  PIN,
  type PayMedia,
  type PayTerminal,
} from '../../apps/api/test/integration/payments/payments-fixtures';
import { asOperator, seedVendor } from '../../apps/api/test/integration/vendors/vendor-fixtures';
import { demoId } from '../demo-data/seed-demo';
import { checkSeedTarget } from '../demo-data/seed-guard';
import { avancerA, maintenant } from './horloge';
import {
  AFFLUENCE,
  CALENDRIER,
  NOMS,
  PRENOMS,
  aleatoire,
  type EvenementPrevu,
  type Stand,
} from './scenario';

const KEY_REF = 'fake-kms:hmac:demo';
const OP = demoId('operator:A');
const OP_B = demoId('operator:B');
const ORG_A = demoId('organizer:A');
const ORG_B = demoId('organizer:B');
const H = 3_600_000;
const J = 24 * H;
/** `jurisdiction_profile.unidentified_monthly_limit` du profil de démo (SN). */
const PLAFOND_MENSUEL_NON_IDENTIFIE = 200_000;
const MONTANTS = [5_000, 10_000, 10_000, 15_000, 20_000, 20_000, 25_000, 30_000];
const PSP = [
  { method: 'WAVE', provider: 'WAVE' },
  { method: 'ORANGE_MONEY', provider: 'ORANGE_MONEY' },
  { method: 'CARD', provider: 'STRIPE' },
] as const;

const { withOwner } = dbSupport;

/** IBAN sénégalais fictif à clé valide (ISO 13616, mod 97) : `SN` + clé + code banque `SN` + 22 chiffres. */
function ibanFictif(chiffres: string): string {
  const bban = `SN${chiffres.padStart(22, '0').slice(0, 22)}`;
  const numerique = `${bban}SN00`.replace(/[A-Z]/g, (l) => String(l.charCodeAt(0) - 55));
  let reste = 0;
  for (const ch of numerique) reste = (reste * 10 + Number(ch)) % 97;
  return `SN${String(98 - reste).padStart(2, '0')}${bban}`;
}
const rnd = aleatoire(20_260_601);
const log = (m: string): void =>
  console.log(`[activite ${maintenant().toISOString().slice(0, 16)}] ${m}`);

async function q<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return withOwner(async (db) => (await db.query<T>(sql, params)).rows);
}
const at = (jour: string, heure: number, minute = 0): Date =>
  new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10), heure, minute));
const plus = (d: Date, ms: number): Date => new Date(d.getTime() + ms);
/** Avance l'horloge si `cible` est dans le futur ; sinon ne fait rien (l'heure ne recule jamais). */
const aller = (cible: Date): void => {
  if (cible.getTime() > Date.now()) avancerA(cible);
};

interface Res {
  status: number;
  text: string;
  body: Record<string, unknown>;
}
const must = (res: Res, attendu: number | number[], quoi: string): Res => {
  const ok = Array.isArray(attendu) ? attendu.includes(res.status) : res.status === attendu;
  if (!ok) throw new Error(`${quoi} : ${res.status} ${res.text.slice(0, 600)}`);
  return res;
};

interface Festivalier {
  media: PayMedia;
  nom: string;
  client: string | null;
  arrivee: Date;
  /** Argent rechargé par mois civil UTC (plafond mensuel d'un portefeuille non identifié : CL009). */
  rechargeMois: Map<string, number>;
}
interface Boutique {
  stand: Stand;
  posId: string;
  vendorId: string;
  terminal: PayTerminal;
  items: Array<{ id: string; price: number }>;
}
interface Ctx {
  prevu: EvenementPrevu;
  eventId: string;
  ledgerId: string;
  organizerId: string;
  orgAdmin: TestPerson;
  orgAdmin2: TestPerson;
  supervisor: TestPerson;
  cashier: TestPerson;
  /** Troisième personne de l'organisateur : confirme les versements (ni demandeur ni valideur). */
  tresorier: TestPerson;
  batchId: string;
  boutiques: Boutique[];
  desk: PayTerminal | null;
  festivaliers: Festivalier[];
  ventes: string[];
  bilan: Record<string, number>;
  /** Espèces encaissées par la session de caisse en cours (montant théorique du comptage). */
  caisse: number;
}

async function main(): Promise<void> {
  const config = loadConfig();
  if (config.production)
    throw new Error('Activité simulée refusée en configuration de production.');
  const { OWNER_URL: owner, ...urls } = Object.fromEntries(
    Object.entries(dbSupport).filter(([n, v]) => n.endsWith('_URL') && typeof v === 'string'),
  ) as Record<string, string>;
  const fromEnv = Object.fromEntries(
    Object.entries(process.env).filter(([n]) => n.startsWith('DATABASE_URL_')),
  );
  const target = checkSeedTarget(process.env.NODE_ENV, owner!, {
    ...urls,
    ...Object.fromEntries(Object.entries(fromEnv).filter(([n]) => n !== 'DATABASE_URL_OWNER')),
    DATABASE_URL_APP_CONFIG: config.databaseUrl,
    DATABASE_URL_PLATFORM_CONFIG: config.platformDatabaseUrl,
  });
  if (!/:5435$/.test(target.endpoint))
    throw new Error(`Base dédiée attendue (port 5435), reçu ${target.endpoint}.`);
  log(`base visée : ${target.database} (${target.endpoint})`);

  const seules = (process.env.EVENEMENTS ?? '').split(',').filter(Boolean);
  const calendrier = CALENDRIER.filter((e) => seules.length === 0 || seules.includes(e.cle));

  const idp = await FakeIdp.create(config.oidc);
  const mk = (role: string, scopeType: string, scopeId: string | null, operatorId: string | null) =>
    withOwner((db) =>
      idp.createPerson(db, {
        operatorId,
        roles: [{ role, scopeType, ...(scopeId ? { scopeId } : {}) }] as never,
      }),
    );
  const opAdmin = await mk('OPERATOR_ADMIN', 'OPERATOR', OP, OP);
  const opAdmin2 = await mk('OPERATOR_ADMIN', 'OPERATOR', OP, OP);
  const pltAdmin = await mk('PLATFORM_ADMIN', 'PLATFORM', null, null);
  const pltAdmin2 = await mk('PLATFORM_ADMIN', 'PLATFORM', null, null);
  const opTresorier = await mk('OPERATOR_ADMIN', 'OPERATOR', OP, OP);

  const api = await startHttpsApp(undefined, { identity: idp });
  try {
    const pw = new PaymentWorld();
    pw.w = {
      idp,
      ops: { a: OP, b: OP_B },
      ids: { organizerA: ORG_A, organizerB: ORG_B, eventA: '', ledgerA: '', walletA: '' },
      keyRef: { a: KEY_REF, b: '' },
      operatorAdminA: opAdmin,
    } as unknown as MediaWorld;
    pw.api = api;
    pw.ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    pw.tokens = api.app.get(DeviceTokenService, { strict: false });
    pw.hasher = testPinDigester();
    const pinHash = await pw.hasher.hash(PIN);
    const tx = api.app.get(TenantTx, { strict: false });
    const processor = api.app.get(PspPaymentProcessor, { strict: false });
    const lookup = api.app.get(PspTopupLookup, { strict: false });
    const engine = api.app.get(LedgerEngineService, { strict: false });

    const bearer = async (who: TestPerson) => `Bearer ${await idp.accessToken(who.subject)}`;
    const person = async (
      method: 'GET' | 'POST' | 'PATCH',
      path: string,
      who: TestPerson,
      body?: unknown,
      contentType = 'application/json',
    ): Promise<Res> =>
      send(
        {
          url: new URL(`${api.baseUrl}${path}`),
          method,
          headers: {
            authorization: await bearer(who),
            ...(method !== 'GET'
              ? { 'content-type': contentType, 'idempotency-key': randomUUID() }
              : {}),
          },
          body:
            method === 'GET' ? '' : typeof body === 'string' ? body : JSON.stringify(body ?? {}),
          cert: null,
          key: null,
        },
        api.tls.serverCaPem,
      ) as Promise<Res>;
    const deskReq = async (t: TestTerminal, path: string, who: TestPerson, body: unknown) =>
      t.request(
        api.baseUrl,
        api.tls.serverCaPem,
        { method: 'POST', path, body, idempotencyKey: t.seqKey() },
        { headers: { 'x-staff-authorization': await bearer(who) } },
      ) as Promise<Res>;

    const platformId = (await q<{ id: string }>(`SELECT id FROM party WHERE kind = 'PLATFORM'`))[0]!
      .id;
    const profils = must(
      await person('GET', '/jurisdiction-profiles?country_code=SN&limit=200', pltAdmin),
      200,
      'profils de législation',
    );
    const jurisdictionId = (
      profils.body.data as Array<{ profile_id: string; version: number }>
    ).sort((a, b) => b.version - a.version)[0]!.profile_id;

    // ---------------------------------------------------------------- organisateurs et PSP de la plateforme
    const organisateurs = new Map<string, string>([['A', ORG_A]]);
    const organisateur = async (nom: string): Promise<string> => {
      const connu = organisateurs.get(nom);
      if (connu) return connu;
      const exist = await q<{ id: string }>(
        `SELECT id FROM party WHERE kind = 'ORGANIZER' AND operator_id = $1 AND legal_name = $2`,
        [OP, nom],
      );
      let id = exist[0]?.id;
      if (!id) {
        id = String(
          must(
            await person('POST', `/operators/${OP}/organizers`, opAdmin, {
              legal_name: nom,
              country_code: 'SN',
            }),
            201,
            `organisateur ${nom}`,
          ).body.organizer_id,
        );
        const contrat = must(
          await person('POST', `/operators/${OP}/organizers/${id}/contracts`, opAdmin, {
            valid_from: maintenant().toISOString(),
            offline_loss_bearer: 'OPERATOR',
            cash_diff_bearer: 'ORGANIZER',
            chargeback_bearer: 'ORGANIZER',
            breakage_organizer_bps: 7000,
          }),
          201,
          'contrat prestataire–organisateur',
        );
        must(
          await person('POST', `/operators/${OP}/fee-rules`, opAdmin, {
            scope_type: 'OPERATOR_CONTRACT',
            scope_id: contrat.body.contract_id,
            payer_purpose: 'ORG_FPREST',
            beneficiary_purpose: 'OPE_FRAIS',
            basis: 'SALE_AMOUNT',
            rate_bps: 300,
            fixed_amount: 0,
            trigger: 'CLOSING',
            valid_from: maintenant().toISOString(),
          }),
          201,
          'frais du prestataire',
        );
        log(`organisateur « ${nom} » créé avec son contrat`);
      }
      organisateurs.set(nom, id);
      return id;
    };
    /**
     * Configurations PSP au titulaire plateforme (modèle PLATFORM, ADR-313).
     *
     * DÉROGATION CONSIGNÉE (choix du porteur du 11/12/2026, démo seulement, comme `seed-platform-demo.ts`) : aucune
     * suite de routes ne peut activer une configuration au titulaire plateforme (la route exige OPERATOR_ADMIN, la
     * validation PLATFORM_ADMIN, et la base interdit le cumul des deux rôles). La configuration est donc posée ACTIVE
     * par le rôle propriétaire (créée et validée par deux personnes distinctes de la plateforme), avec le choix de
     * l'événement ; sa règle de frais passe par la route. Tout l'argent passe ensuite par le chemin réel de réception
     * des paiements (`PspPaymentProcessor`). Refusé en production comme tout ce script.
     */
    const pspPlateforme = new Map<string, Map<string, string>>();
    const configurationsPlateforme = async (org: string): Promise<Map<string, string>> => {
      const connues = pspPlateforme.get(org);
      if (connues) return connues;
      const parMethode = new Map<string, string>();
      for (const { method, provider } of PSP) {
        const id = (
          await q<{ id: string }>(
            `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
                    secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by, activated_at)
             VALUES ($1, $2, $3, $4, $5, $6, 'KYB-DEMO-2026', 'ACTIVE', false, $7, $8, $9, now())
             RETURNING psp_configuration_id AS id`,
            [
              OP,
              org,
              method,
              provider,
              platformId,
              `psp/${platformId}/demo-${provider.toLowerCase()}`,
              maintenant().toISOString().slice(0, 10),
              pltAdmin.userId,
              pltAdmin2.userId,
            ],
          )
        )[0]!.id;
        must(
          await person('POST', `/operators/${OP}/fee-rules`, opAdmin, {
            scope_type: 'PSP_CONFIGURATION',
            scope_id: id,
            payer_purpose: 'ORG_FPSP',
            beneficiary_purpose: 'PSP_FRAIS',
            basis: 'TOPUP_AMOUNT',
            rate_bps: method === 'CARD' ? 250 : 100,
            fixed_amount: 0,
            trigger: 'REALTIME',
            valid_from: maintenant().toISOString(),
          }),
          201,
          `frais PSP ${method}`,
        );
        parMethode.set(method, id);
      }
      pspPlateforme.set(org, parMethode);
      log(
        `PSP de la plateforme posés pour l'organisateur ${org.slice(0, 8)} (dérogation de démo consignée)`,
      );
      return parMethode;
    };
    /** Choix des configurations plateforme pour l'événement (même dérogation, comme `seed-platform-demo.ts`). */
    const choisirPsp = async (eventId: string, org: string, auteur: TestPerson) => {
      for (const [method, id] of await configurationsPlateforme(org))
        await q(
          `INSERT INTO event_psp_selection (event_id, method, psp_configuration_id, selected_by, operator_id)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
          [eventId, method, id, auteur.userId, OP],
        );
    };

    // ---------------------------------------------------------------- préparation d'un événement
    const preparer = async (prevu: EvenementPrevu): Promise<Ctx> => {
      const debut = at(prevu.debut, 16);
      const fin = plus(at(prevu.debut, 1), prevu.jours * J);
      let eventId: string;
      let organizerId: string;
      if (prevu.cle === 'A') {
        eventId = demoId('event:A');
        organizerId = ORG_A;
      } else {
        aller(plus(at(prevu.debut, 10), -21 * J));
        organizerId = await organisateur(prevu.organisateur);
        const existe = await q<{ id: string }>(
          `SELECT id FROM event WHERE operator_id = $1 AND name = $2`,
          [OP, prevu.nom],
        );
        eventId = existe[0]?.id ?? '';
        if (!eventId) {
          const contractId = (
            await q<{ id: string }>(
              `SELECT id FROM contract WHERE kind = 'OPERATOR_ORGANIZER' AND counterparty_id = $1
                ORDER BY valid_from DESC LIMIT 1`,
              [organizerId],
            )
          )[0]!.id;
          const ev = must(
            await person('POST', `/operators/${OP}/events`, opAdmin, {
              organizer_id: organizerId,
              name: prevu.nom,
              currency: 'XOF',
              timezone: 'Africa/Dakar',
              jurisdiction_id: jurisdictionId,
              funds_holder: 'ORGANIZER',
              contract_id: contractId,
              starts_at: debut.toISOString(),
              ends_at: fin.toISOString(),
            }),
            201,
            `événement ${prevu.nom}`,
          );
          eventId = String(ev.body.event_id);
          log(`événement « ${prevu.nom} » créé (${prevu.debut}, ${prevu.jours} j)`);
        }
      }
      const ledgerId = (
        await q<{ id: string }>(
          `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
          [eventId],
        )
      )[0]!.id;
      const orgAdmin = await mk('ORGANIZER_ADMIN', 'ORGANIZER', organizerId, OP);
      const orgAdmin2 = await mk('ORGANIZER_ADMIN', 'ORGANIZER', organizerId, OP);
      const supervisor = await mk('SUPERVISOR', 'EVENT', eventId, OP);
      const cashier = await mk('CASHIER', 'EVENT', eventId, OP);
      const tresorier = await mk('ORGANIZER_ADMIN', 'ORGANIZER', organizerId, OP);
      if (prevu.cle !== 'A') await choisirPsp(eventId, organizerId, orgAdmin);
      if (prevu.cle === 'A') {
        // Dates de l'événement de démo (non posées par seed-demo.ts), par la route des réglages de l'organisateur.
        const r = await person('PATCH', `/operators/${OP}/events/${eventId}`, orgAdmin, {
          starts_at: debut.toISOString(),
          ends_at: fin.toISOString(),
        });
        // Événement en cours : le changement passe par une demande à deux personnes.
        if (r.status === 202)
          must(
            await person(
              'POST',
              `/approval-requests/${String(r.body.approval_request_id)}/approve`,
              orgAdmin2,
              {},
            ),
            200,
            'approbation des dates de l’événement de démo',
          );
        else must(r, 200, 'dates de l’événement de démo');
      }

      // Commerçants, participations (droit de place, commission), point de vente, carte, vendeur.
      const boutiques: Boutique[] = [];
      for (const stand of prevu.stands) {
        const merchant = must(
          await person('POST', `/operators/${OP}/merchants`, orgAdmin, {
            legal_name: `${stand.nom} (${prevu.nom})`,
          }),
          201,
          `commerçant ${stand.nom}`,
        ).body.merchant_id as string;
        const part = must(
          await person('POST', `/operators/${OP}/events/${eventId}/participations`, orgAdmin, {
            merchant_id: merchant,
            link_type: 'EXTERNAL',
            pitch_fee_mode: 'DEDUCT_OR_DEBT',
            pitch_fee: rnd.choisir([10_000, 15_000, 20_000, 25_000]),
          }),
          201,
          `participation ${stand.nom}`,
        ).body.participation_id as string;
        must(
          await person('POST', `/operators/${OP}/fee-rules`, orgAdmin, {
            scope_type: 'PARTICIPATION',
            scope_id: part,
            payer_purpose: 'MERCHANT',
            beneficiary_purpose: 'ORG_COM',
            basis: 'SALE_AMOUNT',
            rate_bps: rnd.choisir([500, 800, 1000]),
            fixed_amount: 0,
            trigger: 'REALTIME',
            valid_from: maintenant().toISOString(),
          }),
          201,
          `commission ${stand.nom}`,
        );
        const posId = must(
          await person('POST', `/operators/${OP}/participations/${part}/points-of-sale`, orgAdmin, {
            name: `Comptoir ${stand.nom}`,
          }),
          201,
          `point de vente ${stand.nom}`,
        ).body.pos_id as string;
        const items = await withOwner((db) =>
          asOperator(db, OP, async () => {
            const cat = (
              await db.query<{ id: string }>(
                'SELECT id FROM create_catalog_category($1, $2, $2, 0, $3)',
                [posId, 'Carte', opAdmin.userId],
              )
            ).rows[0]!.id;
            const out: Array<{ id: string; price: number }> = [];
            for (const [fr, en, price] of stand.articles)
              out.push({
                id: (
                  await db.query<{ id: string }>(
                    'SELECT id FROM create_catalog_item($1, $2, $3, $4, 1800, $5)',
                    [cat, fr, en, price, opAdmin.userId],
                  )
                ).rows[0]!.id,
                price,
              });
            return out;
          }),
        );
        const vendorId = await withOwner((db) =>
          seedVendor(db, {
            operatorId: OP,
            merchantId: merchant,
            actorId: opAdmin.userId,
            displayName: stand.vendeur,
            pinHash,
          }),
        );
        boutiques.push({ stand, posId, vendorId, items, terminal: null as unknown as PayTerminal });
      }
      if (prevu.cle === 'A') {
        // Événement de démo existant : ses points de vente avec carte, et un vendeur actif de chaque commerçant.
        const rows = await q<{ pos_id: string; name: string; merchant_id: string }>(
          `SELECT p.id AS pos_id, p.name, mp.merchant_id FROM point_of_sale p
             JOIN merchant_participation mp ON mp.id = p.participation_id
            WHERE mp.event_id = $1 AND EXISTS (SELECT 1 FROM catalog_item c WHERE c.pos_id = p.id AND c.active)
            ORDER BY p.name`,
          [eventId],
        );
        for (const r of rows) {
          const vendorId =
            (
              await q<{ id: string }>(
                `SELECT id FROM vendor WHERE merchant_id = $1 AND status = 'ACTIVE' ORDER BY created_at LIMIT 1`,
                [r.merchant_id],
              )
            )[0]?.id ??
            (await withOwner((db) =>
              seedVendor(db, {
                operatorId: OP,
                merchantId: r.merchant_id,
                actorId: opAdmin.userId,
                displayName: 'Awa Ndiaye',
                pinHash,
              }),
            ));
          const items = await q<{ id: string; price: number }>(
            `SELECT id, unit_price::int AS price FROM catalog_item WHERE pos_id = $1 AND active`,
            [r.pos_id],
          );
          boutiques.push({
            stand: { nom: r.name, vendeur: '', articles: [] },
            posId: r.pos_id,
            vendorId,
            items,
            terminal: null as unknown as PayTerminal,
          });
        }
      }
      const batchId = await withOwner((db) =>
        createBatch(db, {
          operatorId: OP,
          organizerId,
          eventId,
          status: 'ACTIVE',
          quantity: Math.max(20, prevu.festivaliers + 10),
        }),
      );
      return {
        prevu,
        eventId,
        ledgerId,
        organizerId,
        orgAdmin,
        orgAdmin2,
        supervisor,
        cashier,
        tresorier,
        batchId,
        boutiques,
        desk: null,
        festivaliers: [],
        ventes: [],
        bilan: {},
        caisse: 0,
      };
    };

    const compter = (c: Ctx, cle: string, n = 1) => {
      c.bilan[cle] = (c.bilan[cle] ?? 0) + n;
    };
    const statut = async (c: Ctx) =>
      (await q<{ s: string }>('SELECT status::text AS s FROM event WHERE id = $1', [c.eventId]))[0]!
        .s;
    /** Changement d'état par l'organisateur (ouverture : sa décision, SPEC §12) ; à défaut par le prestataire. */
    const passer = async (c: Ctx, to: string) => {
      const chemin = `/operators/${OP}/events/${c.eventId}/status-transitions`;
      let r = await person('POST', chemin, c.orgAdmin, { to });
      if (r.status === 403) r = await person('POST', chemin, opAdmin, { to });
      // Ouverture (EVENT_GO_LIVE) et autres passages à deux personnes : approuvés par le second administrateur.
      if (r.status === 202)
        r = await person(
          'POST',
          `/approval-requests/${String(r.body.approval_request_id)}/approve`,
          c.orgAdmin2,
          {},
        );
      must(r, 200, `passage ${to} (${c.prevu.nom})`);
      log(`« ${c.prevu.nom} » → ${to}`);
    };
    const monde = (c: Ctx) => {
      (pw.w.ids as Record<string, string>).eventA = c.eventId;
      (pw.w.ids as Record<string, string>).ledgerA = c.ledgerId;
      pw.batchId = c.batchId;
    };
    /** Jeton d'un terminal (15 min de validité) renouvelé s'il a plus de 10 min à l'heure simulée. */
    const emisA = new Map<TestTerminal, number>();
    const frais = async (t: TestTerminal) => {
      const emis = emisA.get(t) ?? 0;
      if (Date.now() - emis > 10 * 60_000) {
        await t.issueToken(pw.tokens);
        emisA.set(t, Date.now());
      }
    };
    /** Début de journée : terminaux créés la première fois, sinon jeton et session de vendeur (12 h) renouvelés. */
    const rafraichir = async (c: Ctx) => {
      monde(c);
      for (const b of c.boutiques) {
        if (!b.terminal) {
          b.terminal = await pw.terminal({
            mode: 'CATALOG_POS',
            posId: b.posId,
            vendorId: b.vendorId,
          });
          emisA.set(b.terminal.t, Date.now());
        } else {
          await frais(b.terminal.t);
          await pw.openSession(b.terminal, b.vendorId);
        }
      }
      if (!c.desk) {
        c.desk = await pw.terminal({ mode: 'TOPUP_DESK', posId: null });
        emisA.set(c.desk.t, Date.now());
      } else await frais(c.desk.t);
    };

    // ---------------------------------------------------------------- argent : recharges
    const rechargerEspeces = async (c: Ctx, f: Festivalier, montant: number) => {
      await frais(c.desk!.t);
      must(
        await deskReq(c.desk!.t, '/topups/cash', c.cashier, {
          amount: montant,
          currency: 'XOF',
          occurred_at: maintenant().toISOString(),
          tap: pw.tap(f.media),
        }),
        201,
        'recharge en espèces',
      );
      c.caisse += montant;
      compter(c, 'recharges espèces');
      compter(c, 'XOF espèces', montant);
    };
    let pspN = 0;
    const rechargerPsp = async (c: Ctx, f: Festivalier, montant: number) => {
      if (!f.client) {
        f.client = randomUUID();
        await withOwner(async (db) => {
          await db.query(
            `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'CUSTOMER', $2, $3, 'SN')`,
            [f.client, OP, f.nom],
          );
          await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
            f.media.walletId,
            f.client,
          ]);
        });
      }
      // Carte seulement sur l'événement de démo (LEGACY) : en modèle PLATFORM, l'argent d'une carte ne peut être
      // reversé (versements : banque, Wave ou Orange Money ; aucune route n'écrit le virement PSP → banque).
      const choix =
        c.prevu.cle === 'A'
          ? [PSP[0], PSP[0], PSP[0], PSP[1], PSP[1], PSP[2]]
          : [PSP[0], PSP[0], PSP[0], PSP[1], PSP[1]];
      const { method } = rnd.choisir(choix);
      const topupId = randomUUID();
      await tx.run(OP, (client) =>
        client.query('SELECT * FROM create_psp_topup($1,$2,$3,$4,$5,$6,$7,$8,$9)', [
          topupId,
          f.media.walletId,
          method,
          String(montant),
          'CUSTOMER',
          null,
          null,
          f.client,
          new Date(Date.now() + H),
        ]),
      );
      const row = (await tx.run(OP, (client) => lookup.find(client, topupId)))!;
      pspN += 1;
      const notification: NormalizedNotification = {
        notificationId: `activite-${pspN}-${topupId.slice(0, 8)}`,
        kind: 'PAYMENT_SUCCEEDED',
        payment: {
          merchantReference: row.topupId,
          providerPaymentRef: `activite-pay-${pspN}`,
          amount: row.amount,
          currency: row.currency,
          // Carte : empreinte stable du festivalier et 3-D Secure réussi, comme le rend le PSP.
          card:
            method === 'CARD'
              ? { fingerprint: `fp-${f.media.walletId.slice(0, 12)}`, threeDs: 'SUCCEEDED' }
              : null,
        },
        dispute: null,
      };
      const outcome = await tx.run(OP, (client) =>
        processor.process(client, {
          configurationId: row.configurationId,
          origin: 'NOTIFICATION',
          receivedAt: new Date(),
          pspEventId: null,
          notification,
        }),
      );
      if (outcome.outcome !== 'CREDITED')
        throw new Error(`recharge ${method} ${montant} : ${JSON.stringify(outcome)}`);
      compter(c, `recharges ${method}`);
      compter(c, 'XOF en ligne', montant);
    };
    /** Faux si le plafond mensuel de recharge du portefeuille (non identifié) ne le permet pas : rien n'est tenté. */
    const recharger = async (c: Ctx, f: Festivalier, minimum: number): Promise<boolean> => {
      const montant = Math.max(minimum, rnd.choisir(MONTANTS));
      const arrondi = Math.ceil(montant / 1000) * 1000;
      const mois = maintenant().toISOString().slice(0, 7);
      const deja = f.rechargeMois.get(mois) ?? 0;
      if (deja + arrondi > PLAFOND_MENSUEL_NON_IDENTIFIE) return false;
      f.rechargeMois.set(mois, deja + arrondi);
      if (rnd.vrai(0.55)) await rechargerEspeces(c, f, arrondi);
      else await rechargerPsp(c, f, arrondi);
      return true;
    };

    // ---------------------------------------------------------------- une journée d'ouverture
    const journee = async (c: Ctx, jour: number, ventesDuJour: number, arrivants: number) => {
      const j0 = plus(at(c.prevu.debut, 0), jour * J);
      aller(plus(j0, 15 * H + 30 * 60_000));
      await rafraichir(c);
      const ouverte = must(
        await deskReq(c.desk!.t, '/cash-sessions', c.cashier, {}),
        201,
        'ouverture de caisse',
      );
      const sessionId = String(ouverte.body.cash_session_id);
      c.caisse = 0;
      // Arrivées : bracelets remis au guichet (amorçage du portefeuille), première recharge dans la foulée.
      const nouveaux = arrivants > 0 ? await pw.media(arrivants, 0) : [];
      const poids = AFFLUENCE.reduce((s, [, p]) => s + p, 0);
      const heureAuHasard = () => {
        let x = rnd.entier(poids);
        for (const [h, p] of AFFLUENCE) {
          if (x < p) return h;
          x -= p;
        }
        return 20;
      };
      const quand = (h: number) =>
        plus(j0, (h < 12 ? h + 24 : h) * H + rnd.entier(60) * 60_000 + rnd.entier(60) * 1000);
      type Op = { t: Date; f: () => Promise<void> };
      const ops: Op[] = [];
      for (const m of nouveaux) {
        const f: Festivalier = {
          media: m,
          nom: `${rnd.choisir(PRENOMS)} ${rnd.choisir(NOMS)}`,
          client: null,
          arrivee: quand(heureAuHasard()),
          rechargeMois: new Map(),
        };
        c.festivaliers.push(f);
        ops.push({ t: f.arrivee, f: async () => void (await recharger(c, f, 0)) });
      }
      for (let i = 0; i < ventesDuJour; i++) {
        const t = quand(heureAuHasard());
        ops.push({
          t,
          f: async () => {
            const presents = c.festivaliers.filter((f) => f.arrivee.getTime() <= t.getTime());
            if (presents.length === 0 || c.boutiques.length === 0) return;
            const f = rnd.choisir(presents);
            const b = rnd.choisir(c.boutiques);
            const picks = [...b.items]
              .sort(() => rnd.entier(3) - 1)
              .slice(0, 1 + rnd.entier(Math.min(3, b.items.length)));
            const lines = picks.map((it) => ({
              product_id: it.id,
              quantity: rnd.choisir([1, 1, 1, 1, 2, 2, 3]),
              unit_price: it.price,
            }));
            const amount = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
            const solde = await pw.spendable(f.media.walletId);
            if (solde < amount && !(await recharger(c, f, amount - solde))) return; // plafond mensuel atteint : pas de vente
            await frais(b.terminal.t);
            const res = await pw.pay(b.terminal, {
              amount,
              currency: 'XOF',
              occurred_at: maintenant().toISOString(),
              vendor_session_id: b.terminal.sessionId,
              lines,
              tap: pw.tap(f.media),
            });
            must(res as Res, 201, `vente ${amount} chez ${b.stand.nom}`);
            const saleId = String((res as Res).body.transaction_id);
            c.ventes.push(saleId);
            compter(c, 'ventes');
            compter(c, 'XOF ventes', amount);
            // Annulation demandée par le superviseur, approuvée par l'organisateur (environ 1,5 %).
            if (rnd.vrai(0.015)) {
              const demande = must(
                await person('POST', `/payments/${saleId}/reversal`, c.supervisor, {
                  ...rnd.choisir([
                    { reason: 'CUSTOMER_CANCELLED', comment: 'Client parti avant d’être servi' },
                    { reason: 'INPUT_ERROR', comment: 'Erreur de saisie de la quantité' },
                    { reason: 'PRODUCT_UNAVAILABLE', comment: 'Plat épuisé' },
                    { reason: 'DUPLICATE', comment: 'Paiement passé deux fois' },
                  ]),
                  occurred_at: maintenant().toISOString(),
                }),
                [201, 202],
                'demande d’annulation',
              );
              if (demande.status === 202)
                must(
                  await person(
                    'POST',
                    `/approval-requests/${String(demande.body.approval_request_id)}/approve`,
                    c.orgAdmin,
                    {},
                  ),
                  200,
                  'approbation de l’annulation',
                );
              compter(c, 'annulations');
            }
          },
        });
      }
      ops.sort((a, b) => a.t.getTime() - b.t.getTime());
      for (const op of ops) {
        aller(op.t);
        await op.f();
      }
      // Fermeture : comptage (petit écart de temps en temps), fermeture par le superviseur.
      aller(plus(j0, 25 * H + 30 * 60_000));
      await frais(c.desk!.t);
      const attendu = c.caisse;
      const ecart = rnd.vrai(0.25) ? rnd.choisir([500, 1000, 1500, 2000]) : 0;
      must(
        await deskReq(c.desk!.t, `/cash-sessions/${sessionId}/counts`, c.cashier, {
          counted_amount: Math.max(0, attendu - ecart),
          counted_at: maintenant().toISOString(),
        }),
        200,
        'comptage de caisse',
      );
      must(
        await person('POST', `/cash-sessions/${sessionId}/close`, c.supervisor),
        200,
        'fermeture de caisse',
      );
      if (ecart > 0) compter(c, 'écarts de caisse');
      log(
        `« ${c.prevu.nom} » jour ${jour + 1} : ${ventesDuJour} ventes, ${arrivants} arrivées, caisse ${attendu} (écart ${ecart})`,
      );
    };

    // ---------------------------------------------------------------- clôture
    const fermerSessionsOuvertes = async (c: Ctx) => {
      const ouvertes = await q<{ id: string }>(
        `SELECT cash_session_id AS id FROM cash_session WHERE event_id = $1 AND status <> 'CLOSED'`,
        [c.eventId],
      );
      for (const s of ouvertes) {
        // Comptée par le guichet de l'événement au montant théorique, puis fermée par le superviseur.
        if (c.desk) {
          await frais(c.desk.t);
          const theorique = await person('GET', `/cash-sessions/${s.id}`, c.supervisor);
          const attendu = Number(theorique.body.expected_amount ?? 0);
          const compte = await deskReq(c.desk.t, `/cash-sessions/${s.id}/counts`, c.cashier, {
            counted_amount: attendu,
            counted_at: maintenant().toISOString(),
          });
          log(
            `session restée ouverte ${s.id.slice(0, 8)} : comptage ${compte.status} (${attendu})`,
          );
        }
        const r = await person('POST', `/cash-sessions/${s.id}/close`, c.supervisor);
        log(
          `session restée ouverte ${s.id.slice(0, 8)} : fermeture ${r.status} ${r.status === 200 ? '' : r.text.slice(0, 200)}`,
        );
      }
      const attente = await q<{ id: string; action: string }>(
        `SELECT r.id, r.action FROM approval_request r
           JOIN journal_transaction t ON t.id = r.target_id AND t.event_id = $1
          WHERE r.status = 'PENDING'`,
        [c.eventId],
      );
      for (const r of attente) {
        const res = await person('POST', `/approval-requests/${r.id}/approve`, c.orgAdmin2, {});
        log(
          `demande en attente ${r.action} : approbation ${res.status} ${res.status === 200 ? '' : res.text.slice(0, 200)}`,
        );
      }
    };
    /**
     * Virement net de chaque PSP vers la banque (`PSP_SETTLEMENT`, §5.4), écrit au passage en rapprochement.
     * Aucune route ne l'écrit (trou du produit, signalé au porteur) : il passe par le moteur d'écritures du système,
     * comme la réception des paiements PSP ; la base applique toutes ses règles (statut, comptes, sens).
     */
    const virementsPsp = async (c: Ctx) => {
      const soldes = await q<{ code: string; v: string }>(
        `SELECT a.code, coalesce(sum(p.amount), 0)::text AS v FROM account a JOIN posting p ON p.account_id = a.id
          WHERE a.ledger_id = $1 AND a.purpose = 'PSP' GROUP BY a.code`,
        [c.ledgerId],
      );
      for (const s of soldes) {
        const net = BigInt(s.v);
        if (net <= 0n) continue;
        await tx.run(OP, (client) =>
          engine.execute(client, {
            type: 'PSP_SETTLEMENT',
            ledgerId: c.ledgerId,
            eventId: c.eventId,
            currency: 'XOF',
            idempotencyKey: `psp-settlement:${c.prevu.cle}:${s.code}`,
            occurredAt: new Date(),
            source: 'BATCH',
            payload: { channel: s.code.replace('A-PSP-', ''), net },
          } as never),
        );
        log(`virement ${s.code} → banque : ${net} XOF`);
      }
    };
    const rapprocherPsp = async (c: Ctx) => {
      await virementsPsp(c);
      const comptes = await q<{ id: string; code: string }>(
        `SELECT a.id, a.code FROM account a WHERE a.ledger_id = $1 AND a.purpose = 'PSP'
            AND EXISTS (SELECT 1 FROM posting p WHERE p.account_id = a.id)`,
        [c.ledgerId],
      );
      for (const compte of comptes) {
        const etat = must(
          await person('GET', `/ledgers/${c.ledgerId}/reconciliation`, opAdmin),
          200,
          'état du rapprochement',
        );
        const ouvert = (etat.body.data as Array<{ account_id: string; reconciled: boolean }>).some(
          (r) => r.account_id === compte.id && !r.reconciled,
        );
        if (!ouvert) continue;
        const mouvements = await q<{ tx: string; amount: string; day: string }>(
          `SELECT t.id::text AS tx, sum(p.amount)::text AS amount,
                  to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day
             FROM posting p JOIN journal_transaction t ON t.id = p.transaction_id
            WHERE p.account_id = $1 GROUP BY t.id, t.occurred_at ORDER BY t.occurred_at, t.id`,
          [compte.id],
        );
        const lignes = mouvements.map((m, i) => ({
          ...m,
          ref: `${c.prevu.cle}-${compte.code}-${i + 1}`,
        }));
        const total = mouvements.reduce((s, m) => s + BigInt(m.amount), 0n);
        const csv =
          'external_ref;value_date;amount;currency\r\n' +
          lignes.map((l) => `${l.ref};${l.day};${l.amount};XOF`).join('\r\n') +
          '\r\n';
        const jour = maintenant().toISOString().slice(0, 10);
        must(
          await person(
            'POST',
            `/ledgers/${c.ledgerId}/accounts/${compte.id}/statements?source=${compte.code.replace('A-PSP-', '').toLowerCase()}&statement_date=${jour}&closing_balance=${total}`,
            opAdmin,
            csv,
            'text/csv',
          ),
          201,
          `relevé ${compte.code}`,
        );
        const libres = must(
          await person(
            'GET',
            `/ledgers/${c.ledgerId}/statement-lines?account_id=${compte.id}&matched=false&limit=200`,
            opAdmin,
          ),
          200,
          'lignes du relevé',
        );
        const parRef = new Map(lignes.map((l) => [l.ref, l.tx]));
        for (const l of libres.body.data as Array<{
          statement_line_id: string;
          external_ref: string;
        }>)
          must(
            await person('POST', `/statement-lines/${l.statement_line_id}/match`, c.orgAdmin, {
              transaction_id: parRef.get(l.external_ref),
            }),
            200,
            `rapprochement ${l.external_ref}`,
          );
        log(`relevé ${compte.code} importé et rapproché (${lignes.length} lignes, ${total} XOF)`);
      }
    };
    const deposerEspeces = async (c: Ctx) => {
      const enTransit = Number(
        (
          await q<{ v: string }>(
            `SELECT coalesce(sum(p.amount), 0)::text AS v FROM posting p JOIN account a ON a.id = p.account_id
              WHERE a.ledger_id = $1 AND a.purpose = 'CASH_TRANSIT'`,
            [c.ledgerId],
          )
        )[0]!.v,
      );
      if (enTransit <= 0) return;
      const demande = must(
        await person('POST', `/ledgers/${c.ledgerId}/cash-deposits/approval-requests`, opAdmin, {
          amount: enTransit,
          bank_reference: `BORDEREAU-${c.prevu.cle.toUpperCase()}-${maintenant().toISOString().slice(0, 10)}`,
        }),
        202,
        'demande de dépôt',
      );
      must(
        await person(
          'POST',
          `/approval-requests/${String(demande.body.approval_request_id)}/approve`,
          c.orgAdmin,
          {},
        ),
        200,
        'approbation du dépôt',
      );
      log(`dépôt en banque de ${enTransit} XOF`);
    };
    const classerAnomalies = async (c: Ctx) => {
      const ouvertes = await q<{ id: string; kind: string }>(
        `SELECT an.id, an.kind FROM anomaly an
          WHERE an.ledger_id = $1 AND an.classified_at IS NULL AND an.status = 'OPEN'`,
        [c.ledgerId],
      );
      let classees = 0;
      for (const a of ouvertes) {
        const r = await person('POST', `/anomalies/${a.id}/classification`, c.orgAdmin, {
          reason:
            a.kind === 'CASH_DIFF'
              ? rnd.choisir([
                  'Erreur de rendu de monnaie',
                  'Billet manquant au comptage',
                  'Écart de comptage accepté',
                ])
              : 'Vérifié, sans suite',
        });
        // Une anomalie non classable (le contrat le dit) est laissée telle quelle.
        must(r, [200, 409, 422], `classement de l'anomalie ${a.kind}`);
        if (r.status === 200) classees += 1;
      }
      if (classees > 0) log(`${classees} anomalie(s) classée(s)`);
    };
    const verser = async (c: Ctx) => {
      const droits = must(
        await person('GET', `/ledgers/${c.ledgerId}/payout-entitlements`, opAdmin),
        200,
        'droits au versement',
      );
      // Chaque droit est versé depuis l'argent réellement disponible : banque (virement), compte Wave, compte Orange
      // Money (le moyen fixe le compte débité, `request_payout_batch`). Commerçants d'abord par mobile.
      const fonds = new Map<string, number>();
      for (const r of await q<{ code: string; v: string }>(
        `SELECT a.code, coalesce(sum(p.amount), 0)::text AS v FROM account a LEFT JOIN posting p ON p.account_id = a.id
          WHERE a.ledger_id = $1 AND a.code IN ('A-BANQUE', 'A-PSP-WAVE', 'A-PSP-OM') GROUP BY a.code`,
        [c.ledgerId],
      ))
        fonds.set(r.code, Number(r.v));
      const msisdn = () => `+22177${String(rnd.entre(1_000_000, 9_999_999))}`;
      const iban = () => ibanFictif(`01001${String(rnd.entre(10 ** 11, 10 ** 12 - 1))}00`);
      type Ligne = {
        beneficiary_party_id: string;
        amount: number;
        currency: string;
        method: string;
        msisdn?: string;
        iban?: string;
      };
      const lignes: Ligne[] = [];
      for (const r of droits.body.data as Array<{
        party_kind: string;
        party_id: string;
        available: number;
      }>) {
        let reste = Number(r.available);
        const ordre =
          r.party_kind === 'MERCHANT'
            ? ['A-PSP-WAVE', 'A-PSP-OM', 'A-BANQUE']
            : ['A-BANQUE', 'A-PSP-WAVE', 'A-PSP-OM'];
        for (const code of ordre) {
          if (reste <= 0) break;
          const part = Math.min(reste, fonds.get(code) ?? 0);
          if (part <= 0) continue;
          fonds.set(code, (fonds.get(code) ?? 0) - part);
          reste -= part;
          lignes.push({
            beneficiary_party_id: r.party_id,
            amount: part,
            currency: 'XOF',
            ...(code === 'A-BANQUE'
              ? { method: 'BANK_TRANSFER', iban: iban() }
              : { method: code === 'A-PSP-WAVE' ? 'WAVE' : 'ORANGE_MONEY', msisdn: msisdn() }),
          });
        }
        if (reste > 0)
          log(`droit de ${r.party_kind} non couvert par l'argent disponible : ${reste} XOF`);
      }
      // Deux lots : bénéficiaires de l'organisateur (commerçants, organisateur) par ses administrateurs ; prestataire
      // et plateforme par ceux du prestataire. Chaque lot est approuvé par une seconde personne.
      const lots: Array<{ qui: TestPerson; valideur: TestPerson; kinds: string[] }> = [
        { qui: c.orgAdmin, valideur: c.orgAdmin2, kinds: ['MERCHANT', 'ORGANIZER'] },
        { qui: opAdmin, valideur: opAdmin2, kinds: ['OPERATOR', 'PLATFORM'] },
      ];
      const parKind = new Map(
        (droits.body.data as Array<{ party_kind: string; party_id: string }>).map((r) => [
          r.party_id,
          r.party_kind,
        ]),
      );
      for (const lot of lots) {
        const part = lignes.filter((l) =>
          lot.kinds.includes(parKind.get(l.beneficiary_party_id) ?? ''),
        );
        // Un seul versement par bénéficiaire dans un lot : la n-ième ligne de chacun va dans le n-ième lot.
        const rangs = new Map<string, number>();
        const parLot: Ligne[][] = [];
        for (const l of part) {
          const rang = rangs.get(l.beneficiary_party_id) ?? 0;
          rangs.set(l.beneficiary_party_id, rang + 1);
          (parLot[rang] ??= []).push(l);
        }
        for (const lignesDuLot of parLot) {
          const demande = must(
            await person(
              'POST',
              `/ledgers/${c.ledgerId}/payout-batches/approval-requests`,
              lot.qui,
              { lines: lignesDuLot },
            ),
            202,
            `demande de versements (${lot.kinds.join(', ')})`,
          );
          must(
            await person(
              'POST',
              `/approval-requests/${String(demande.body.approval_request_id)}/approve`,
              lot.valideur,
              {},
            ),
            200,
            `approbation des versements (${lot.kinds.join(', ')})`,
          );
          log(`${lignesDuLot.length} versement(s) lancé(s) : ${lot.kinds.join(', ')}`);
        }
      }
      aller(plus(maintenant(), J));
      const lances = await q<{ id: string; kind: string }>(
        `SELECT po.id, pa.kind FROM payout po JOIN party pa ON pa.id = po.beneficiary_id
          WHERE po.ledger_id = $1 AND po.status = 'INITIATED' ORDER BY po.initiated_at`,
        [c.ledgerId],
      );
      for (const [i, p] of lances.entries())
        must(
          await person(
            'POST',
            `/payouts/${p.id}/confirm`,
            ['MERCHANT', 'ORGANIZER'].includes(p.kind) ? c.tresorier : opTresorier,
            {
              outcome: 'CONFIRMED',
              external_reference: `VIR-${c.prevu.cle.toUpperCase()}-${i + 1}`,
            },
          ),
          200,
          'confirmation de versement',
        );
      if (lances.length > 0) log(`${lances.length} versement(s) confirmé(s)`);
    };
    const cloturer = async (c: Ctx) => {
      const fin = plus(at(c.prevu.debut, 1), c.prevu.jours * J);
      aller(plus(fin, H));
      await fermerSessionsOuvertes(c);
      if ((await statut(c)) === 'LIVE') await passer(c, 'CLOSING');
      aller(plus(fin, 9 * H));
      if ((await statut(c)) === 'CLOSING') await passer(c, 'RECONCILING');
      aller(plus(fin, 33 * H));
      await deposerEspeces(c);
      await classerAnomalies(c);
      aller(plus(fin, 2 * J + 10 * H));
      await rapprocherPsp(c);
      if (c.prevu.fin === 'RECONCILING') return;
      // Après la date limite de synchronisation des terminaux (fin + 72 h par défaut).
      aller(plus(fin, 3 * J + 2 * H));
      if ((await statut(c)) === 'RECONCILING') await passer(c, 'SETTLING');
      for (const step of [
        'BREAKAGE',
        'DEPOSIT_FORFEIT',
        'PROMO_EXPIRY',
        'PITCH_FEES',
        'OPERATOR_FEE',
        'PLATFORM_FEE',
      ]) {
        const r = await person(
          'POST',
          `/operators/${OP}/events/${c.eventId}/closing-steps/${step}`,
          opAdmin,
        );
        must(r, [200, 409], `étape ${step}`);
      }
      log(`« ${c.prevu.nom} » : six étapes de clôture faites`);
      if (c.prevu.fin === 'SETTLING') return;
      aller(plus(fin, 5 * J + 10 * H));
      await verser(c);
      aller(plus(fin, 7 * J + 10 * H));
      if ((await statut(c)) === 'SETTLING') await passer(c, 'CLOSED');
    };

    // ---------------------------------------------------------------- déroulé
    for (const prevu of calendrier) {
      const c = await preparer(prevu);
      if (prevu.fin === 'DRAFT') {
        log(`« ${prevu.nom} » laissé en préparation (DRAFT)`);
        continue;
      }
      if ((await statut(c)) === 'DRAFT') {
        aller(plus(at(prevu.debut, 15), 0));
        await passer(c, 'LIVE');
      }
      // L'événement en cours (« Dakar en Fête ») ne joue que les journées déjà finies à l'heure réelle : jamais
      // d'activité dans le futur. Ventes et arrivées réparties sur ces journées-là.
      let jouables = prevu.jours;
      while (
        jouables > 0 &&
        plus(at(prevu.debut, 0), (jouables - 1) * J + 26 * H).getTime() > RealNowMoinsMarge()
      )
        jouables -= 1;
      const parJour = (total: number) => {
        const out = Array.from({ length: jouables }, () => Math.floor(total / jouables));
        if (out.length > 0) out[out.length - 1]! += total - out.reduce((s, n) => s + n, 0);
        return out;
      };
      const ventes = parJour(prevu.ventes);
      const arrivees = parJour(prevu.festivaliers);
      for (let jour = 0; jour < jouables; jour++)
        await journee(c, jour, ventes[jour]!, arrivees[jour]!);
      if (prevu.fin !== 'LIVE') await cloturer(c);
      log(`« ${prevu.nom} » : ${JSON.stringify(c.bilan)}`);
    }
    log('terminé.');
  } finally {
    await api.close();
  }
}

/** Heure RÉELLE moins une marge : l'activité simulée ne dépasse jamais le présent. */
function RealNowMoinsMarge(): number {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { RealDate } = require('./horloge') as typeof import('./horloge');
  return RealDate.now() - 2 * H;
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      `[activite] échec : ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
    );
    process.exit(1);
  });
