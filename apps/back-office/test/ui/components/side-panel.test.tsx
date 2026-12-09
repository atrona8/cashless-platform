import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SidePanel } from '@/components/ui/side-panel';
import { renderWithShell } from '../support/render';

function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <SidePanel
        title="Détail"
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <button>Premier</button>
        <input aria-label="Champ" />
        <button>Dernier</button>
      </SidePanel>
    </>
  );
}

describe('SidePanel', () => {
  it('fermé : rien à l écran ; ouvert : dialogue modal titré, focus au premier élément', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByText('Ouvrir'));
    const dialog = screen.getByRole('dialog', { name: 'Détail' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Premier')).toHaveFocus();
  });

  it('Échap ferme et rend le focus à l élément d origine', async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    renderWithShell(<Harness onClose={onClose} />);
    await user.click(screen.getByText('Ouvrir'));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Ouvrir')).toHaveFocus();
  });

  it('Tab est circulaire (avant et arrière)', async () => {
    const user = userEvent.setup();
    renderWithShell(<Harness />);
    await user.click(screen.getByText('Ouvrir'));
    await user.tab();
    expect(screen.getByLabelText('Champ')).toHaveFocus();
    await user.tab();
    expect(screen.getByText('Dernier')).toHaveFocus();
    await user.tab();
    expect(screen.getByText('Premier')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByText('Dernier')).toHaveFocus();
  });
});
