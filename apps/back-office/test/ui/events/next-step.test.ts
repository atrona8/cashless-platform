import { nextStatus } from '@/features/events/next-step';

describe('nextStatus', () => {
  it('suit le cycle de vie, CLOSED est le dernier', () => {
    expect(nextStatus('DRAFT')).toBe('LIVE');
    expect(nextStatus('LIVE')).toBe('CLOSING');
    expect(nextStatus('SETTLING')).toBe('CLOSED');
    expect(nextStatus('CLOSED')).toBeNull();
    expect(nextStatus('INCONNU')).toBeNull();
  });
});
