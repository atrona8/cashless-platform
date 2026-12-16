'use client';
// Lien d'une anomalie `PSP_TOPUP_*` vers le détail de la recharge. Le contrat de l'anomalie ne porte pas
// l'identifiant de la recharge : la personne le saisit. Absent si le rôle actif n'a pas `getPspTopup`
// (l'`OPERATOR_ADMIN` voit les anomalies mais pas la recharge, qui lui répondrait `403`).
import Link from 'next/link';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { anomaliesMessages } from './messages';
import { PSP_TOPUP_MESSAGES } from '@/features/topups-psp/messages';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPspTopupKind(kind: string): boolean {
  return kind.startsWith('PSP_TOPUP_');
}

export function PspTopupLink({ kind }: { kind: string }) {
  const t = useT(anomaliesMessages);
  const tp = useT(PSP_TOPUP_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const [id, setId] = useState('');
  if (!isPspTopupKind(kind) || !can('getPspTopup')) return null;
  const value = id.trim();
  const valid = UUID.test(value);
  return (
    <div className="mt-4 border-t border-line2 pt-4">
      <h3 className="text-sm font-semibold">{tp('lookup.title')}</h3>
      <p className="mb-2 text-xs text-ink2">{tp('lookup.hint')}</p>
      <Label htmlFor="psp-topup-id">{tp('lookup.label')}</Label>
      <Input
        id="psp-topup-id"
        value={id}
        autoComplete="off"
        aria-invalid={value !== '' && !valid}
        onChange={(e) => setId(e.target.value)}
      />
      {value !== '' && !valid ? (
        <p role="alert" className="mt-1 text-xs text-red">
          {tp('lookup.invalid')}
        </p>
      ) : null}
      {valid ? (
        <Link
          className="mt-2 inline-block text-sm underline"
          href={`/${locale}/topups/psp/${value}`}
        >
          {t('psp.link')}
        </Link>
      ) : null}
    </div>
  );
}
