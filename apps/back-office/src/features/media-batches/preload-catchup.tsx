'use client';
// ORG-13b, rattrapage du préchargement (`catchUpBatchPreload`) : l'API traite une tranche par appel ; on relance tant
// que `processed` > 0, avec une borne de tours, un bouton d'arrêt et une clé d'idempotence NEUVE à chaque tour
// (la même clé rejouerait la même réponse, donc sans fin).
import { useEffect, useRef, useState } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { newIdempotencyKey } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES } from './messages';

export const CATCHUP_MAX_ROUNDS = 200;

type Outcome =
  | { kind: 'idle' }
  | { kind: 'running'; n: number }
  | { kind: 'done'; n: number }
  | { kind: 'stopped'; n: number }
  | { kind: 'bound'; n: number }
  | { kind: 'none' }
  | { kind: 'error'; n: number; failure: ApiFailure };

export function PreloadCatchUp({
  batchId,
  hasPreload,
  readOnly,
  onProgress,
}: {
  batchId: string;
  hasPreload: boolean;
  readOnly: boolean;
  onProgress: () => void;
}) {
  const t = useT(BATCH_MESSAGES);
  const tc = useCommonT();
  const { operatorId, can } = useStaff();
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' });
  const stop = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop.current = true;
    };
  }, []);
  if (!can('catchUpBatchPreload') || readOnly || !hasPreload) return null;

  const running = outcome.kind === 'running';
  const show = (o: Outcome): void => {
    if (alive.current) setOutcome(o);
  };

  const start = async (): Promise<void> => {
    stop.current = false;
    let total = 0;
    show({ kind: 'running', n: 0 });
    for (let round = 0; round < CATCHUP_MAX_ROUNDS; round++) {
      if (stop.current) {
        show({ kind: 'stopped', n: total });
        onProgress();
        return;
      }
      let processed: number;
      try {
        const r = await bffPost<Ok<'catchUpBatchPreload'>>(
          'catchUpBatchPreload',
          { operator_id: operatorId, batch_id: batchId },
          undefined,
          { idempotencyKey: newIdempotencyKey() },
        );
        processed = r.processed;
      } catch (err) {
        const failure =
          err instanceof ApiFailure ? err : new ApiFailure({ status: 0, code: 'UNKNOWN' });
        show(failure.status === 409 ? { kind: 'none' } : { kind: 'error', n: total, failure });
        onProgress();
        return;
      }
      if (processed <= 0) {
        show({ kind: 'done', n: total });
        onProgress();
        return;
      }
      total += processed;
      show({ kind: 'running', n: total });
    }
    show({ kind: 'bound', n: total });
    onProgress();
  };

  return (
    <section className="mt-6" aria-label={t('catchup.title')}>
      <h2 className="mb-1 text-[17px] font-semibold">{t('catchup.title')}</h2>
      <p className="mb-3 text-sm text-ink2">{t('catchup.hint')}</p>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" disabled={running} onClick={() => void start()}>
          {t('catchup.start')}
        </Button>
        {running ? (
          <Button type="button" variant="ghost" onClick={() => (stop.current = true)}>
            {t('catchup.stop')}
          </Button>
        ) : null}
      </div>
      <div role="status" className="mt-3 text-sm">
        {outcome.kind === 'running' ? t('catchup.progress', { n: outcome.n }) : null}
        {outcome.kind === 'done' ? t('catchup.done', { n: outcome.n }) : null}
        {outcome.kind === 'stopped' ? t('catchup.stopped', { n: outcome.n }) : null}
        {outcome.kind === 'bound'
          ? t('catchup.bound', { n: outcome.n, max: CATCHUP_MAX_ROUNDS })
          : null}
        {outcome.kind === 'none' ? t('catchup.none') : null}
      </div>
      {outcome.kind === 'error' ? (
        <div className="mt-3">
          {outcome.failure.status === 401 && outcome.failure.code === 'REAUTH_REQUIRED' ? (
            <ReauthPrompt
              onReauthenticate={() =>
                void window.open('/auth/reauth', 'bo-reauth', 'popup,width=520,height=720')
              }
            />
          ) : (
            <Banner tone="danger">{messageForFailure(outcome.failure, tc)}</Banner>
          )}
          <p className="mt-1 text-xs text-ink2">{t('catchup.error', { n: outcome.n })}</p>
        </div>
      ) : null}
    </section>
  );
}
