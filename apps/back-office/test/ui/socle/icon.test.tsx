import { render } from '@testing-library/react';
import { Icon, type IconName } from '@/components/ui/icon';

const NAMES: IconName[] = [
  'layout-dashboard',
  'calendar',
  'store',
  'monitor-smartphone',
  'users',
  'nfc',
  'triangle-alert',
  'flag',
  'banknote',
  'file-text',
  'settings',
  'shield-check',
  'scroll-text',
  'search',
  'bell',
  'chevron-right',
  'chevron-down',
  'arrow-left',
  'check',
  'x',
  'clock',
  'lock',
  'log-out',
  'globe',
  'smartphone',
  'credit-card',
  'building',
  'info',
  'circle-check',
  'circle-x',
  'download',
  'upload',
];

describe('Icon', () => {
  it.each(NAMES)('%s produit un <svg> avec au moins un enfant', (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.children.length).toBeGreaterThan(0);
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg).toHaveAttribute('width', '18');
  });

  it('sans label : décorative (aria-hidden)', () => {
    const { container } = render(<Icon name="check" />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
  });

  it('avec label : role="img" et aria-label', () => {
    const { container } = render(<Icon name="check" label="Validé" size={14} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('role', 'img');
    expect(svg).toHaveAttribute('aria-label', 'Validé');
    expect(svg).not.toHaveAttribute('aria-hidden');
    expect(svg).toHaveAttribute('width', '14');
  });

  it('aucun élément du rendu ne porte d’attribut style (CSP)', () => {
    for (const name of NAMES) {
      const { container, unmount } = render(<Icon name={name} className="x" label="l" />);
      expect(container.querySelectorAll('[style]')).toHaveLength(0);
      unmount();
    }
  });
});
