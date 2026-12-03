jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());

import { screen } from '@testing-library/react';
import { Shell } from '@/app/[locale]/(staff)/shell/shell';
import { Dashboard } from '@/app/[locale]/(staff)/shell/dashboard';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

beforeEach(() => {
  jest.clearAllMocks();
  navigationSpies.pathname = '/fr/events';
  navigationSpies.search = 'a=1';
});

const link = (name: string | RegExp) => screen.queryByRole('link', { name });

describe('menus selon les rôles (x-roles)', () => {
  it('ORGANIZER_ADMIN : événements, anomalies, recherche, terminaux, modèles, demandes', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['ORGANIZER_ADMIN'] });
    for (const n of [
      'Événements',
      'Anomalies',
      'Recherche',
      'Terminaux',
      'Modèles de téléphone',
      'Demandes',
    ])
      expect(link(n)).toBeInTheDocument();
    expect(link('Tableau de bord')).toHaveAttribute('href', '/fr');
    expect(link('Événements')).toHaveAttribute('href', '/fr/events');
  });

  it('SUPERVISOR : ni anomalies, ni terminaux, ni modèles', () => {
    renderWithShell(<Shell>contenu</Shell>, { roles: ['SUPERVISOR'] });
    expect(link('Événements')).toBeInTheDocument();
    expect(link('Recherche')).toBeInTheDocument();
    expect(link('Demandes')).toBeInTheDocument();
    expect(link('Anomalies')).not.toBeInTheDocument();
    expect(link('Terminaux')).not.toBeInTheDocument();
    expect(link('Modèles de téléphone')).not.toBeInTheDocument();
  });

  it('tableau de bord : nom, rôles traduits, cartes des menus permis', () => {
    renderWithShell(<Dashboard />, { roles: ['SUPERVISOR'], locale: 'en' });
    expect(screen.getByText('Hello Personne de test')).toBeInTheDocument();
    expect(screen.getByText('Supervisor')).toBeInTheDocument();
    expect(link('Events')).toHaveAttribute('href', '/en/events');
    expect(link('Anomalies')).not.toBeInTheDocument();
  });
});

describe('coquille', () => {
  it('sélecteur de langue : même chemin et même requête en /en', () => {
    renderWithShell(<Shell>contenu</Shell>);
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/en/events?a=1');
    expect(screen.queryByRole('link', { name: 'Français' })).not.toBeInTheDocument();
  });

  it('déconnexion : formulaire POST /auth/logout avec la langue', () => {
    const { container } = renderWithShell(<Shell>contenu</Shell>, { locale: 'en' });
    const form = container.querySelector('form[action="/auth/logout"]') as HTMLFormElement;
    expect(form.method).toBe('post');
    expect(form.querySelector('input[name="locale"]')).toHaveValue('en');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});
