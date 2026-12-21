import { screen, waitFor } from '@testing-library/react';
import { ObjectLabel } from '@/components/object-label';
import { OrganizerOnly } from '@/components/organizer-only';
import { bffGet } from '@/lib/api/bff-client';
import { renderWithShell } from '../support/render';

jest.mock('@/lib/api/bff-client');
const get = bffGet as jest.Mock;
const ID = 'abc12345-aaaa-4bbb-8ccc-0123456789ab';

beforeEach(() => get.mockReset());

describe('ObjectLabel', () => {
  it('affiche le nom seul et porte l’identifiant complet en title', async () => {
    get.mockResolvedValue({ name: 'Fête du fleuve' });
    const { container } = renderWithShell(<ObjectLabel type="event" id={ID} />);
    const label = await screen.findByText('Fête du fleuve');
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
    expect(screen.getByText('Gala')).toBeInTheDocument();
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

  it('jurisdiction : code pays', async () => {
    get.mockResolvedValue({ country_code: 'SN' });
    renderWithShell(<ObjectLabel type="jurisdiction" id={ID} />);
    expect(await screen.findByText('SN')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getJurisdictionProfile', { profile_id: ID });
  });

  it('point de vente et participation : nom du point de vente, nom du commerçant', async () => {
    get.mockImplementation(async (op: string) =>
      op === 'getPointOfSale'
        ? { name: 'Bar nord' }
        : op === 'getParticipation'
          ? { merchant_id: 'mmmm' }
          : { legal_name: 'Chez Awa' },
    );
    renderWithShell(
      <>
        <ObjectLabel type="pos" id={ID} />
        <ObjectLabel type="participation" id={ID} />
      </>,
      { roles: ['OPERATOR_ADMIN'] },
    );
    expect(await screen.findByText('Bar nord')).toHaveAttribute('title', ID);
    expect(await screen.findByText('Chez Awa')).toHaveAttribute('title', ID);
  });

  it('terminal : nom de poste, sinon numéro de série', async () => {
    get.mockResolvedValueOnce({ station_name: 'Bar 2', serial: 'SN-1' });
    renderWithShell(<ObjectLabel type="device" id={ID} />);
    expect(await screen.findByText('Bar 2')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getDevice', { device_id: ID });
  });

  it('terminal sans nom de poste : numéro de série', async () => {
    get.mockResolvedValueOnce({ station_name: null, serial: 'SN-1' });
    renderWithShell(<ObjectLabel type="device" id={ID} />);
    expect(await screen.findByText('SN-1')).toBeInTheDocument();
  });

  it('lot de bracelets : référence de commande d’impression, sinon identifiant seul', async () => {
    get.mockResolvedValueOnce({ print_order_ref: 'CMD-42' });
    renderWithShell(<ObjectLabel type="media_batch" id={ID} />);
    expect(await screen.findByText('CMD-42')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('getMediaBatch', expect.objectContaining({ batch_id: ID }));
  });

  it('aucun bouton : l’identifiant complet n’est lisible qu’au survol (title)', () => {
    renderWithShell(<ObjectLabel type="device" id={ID} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('abc12345')).toHaveAttribute('title', ID);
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
