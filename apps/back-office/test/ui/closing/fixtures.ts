// Données et simulation du relais communes aux tests de la clôture (un `jest.mock` reste dans chaque fichier).
import { ApiFailure } from '@/lib/api/bff-client';

export const EVENT_ID = '00000000-0000-4000-8000-0000000000e1';
export const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
export const STEPS = [
  'BREAKAGE',
  'DEPOSIT_FORFEIT',
  'PROMO_EXPIRY',
  'PITCH_FEES',
  'OPERATOR_FEE',
  'PLATFORM_FEE',
] as const;
export type StepName = (typeof STEPS)[number];

export const event = (status: string) => ({
  event_id: EVENT_ID,
  name: 'Festival Test',
  status,
});

export const stepState = (step: string, status = 'TODO') => ({
  step,
  status,
  done_by: status === 'DONE' ? '00000000-0000-4000-8000-0000000000aa' : null,
  done_at: status === 'DONE' ? '2026-12-01T10:00:00Z' : null,
  transaction_ids: [],
});

export const previewOf = (step: string) => ({
  event_id: EVENT_ID,
  step,
  currency: 'XOF',
  applicable: true,
  lines: [
    { party_id: '00000000-0000-4000-8000-0000000000bb', label: 'Bénéficiaire A', amount: 5000 },
  ],
  total: 5000,
});

export interface World {
  status: string;
  steps: Array<ReturnType<typeof stepState>>;
  conditions: unknown[];
  preview: (step: string) => unknown;
}

export function world(over: Partial<World> = {}): World {
  return {
    status: 'SETTLING',
    steps: STEPS.map((s) => stepState(s)),
    conditions: [],
    preview: previewOf,
    ...over,
  };
}

/** Simule `bffGet` selon l'opération ; un préavis peut échouer (valeur `Error`). */
export function getImpl(w: World) {
  return async (op: string, params?: Record<string, string>) => {
    if (op === 'getEvent') return event(w.status);
    if (op === 'listEventClosingSteps') return { data: w.steps };
    if (op === 'getEventStatusConditions') return w.conditions;
    if (op === 'previewEventClosingStep') {
      const r = w.preview(String(params?.step));
      if (r instanceof ApiFailure) throw r;
      return r;
    }
    throw new Error(`lecture inattendue : ${op}`);
  };
}

export const NOT_MET = {
  code: 'CLOSING_STEPS_DONE',
  met: false,
  detail: 'Les étapes de clôture ne sont pas toutes faites',
  source: 'DATABASE',
};
