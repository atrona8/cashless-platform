import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

export const EVENT_STEPS = [
  'DRAFT',
  'LIVE',
  'CLOSING',
  'RECONCILING',
  'SETTLING',
  'CLOSED',
] as const;
export type EventStep = (typeof EVENT_STEPS)[number];
export type StepState = 'done' | 'current' | 'todo';

/** Fonction pure : valeur inconnue → six étapes à venir, aucune en avant. */
export function stepStates(status: string): StepState[] {
  const at = (EVENT_STEPS as readonly string[]).indexOf(status);
  return EVENT_STEPS.map((_, i) =>
    at < 0 ? 'todo' : i < at ? 'done' : i === at ? 'current' : 'todo',
  );
}

const ITEM: Record<StepState, string> = {
  current: 'border-ink bg-ink text-onink',
  done: 'border-line bg-surface text-ink2',
  todo: 'border-line bg-surface text-ink3',
};

export function EventTrack({
  status,
  labels,
  unknownLabel,
  stepLabel,
  ariaLabel,
}: {
  status: string;
  labels: Record<EventStep, string>;
  unknownLabel: string;
  /** Texte « Étape n sur 6 », fourni par l'appelant (traduit). */
  stepLabel: (n: number) => string;
  ariaLabel?: string;
}) {
  const states = stepStates(status);
  const unknown = states.every((s) => s === 'todo');
  return (
    <div>
      <ol aria-label={ariaLabel} className="grid grid-cols-6 gap-2">
        {EVENT_STEPS.map((step, i) => {
          const state = states[i] ?? 'todo';
          return (
            <li
              key={step}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn('rounded-r2 border px-3 py-2.5', ITEM[state])}
            >
              <span className={cn('block text-xs', state === 'current' ? 'text-gold' : '')}>
                {stepLabel(i + 1)}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
                {state === 'done' ? <Icon name="check" size={14} /> : null}
                {labels[step]}
              </span>
            </li>
          );
        })}
      </ol>
      {unknown ? (
        <p className="mt-2 text-[13px] text-ink2">
          {unknownLabel} {status}
        </p>
      ) : null}
    </div>
  );
}
