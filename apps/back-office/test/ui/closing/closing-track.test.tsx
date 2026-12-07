jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen } from '@testing-library/react';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { ClosingScreen } from '@/features/closing/closing-track';
import { renderWithShell } from '../support/render';
import { EVENT_ID, getImpl, stepState, world } from './fixtures';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('piste de clôture', () => {
  it("liste les étapes dans l'ordre et l'état rendus par l'API, sans les recalculer", async () => {
    // Ordre volontairement inhabituel : l'écran ne trie pas.
    const w = world({
      steps: [
        stepState('PLATFORM_FEE', 'DONE'),
        stepState('BREAKAGE'),
        stepState('PITCH_FEES', 'NOT_APPLICABLE'),
      ],
    });
    get.mockImplementation(getImpl(w));
    const { container } = renderWithShell(<ClosingScreen eventId={EVENT_ID} />);
    await screen.findByText('Frais de la plateforme');
    const names = Array.from(container.querySelectorAll('ol > li')).map(
      (li) => li.querySelector('span')?.textContent,
    );
    expect(names).toEqual(['Frais de la plateforme', 'Soldes non réclamés', 'Droits de place']);
    expect(screen.getByText('Faite')).toBeInTheDocument();
    expect(screen.getByText('Sans objet')).toBeInTheDocument();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it("une étape faite ou sans objet n'a aucune action", async () => {
    const w = world({
      steps: [stepState('BREAKAGE', 'DONE'), stepState('PITCH_FEES', 'NOT_APPLICABLE')],
    });
    get.mockImplementation(getImpl(w));
    renderWithShell(<ClosingScreen eventId={EVENT_ID} />);
    await screen.findByText('Soldes non réclamés');
    expect(screen.queryByRole('button', { name: /Ouvrir/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /aperçu|Exécuter/ })).toBeNull();
  });

  it("hors SETTLING : lecture seule, état nommé, aucun bouton d'aperçu ni d'exécution", async () => {
    get.mockImplementation(getImpl(world({ status: 'LIVE' })));
    renderWithShell(<ClosingScreen eventId={EVENT_ID} />);
    await screen.findByText(/ne s'ouvrent qu'à l'état « Règlement » \(SETTLING\)/);
    expect(screen.getByText(/L'événement est à l'état « En cours »/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir|aperçu|Exécuter/ })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("en SETTLING : une étape à faire propose l'ouverture", async () => {
    get.mockImplementation(getImpl(world()));
    renderWithShell(<ClosingScreen eventId={EVENT_ID} />);
    expect(
      await screen.findByRole('button', { name: "Ouvrir l'étape Soldes non réclamés" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Exécuter/ })).toBeNull();
  });

  it.each(['OPERATOR_ADMIN', 'SUPERVISOR', 'PLATFORM_ADMIN'] as const)(
    "%s : accès refusé, aucune requête d'écriture",
    async (role) => {
      get.mockImplementation(getImpl(world()));
      renderWithShell(<ClosingScreen eventId={EVENT_ID} />, { roles: [role] });
      expect(await screen.findByText("Vous n'avez pas accès à cette page.")).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
      expect(screen.queryByRole('button')).toBeNull();
    },
  );

  it('textes en anglais', async () => {
    get.mockImplementation(getImpl(world({ status: 'CLOSING' })));
    renderWithShell(<ClosingScreen eventId={EVENT_ID} />, { locale: 'en' });
    await screen.findByText('Closing steps');
    expect(screen.getByText(/only open in the "Settling" state/)).toBeInTheDocument();
    expect(screen.getByText('Pitch fees')).toBeInTheDocument();
  });
});
