'use client';
// COM-08 : rappels de clôture et escalades de la personne connectée, « Non lues » puis « Lues ». Aucun texte
// n'est stocké : les libellés sont composés ici à partir du type, du numéro de rappel et de l'étape attendue.
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { newIdempotencyKey } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT, type TFunction } from '@/lib/i18n';
import { NOTIFICATIONS_MESSAGES } from './messages';

type Notification = Ok<'markStaffNotificationRead'>;

export function NotificationsScreen() {
  return (
    <RequireOperation op="listStaffNotifications">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(NOTIFICATIONS_MESSAGES);
  const tc = useCommonT();
  const list = useCursorList<Notification>('listStaffNotifications', {}, { limit: 50 });
  const unread = list.items.filter((n) => n.read_at === null);
  const read = list.items.filter((n) => n.read_at !== null);
  const loaded = !list.loading || list.items.length > 0;
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : null}
      {loaded && !list.error && list.items.length === 0 ? <EmptyState text={t('empty')} /> : null}
      {list.items.length > 0 ? (
        <div className="flex flex-col gap-6">
          <Section
            title={t('unread')}
            items={unread}
            empty={t('empty.unread')}
            onChanged={list.reload}
          />
          <Section title={t('read')} items={read} empty={t('empty.read')} onChanged={list.reload} />
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </div>
      ) : null}
    </>
  );
}

function Section({
  title,
  items,
  empty,
  onChanged,
}: {
  title: string;
  items: Notification[];
  empty: string;
  onChanged: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {title} <span className="text-ink2">({items.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-ink2">{empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <Item key={n.id} n={n} onChanged={onChanged} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function titleOf(n: Notification, t: TFunction): string {
  return n.kind === 'CLOSING_ESCALATION'
    ? t('escalation.title', { event: n.event_name })
    : t('reminder.title', {
        n: n.reminder_no,
        total: n.reminders_before_escalation,
        event: n.event_name,
      });
}

function Item({ n, onChanged }: { n: Notification; onChanged: () => void }) {
  const t = useT(NOTIFICATIONS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const escalation = n.kind === 'CLOSING_ESCALATION';
  const markRead = async (): Promise<void> => {
    if (pending) return;
    setPending(true);
    setFailed(null);
    try {
      await bffPost<Notification>(
        'markStaffNotificationRead',
        { notification_id: n.id },
        undefined,
        { idempotencyKey: newIdempotencyKey() },
      );
      void queryClient.invalidateQueries({ queryKey: ['getStaffNotificationUnreadCount'] });
      onChanged();
    } catch (error) {
      // Message de l'API (droits, limite, panne) ; le texte de l'écran seulement pour une erreur inattendue.
      setFailed(error instanceof ApiFailure ? messageForFailure(error, tc) : t('markRead.error'));
    } finally {
      setPending(false);
    }
  };
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{titleOf(n, t)}</p>
        <p className="mt-0.5 text-sm text-ink2">
          {escalation
            ? t('escalation.body', { total: n.reminders_before_escalation })
            : t('reminder.body', { step: t(`step.${n.expected_step}`) })}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink3">
          <DateTime iso={n.created_at} />
          {n.read_at !== null ? (
            <Badge>{t('badge.read')}</Badge>
          ) : escalation ? (
            <Badge tone="danger">{t('badge.escalation')}</Badge>
          ) : (
            <Badge tone="warn">
              {t('badge.reminder', { n: n.reminder_no, total: n.reminders_before_escalation })}
            </Badge>
          )}
          <Link className="underline" href={`/${locale}/events/${n.event_id}/closing`}>
            {t('open')}
          </Link>
        </p>
        {failed !== null ? (
          <Banner tone="danger" role="alert" className="mt-2">
            {failed}
          </Banner>
        ) : null}
      </div>
      {n.read_at === null ? (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() => void markRead()}
        >
          {pending ? t('marking') : t('markRead')}
        </Button>
      ) : null}
    </li>
  );
}
