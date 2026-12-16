'use client';
// Modification d'une fiche descriptive (prestataire, organisateur, commerçant : schéma `PartyUpdate` du contrat).
// PATCH partiel : seuls les champs changés partent ; un champ vidé part en `null`. `409` : la fiche est relue par
// l'appelant (`onConflict`) et la saisie reste dans le dialogue, jamais écrasée. Aucun droit jugé ici.
import { countryOptions } from '@/features/jurisdictions/reference-options';
import { ApiFailure } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { FieldsDialog, type Field } from './fields-dialog';
import { MERCHANT_MESSAGES } from './messages';

export interface PartyValues {
  legal_name: string;
  country_code: string | null;
  tax_id: string | null;
}
export type PartyPatch = Partial<Record<keyof PartyValues, string | null>>;

const KEYS = ['legal_name', 'country_code', 'tax_id'] as const;

/** Les seuls champs modifiés ; vide si rien n'a changé. */
export function partyPatch(
  current: PartyValues,
  body: Record<string, string | number>,
): PartyPatch {
  const out: PartyPatch = {};
  for (const k of KEYS) {
    const next = body[k] === undefined ? null : String(body[k]);
    if (next !== (current[k] ?? null)) out[k] = next;
  }
  return out;
}

export function PartyEditDialog({
  title,
  current,
  send,
  onConflict,
  onDone,
  onClose,
}: {
  title: string;
  current: PartyValues;
  /** Envoi du PATCH (clé d'idempotence fournie par `useWrite`). */
  send: (patch: PartyPatch, idempotencyKey: string) => Promise<unknown>;
  /** Un `409` : relire la fiche. */
  onConflict: () => void;
  onDone: (changed: boolean) => void;
  onClose: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const locale = useLocale();
  const fields: Field[] = [
    {
      name: 'legal_name',
      label: t('f.legalName'),
      kind: 'text',
      required: true,
      maxLength: 200,
    },
    {
      name: 'country_code',
      label: t('f.country'),
      kind: 'select',
      options: countryOptions(locale),
    },
    { name: 'tax_id', label: t('f.taxId'), kind: 'text', maxLength: 64 },
  ];
  return (
    <FieldsDialog<boolean>
      title={title}
      fields={fields}
      initial={{
        legal_name: current.legal_name,
        country_code: current.country_code ?? '',
        tax_id: current.tax_id ?? '',
      }}
      confirmLabel={t('edit.confirm')}
      conflictMessage={t('edit.conflict')}
      call={async (body, idempotencyKey) => {
        const patch = partyPatch(current, body);
        // Rien n'a changé : aucun appel.
        if (Object.keys(patch).length === 0) return false;
        try {
          await send(patch, idempotencyKey);
        } catch (e) {
          if (e instanceof ApiFailure && e.status === 409) onConflict();
          throw e;
        }
        return true;
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
