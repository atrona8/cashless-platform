import type { ReactNode } from 'react';
import { DateTime } from '@/components/date-time';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

export interface StubSide {
  title: string;
  who: ReactNode;
  at?: string;
  isYou?: boolean;
}

export type StubState = 'waiting' | 'approved' | 'rejected' | 'expired' | 'other';

const STATE_TONES: Record<StubState, BadgeTone> = {
  waiting: 'gold',
  approved: 'ok',
  rejected: 'danger',
  expired: 'warn',
  other: 'neutral',
};

/** Talon à deux signatures : l'auteur de la demande, puis la seconde personne attendue ou qui a décidé. */
export function TwoSignatureStub({
  requester,
  second,
  label,
}: {
  requester: StubSide;
  second: StubSide & { state: StubState; stateLabel: string; note?: string };
  /** Nom accessible du groupe, déjà traduit par l'écran. */
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="stub mb-4">
      <Half side={requester} id="stub-requester" />
      <Half side={second} id="stub-second">
        <Badge tone={STATE_TONES[second.state]} className="mt-2.5 gap-1.5">
          {second.state === 'waiting' ? <Icon name="clock" size={16} /> : null}
          {second.stateLabel}
        </Badge>
        {second.note ? <p className="mt-2 text-[13px] text-ink2">{second.note}</p> : null}
      </Half>
    </div>
  );
}

function Half({ side, id, children }: { side: StubSide; id: string; children?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn('stub-half', side.isYou && 'stub-you')}>
      <h3 id={id} className="text-[12.5px] font-normal text-ink3">
        {side.title}
      </h3>
      <p className="mt-0.5 break-all text-[15px] font-semibold text-ink">{side.who}</p>
      {side.at ? (
        <p className="text-[13px] text-ink2">
          <DateTime iso={side.at} />
        </p>
      ) : null}
      {children}
    </section>
  );
}
