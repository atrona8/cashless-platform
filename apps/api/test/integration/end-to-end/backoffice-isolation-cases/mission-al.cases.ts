// Cas d'isolement de la mission AL. WP08 : le personnel de B ne demande aucune résolution sur
// l'anomalie d'un manque de A, et n'apprend pas qu'elle existe. WP13 : il n'ouvre ni ne lit le
// réglage des comptes SMS de la plateforme. WP16 : il ne lit pas le relevé par article d'un
// commerçant de A.
import { randomUUID } from 'node:crypto';
import { ownerRows } from '../../../support/media-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.shortfallA) return;
  const id = randomUUID();
  await ownerRows(
    `INSERT INTO anomaly (id, operator_id, ledger_id, kind, amount)
     VALUES ($1, $2, $3, 'OFFLINE_SHORTFALL', 4545)`,
    [id, fx.w.ops.a, fx.w.ids.ledgerA],
  );
  fx.data.shortfallA = id;
  fx.secrets.push(id);
}

async function prepareMerchant(fx: BackofficeFixture): Promise<void> {
  if (fx.data.articlesMerchantA) return;
  const merchantId = randomUUID();
  await ownerRows(
    `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
     VALUES ($1, 'MERCHANT', $2, 'Commerçant du relevé par article', $3)`,
    [merchantId, fx.w.ops.a, fx.w.ids.organizerA],
  );
  await ownerRows(
    `INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type, payout_to)
     VALUES ($1, $2, $3, 'INTERNAL', $4)`,
    [fx.w.ops.a, fx.w.ids.eventA, merchantId, fx.w.ids.organizerA],
  );
  fx.data.articlesMerchantA = merchantId;
  fx.secrets.push(merchantId);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getMerchantArticleStatement',
    method: 'GET',
    path: (fx) =>
      `/operators/${fx.w.ops.a}/events/${fx.w.ids.eventA}/statements/merchant-articles?party_id=${fx.data.articlesMerchantA}`,
    prepare: prepareMerchant,
  },
  {
    operationId: 'requestAnomalyResolution',
    method: 'POST',
    path: (fx) => `/anomalies/${fx.data.shortfallA}/resolution/approval-requests`,
    body: () => ({ reason: 'Tentative depuis un autre prestataire' }),
    prepare,
  },
  // WP13 : réglage des comptes SMS, à la plateforme seule.
  { operationId: 'getPlatformSmsPolicy', method: 'GET', path: () => '/platform/sms-policy' },
  {
    operationId: 'setPlatformSmsPolicy',
    method: 'PUT',
    path: () => '/platform/sms-policy',
    body: () => ({ sms_operator_choice: 'OPERATOR_CHOICE' }),
  },
];
