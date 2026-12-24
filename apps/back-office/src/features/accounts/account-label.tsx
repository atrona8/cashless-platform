'use client';
// Noms lisibles des comptes du grand livre (plan de comptes, SPECIFICATION §5.2) : un usage (`ORG_FPSP`) ou un code
// de compte (`L-ORG-FPSP`, `A-PSP-WAVE`, `A-CAISSE-2`, `L-WAL-<id>-P`) devient un libellé dans la langue de l'écran.
// Demande du porteur du 10/12/2026 : jamais de code brut à l'écran. Le code reste en infobulle (`title`) pour les
// comptables ; un code inconnu s'affiche tel quel plutôt que de disparaître.
import { useCallback } from 'react';
import { useT, type Messages } from '@/lib/i18n';
import fr from './messages.fr.json';
import en from './messages.en.json';
import es from './messages.es.json';
import it from './messages.it.json';
import pt from './messages.pt.json';

export const accountMessages: Messages = { fr, en, es, it, pt };

/** Usages connus : ceux qui ont un libellé (`purpose.<USAGE>` dans messages.fr.json). */
export const ACCOUNT_PURPOSES: readonly string[] = Object.keys(fr)
  .filter((k) => k.startsWith('purpose.'))
  .map((k) => k.slice('purpose.'.length));

/** Codes de compte fixes (§5.2) et leur usage. */
const FIXED_CODES: Record<string, string> = {
  'A-TRANSIT': 'CASH_TRANSIT',
  'A-BANQUE': 'BANK',
  'C-CONVERSION': 'CONVERSION',
  'S-ATTENTE': 'SUSPENSE',
  'L-ORG-COM': 'ORG_COM',
  'L-ORG-PLACE': 'ORG_PLACE',
  'L-ORG-FFEST': 'ORG_FFEST',
  'L-ORG-TVA': 'ORG_TAX',
  'L-ORG-CASSE': 'ORG_CASSE',
  'L-ORG-CAUTION': 'ORG_DEPOSIT',
  'L-ORG-CAUTION-ACQ': 'ORG_DEPOSIT_FORFEIT',
  'L-ORG-PROMO': 'ORG_PROMO',
  'L-ORG-FPSP': 'ORG_FPSP',
  'L-ORG-FPREST': 'ORG_FPREST',
  'L-ORG-PERTES': 'ORG_PERTES',
  'L-ORG-CREANCES': 'ORG_RECEIVABLE',
  'L-ORG-VERS': 'ORG_VERS',
  'L-OPE-FRAIS': 'OPE_FRAIS',
  'L-OPE-TVA': 'OPE_TAX',
  'L-OPE-CASSE': 'OPE_CASSE',
  'L-OPE-FPSP': 'OPE_FPSP',
  'L-OPE-PERTES': 'OPE_PERTES',
  'L-OPE-REDEV': 'OPE_REDEV',
  'L-OPE-VERS': 'OPE_VERS',
  'L-PLT-REDEV': 'PLT_REDEV',
  'L-PLT-TVA': 'PLT_TAX',
  'L-PLT-VERS': 'PLT_VERS',
  'L-LEGAL-CASSE': 'LEGAL_BREAKAGE',
  'L-VERS-ENCOURS': 'PAYOUT_PENDING',
};

/** Canaux de `A-PSP-<canal>` : marques (non traduites) ou mots traduits (`channel.<CLÉ>`). */
const BRANDS: Record<string, string> = {
  WAVE: 'Wave',
  ORANGE_MONEY: 'Orange Money',
  OM: 'Orange Money',
};
const TRANSLATED_CHANNELS: Record<string, string> = {
  CARD: 'CARD',
  CARTE: 'CARD',
  OTHER: 'OTHER',
  // Suffixes des comptes `A-AUTRE-<moyen>` (ADR-351).
  TPE: 'TPE',
  VIREMENT: 'TRANSFER',
  DIVERS: 'OTHER',
};

export type AccountRef =
  | { purpose: string; desk?: string; channel?: string; wallet?: string }
  | { purpose: null };

/** Usage (et précision) d'un code de compte ou d'un usage ; `purpose: null` si rien n'est reconnu. */
export function parseAccount(value: string): AccountRef {
  if (ACCOUNT_PURPOSES.includes(value)) return { purpose: value };
  const fixed = FIXED_CODES[value];
  if (fixed) return { purpose: fixed };
  let m = /^A-PSP-(.+)$/.exec(value);
  if (m) return { purpose: 'PSP', channel: m[1]! };
  m = /^A-AUTRE-(.+)$/.exec(value);
  if (m) return { purpose: 'OTHER_PAYMENT', channel: m[1]! };
  m = /^A-CAISSE-(.+)$/.exec(value);
  if (m) return { purpose: 'CASH_DESK', desk: m[1]! };
  m = /^L-WAL-(.+)-([PX])$/.exec(value);
  if (m) return { purpose: m[2] === 'P' ? 'WALLET_PAID' : 'WALLET_PROMO', wallet: m[1]! };
  if (/^L-MCH-/.test(value)) return { purpose: 'MERCHANT' };
  return { purpose: null };
}

/** Fonction de libellé : `label('ORG_FPSP')`, `label('A-PSP-WAVE')`. */
export function useAccountLabel(): (value: string | null | undefined) => string {
  const t = useT(accountMessages);
  return useCallback(
    (value) => {
      if (!value) return '—';
      const ref = parseAccount(value);
      if (ref.purpose === null) return value;
      const label = t(`purpose.${ref.purpose}`);
      const suffix =
        'channel' in ref && ref.channel
          ? (BRANDS[ref.channel] ??
            (TRANSLATED_CHANNELS[ref.channel]
              ? t(`channel.${TRANSLATED_CHANNELS[ref.channel]}`)
              : ref.channel))
          : 'desk' in ref && ref.desk
            ? t('desk', { n: ref.desk })
            : 'wallet' in ref && ref.wallet
              ? t('wallet', { id: ref.wallet.slice(0, 8) })
              : null;
      return suffix ? t('withSuffix', { label, suffix }) : label;
    },
    [t],
  );
}

/** Libellé lisible, code d'origine en infobulle. */
export function AccountLabel({ value }: { value: string | null | undefined }) {
  const label = useAccountLabel();
  return <span title={value ?? undefined}>{label(value)}</span>;
}
