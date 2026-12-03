import { cn } from '@/lib/cn';

describe('cn', () => {
  it('joint les classes vraies par un espace', () => {
    expect(cn('a', false, 'b', null, undefined, 'c')).toBe('a b c');
  });

  it('rend une chaîne vide sans classe', () => {
    expect(cn(false, null)).toBe('');
  });
});
