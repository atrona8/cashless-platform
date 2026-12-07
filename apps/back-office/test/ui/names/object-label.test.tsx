import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ObjectLabel } from '@/components/object-label';
import { OrganizerOnly } from '@/components/organizer-only';
import { bffGet } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';

jest.mock('@/lib/api/bff-client');
const get = bffGet as jest.Mock;
const ID = 'abc12345-aaaa-4bbb-8ccc-0123456789ab';

beforeEach(() => get.mockReset());

describe('ObjectLabel', () => {
  it('affiche « Nom · 8 caractères » et porte l’identifiant complet en title', async () => {
    get.mockResolvedValue({ name: 'Fête du fleuve' });
    const { container } = renderWithShell(<ObjectLabel type="event" id={ID} />);
    const label = await screen.findByText('Fête du fleuve · abc12345');
    expect(label).toHaveAttribute('title', ID);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('se replie sur l’identifiant abrégé quand la lecture échoue, sans exception', async () => {
    get.mockRejectedValue(new Error('boom'));
    renderWithShell(<ObjectLabel type="event" id={ID} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('abc12345')).toHaveAttribute('title', ID);
  });

  it('se replie sur l’identifiant abrégé quand le nom est vide', async () => {
    get.mockResolvedValue({ name: '' });
    renderWithShell(<ObjectLabel type="event" id={ID} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('abc12345')).toBeInTheDocument();
  });

  it('un nom fourni évite toute lecture', () => {
    renderWithShell(<ObjectLabel type="event" id={ID} name="Gala" />);
    expect(screen.getByText('Gala · abc12345')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('un identifiant vide n’affiche rien', () => {
    const { container } = renderWithShell(<ObjectLabel type="event" id="" />);
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });

  it('device : aucun appel, identifiant abrégé', () => {
    renderWithShell(<ObjectLabel type="device" id={ID} />, { roles: ['PLATFORM_ADMIN'] });
    expect(screen.getByText('abc12345')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('jurisdiction : code pays puis identifiant abrégé', async () => {
    get.mockResolvedValue({ country_code: 'SN' });
    renderWithShell(<ObjectLabel type="jurisdiction" id={ID} />);
    expect(await screen.findByText('SN · abc12345')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getJurisdictionProfile', { profile_id: ID });
  });

  it('le bouton copier copie l’identifiant complet, en français et en anglais', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderWithShell(<ObjectLabel type="device" id={ID} />, { locale: 'en' });
    await userEvent.click(screen.getByRole('button', { name: 'Copy the full identifier' }));
    expect(writeText).toHaveBeenCalledWith(ID);
    expect(await screen.findByText('Copied')).toBeInTheDocument();
  });

  it('un échec du presse-papiers est ignoré en silence', async () => {
    const writeText = jest.fn().mockRejectedValue(new Error('refus'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderWithShell(<ObjectLabel type="device" id={ID} />);
    await userEvent.click(screen.getByRole('button', { name: /identifiant complet/ }));
    expect(screen.getByText('Copier')).toBeInTheDocument();
  });
});

describe('OrganizerOnly', () => {
  it('rend ses enfants à l’organisateur', () => {
    renderWithShell(<OrganizerOnly>contenu</OrganizerOnly>, { roles: ['ORGANIZER_ADMIN'] });
    expect(screen.getByText('contenu')).toBeInTheDocument();
  });
  it.each(['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'SUPERVISOR', 'MERCHANT_ADMIN', 'CASHIER'] as const)(
    'refuse %s',
    (role) => {
      renderWithShell(<OrganizerOnly>contenu</OrganizerOnly>, { roles: [role] });
      expect(screen.queryByText('contenu')).not.toBeInTheDocument();
      expect(screen.getByText(/pas accès/)).toBeInTheDocument();
    },
  );
});
