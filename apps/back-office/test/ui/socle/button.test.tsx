import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('affiche son libellé', () => {
    render(<Button>Valider</Button>);
    expect(screen.getByRole('button', { name: 'Valider' })).toBeInTheDocument();
  });

  it('porte l’attribut disabled', () => {
    render(<Button disabled>Valider</Button>);
    expect(screen.getByRole('button', { name: 'Valider' })).toBeDisabled();
  });
});
