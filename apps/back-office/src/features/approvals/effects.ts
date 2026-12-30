import type { components } from '@cashless/contracts';
import type { TFunction } from '@/lib/i18n';

export type ApprovalAction = components['schemas']['ApprovalAction'];

/** Exhaustif par construction : le compilateur refuse une action du contrat oubliée. */
export const EFFECT_KEYS: Record<ApprovalAction, string> = {
  ADJUSTMENT: 'effect.ADJUSTMENT',
  ANOMALY_RESOLUTION: 'effect.ANOMALY_RESOLUTION',
  WAIVE_SEQ_GAP: 'effect.WAIVE_SEQ_GAP',
  FORCE_CENTRAL_AUTHORITY: 'effect.FORCE_CENTRAL_AUTHORITY',
  REINSTATE_MEDIA: 'effect.REINSTATE_MEDIA',
  PAYOUT: 'effect.PAYOUT',
  DEVICE_JOURNAL_IMPORT: 'effect.DEVICE_JOURNAL_IMPORT',
  KYC_REVOCATION: 'effect.KYC_REVOCATION',
  PSP_CONFIGURATION: 'effect.PSP_CONFIGURATION',
  EVENT_PSP_SELECTION: 'effect.EVENT_PSP_SELECTION',
  PSP_SETTLEMENT: 'effect.PSP_SETTLEMENT',
  WALLET_UNBLOCK: 'effect.WALLET_UNBLOCK',
  CASH_DEPOSIT: 'effect.CASH_DEPOSIT',
  EVENT_GO_LIVE: 'effect.EVENT_GO_LIVE',
  EVENT_SETTINGS_CHANGE: 'effect.EVENT_SETTINGS_CHANGE',
  EVENT_OPERATOR_SETTINGS_CHANGE: 'effect.EVENT_OPERATOR_SETTINGS_CHANGE',
  PARTICIPATION_CHANGE: 'effect.PARTICIPATION_CHANGE',
  FEE_RULE_CHANGE: 'effect.FEE_RULE_CHANGE',
  CONTRACT_VERSION: 'effect.CONTRACT_VERSION',
  PLATFORM_CONTRACT_VERSION: 'effect.PLATFORM_CONTRACT_VERSION',
  JURISDICTION_LIMITS_CHANGE: 'effect.JURISDICTION_LIMITS_CHANGE',
  TAG_KEY_CREATE: 'effect.TAG_KEY_CREATE',
  TAG_DEK_ROTATE: 'effect.TAG_DEK_ROTATE',
  TAG_KEY_RETIRE: 'effect.TAG_KEY_RETIRE',
  SALE_REVERSAL: 'effect.SALE_REVERSAL',
  DESK_DEBT_WRITEOFF: 'effect.DESK_DEBT_WRITEOFF',
  APP_PSP_SELECTION: 'effect.APP_PSP_SELECTION',
  EVENT_SETTLE: 'effect.EVENT_SETTLE',
  EVENT_CLOSE: 'effect.EVENT_CLOSE',
  OFFLINE_LIMITS_CHANGE: 'effect.OFFLINE_LIMITS_CHANGE',
  OTHER_PAYMENT_LOSS: 'effect.OTHER_PAYMENT_LOSS',
  OTHER_PAYMENT_GROUP_LOSS: 'effect.OTHER_PAYMENT_GROUP_LOSS',
  OTHER_PAYMENT_LOSS_CANCELLATION: 'effect.OTHER_PAYMENT_LOSS_CANCELLATION',
};

/** Ce qui se passera à l'approbation ; texte générique si l'action est inconnue ou sans texte dans la langue. */
export function effectText(t: TFunction, action: string): string {
  const key = (EFFECT_KEYS as Record<string, string | undefined>)[action];
  if (key) {
    const text = t(key);
    if (text !== key) return text;
  }
  return t('effect.generic');
}
