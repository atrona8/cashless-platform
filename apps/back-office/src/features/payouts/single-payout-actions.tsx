'use client';
// Actions de la plateforme sur un versement d'un grand livre dont elle encaisse les fonds (ADR-413, ADR-418) :
// valider, bloquer, débloquer, saisir le résultat, le faire valider par une autre personne ou le refuser.
// L'API reste seule juge ; sur `409` la saisie est relue avant toute nouvelle action.
import type { ReactNode } from 'react';
import type { components } from '@cashless/contracts';
import { Button } from '@/components/ui/button';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { formatMoney } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ReasonNote } from '@/features/coherence/reason-note';
import { ConfirmPayoutDialog } from './confirm-payout-dialog';
import { isOwnEntry, rememberOwnEntry } from './entered-results';
import { payoutsMessages } from './messages';

export type Payout = components['schemas']['Payout'];
export type ActionKind =
  | 'validate'
  | 'block'
  | 'unblock'
  | 'enter'
  | 'validateResult'
  | 'reject'
  | 'justification';

export interface Selected {
  kind: ActionKind;
  /** Versement tel que lu à l'ouverture : son numéro de saisie part avec la validation ou le refus. */
  payout: Payout;
}

/** Résultat saisi et pas encore validé : `external_reference` (payé) ou `failure_reason` (échec) le porte. */
export function pendingResult(p: Payout): { paid: boolean; text: string } | null {
  if (p.status !== 'INITIATED') return null;
  if (p.external_reference) return { paid: true, text: p.external_reference };
  if (p.failure_reason) return { paid: false, text: p.failure_reason };
  return null;
}

export function PayoutActions({
  payout: p,
  onSelect,
}: {
  payout: Payout;
  onSelect: (s: Selected) => void;
}) {
  const t = useT(payoutsMessages);
  const { can, profile } = useStaff();
  const pending = pendingResult(p);
  const own = pending && isOwnEntry(profile.user_id, p.payout_id, p.result_entry_no);
  // Un échec n'est jamais validé par la personne qui a validé (ou préparé) le versement.
  const validator = pending && !pending.paid && p.approved_by === profile.user_id;
  const action = (kind: ActionKind, variant: 'default' | 'secondary' = 'secondary'): ReactNode => (
    <Button size="sm" variant={variant} onClick={() => onSelect({ kind, payout: p })}>
      {t(`action.${kind}`)}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-start gap-2">
      {p.status === 'PREPARED' && can('validatePayout') ? action('validate', 'default') : null}
      {p.status === 'PREPARED' && can('blockPayout') ? action('block') : null}
      {p.status === 'BLOCKED' && can('unblockPayout') ? action('unblock') : null}
      {p.status === 'INITIATED' && !pending && can('validatePayoutResult')
        ? action('enter', 'default')
        : null}
      {pending && can('validatePayoutResult') ? (
        own || validator ? (
          <ReasonNote id={`payout-result-reason-${p.payout_id}`}>
            {t(own ? 'own.reason' : 'validator.reason')}
          </ReasonNote>
        ) : (
          action('validateResult', 'default')
        )
      ) : null}
      {pending && can('rejectPayoutResult') ? action('reject') : null}
      {p.approval_request_id === null && can('getOperatorPayoutJustification')
        ? action('justification')
        : null}
    </div>
  );
}

const OPERATION = {
  validate: 'validatePayout',
  block: 'blockPayout',
  unblock: 'unblockPayout',
  validateResult: 'validatePayoutResult',
  reject: 'rejectPayoutResult',
} as const;

export function PayoutActionDialog({
  selected,
  who,
  onClose,
  onDone,
  onRefused,
}: {
  selected: { kind: Exclude<ActionKind, 'justification'>; payout: Payout };
  /** Bénéficiaire, déjà lisible (nom du prestataire, plateforme ou compte légal). */
  who: string;
  onClose: () => void;
  onDone: (messageKey: string) => void;
  /** Refus qui ferme la fenêtre : la liste est relue et le message reste sur la page. */
  onRefused: (messageKey: string) => void;
}) {
  const t = useT(payoutsMessages);
  const locale = useLocale();
  const { profile } = useStaff();
  const { kind, payout: p } = selected;
  if (kind === 'enter') {
    return (
      <ConfirmPayoutDialog
        payoutId={p.payout_id}
        entry
        onClose={onClose}
        onConflict={() => onRefused('changed')}
        onDone={(result) => {
          rememberOwnEntry(profile.user_id, p.payout_id, result?.result_entry_no);
          onDone('enter.done');
        }}
      />
    );
  }
  const pending = pendingResult(p);
  const amount = formatMoney(p.amount, p.currency, locale);
  const summary =
    kind === 'validateResult'
      ? t(pending?.paid ? 'validateResult.paid' : 'validateResult.failed', {
          amount,
          who,
          text: pending?.text ?? '',
        })
      : t(`${kind}.summary`, { amount, who });
  const body = (text: string) =>
    kind === 'block'
      ? { reason: text }
      : kind === 'validateResult'
        ? { result_entry_no: p.result_entry_no }
        : kind === 'reject'
          ? { result_entry_no: p.result_entry_no, reason: text }
          : {};
  const refusal = (err: unknown): string | null => {
    if (!(err instanceof ApiFailure)) return null;
    if (err.status === 409) {
      if (err.code === 'PAYOUT_SAME_PERSON') {
        rememberOwnEntry(profile.user_id, p.payout_id, p.result_entry_no);
        return 'samePerson';
      }
      if (err.code === 'PAYOUT_EXCEEDS_ENTITLEMENT') return 'amountChanged';
      // Clôture inachevée et changement d'état rendent le même code à la validation (contrat).
      return kind === 'validate' ? 'validate.refused' : 'changed';
    }
    // Échec refusé à la personne qui a validé le versement : l'API répond un 403 sans détail.
    if (err.status === 403 && kind === 'validateResult' && pending && !pending.paid) {
      return 'validator.reason';
    }
    return null;
  };
  return (
    <WriteDialog<unknown>
      title={t(`${kind}.title`)}
      summary={summary}
      reason={
        kind === 'block' || kind === 'reject'
          ? { label: t(`${kind}.reason`), required: true, maxLength: 500 }
          : undefined
      }
      confirmLabel={t(`action.${kind}`)}
      run={async (idempotencyKey, text) => {
        try {
          return await bffPost(OPERATION[kind], { payout_id: p.payout_id }, body(text), {
            idempotencyKey,
          });
        } catch (err) {
          const key = refusal(err);
          if (key) onRefused(key);
          throw err;
        }
      }}
      onDone={() => onDone(`done.${kind}`)}
      onClose={onClose}
    />
  );
}
