import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateField } from '@/components/ui/date-field';
import { useOptionsFrom } from '@/components/ui/use-options';
import { renderWithShell } from '../support/render';

function Harness(props: Partial<Parameters<typeof DateField>[0]>) {
  const [v, setV] = useState<string | null>(null);
  return <DateField id="d" label="Du" {...props} value={v} onChange={setV} />;
}

describe('DateField', () => {
  it('date : libellé relié, valeur et effacement (null)', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness min="2026-01-01" max="2026-12-31" required />);
    const input = screen.getByLabelText(/Du/);
    expect(input).toHaveAttribute('type', 'date');
    expect(input).toHaveAttribute('min', '2026-01-01');
    expect(input).toHaveAttribute('max', '2026-12-31');
    expect(input).toBeRequired();
    await user.type(input, '2026-05-04');
    expect(input).toHaveValue('2026-05-04');
    await user.clear(input);
    expect(input).toHaveValue('');
  });

  it('datetime : type datetime-local', () => {
    renderWithShell(<Harness kind="datetime" />);
    expect(screen.getByLabelText(/Du/)).toHaveAttribute('type', 'datetime-local');
  });

  it('erreur reliée par aria-describedby', () => {
    renderWithShell(<Harness error="Date invalide" />);
    const input = screen.getByLabelText(/Du/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Date invalide');
    expect(screen.getByRole('alert')).toHaveTextContent('Date invalide');
  });
});

const toOption = (p: { id: string; name: string }) => ({ value: p.id, label: p.name });
function Options({ items, locale }: { items?: { id: string; name: string }[]; locale?: string }) {
  const options = useOptionsFrom(items, toOption);
  return <div data-testid={locale ?? 'x'}>{options.map((o) => o.label).join('|')}</div>;
}

describe('useOptionsFrom', () => {
  it('trie par libellé selon la langue, sans tenir compte des accents ni de la casse', () => {
    const items = [
      { id: '1', name: 'zèbre' },
      { id: '2', name: 'Éclair' },
      { id: '3', name: 'abeille' },
    ];
    renderWithShell(<Options items={items} />);
    expect(screen.getByTestId('x')).toHaveTextContent('abeille|Éclair|zèbre');
  });
  it('liste absente : liste vide', () => {
    renderWithShell(<Options />);
    expect(screen.getByTestId('x')).toBeEmptyDOMElement();
  });

  it('disabled désactive le champ', () => {
    renderWithShell(<Harness disabled />);
    expect(screen.getByLabelText(/Du/)).toBeDisabled();
  });
});
