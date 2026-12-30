'use client';
// UX-054 : une demande à deux se lit champ par champ, avec des libellés, des noms et des montants. Règle de sûreté :
// TOUT champ de la charge est montré ; un champ inconnu garde son nom brut. Seuls les champs techniques de premier
// niveau (`TECHNICAL`) sont laissés au volet « Détails techniques », qui montre la charge entière, telle que reçue.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { useAccountLabel } from '@/features/accounts/account-label';
import { findAnomaly } from '@/features/anomalies/find-anomaly';
import { isResolutionAction } from '@/features/anomalies/resolution';
import { Banner } from '@/components/ui/banner';
import { CONFIG_MESSAGES } from '@/features/config/messages';
import { useEvent } from '@/features/events/use-event';
import { LegalLabel, PartyLabel } from '@/features/payouts/payee-label';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { ObjectType } from '@/lib/names/types';
import { APPROVALS_MESSAGES } from './messages';

type Json = Record<string, unknown>;

/** Repères de la base, sans sens pour la personne qui décide. `iban` est une enveloppe chiffrée (`iban_mask` se lit). */
export const TECHNICAL: ReadonlySet<string> = new Set([
  'ledger_id',
  'config_version_id',
  'contract_id',
  'profile_id',
  'version',
  'blacklist_history_id',
  'batches_sha256',
  'import_id',
  'scope_type',
]);

const AMOUNTS: ReadonlySet<string> = new Set([
  'amount',
  'pitch_fee',
  'sales_total',
  'fixed_amount',
  'min_amount',
  'max_amount',
  'max_wallet_balance',
  'kyc_threshold',
  'unidentified_max_balance',
  'unidentified_monthly_limit',
  'identified_monthly_limit',
  'max_per_sale',
  'max_per_media_per_device',
  'max_total_per_device',
  'deposit_cash_return_single_max',
  'deposit_cash_return_single_max_cap',
  'other_payment_proof_threshold',
  'other_payment_supervisor_threshold',
  'other_payment_proof_threshold_cap',
  'other_payment_supervisor_threshold_cap',
  'card_topup_daily_max_per_card',
]);

const OBJECTS: Record<string, ObjectType> = {
  event_id: 'event',
  dedicated_event_id: 'event',
  organizer_id: 'organizer',
  operator_id: 'operator',
  merchant_id: 'merchant',
  device_id: 'device',
};

const SCOPES: Record<string, ObjectType> = {
  EVENT: 'event',
  ORGANIZER: 'organizer',
  OPERATOR: 'operator',
  OPERATOR_CEILING: 'operator',
};

const isRecord = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Événement dont viennent la devise et le fuseau : celui de la charge, sinon sa portée. */
function eventOf(payload: Json): string | undefined {
  if (typeof payload.event_id === 'string') return payload.event_id;
  const scope = payload.scope_type ?? payload.level;
  if (scope === 'EVENT' && typeof payload.scope_id === 'string') return payload.scope_id;
  return undefined;
}

export function PayloadSummary({
  action,
  payload,
  targetId,
  deciding = false,
}: {
  action: string;
  payload: unknown;
  /** Objet visé par la demande (l'anomalie d'une résolution). */
  targetId?: string | null;
  /** Une décision est encore attendue : les avertissements au valideur s'affichent. */
  deciding?: boolean;
}) {
  const t = useT(APPROVALS_MESSAGES);
  const data: Json = isRecord(payload) ? payload : {};
  const event = useEvent(eventOf(data)).data;
  // La plateforme n'a pas de prestataire : l'événement d'un virement PSP ne se lit pas ici. La devise vient alors
  // de sa position d'argent, sinon le montant s'afficherait en unités mineures.
  const { can } = useStaff();
  const position = useQuery({
    queryKey: ['getPlatformCashPosition'],
    queryFn: () => bffGet<Ok<'getPlatformCashPosition'>>('getPlatformCashPosition', {}),
    enabled: action === 'PSP_SETTLEMENT' && !event && can('getPlatformCashPosition'),
  });
  // La charge d'une résolution ne porte ni devise ni événement : l'anomalie les donne.
  const resolution = isResolutionAction(action);
  const anomalyId = resolution && targetId ? targetId : undefined;
  const anomaly = useQuery({
    queryKey: ['anomalyDetail', anomalyId, undefined],
    queryFn: () => findAnomaly(anomalyId!),
    enabled: anomalyId !== undefined && can('listAnomalies'),
  }).data;
  // Vente tardive : si le type n'est pas connu (lecture en cours, en échec ou sans l'anomalie), on
  // avertit quand même. `ANOMALY_RESOLUTION` ne règle que des manques hors ligne.
  const lateSale = anomaly?.kind === 'LATE_OFFLINE_SYNC' && anomaly.status === 'OPEN';
  const kindUnknown = action === 'ADJUSTMENT' && typeof data.anomaly_id === 'string' && !anomaly;
  // `FORCE_CENTRAL_AUTHORITY` fige `scope_id` sans `scope_type` : c'est l'événement du grand livre.
  const scope = String(
    data.scope_type ?? data.level ?? (action === 'FORCE_CENTRAL_AUTHORITY' ? 'EVENT' : ''),
  );
  const entries = Object.entries(data).filter(([k, v]) => {
    if (TECHNICAL.has(k) || k === 'iban') return false;
    // La portée n'est montrée que si elle nomme quelque chose que les autres champs ne disent pas.
    if (k === 'scope_id') return Object.hasOwn(SCOPES, scope) && v !== data.event_id;
    return true;
  });
  return (
    <>
      {entries.length === 0 ? (
        <span>—</span>
      ) : (
        <Entries
          entries={entries}
          scope={scope}
          currency={event?.currency ?? anomaly?.currency ?? position.data?.currency}
          resolution={resolution}
        />
      )}
      {resolution && Array.isArray(data.debits) && data.debits.length === 0 ? (
        <Banner tone="info" className="mt-2">
          {t('resolution.noEntry')}
        </Banner>
      ) : null}
      {deciding && (lateSale || kindUnknown) ? (
        <Banner tone="warn" className="mt-2">
          {t(lateSale ? 'resolution.syncWarning' : 'resolution.syncWarning.unknown')}
        </Banner>
      ) : null}
      {Object.keys(data).length > 0 ? (
        <details className="mt-2 text-xs text-ink2">
          <summary className="cursor-pointer">{t('technical')}</summary>
          <pre className="mt-1 max-h-48 overflow-auto rounded-r bg-sunk p-2 whitespace-pre-wrap break-all">
            {JSON.stringify(data, null, 1)}
          </pre>
        </details>
      ) : null}
    </>
  );
}

function Entries({
  entries,
  scope,
  currency,
  resolution = false,
}: {
  entries: [string, unknown][];
  scope: string;
  currency: string | undefined;
  resolution?: boolean;
}) {
  const t = useT(APPROVALS_MESSAGES);
  const fieldLabel = useFieldLabel();
  // L'écriture d'une résolution n'est pas une vente, ni par sa valeur ni par son libellé.
  const label = (k: string) =>
    resolution && k === 'transaction_id' ? t('resolution.transaction') : fieldLabel(k);
  const siblings = Object.fromEntries(entries);
  return (
    <dl className="space-y-1">
      {entries.map(([k, v]) => (
        <div key={k} className="flex flex-wrap gap-x-2">
          <dt className="font-semibold">{label(k)}</dt>
          <dd className="min-w-0 break-words">
            <Value
              field={k}
              value={v}
              siblings={siblings}
              scope={scope}
              currency={currency}
              resolution={resolution}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function useFieldLabel(): (key: string) => string {
  const t = useT(APPROVALS_MESSAGES);
  const config = useT(CONFIG_MESSAGES);
  return (key) => {
    const own = t(`field.${key}`);
    if (own !== `field.${key}`) return own;
    const setting = config(`setting.${key}.label`);
    return setting !== `setting.${key}.label` ? setting : key;
  };
}

function Value({
  field,
  value,
  siblings,
  scope,
  currency,
  resolution,
}: {
  field: string;
  value: unknown;
  siblings: Json;
  scope: string;
  currency: string | undefined;
  resolution: boolean;
}): ReactNode {
  const t = useT(APPROVALS_MESSAGES);
  const config = useT(CONFIG_MESSAGES);
  const account = useAccountLabel();
  const locale = useLocale();
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return t(value ? 'yes' : 'no');
  // Perte groupée (ADR-477) : le nombre d'achats ; les identifiants restent aux détails techniques.
  if (field === 'other_payment_ids' && Array.isArray(value)) return value.length;
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    if (!value.some(isRecord))
      return value.map((v) => scalarLabel(t, config, field, String(v))).join(', ');
    return (
      <ol className="space-y-2">
        {value.map((item, i) => (
          <li key={i} className="rounded-r border border-line px-2 py-1">
            <p className="text-ink2">{t('item', { n: i + 1 })}</p>
            {isRecord(item) ? (
              <Entries
                entries={Object.entries(item).filter(([k]) => k !== 'iban')}
                scope={scope}
                currency={currency}
                resolution={resolution}
              />
            ) : (
              String(item)
            )}
          </li>
        ))}
      </ol>
    );
  }
  if (isRecord(value))
    return (
      <Entries
        entries={Object.entries(value).filter(([k]) => k !== 'iban')}
        scope={scope}
        currency={currency}
        resolution={resolution}
      />
    );
  const text = String(value);
  if (AMOUNTS.has(field) && /^-?\d+$/.test(text))
    return currency ? (
      <Money minor={Number(text)} currency={currency} />
    ) : (
      new Intl.NumberFormat(locale).format(Number(text))
    );
  if (field.endsWith('_bps') && typeof value === 'number')
    return `${new Intl.NumberFormat(locale).format(value / 100)} %`;
  const type = OBJECTS[field];
  if (type) return <ObjectLabel type={type} id={text} />;
  if (field === 'scope_id' && SCOPES[scope]) return <ObjectLabel type={SCOPES[scope]} id={text} />;
  // Compte légal d'abord (ADR-420) : son identifiant est celui du prestataire.
  if (field === 'beneficiary_party_id')
    return siblings.beneficiary_kind === 'LEGAL' ? (
      <LegalLabel />
    ) : (
      <PartyLabel kind={String(siblings.beneficiary_kind ?? '')} id={text} />
    );
  if (field === 'payer_purpose' || field === 'beneficiary_purpose') return account(text);
  if (field === 'anomaly_id')
    return (
      <Link className="underline" href={`/${locale}/anomalies/${text}`} title={text}>
        {t('resolution.anomaly')}
      </Link>
    );
  // L'écriture d'une résolution n'est pas une vente.
  if (field === 'transaction_id' && resolution) return <span title={text}>{text.slice(0, 8)}</span>;
  if (field === 'transaction_id' || field === 'reverses_id')
    return (
      <Link className="underline" href={`/${locale}/sales/${text}`} title={text}>
        {t('see.sale')}
      </Link>
    );
  if (field === 'media_id')
    return (
      <Link className="underline" href={`/${locale}/media/${text}`} title={text}>
        {t('see.media')}
      </Link>
    );
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return <DateTime iso={text} />;
  // Autre identifiant : aucun nom à lire, les huit premiers caractères (entier au survol).
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(text))
    return <span title={text}>{text.slice(0, 8)}</span>;
  return scalarLabel(t, config, field, text);
}

/** Valeur d'énumération traduite ; tout autre texte est rendu tel quel. */
function scalarLabel(
  t: (key: string) => string,
  config: (key: string) => string,
  field: string,
  value: string,
): string {
  if (!/^[A-Z][A-Z_]+$/.test(value)) return value;
  for (const [tr, key] of [
    [t, `value.${field}.${value}`],
    [t, `value.${value}`],
    [config, `enum.${field}.${value}`],
  ] as const) {
    const text = tr(key);
    if (text !== key) return text;
  }
  return value;
}
