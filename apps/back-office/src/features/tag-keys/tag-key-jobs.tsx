'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { DataTable } from '@/components/data-table';
import { WriteDialog } from '@/components/write-dialog';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { TAG_KEYS_MESSAGES, enumLabel } from './messages';

type Job = components['schemas']['TagKeyJob'];
const JOB_TONES: Record<string, BadgeTone> = {
  PENDING: 'neutral',
  RUNNING: 'info',
  DONE: 'ok',
  FAILED: 'danger',
};

/** Compteurs d'avancement seulement (valeurs numériques) : rien d'autre n'est affiché. */
function progressText(progress: Job['progress']): string {
  if (!progress) return '';
  return Object.entries(progress)
    .filter(([, v]) => typeof v === 'number')
    .map(([k, v]) => `${k} : ${String(v)}`)
    .join(', ');
}

/** Travaux d'une clé ou du prestataire : uniquement les propriétés de `TagKeyJob`. */
export function TagKeyJobsTable({ jobs }: { jobs: readonly Job[] }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const locale = useLocale();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [retrying, setRetrying] = useState<Job | null>(null);
  const [notice, setNotice] = useState<'done' | 'conflict' | null>(null);
  const none = t('none');
  // Relancer : seulement un travail en échec, et seulement si l'API admet l'opération (`x-roles`).
  const canRetry = can('retryTagKeyJob');
  const reload = (): void => {
    void qc.invalidateQueries({ queryKey: ['listTagKeyJobs'] });
    void qc.invalidateQueries({ queryKey: ['getTagKey'] });
  };
  const retry = async (job: Job, idempotencyKey: string): Promise<'done' | 'conflict'> => {
    try {
      await bffPost<Job>(
        'retryTagKeyJob',
        { operator_id: job.operator_id, job_id: job.job_id },
        undefined,
        { idempotencyKey },
      );
      reload();
      return 'done';
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) {
        reload(); // le travail n'est plus relançable : message, puis relecture
        return 'conflict';
      }
      throw err;
    }
  };
  return (
    <>
      {notice ? (
        <Banner tone={notice === 'done' ? 'success' : 'warn'} className="mb-4">
          {t(notice === 'done' ? 'retry.done' : 'retry.conflict')}
        </Banner>
      ) : null}
      {retrying ? (
        <WriteDialog<'done' | 'conflict'>
          title={t('retry.title')}
          summary={t('retry.summary', {
            kind: enumLabel(t, 'kind', retrying.kind),
            index: retrying.key_index,
          })}
          confirmLabel={t('retry.confirm')}
          run={(idempotencyKey) => retry(retrying, idempotencyKey)}
          onDone={(r) => {
            setNotice(r);
            setRetrying(null);
          }}
          onClose={() => setRetrying(null)}
        />
      ) : null}
      <DataTable<Job>
        emptyText={t('jobs.empty')}
        rows={jobs}
        rowKey={(j) => j.job_id}
        columns={[
          { key: 'kind', header: t('col.kind'), cell: (j) => enumLabel(t, 'kind', j.kind) },
          { key: 'index', header: t('col.index'), cell: (j) => j.key_index },
          {
            key: 'status',
            header: t('col.status'),
            cell: (j) => (
              <Badge tone={JOB_TONES[j.status] ?? 'neutral'}>
                {enumLabel(t, 'jobstatus', j.status)}
              </Badge>
            ),
          },
          {
            key: 'awaiting',
            header: t('col.awaiting'),
            cell: (j) => (j.awaiting ? enumLabel(t, 'awaiting', j.awaiting) : none),
          },
          { key: 'attempts', header: t('col.attempts'), cell: (j) => j.attempts },
          {
            key: 'progress',
            header: t('col.progress'),
            cell: (j) => progressText(j.progress) || none,
          },
          { key: 'error', header: t('col.lastError'), cell: (j) => j.last_error ?? none },
          {
            key: 'request',
            header: t('col.request'),
            cell: (j) =>
              j.approval_request_id ? (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/approvals/${j.approval_request_id}`}
                >
                  {t('request.link')}
                </Link>
              ) : (
                none
              ),
          },
          ...(canRetry
            ? [
                {
                  key: 'actions',
                  header: t('col.actions'),
                  cell: (j: Job) =>
                    j.status === 'FAILED' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`${t('retry.open')} : ${enumLabel(t, 'kind', j.kind)} ${j.key_index}`}
                        onClick={() => {
                          setNotice(null);
                          setRetrying(j);
                        }}
                      >
                        {t('retry.open')}
                      </Button>
                    ) : null,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}
