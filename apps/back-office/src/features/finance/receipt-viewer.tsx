'use client';
// Sécurité : photo d'un reçu (donnée personnelle, lecture journalisée par l'API). Lue au clic seulement, par le relais,
// sans cache ; gardée en mémoire du composant tant que le panneau est ouvert, jamais dans un stockage, une adresse ou
// le cache de requêtes. Affichée en `data:` (déjà permise par la CSP, qui n'admet pas `blob:`). À faire relire par une
// personne.
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SidePanel } from '@/components/ui/side-panel';
import { bffDownloadHref, redirectToLogin } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { financeMessages } from './messages';

type Failure = 'erased' | 'none' | 'forbidden' | 'unavailable' | 'failed';
type View = { kind: 'loading' } | { kind: 'shown'; src: string } | { kind: Failure };

const FAILURES: Record<number, Failure> = {
  403: 'forbidden',
  404: 'none',
  410: 'erased',
  502: 'unavailable',
  503: 'unavailable',
};
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);

const asDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export function ReceiptViewer({
  otherPaymentId,
  context,
}: {
  otherPaymentId: string;
  /** Ce qui distingue la ligne (moyen, montant, date) : nom accessible du bouton et de l'image. */
  context: string;
}) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const [view, setView] = useState<View | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function load(): Promise<void> {
    if (request.current) return; // un chargement (donc une ligne d'audit) par ouverture
    const controller = new AbortController();
    request.current = controller;
    const show = (next: View): void => {
      if (!controller.signal.aborted) setView(next);
    };
    setView({ kind: 'loading' });
    try {
      const res = await fetch(
        bffDownloadHref('getOtherPaymentReceipt', { other_payment_id: otherPaymentId }),
        {
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
          headers: { 'X-Requested-With': 'bo', 'Accept-Language': locale },
        },
      );
      if (res.status === 401) return redirectToLogin(locale);
      if (!res.ok) return show({ kind: FAILURES[res.status] ?? 'failed' });
      const blob = await res.blob();
      if (!IMAGE_TYPES.has(blob.type)) return show({ kind: 'failed' });
      const src = await asDataUrl(blob);
      show({ kind: 'shown', src });
    } catch {
      show({ kind: 'failed' });
    }
  }

  function close(): void {
    request.current?.abort();
    request.current = null;
    setView(null);
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        aria-label={`${t('receipt.view')} (${context})`}
        onClick={() => void load()}
      >
        {t('receipt.view')}
      </Button>
      {view ? (
        <SidePanel title={t('receipt.title')} open onClose={close}>
          <div className="space-y-3">
            <p className="text-sm text-ink2">{t('receipt.audited')}</p>
            {view.kind === 'loading' ? (
              <p role="status" className="text-sm text-ink2">
                {t('receipt.loading')}
              </p>
            ) : view.kind === 'shown' ? (
              <img src={view.src} alt={t('receipt.alt', { context })} className="max-w-full" />
            ) : (
              <p role="alert" className="text-sm text-red">
                {t(`receipt.${view.kind}`)}
              </p>
            )}
            <div className="flex justify-end">
              <Button type="button" variant="ghost" onClick={close}>
                {t('receipt.close')}
              </Button>
            </div>
          </div>
        </SidePanel>
      ) : null}
    </>
  );
}
