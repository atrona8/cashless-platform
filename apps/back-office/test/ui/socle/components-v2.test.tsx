import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Badge, StatusWord } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { KeyFigures } from '@/components/ui/key-figures';
import { KeyValueList } from '@/components/ui/key-value';
import { ListRow } from '@/components/ui/list-row';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';

const noStyle = (container: HTMLElement): void => {
  expect(container.querySelectorAll('[style]')).toHaveLength(0);
};

const ITEMS = [
  { key: 'a', label: 'Un', count: 3 },
  { key: 'b', label: 'Deux' },
  { key: 'c', label: 'Trois' },
];

function Controlled() {
  const [current, setCurrent] = useState('a');
  return <Tabs items={ITEMS} current={current} onSelect={setCurrent} label="Sections" />;
}

describe('KeyFigures', () => {
  it('rend un dl avec dt (libellé) et dd (valeur), sans style', () => {
    const { container } = render(
      <KeyFigures
        items={[
          { label: 'Ventes', value: '12', hint: 'aujourd’hui' },
          { label: 'Recharges', value: '4' },
          { label: 'Terminaux', value: '8' },
        ]}
      />,
    );
    expect(container.querySelector('dl')).toHaveClass('grid-cols-3');
    expect(screen.getByText('Ventes').tagName).toBe('DT');
    expect(screen.getByText('12').tagName).toBe('DD');
    expect(screen.getByText('aujourd’hui')).toBeInTheDocument();
    noStyle(container);
  });

  it.each([
    [1, 'grid-cols-2'],
    [2, 'grid-cols-2'],
    [4, 'grid-cols-4'],
    [5, 'grid-cols-5'],
    [7, 'grid-cols-5'],
  ])('%i éléments : %s', (n, cls) => {
    const items = Array.from({ length: n }, (_, i) => ({ label: `L${i}`, value: i }));
    const { container } = render(<KeyFigures items={items} />);
    expect(container.querySelector('dl')).toHaveClass(cls);
  });
});

describe('Tabs', () => {
  it('avec onSelect : tablist, aria-selected, flèches', async () => {
    const { container } = render(<Controlled />);
    expect(screen.getByRole('tablist', { name: 'Sections' })).toBeInTheDocument();
    const [a, b, c] = screen.getAllByRole('tab');
    expect(a).toHaveAttribute('aria-selected', 'true');
    expect(b).toHaveAttribute('aria-selected', 'false');
    a?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(b).toHaveAttribute('aria-selected', 'true');
    expect(b).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(c).toHaveAttribute('aria-selected', 'true');
    noStyle(container);
  });

  it('sans onSelect : nav, liens, aria-current sur le courant', () => {
    const { container } = render(
      <Tabs
        label="Fiche"
        current="b"
        items={[
          { key: 'a', label: 'Un', href: '/a' },
          { key: 'b', label: 'Deux', href: '/b', count: 2 },
        ]}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Fiche' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Deux/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Un' })).not.toHaveAttribute('aria-current');
    noStyle(container);
  });
});

describe('KeyValueList et ListRow', () => {
  it('variantes dl et rows : dt/dd', () => {
    const items = [{ label: 'Nom', value: 'Alice' }];
    const { rerender, container } = render(<KeyValueList items={items} />);
    expect(screen.getByText('Nom').tagName).toBe('DT');
    expect(screen.getByText('Alice').tagName).toBe('DD');
    rerender(<KeyValueList items={items} variant="rows" />);
    expect(screen.getByText('Alice')).toHaveClass('font-semibold');
    noStyle(container);
  });

  it('ListRow : lien et chevron seulement avec href', () => {
    const { container, rerender } = render(<ListRow title="Titre" subtitle="Sous" right="9" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
    rerender(<ListRow title="Titre" href="/x" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x');
    expect(container.querySelector('svg')).not.toBeNull();
    noStyle(container);
  });
});

describe('composants restylés', () => {
  it('Badge ton gold : texte goldink, sans fond ; StatusWord est un alias', () => {
    render(<Badge tone="gold">En cours</Badge>);
    const el = screen.getByText('En cours');
    expect(el).toHaveClass('text-goldink', 'font-semibold');
    expect(el.className).not.toMatch(/\bbg-|rounded|border/);
    expect(StatusWord).toBe(Badge);
  });

  it('Button ok avec icône ; l’or n’est pas une variante', () => {
    const { container } = render(
      <Button variant="ok" icon="check">
        Valider
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Valider' });
    expect(btn).toHaveClass('bg-green');
    expect(btn.querySelector('svg')).not.toBeNull();
    expect(btn.className).not.toMatch(/gold/);
    noStyle(container);
  });

  it('Banner garde role alert/status et accepte success et gold', () => {
    render(
      <>
        <Banner tone="danger">Oups</Banner>
        <Banner tone="success">Bien</Banner>
        <Banner tone="gold">À vous</Banner>
      </>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Oups');
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('PageHeader avec back : lien arrow-left au-dessus du titre', () => {
    const { container } = render(
      <PageHeader title="Fiche" back={{ href: '/liste', label: 'Retour' }} />,
    );
    expect(screen.getByRole('link', { name: 'Retour' })).toHaveAttribute('href', '/liste');
    expect(screen.getByRole('heading', { level: 1, name: 'Fiche' })).toBeInTheDocument();
    noStyle(container);
  });
});
