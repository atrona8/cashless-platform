'use client';
import { useState, useRef } from 'react';
import type { components } from '@cashless/contracts';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { currencyUnit } from '@/lib/format';
import { useObjectNames } from '@/lib/names/use-object-name';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { payoutsMessages } from './messages';
import { batchFromRequest, type PendingBatch } from './pending-banner';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Entitlement = components['schemas']['PayoutEntitlement'];
type Line = components['schemas']['PayoutLine'];
const METHODS = ['BANK_TRANSFER', 'WAVE', 'ORANGE_MONEY', 'CASH'] as const;
const KIND_TYPES = { ORGANIZER: 'organizer', OPERATOR: 'operator', MERCHANT: 'merchant' } as const;

/** Libellé de chaque bénéficiaire (UX-055) : son nom ; les 8 caractères ne restent que sans nom ou en doublon. */
function usePayeeOptions(entitlements: Entitlement[]) {
  const tg = useT(COHERENCE_MESSAGES);
  const named = entitlements.filter((en) => en.party_kind in KIND_TYPES);
  const found = useObjectNames(
    named.map((en) => ({
      type: KIND_TYPES[en.party_kind as keyof typeof KIND_TYPES],
      id: en.party_id,
    })),
  );
  const names = new Map(named.map((en, i) => [en.party_id, found[i]]));
  return entitlements.map((en) => {
    const short = en.party_id.slice(0, 8);
    if (en.party_kind === 'PLATFORM') return { value: en.party_id, label: tg('party.PLATFORM') };
    const name = names.get(en.party_id);
    const duplicate = name && [...names.values()].filter((n) => n === name).length > 1;
    const kind = tg(`party.${en.party_kind}`);
    const label = !name ? `${kind} ${short}` : `${name} (${kind})${duplicate ? ` ${short}` : ''}`;
    return { value: en.party_id, label };
  });
}

/** Devise sans décimale (XOF, XAF) : l'unité mineure est le franc, on le nomme. */
function wholeUnit(currency: string): boolean {
  return (
    new Intl.NumberFormat('fr', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits === 0
  );
}

interface Draft {
  /** Ligne du compte prévu par la loi : sans bénéficiaire. */
  legal?: boolean;
  party: string;
  amount: string;
  method: Line['method'];
  dest: string;
}

function toLine(d: Draft, currency: string): Line | null {
  if (!/^[1-9][0-9]*$/.test(d.amount) || (!d.legal && !d.party)) return null;
  const base = {
    ...(d.legal ? { beneficiary_kind: 'LEGAL' as const } : { beneficiary_party_id: d.party }),
    amount: Number(d.amount),
    currency,
    method: d.method,
  };
  if (d.method === 'CASH') return base;
  const dest = d.dest.trim();
  if (!dest) return null;
  return d.method === 'BANK_TRANSFER' ? { ...base, iban: dest } : { ...base, msisdn: dest };
}

const LEGAL_DRAFT: Draft = { legal: true, party: '', amount: '', method: 'WAVE', dest: '' };

/** Le montant proposé est celui de l'API (`available`) : la personne peut le réduire, jamais le recalculer ici. */
export function BatchRequestDialog({
  ledgerId,
  currency,
  entitlements,
  allowLegal = false,
  onClose,
  onPending,
}: {
  ledgerId: string;
  currency: string;
  entitlements: Entitlement[];
  /** Grand livre dont la plateforme encaisse les fonds : une ligne du compte légal peut s'ajouter. */
  allowLegal?: boolean;
  onClose: () => void;
  onPending: (b: PendingBatch) => void;
}) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const first = entitlements[0];
  const payees = usePayeeOptions(entitlements);
  const [drafts, setDrafts] = useState<Draft[]>(
    first
      ? [{ party: first.party_id, amount: String(first.available), method: 'WAVE', dest: '' }]
      : allowLegal
        ? [LEGAL_DRAFT]
        : [],
  );
  const lines = drafts.map((d) => toLine(d, currency));
  const valid = lines.length > 0 && lines.every((l) => l !== null);
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<{ approval_request_id: string; payload?: Record<string, unknown> }>(
        'requestPayoutBatch',
        { ledger_id: ledgerId },
        { lines: lines.filter((l): l is Line => l !== null) },
        { idempotencyKey },
      ),
    { onSuccess: (r) => onPending(batchFromRequest(r)) },
  );
  const { pending, failure, needsReauth } = state;
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !pending);
  const set = (i: number, patch: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-scrim p-4"
    >
      <form
        className="w-full max-w-2xl rounded-r2 bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending && valid) void submit();
        }}
      >
        <h2 id="batch-title" className="mb-2 text-[17px] font-semibold text-ink">
          {t('request.title')}
        </h2>
        <p className="mb-4 text-sm text-ink2">{t('request.help')}</p>
        {drafts.length === 0 ? <p className="text-sm">{t('request.noEntitlement')}</p> : null}
        {drafts.map((d, i) => (
          <fieldset key={i} className="mb-3 space-y-2 rounded-r border border-line p-3">
            <legend className="px-1 text-xs text-ink2">{t('request.line', { n: i + 1 })}</legend>
            <div className="grid grid-cols-3 gap-3">
              {d.legal ? (
                <p className="text-sm font-medium text-ink">{t('beneficiary.LEGAL')}</p>
              ) : (
                <Combobox
                  id={`batch-party-${i}`}
                  label={t('request.beneficiary')}
                  options={payees}
                  value={d.party}
                  onChange={(v) => {
                    const ent = entitlements.find((x) => x.party_id === v);
                    set(i, { party: v ?? '', amount: String(ent?.available ?? '') });
                  }}
                  disabled={pending}
                  emptyText={t('combo.empty')}
                />
              )}
              <label className="space-y-1 text-sm font-medium text-ink">
                <span>
                  {wholeUnit(currency)
                    ? t('request.amountIn', { unit: currencyUnit(currency) })
                    : t('request.amount')}
                </span>
                <Input
                  inputMode="numeric"
                  value={d.amount}
                  disabled={pending}
                  onChange={(e) => set(i, { amount: e.target.value })}
                />
              </label>
              <Combobox
                id={`batch-method-${i}`}
                label={t('request.method')}
                options={METHODS.map((m) => ({ value: m, label: t(`method.${m}`) }))}
                value={d.method}
                onChange={(v) => set(i, { method: (v ?? 'WAVE') as Line['method'], dest: '' })}
                disabled={pending}
                emptyText={t('combo.empty')}
              />
            </div>
            {d.legal ? <p className="text-xs text-ink3">{t('request.legalHelp')}</p> : null}
            {d.method !== 'CASH' ? (
              <label className="block space-y-1 text-sm font-medium text-ink">
                <span>
                  {d.method === 'BANK_TRANSFER' ? t('request.iban') : t('request.msisdn')}
                </span>
                <Input
                  autoComplete="off"
                  value={d.dest}
                  disabled={pending}
                  onChange={(e) => set(i, { dest: e.target.value })}
                />
              </label>
            ) : null}
            {drafts.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setDrafts((ds) => ds.filter((_, j) => j !== i))}
              >
                {t('request.remove')}
              </Button>
            ) : null}
          </fieldset>
        ))}
        {first ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              setDrafts((ds) => [
                ...ds,
                {
                  party: first.party_id,
                  amount: String(first.available),
                  method: 'WAVE',
                  dest: '',
                },
              ])
            }
          >
            {t('request.add')}
          </Button>
        ) : null}
        {allowLegal && !drafts.some((d) => d.legal) ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="ml-2"
            onClick={() => setDrafts((ds) => [...ds, LEGAL_DRAFT])}
          >
            {t('request.addLegal')}
          </Button>
        ) : null}
        {!valid && drafts.length > 0 ? (
          <p className="mt-2 text-xs text-ink3">{t('request.invalid')}</p>
        ) : null}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {failure && !needsReauth ? (
          <Banner tone="danger" className="mt-3">
            {messageForFailure(failure, tc)}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('request.cancel')}
          </Button>
          <Button type="submit" disabled={pending || !valid}>
            {pending ? t('request.sending') : t('request.send')}
          </Button>
        </div>
      </form>
    </div>
  );
}
