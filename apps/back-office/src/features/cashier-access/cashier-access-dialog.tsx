'use client';
// ORG-12 : code d'activation d'un caissier. Émis après réauthentification (`WriteDialog` : `useWrite`), affiché UNE
// fois : le code vit seulement dans l'état local du composant d'affichage. Il n'est ni dans l'adresse, ni dans un
// stockage du navigateur, ni dans le cache des requêtes (appel direct, hors `useQuery`) ; fermer le dialogue le détruit.
import { useId, useRef, useState } from 'react';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { bffPost } from '@/lib/api/bff-client';
import { formatDateTime } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useModalFocus } from '@/components/ui/use-modal-focus';
import { CASHIER_ACCESS_MESSAGES } from './messages';

interface Issued {
  code: string;
  expires_at: string;
}

export function CashierAccessDialog({
  operatorId,
  userId,
  userName,
  onClose,
}: {
  operatorId: string;
  userId: string;
  userName: string;
  onClose: () => void;
}) {
  const t = useT(CASHIER_ACCESS_MESSAGES);
  const [issued, setIssued] = useState<Issued | null>(null);
  if (issued) {
    return (
      <CodeView
        issued={issued}
        userName={userName}
        onDone={() => {
          setIssued(null);
          onClose();
        }}
      />
    );
  }
  return (
    <WriteDialog<Issued>
      title={t('title')}
      summary={t('summary', { name: userName })}
      confirmLabel={t('confirm')}
      run={async (idempotencyKey) => {
        const res = await bffPost<{ code: string; expires_at: string }>(
          'resendCashierAccess',
          { operator_id: operatorId, user_id: userId },
          undefined,
          { idempotencyKey },
        );
        return { code: res.code, expires_at: res.expires_at };
      }}
      onDone={setIssued}
      onClose={onClose}
    />
  );
}

function CodeView({
  issued,
  userName,
  onDone,
}: {
  issued: Issued;
  userName: string;
  onDone: () => void;
}) {
  const t = useT(CASHIER_ACCESS_MESSAGES);
  const locale = useLocale();
  const [copy, setCopy] = useState<'idle' | 'ok' | 'failed'>('idle');
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Pas d'Échap : fermer sans l'avoir transmis perdrait le code (il ne sera plus affiché).
  useModalFocus(ref, onDone, false);
  const copyCode = (): void => {
    const write = navigator.clipboard?.writeText(issued.code);
    if (!write) return setCopy('failed');
    write.then(
      () => setCopy('ok'),
      () => setCopy('failed'),
    );
  };
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="cashier-code-dialog fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="w-full max-w-[520px] rounded-r2 bg-surface p-6">
        <h2 id={titleId} className="mb-2 text-[17px] font-semibold">
          {t('result.title', { name: userName })}
        </h2>
        <Banner tone="warn" className="mb-4">
          {t('result.once')}
        </Banner>
        <p className="text-sm text-ink2">{t('result.code')}</p>
        <p
          className="my-2 select-all text-center font-mono text-3xl font-semibold tracking-[0.3em]"
          data-testid="cashier-code"
        >
          {issued.code}
        </p>
        <p className="text-sm text-ink2">
          {t('result.expires', { date: formatDateTime(issued.expires_at, undefined, locale) })}
        </p>
        {copy === 'ok' ? (
          <p role="status" className="mt-2 text-sm text-green">
            {t('copied')}
          </p>
        ) : null}
        {copy === 'failed' ? (
          <p role="alert" className="mt-2 text-sm text-red">
            {t('copyFailed')}
          </p>
        ) : null}
        <p className="mt-4 text-xs text-ink3">{t('terminal.soon')}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={copyCode}>
            {t('copy')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            {t('print')}
          </Button>
          <Button type="button" onClick={onDone}>
            {t('done')}
          </Button>
        </div>
      </div>
    </div>
  );
}
