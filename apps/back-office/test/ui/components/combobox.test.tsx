import { useState } from 'react';
import { act, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Combobox, type ComboboxOption, type ComboboxProps } from '@/components/ui/combobox';
import { renderWithShell } from '../support/render';

const FEW: ComboboxOption[] = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Bravo', hint: 'second' },
  { value: 'c', label: 'Charlie', disabled: true },
  { value: 'd', label: 'Delta' },
];
const MANY: ComboboxOption[] = [
  ...Array.from({ length: 9 }, (_, i) => ({ value: `n${i}`, label: `Nom ${i}` })),
  { value: 'e', label: 'Élodie' },
  { value: 'z', label: 'Zoé' },
];

function Harness(props: Partial<ComboboxProps> & { initial?: string | null; spy?: jest.Mock }) {
  const [value, setValue] = useState<string | null>(props.initial ?? null);
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <Combobox
        id="cb"
        label="Choix"
        options={FEW}
        emptyText="Aucun résultat"
        {...props}
        value={value}
        onChange={(v) => {
          props.spy?.(v);
          setValue(v);
        }}
      />
    </form>
  );
}

const box = () => screen.getByRole('combobox', { name: /Choix/ });

describe('Combobox', () => {
  it('a les attributs ARIA du motif combobox avec listbox', () => {
    renderWithShell(<Harness />);
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveAttribute('aria-controls', 'cb-list');
    expect(box()).not.toHaveAttribute('aria-activedescendant');
  });

  it('clavier : flèches, Entrée choisit, option désactivée sautée', async () => {
    const spy = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness spy={spy} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    expect(box()).toHaveAttribute('aria-activedescendant', 'cb-opt-0');
    await user.keyboard('{ArrowDown}{ArrowDown}'); // b puis (c désactivée sautée) d
    expect(box()).toHaveAttribute('aria-activedescendant', 'cb-opt-3');
    await user.keyboard('{ArrowUp}');
    expect(box()).toHaveAttribute('aria-activedescendant', 'cb-opt-1');
    await user.keyboard('{Enter}');
    expect(spy).toHaveBeenCalledWith('b');
    expect(box()).toHaveValue('Bravo');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('Échap ferme sans changer la valeur ; Tab quitte', async () => {
    const spy = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness initial="a" spy={spy} />);
    await user.click(box());
    await user.keyboard('{ArrowDown}{Escape}');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveValue('Alpha');
    await user.keyboard('{ArrowDown}{Tab}');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(spy).not.toHaveBeenCalled();
  });

  it('choix à la souris', async () => {
    const spy = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness spy={spy} />);
    await user.click(box());
    await user.click(screen.getByRole('option', { name: /Delta/ }));
    expect(spy).toHaveBeenCalledWith('d');
    expect(box()).toHaveValue('Delta');
    await user.click(box());
    await user.click(screen.getByRole('option', { name: /Charlie/ })); // désactivée
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('filtre par sous-chaîne sans tenir compte des accents au-delà de 8 options', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness options={MANY} />);
    await user.click(box());
    await user.keyboard('elod');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Élodie']);
    await user.clear(box());
    await user.keyboard('zoe');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Zoé']);
  });

  it('ne filtre pas (et refuse la frappe) sous le seuil sans searchable', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness />);
    expect(box()).toHaveAttribute('readonly');
    await user.click(box());
    await user.keyboard('zzz');
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('searchable force la recherche sur une courte liste', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness searchable />);
    await user.click(box());
    await user.keyboard('brav');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('liste vide : message explicite annoncé', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness options={[]} />);
    await user.click(box());
    expect(screen.getByText('Aucun résultat')).toBeInTheDocument();
    expect(screen.getByText('Aucun résultat').closest('[aria-live]')).not.toBeNull();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('filtre sans résultat : message explicite', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness options={MANY} />);
    await user.click(box());
    await user.keyboard('qqq');
    expect(screen.getByText('Aucun résultat')).toBeInTheDocument();
  });

  it('chargement : texte annoncé, aucune liste', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness loading />);
    expect(screen.getByText('Chargement…').closest('[aria-live="polite"]')).not.toBeNull();
    await user.click(box());
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('erreur : message affiché, choix impossible', async () => {
    const spy = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness error="Lecture impossible" spy={spy} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Lecture impossible');
    expect(box()).toHaveAttribute('aria-invalid', 'true');
    await user.click(box());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it('required : champ obligatoire annoncé', () => {
    renderWithShell(<Harness required />);
    expect(box()).toHaveAttribute('aria-required', 'true');
  });

  it('aucune valeur hors options après une frappe', async () => {
    const spy = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness options={MANY} spy={spy} />);
    await user.click(box());
    await user.keyboard('texte libre{Enter}');
    await user.keyboard('{Tab}');
    expect(spy).not.toHaveBeenCalled();
    expect(box()).toHaveValue(''); // aucune valeur retenue : le texte tapé est abandonné
  });

  it('Entrée sur liste ouverte ne soumet pas le formulaire', async () => {
    const submit = jest.fn((e: { preventDefault(): void }) => e.preventDefault());
    const user = userEvent.setup();
    renderWithShell(
      <form onSubmit={submit}>
        <Harness />
      </form>,
    );
    await user.click(box());
    await user.keyboard('{ArrowDown}{Enter}');
    expect(submit).not.toHaveBeenCalled();
  });

  it('onSearch : appelé 250 ms après la dernière frappe, sans filtre local', async () => {
    jest.useFakeTimers();
    try {
      const onSearch = jest.fn();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithShell(<Harness options={MANY} onSearch={onSearch} />);
      await user.click(box());
      await act(async () => {
        jest.advanceTimersByTime(250);
      });
      onSearch.mockClear();
      await user.keyboard('zo');
      act(() => {
        jest.advanceTimersByTime(200);
      });
      expect(onSearch).not.toHaveBeenCalled();
      act(() => {
        jest.advanceTimersByTime(60);
      });
      expect(onSearch).toHaveBeenCalledTimes(1);
      expect(onSearch).toHaveBeenCalledWith('zo');
      expect(screen.getAllByRole('option')).toHaveLength(MANY.length);
    } finally {
      jest.useRealTimers();
    }
  });

  it('Échap sur liste ouverte ne remonte pas au dialogue parent', () => {
    const parent = jest.fn();
    renderWithShell(
      <div onKeyDown={parent}>
        <Harness />
      </div>,
    );
    fireEvent.click(box());
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(parent).not.toHaveBeenCalled();
  });

  it('liste fermée : aucune option dans le DOM', () => {
    renderWithShell(<Harness />);
    expect(screen.queryAllByRole('option', { hidden: true })).toHaveLength(0);
    fireEvent.click(box());
    expect(screen.getAllByRole('option')).toHaveLength(FEW.length);
  });

  it('450 options : 100 rendues et une ligne pour affiner la recherche', () => {
    const big = Array.from({ length: 450 }, (_, i) => ({ value: `v${i}`, label: `Lieu ${i}` }));
    renderWithShell(<Harness options={big} />);
    fireEvent.click(box());
    expect(screen.getAllByRole('option')).toHaveLength(100);
    expect(screen.getByText(/350/)).toBeInTheDocument();
  });
});
