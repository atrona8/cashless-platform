'use client';
import { useEffect } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { AccessDenied } from '@/components/access-denied';
import { NotFound } from '@/components/not-found';
import { ApiFailure } from '@/lib/api/bff-client';
import { messageForFailure } from '@/lib/errors';
import { useCommonT } from '@/lib/i18n';
import { useStaffOptional } from '@/lib/staff/staff-context';

const UNAVAILABLE = new Set([0, 502, 503]);

/** `error` : tout échec ; un 403 relit le profil (rôles retirés en cours de session). */
export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useCommonT();
  const staff = useStaffOptional();
  const failure =
    error instanceof ApiFailure ? error : new ApiFailure({ status: 0, code: 'UNKNOWN' });
  const forbidden = error instanceof ApiFailure && failure.status === 403;
  const onForbidden = staff?.onForbidden;
  useEffect(() => {
    if (forbidden) onForbidden?.();
  }, [forbidden, error, onForbidden]);

  if (error instanceof ApiFailure && failure.status === 404) return <NotFound />;
  if (forbidden) return <AccessDenied />;

  const unavailable = error instanceof ApiFailure && UNAVAILABLE.has(failure.status);
  return (
    <Banner tone="danger">
      <div className="flex items-center justify-between gap-4">
        <span>{unavailable ? t('serviceUnavailable') : messageForFailure(failure, t)}</span>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {t('actions.retry')}
          </Button>
        ) : null}
      </div>
    </Banner>
  );
}
