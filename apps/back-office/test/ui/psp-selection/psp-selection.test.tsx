jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { PspSelection } from '@/features/psp-selection/psp-selection';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const EVENT = '00000000-0000-4000-8000-0000000000e1';
const ORG = '00000000-0000-4000-8000-0000000000aa';
const W1 = '00000000-0000-4000-8000-000000000001';
const W2 = '00000000-0000-4000-8000-000000000002';
const C1 = '00000000-0000-4000-8000-000000000003';
const APPROVAL = '00000000-0000-4000-8000-0000000000dd';
const cfg = (id: string, method: string, provider: string, extra: object = {}) => ({
  psp_config_id: id,
  organizer_id: ORG,
  method,
  provider,
  status: 'ACTIVE',
  version: 2,
  ...extra,
});

function serve(status = 'DRAFT', selections: object[] = []) {
  get.mockImplementation(async (op: string) => {
    if (op === 'getEvent') return { event_id: EVENT, organizer_id: ORG, name: 'Festival', status };
    if (op === 'getEventPspSelections') return { data: selections };
    if (op === 'listPspConfigurations') {
      return {
        data: [
          cfg(W1, 'WAVE', 'WAVE'),
          cfg(W2, 'WAVE', 'WAVE', { status: 'SUSPENDED' }),
          cfg(C1, 'CARD', 'STRIPE'),
        ],
        has_more: false,
      };
    }
    throw new Error(op);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

async function chooseWave() {
  const user = userEvent.setup();
  const box = (await screen.findAllByRole('combobox'))[0]!;
  await user.click(box);
  const list = await screen.findByRole('listbox');
  await user.click(within(list).getByRole('option', { name: /Wave · 00000000/ }));
  return user;
}

describe('choix de PSP par événement', () => {
  it('ne propose que les configurations ACTIVE du même moyen, demandées pour l organisateur', async () => {
    serve();
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Carte');
    expect(get).toHaveBeenCalledWith(
      'listPspConfigurations',
      expect.objectContaining({ organizer_id: ORG, status: 'ACTIVE' }),
    );
    const user = userEvent.setup();
    await user.click((await screen.findAllByRole('combobox'))[0]!);
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options).toHaveLength(1); // ni la suspendue, ni la carte
    expect(
      screen.getAllByText(/configuration par défaut de l'organisateur/).length,
    ).toBeGreaterThan(0);
  });

  it('hors LIVE : 200, choix enregistré, envoi par PUT du contrat avec clé d idempotence', async () => {
    serve();
    post.mockResolvedValue({ event_id: EVENT, method: 'WAVE', psp_config_id: W1 });
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    const user = await chooseWave();
    await user.click(screen.getAllByRole('button', { name: 'Enregistrer le choix' })[0]!);
    await screen.findByText('Choix enregistré.');
    expect(post).toHaveBeenCalledWith(
      'setEventPspSelection',
      { event_id: EVENT, method: 'WAVE' },
      { psp_config_id: W1 },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('pendant LIVE : 202 présenté comme une demande, jamais comme fait', async () => {
    serve('LIVE');
    post.mockResolvedValue({ approval_request_id: APPROVAL, status: 'PENDING' });
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText(/L'événement est en cours/);
    const user = await chooseWave();
    await user.click(screen.getAllByRole('button', { name: 'Enregistrer le choix' })[0]!);
    await screen.findByText(/en attente d'une autre personne/);
    expect(screen.queryByText('Choix enregistré.')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Demandes à approuver' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
  });

  it('422 : le refus de l API est affiché avec la règle du titulaire', async () => {
    serve();
    post.mockRejectedValue(new ApiFailure({ status: 422, code: 'VALIDATION_FAILED' }));
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    const user = await chooseWave();
    await user.click(screen.getAllByRole('button', { name: 'Enregistrer le choix' })[0]!);
    await screen.findByText(/détenteur des fonds de l'événement/);
    expect(screen.queryByText('Choix enregistré.')).not.toBeInTheDocument();
  });

  it('OPERATOR_ADMIN : lecture seule, aucun bouton d enregistrement', async () => {
    serve('DRAFT', [{ event_id: EVENT, method: 'WAVE', psp_config_id: W1 }]);
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByText(/Lecture seule/);
    expect(screen.queryByRole('button', { name: 'Enregistrer le choix' })).not.toBeInTheDocument();
    expect(await screen.findByText(/Choix actuel : Wave · 00000000/)).toBeInTheDocument();
    await waitFor(() => expect(post).not.toHaveBeenCalled());
  });

  it('lit toutes les pages des configurations ACTIVE : celle de la page 2 est proposée', async () => {
    get.mockImplementation(async (op: string, params?: Record<string, unknown>) => {
      if (op === 'getEvent')
        return { event_id: EVENT, organizer_id: ORG, name: 'Festival', status: 'DRAFT' };
      if (op === 'getEventPspSelections') return { data: [] };
      if (op === 'listPspConfigurations')
        return params?.cursor === 'p2'
          ? { data: [cfg(W1, 'WAVE', 'WAVE')], has_more: false }
          : { data: [cfg(C1, 'CARD', 'STRIPE')], has_more: true, next_cursor: 'p2' };
      throw new Error(op);
    });
    renderWithShell(<PspSelection eventId={EVENT} />, { roles: ['ORGANIZER_ADMIN'] });
    await screen.findByText('Carte');
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        'listPspConfigurations',
        expect.objectContaining({ cursor: 'p2' }),
      ),
    );
    const user = userEvent.setup();
    await waitFor(async () => {
      await user.click((await screen.findAllByRole('combobox'))[0]!);
      expect(within(await screen.findByRole('listbox')).getAllByRole('option')).toHaveLength(1);
    });
  });
});
