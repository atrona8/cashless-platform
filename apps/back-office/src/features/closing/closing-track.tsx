'use client';
// Piste de clôture (ORG-17) : étapes dans l'ordre et l'état rendus par l'API. Les étapes ne s'exécutent qu'à
// l'état `SETTLING` ; ailleurs la piste est en lecture seule. Réservé à l'organisateur (l'API juge).
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { OrganizerOnly } from '@/components/organizer-only';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useEvent } from '@/features/events/use-event';
import { CLOSING_MESSAGES, enumLabel } from './messages';
import { StatusTransition } from './status-transition';
import { StepPanel } from './step-panel';
import type { ClosingStep } from './types';
import { useClosingSteps } from './use-closing';

const TONES: Record<string, BadgeTone> = { TODO: 'warn', DONE: 'ok', NOT_APPLICABLE: 'neutral' };

export function ClosingScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="listEventClosingSteps">
      <OrganizerOnly>
        <Closing eventId={eventId} />
      </OrganizerOnly>
    </RequireOperation>
  );
}

function Closing({ eventId }: { eventId: string }) {
  const t = useT(CLOSING_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const [selected, setSelected] = useState<ClosingStep | null>(null);
  // Demandes à deux créées (`202`) par étape, et envoi en vol : on ne change ni ne ferme rien pendant l'envoi.
  const [awaiting, setAwaiting] = useState<Partial<Record<ClosingStep, string>>>({});
  const [busy, setBusy] = useState(false);
  const ev = useEvent(eventId);
  const steps = useClosingSteps(eventId);
  if (ev.error) return <ErrorBanner error={ev.error} onRetry={() => void ev.refetch()} />;
  if (steps.error) return <ErrorBanner error={steps.error} onRetry={() => void steps.refetch()} />;
  if (!ev.data || !steps.data) return <p className="text-sm text-ink2">{tc('loading')}</p>;

  const status = ev.data.status;
  const statusLabel = enumLabel(t, 'eventStatus', status);
  const executable = status === 'SETTLING';
  const rows = steps.data.data;
  const current = rows.find((r) => r.step === selected);
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
      />
      <p className="mb-4 text-sm">
        <ObjectLabel type="event" id={eventId} name={ev.data.name} />{' '}
        <Badge>{t('status.current', { status: statusLabel })}</Badge>
      </p>
      {executable ? null : (
        <Banner tone="info" className="mb-4">
          {t('track.readOnly', { status: statusLabel })}
        </Banner>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t('track.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? <p>{t('track.empty')}</p> : null}
          <ol className="space-y-2">
            {rows.map((r) => (
              <li key={r.step} className="flex flex-wrap items-center gap-3">
                <span className="font-medium">{enumLabel(t, 'step', r.step)}</span>
                <Badge tone={TONES[r.status] ?? 'neutral'}>
                  {enumLabel(t, 'stepStatus', r.status)}
                </Badge>
                {r.status === 'DONE' && r.done_at ? (
                  <span className="text-sm text-ink2">
                    {t('track.doneAt')} <DateTime iso={r.done_at} />
                  </span>
                ) : null}
                {executable && r.status === 'TODO' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={t('track.open', { step: enumLabel(t, 'step', r.step) })}
                    disabled={busy}
                    onClick={() => setSelected(r.step)}
                  >
                    {t('track.openShort')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      {/* `key` : changer d'étape remet l'aperçu à zéro. */}
      {executable && current ? (
        <StepPanel
          key={current.step}
          eventId={eventId}
          step={current.step}
          stepStatus={current.status}
          awaitingId={awaiting[current.step]}
          onAwaiting={(id) => setAwaiting((a) => ({ ...a, [current.step]: id }))}
          onBusy={setBusy}
          onClose={() => setSelected(null)}
        />
      ) : null}
      <StatusTransition eventId={eventId} status={status} />
    </>
  );
}
