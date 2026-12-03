jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn() };
});

import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { makeQueryClient } from '@/lib/api/query-provider';
import { ErrorBanner } from '@/components/error-banner';
import { LocaleProvider } from '@/lib/i18n';
import { StaffProvider, useStaff } from '@/lib/staff/staff-context';
import { navigationSpies } from '../support/navigation';
import { makeProfile } from '../support/render';

const mockGet = bffGet as jest.Mock;

function Probe() {
  const { profile, can, onForbidden } = useStaff();
  return (
    <div>
      <span>{profile.display_name}</span>
      <span>{can('listAnomalies') ? 'anomalies' : 'pas-anomalies'}</span>
      <ErrorBanner error={new ApiFailure({ status: 403, code: 'FORBIDDEN' })} />
      <button onClick={onForbidden}>x</button>
    </div>
  );
}

function renderProvider() {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retryDelay: 0 } });
  return render(
    <LocaleProvider locale="fr">
      <QueryClientProvider client={client}>
        <StaffProvider>
          <Probe />
        </StaffProvider>
      </QueryClientProvider>
    </LocaleProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockReset();
});

describe('StaffProvider', () => {
  it('charge le profil et expose can()', async () => {
    mockGet.mockResolvedValue(makeProfile(['SUPERVISOR']));
    renderProvider();
    expect(await screen.findByText('Personne de test')).toBeInTheDocument();
    expect(screen.getByText('pas-anomalies')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('getStaffProfile');
    expect(navigationSpies.replace).not.toHaveBeenCalled();
  });

  it('profil vide : redirection vers no-access', async () => {
    mockGet.mockResolvedValue(makeProfile([]));
    renderProvider();
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/no-access'));
    expect(screen.queryByText('Personne de test')).not.toBeInTheDocument();
  });

  it('profil en 403 : redirection vers no-access', async () => {
    mockGet.mockRejectedValue(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    renderProvider();
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/no-access'));
  });

  it('autre erreur : bannière avec « Réessayer », qui relit le profil', async () => {
    // `retry: 1` : deux échecs avant la bannière.
    mockGet.mockRejectedValueOnce(new ApiFailure({ status: 502, code: 'SERVICE_UNAVAILABLE' }));
    mockGet.mockRejectedValueOnce(new ApiFailure({ status: 502, code: 'SERVICE_UNAVAILABLE' }));
    mockGet.mockResolvedValue(makeProfile(['SUPERVISOR']));
    renderProvider();
    expect(await screen.findByText(/momentanément indisponible/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Personne de test')).toBeInTheDocument();
  });

  it('403 d’écran : le profil est relu ; vide → no-access', async () => {
    mockGet.mockResolvedValueOnce(makeProfile(['SUPERVISOR']));
    mockGet.mockResolvedValue(makeProfile([]));
    renderProvider();
    expect(
      await screen.findByText('Vous n’avez pas accès à cette page.'.replace('’', "'")),
    ).toBeInTheDocument();
    await waitFor(() => expect(navigationSpies.replace).toHaveBeenCalledWith('/fr/no-access'));
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it('403 d’écran avec profil inchangé : l’écran garde AccessDenied, pas de redirection', async () => {
    mockGet.mockResolvedValue(makeProfile(['SUPERVISOR']));
    renderProvider();
    expect(await screen.findByText(/pas accès à cette page/)).toBeInTheDocument();
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    expect(navigationSpies.replace).not.toHaveBeenCalled();
  });
});
