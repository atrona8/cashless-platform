'use client';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/error-banner';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { ApiFailure, bffDownloadHref, redirectToLogin } from '@/lib/api/bff-client';
import type { BffOperationId } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { useLocale, useT } from '@/lib/i18n';
import { financeMessages } from './messages';
import { parseCsv } from '@/lib/csv';
import { XLSX_TYPE, downloadBytes, toXlsx } from '@/lib/xlsx';

/** Les exports peuvent durer jusqu'à 120 s côté relais. */
const TIMEOUT_MS = 120_000;

function fileName(disposition: string | null, fallback: string): string {
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? '');
  const raw = m?.[1] ? decodeURIComponent(m[1]) : fallback;
  // Jamais de chemin dans le nom proposé au navigateur.
  return raw.replace(/[\\/]/g, '_') || fallback;
}

async function failureOf(res: Response): Promise<ApiFailure> {
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // Corps non JSON : code générique.
  }
  return new ApiFailure({
    status: res.status,
    code: typeof body.code === 'string' ? body.code : 'UNKNOWN',
    reason: typeof body.reason === 'string' ? body.reason : undefined,
    detail: typeof body.detail === 'string' ? body.detail : undefined,
  });
}

/**
 * Téléchargement par `fetch` + `Blob` : le statut est lu, une erreur `problem+json` devient un
 * `ErrorBanner` (au lieu de la page d'erreur brute) et `X-Unmapped-Count` est affiché. `REAUTH_REQUIRED` (fichier des
 * versements, ADR-424) : reconnexion proposée, puis reprise du même format (`useWrite`, clé d'idempotence inutilisée).
 */
export function CsvDownloadButton({
  op,
  params,
  label,
  fallbackName,
  disabled,
}: {
  op: BffOperationId;
  params: Record<string, string>;
  label?: string;
  fallbackName: string;
  disabled?: boolean;
}) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const format = useRef<'csv' | 'xlsx'>('csv');
  const [done, setDone] = useState<{ name: string; unmapped: number | null } | null>(null);

  async function download(): Promise<void> {
    setDone(null);
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(bffDownloadHref(op, params), {
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'bo', 'Accept-Language': locale },
        signal: abort.signal,
      });
      if (!res.ok) {
        const failure = await failureOf(res);
        if (failure.status === 401 && failure.code === 'SESSION_EXPIRED') {
          redirectToLogin(locale);
          return;
        }
        throw failure;
      }
      const csvName = fileName(res.headers.get('Content-Disposition'), fallbackName);
      let name = csvName;
      if (format.current === 'xlsx') {
        // Même document que le CSV de l'API, converti dans le navigateur (aucun changement de l'API).
        name = csvName.replace(/\.csv$/i, '') + '.xlsx';
        downloadBytes(name, toXlsx(parseCsv(await res.text())), XLSX_TYPE);
      } else {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      const raw = res.headers.get('X-Unmapped-Count');
      const unmapped = raw !== null && Number.isFinite(Number(raw)) ? Number(raw) : null;
      setDone({ name, unmapped });
    } catch (err) {
      throw err instanceof ApiFailure ? err : new ApiFailure({ status: 0, code: 'NETWORK_ERROR' });
    } finally {
      clearTimeout(timer);
    }
  }
  const { state, submit, reauthenticate } = useWrite(download);
  const running = state.pending;
  const run = (wanted: 'csv' | 'xlsx') => {
    format.current = wanted;
    void submit();
  };

  return (
    <div className="space-y-2">
      {/* Demande du porteur du 10/12/2026 : tout document généré au moins en CSV et en Excel. */}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => run('csv')} disabled={disabled || running}>
          {running ? t('download.running') : (label ?? t('download.csv'))}
        </Button>
        <Button variant="secondary" onClick={() => run('xlsx')} disabled={disabled || running}>
          {t('download.xlsx')}
        </Button>
      </div>
      {state.needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
      {state.failure && !state.needsReauth ? <ErrorBanner error={state.failure} /> : null}
      {done ? (
        <p role="status" className="text-sm text-ink2">
          {t('download.done', { name: done.name })}
          {done.unmapped !== null && done.unmapped > 0
            ? ` ${t('download.unmapped', { count: done.unmapped })}`
            : ''}
        </p>
      ) : null}
    </div>
  );
}
