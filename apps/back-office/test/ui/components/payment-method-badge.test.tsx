import { render, screen } from '@testing-library/react';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { BrandLogo } from '@/components/brand-logo';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const PUBLIC = join(__dirname, '../../../public');

describe('PaymentMethodBadge', () => {
  it.each([
    ['WAVE', 'Wave', '/payment/wave.png'],
    ['ORANGE_MONEY', 'Orange Money', '/payment/orange-money.png'],
    ['CARD', 'Carte', '/payment/card.png'],
    ['STRIPE', 'Stripe', '/payment/card.png'],
    
    ['UV', 'UV', '/payment/uv.png'],
  ])('%s : logo, texte alternatif, fichier présent, aucun style en ligne', (kind, label, src) => {
    const { container } = render(<PaymentMethodBadge kind={kind} label={label} />);
    const img = screen.getByRole('img', { name: label });
    expect(img).toHaveAttribute('src', src);
    expect(existsSync(join(PUBLIC, src))).toBe(true);
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('espèces, PayDunya (non utilisé) et code inconnu : libellé seul, sans image', () => {
    render(<PaymentMethodBadge kind="CASH" label="Espèces" />);
    render(<PaymentMethodBadge kind="PAYDUNYA" label="PayDunya" />);
    expect(screen.getByText('Espèces')).toBeInTheDocument();
    expect(screen.getByText('PayDunya')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('BrandLogo', () => {
  it('xaamga Ticket, fichier présent, aucun style en ligne', () => {
    const { container } = render(<BrandLogo plate />);
    expect(screen.getByRole('img', { name: 'xaamga Ticket' })).toHaveAttribute(
      'src',
      '/brand/xaamga-ticket.png',
    );
    expect(existsSync(join(PUBLIC, 'brand/xaamga-ticket.png'))).toBe(true);
    expect(container.querySelector('[style]')).toBeNull();
  });
});
