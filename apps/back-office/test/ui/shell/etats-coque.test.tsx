import { act, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OfflineBoundary } from '@/app/[locale]/(staff)/shell/offline-boundary';
import { Button } from '@/components/ui/button';
import { bffHttp, bffPost } from '@/lib/api/bff-client';
import { LocaleProvider } from '@/lib/i18n';

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

afterEach(() => setOnline(true));

const view = () =>
  render(
    <LocaleProvider locale="fr">
      <QueryClientProvider client={new QueryClient()}>
        <OfflineBoundary>
          <Button>Enregistrer</Button>
          <Button variant="secondary">Annuler</Button>
        </OfflineBoundary>
      </QueryClientProvider>
    </LocaleProvider>,
  );

describe('UX-011 : connexion perdue', () => {
  it('bandeau avec l’heure des données, actions inactives, puis retour à la normale', () => {
    view();
    expect(screen.queryByRole('alert')).toBeNull();
    setOnline(false);
    expect(screen.getByRole('alert').textContent).toMatch(
      /Connexion perdue\. Les données affichées datent de \d{2}:\d{2}\./,
    );
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeEnabled();
    setOnline(true);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  });

  it('une écriture hors connexion est refusée sans être envoyée', async () => {
    const adapter = jest.fn(async () => {
      throw new AxiosError('ne doit pas partir');
    });
    bffHttp.defaults.adapter = adapter;
    setOnline(false);
    await expect(bffPost('listEvents', {}, {})).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(adapter).not.toHaveBeenCalled();
  });
});
