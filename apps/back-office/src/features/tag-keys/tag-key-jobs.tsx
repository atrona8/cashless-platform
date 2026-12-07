'use client';
import Link from 'next/link';
import type { components } from '@cashless/contracts';
import { DataTable } from '@/components/data-table';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { useLocale, useT } from '@/lib/i18n';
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
  const none = t('none');
  return (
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
      ]}
    />
  );
}
