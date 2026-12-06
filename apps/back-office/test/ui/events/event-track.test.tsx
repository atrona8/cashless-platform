import { render, screen } from '@testing-library/react';
import { EVENT_STEPS, EventTrack, stepStates } from '@/components/ui/event-track';
import { eventsMessages } from '@/features/events/messages';

const labelsFor = (l: 'fr' | 'en') =>
  Object.fromEntries(
    EVENT_STEPS.map((s) => [s, eventsMessages[l][`status.${s}`] as string]),
  ) as Record<(typeof EVENT_STEPS)[number], string>;

const renderTrack = (status: string, l: 'fr' | 'en' = 'fr') =>
  render(
    <EventTrack
      status={status}
      labels={labelsFor(l)}
      unknownLabel={l === 'fr' ? 'Statut inconnu :' : 'Unknown status:'}
      stepLabel={(n) => (l === 'fr' ? `Étape ${n} sur 6` : `Step ${n} of 6`)}
    />,
  );

describe('stepStates', () => {
  it('DRAFT : première étape en cours, cinq à venir', () => {
    expect(stepStates('DRAFT')).toEqual(['current', ...Array(5).fill('todo')]);
  });
  it('LIVE, CLOSING, RECONCILING, SETTLING : ordre des états', () => {
    expect(stepStates('LIVE')).toEqual(['done', 'current', 'todo', 'todo', 'todo', 'todo']);
    expect(stepStates('CLOSING')).toEqual(['done', 'done', 'current', 'todo', 'todo', 'todo']);
    expect(stepStates('RECONCILING')).toEqual(['done', 'done', 'done', 'current', 'todo', 'todo']);
    expect(stepStates('SETTLING')).toEqual(['done', 'done', 'done', 'done', 'current', 'todo']);
  });
  it('CLOSED : cinq faites, la dernière en cours', () => {
    expect(stepStates('CLOSED')).toEqual([...Array(5).fill('done'), 'current']);
  });
  it('valeur inconnue : six à venir', () => {
    expect(stepStates('WHATEVER')).toEqual(Array(6).fill('todo'));
    expect(stepStates('')).toEqual(Array(6).fill('todo'));
  });
});

describe('EventTrack', () => {
  it('un seul aria-current="step" sur l\'étape en cours', () => {
    const { container } = renderTrack('RECONCILING');
    const cur = container.querySelectorAll('[aria-current="step"]');
    expect(cur).toHaveLength(1);
    expect(cur[0]).toHaveTextContent('Rapprochement');
    expect(container.querySelectorAll('li')).toHaveLength(6);
  });
  it('valeur inconnue : aucune étape en avant, libellé et valeur brute', () => {
    const { container } = renderTrack('WHATEVER');
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(0);
    expect(screen.getByText('Statut inconnu : WHATEVER')).toBeInTheDocument();
  });
  it('libellés fr', () => {
    renderTrack('DRAFT');
    for (const l of [
      'Brouillon',
      'En cours',
      'Fin des ventes',
      'Rapprochement',
      'Règlement',
      'Clôturé',
    ])
      expect(screen.getByText(l)).toBeInTheDocument();
    expect(screen.getByText('Étape 1 sur 6')).toBeInTheDocument();
  });
  it('libellés en', () => {
    renderTrack('LIVE', 'en');
    for (const l of ['Draft', 'Live', 'End of sales', 'Reconciliation', 'Settlement', 'Closed'])
      expect(screen.getByText(l)).toBeInTheDocument();
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
  });
  it('aucun attribut style (CSP)', () => {
    const { container } = renderTrack('SETTLING');
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });
});
