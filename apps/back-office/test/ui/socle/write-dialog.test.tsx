import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure } from '@/lib/api/bff-client';
import { WriteDialog } from '@/components/write-dialog';
import { renderWithShell } from '../support/render';

beforeEach(() => {
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  jest.spyOn(window, 'open').mockReturnValue({} as Window);
});
afterEach(() => jest.restoreAllMocks());

const setup = (
  run: jest.Mock,
  extra: Partial<Parameters<typeof WriteDialog>[0]> = {},
  locale: 'fr' | 'en' = 'fr',
) => {
  const onDone = jest.fn();
  const onClose = jest.fn();
  const view = renderWithShell(
    <WriteDialog
      title="Refuser la demande"
      summary={<p>Demande 42</p>}
      reason={{ label: 'Note (obligatoire)', required: true, maxLength: 500 }}
      run={run}
      onDone={onDone}
      onClose={onClose}
      {...extra}
    />,
    { locale },
  );
  return { ...view, onDone, onClose };
};

describe('WriteDialog', () => {
  it('rôle dialog, titre, résumé ; motif obligatoire vide : erreur locale, aucun appel', async () => {
    const run = jest.fn().mockResolvedValue('ok');
    setup(run);
    expect(screen.getByRole('dialog', { name: 'Refuser la demande' })).toBeInTheDocument();
    expect(screen.getByText('Demande 42')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ce champ est obligatoire.');
    expect(run).not.toHaveBeenCalled();
  });

  it('succès : run reçoit la clé et le texte rogné ; onDone avec le résultat', async () => {
    const run = jest.fn().mockResolvedValue({ id: 1 });
    const { onDone } = setup(run);
    await userEvent.type(screen.getByLabelText('Note (obligatoire)'), '  trop cher ');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: 1 }));
    expect(run).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f-]{36}$/), 'trop cher');
  });

  it('bouton désactivé pendant l’envoi : un seul appel', async () => {
    let release: () => void = () => undefined;
    const run = jest.fn(() => new Promise<void>((r) => (release = r)));
    setup(run, { reason: undefined });
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    const sending = screen.getByRole('button', { name: 'Envoi…' });
    expect(sending).toBeDisabled();
    await userEvent.click(sending);
    expect(run).toHaveBeenCalledTimes(1);
    await act(async () => release());
  });

  it('erreur de champ sous le champ ; erreur d’API en texte, sans HTML injecté', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiFailure({
          status: 422,
          code: 'VALIDATION_FAILED',
          fieldErrors: [{ pointer: '/reason', message: 'Trop court' }],
        }),
      )
      .mockRejectedValueOnce(
        new ApiFailure({
          status: 500,
          code: 'INTERNAL_ERROR',
          detail: '<img src=x onerror=alert(1)>',
        }),
      );
    const { container } = setup(run);
    await userEvent.type(screen.getByLabelText('Note (obligatoire)'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop court');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    expect(await screen.findByText(/Une erreur est survenue|Quelque chose/)).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('REAUTH_REQUIRED : invite de réauthentification, reprise avec la même clé', async () => {
    const run = jest
      .fn()
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce('ok');
    const { onDone } = setup(run, { reason: undefined });
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Se réauthentifier' }));
    expect(window.open).toHaveBeenCalledWith(
      '/auth/reauth',
      expect.any(String),
      expect.any(String),
    );
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'bo-reauth-done' },
          origin: window.location.origin,
        }),
      );
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('ok'));
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
  });

  it('Échap annule ; Tab reste dans le dialogue ; destructive : avertissement', async () => {
    const run = jest.fn();
    const { onClose } = setup(run, { destructive: true });
    expect(screen.getByText('Cette action est définitive.')).toBeInTheDocument();
    for (let i = 0; i < 6; i++) {
      await userEvent.tab();
      expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    }
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it('en anglais : libellés communs traduits, aucune clé brute', async () => {
    const run = jest.fn();
    const { container } = setup(run, { reason: undefined }, 'en');
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\bwrite\.[A-Za-z]+/);
  });
});
