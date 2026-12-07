jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { ClosingScreen } from '@/features/closing/closing-track';
import { renderWithShell } from '../support/render';
import { APPROVAL, EVENT_ID, NOT_MET, getImpl, previewOf, world, type World } from './fixtures';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const reauthDone = () =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
  });
const previewCalls = () => get.mock.calls.filter((c) => c[0] === 'previewEventClosingStep');

beforeEach(() => {
  jest.clearAllMocks();
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

async function open(w: World = world(), step = 'Soldes non réclamés') {
  get.mockImplementation(getImpl(w));
  const user = userEvent.setup();
  const r = renderWithShell(<ClosingScreen eventId={EVENT_ID} />);
  await user.click(await screen.findByRole('button', { name: `Ouvrir l'étape ${step}` }));
  return { user, ...r };
}
const executeButton = () => screen.queryByRole('button', { name: 'Exécuter' });

describe('aperçu obligatoire (SC-002)', () => {
  it("sans aperçu, aucun bouton « Exécuter » et aucun appel d'exécution", async () => {
    await open();
    expect(await screen.findByRole('button', { name: "Voir l'aperçu" })).toBeInTheDocument();
    expect(executeButton()).toBeNull();
    expect(screen.getByText(/qu'après l'aperçu de cette étape/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("l'aperçu 200 affiche le contenu tel que rendu puis propose « Exécuter »", async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    expect(await screen.findByText('Bénéficiaire A')).toBeInTheDocument();
    expect(screen.getByText(/Total/)).toBeInTheDocument();
    expect(executeButton()).toBeInTheDocument();
    expect(previewCalls()[0]![1]).toMatchObject({ step: 'BREAKAGE', event_id: EVENT_ID });
    expect(post).not.toHaveBeenCalled();
  });

  it("un aperçu en erreur n'active pas « Exécuter »", async () => {
    const { user } = await open(
      world({ preview: () => new ApiFailure({ status: 500, code: 'INTERNAL_ERROR' }) }),
    );
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByRole('alert');
    expect(executeButton()).toBeNull();
  });

  it("une réponse d'une autre étape n'active pas « Exécuter »", async () => {
    const { user } = await open(world({ preview: () => previewOf('PITCH_FEES') }));
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByRole('alert');
    expect(executeButton()).toBeNull();
  });

  it("l'aperçu de l'étape A n'active pas l'étape B ; changer d'étape remet à zéro", async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByText('Bénéficiaire A');
    expect(executeButton()).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "Ouvrir l'étape Consignes non rendues" }));
    expect(await screen.findByText(/Étape : Consignes non rendues/)).toBeInTheDocument();
    expect(executeButton()).toBeNull();
    expect(screen.queryByText('Bénéficiaire A')).toBeNull();
    // Revenir à A repart de zéro aussi.
    await user.click(screen.getByRole('button', { name: "Ouvrir l'étape Soldes non réclamés" }));
    expect(executeButton()).toBeNull();
  });
});

describe('exécution confirmée', () => {
  async function toConfirm(w?: World) {
    const o = await open(w);
    await o.user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByText('Bénéficiaire A');
    await o.user.click(screen.getByRole('button', { name: 'Exécuter' }));
    return o;
  }

  it('demande une confirmation explicite (irréversible) avant tout appel', async () => {
    const { user } = await toConfirm();
    expect(screen.getByText(/irréversible/)).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: "Confirmer l'exécution" });
    expect(confirm).toBeDisabled();
    await user.click(confirm);
    expect(post).not.toHaveBeenCalled();
  });

  it('confirmation, réauthentification, puis exécution avec la même clé (NFR-002)', async () => {
    const opened = jest.spyOn(window, 'open').mockReturnValue(null);
    const { user } = await toConfirm();
    await user.click(screen.getByRole('checkbox'));
    post.mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }));
    post.mockResolvedValueOnce({
      event_id: EVENT_ID,
      step: 'BREAKAGE',
      status: 'DONE',
      transaction_ids: [],
    });
    await user.click(screen.getByRole('button', { name: "Confirmer l'exécution" }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    reauthDone();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]![0]).toBe('executeEventClosingStep');
    expect(post.mock.calls[1]![1]).toMatchObject({ step: 'BREAKAGE', event_id: EVENT_ID });
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
    expect(await screen.findByText('Étape exécutée : Soldes non réclamés.')).toBeInTheDocument();
    opened.mockRestore();
  });

  it("200 : relit la piste ; l'étape n'est faite que si l'API la rend faite", async () => {
    const w = world();
    const { user } = await toConfirm(w);
    await user.click(screen.getByRole('checkbox'));
    post.mockImplementation(async () => {
      w.steps = w.steps.map((s) => (s.step === 'BREAKAGE' ? { ...s, status: 'DONE' } : s));
      return { event_id: EVENT_ID, step: 'BREAKAGE', status: 'DONE', transaction_ids: [] };
    });
    await user.click(screen.getByRole('button', { name: "Confirmer l'exécution" }));
    expect(await screen.findByText('Étape exécutée : Soldes non réclamés.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Faite')).toBeInTheDocument());
    expect(executeButton()).toBeNull();
    expect(screen.queryByRole('button', { name: "Voir l'aperçu" })).toBeNull();
  });

  it("409 : la condition manquante est nommée, l'étape n'est pas faite", async () => {
    const w = world({ conditions: [NOT_MET] });
    const { user } = await toConfirm(w);
    await user.click(screen.getByRole('checkbox'));
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 409,
        code: 'CLOSING_CONDITION_NOT_MET',
        detail: 'Étape précédente non faite : PROMO_EXPIRY',
      }),
    );
    await user.click(screen.getByRole('button', { name: "Confirmer l'exécution" }));
    expect(
      await screen.findByText(/Condition non remplie : Étape précédente non faite : PROMO_EXPIRY/),
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByText('Les étapes de clôture ne sont pas toutes faites')).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/Étape exécutée/)).toBeNull();
    expect(screen.queryByText('Faite')).toBeNull();
  });

  it('202 (défensif) : bandeau or en attente avec lien, étape non présentée comme faite', async () => {
    const { user } = await toConfirm();
    await user.click(screen.getByRole('checkbox'));
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.click(screen.getByRole('button', { name: "Confirmer l'exécution" }));
    expect(await screen.findByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la demande' })).toHaveAttribute(
      'href',
      `/fr/approvals/${APPROVAL}`,
    );
    expect(screen.queryByText(/Étape exécutée/)).toBeNull();
    expect(screen.queryByText('Faite')).toBeNull();
  });

  it('réponse inattendue : jamais présentée comme faite', async () => {
    const { user } = await toConfirm();
    await user.click(screen.getByRole('checkbox'));
    post.mockResolvedValueOnce({ event_id: EVENT_ID, step: 'PITCH_FEES', status: 'DONE' });
    await user.click(screen.getByRole('button', { name: "Confirmer l'exécution" }));
    expect(await screen.findByText(/Réponse inattendue/)).toBeInTheDocument();
    expect(screen.queryByText(/Étape exécutée/)).toBeNull();
  });

  it("annuler la confirmation n'écrit rien et garde l'aperçu", async () => {
    const { user } = await toConfirm();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(post).not.toHaveBeenCalled();
    expect(executeButton()).toBeInTheDocument();
  });

  it('textes en anglais et aucun attribut style', async () => {
    get.mockImplementation(getImpl(world()));
    const user = userEvent.setup();
    const { container } = renderWithShell(<ClosingScreen eventId={EVENT_ID} />, { locale: 'en' });
    await user.click(await screen.findByRole('button', { name: 'Open step Unclaimed balances' }));
    await user.click(screen.getByRole('button', { name: 'View the preview' }));
    await screen.findByText('Bénéficiaire A');
    await user.click(screen.getByRole('button', { name: 'Execute' }));
    expect(screen.getByText(/irreversible/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm execution' })).toBeInTheDocument();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });
});

describe("après exécution, envoi en vol, clé d'idempotence", () => {
  async function toConfirm(w?: World) {
    const o = await open(w);
    await o.user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByText('Bénéficiaire A');
    await o.user.click(screen.getByRole('button', { name: 'Exécuter' }));
    await o.user.click(screen.getByRole('checkbox'));
    return o;
  }
  const confirm = () => screen.getByRole('button', { name: "Confirmer l'exécution" });
  const DONE = { event_id: EVENT_ID, step: 'BREAKAGE', status: 'DONE', transaction_ids: [] };

  it("202 : plus d'« Exécuter » ni d'aperçu pour l'étape, même en rouvrant le panneau", async () => {
    const { user } = await toConfirm();
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL, status: 'PENDING' });
    await user.click(confirm());
    await screen.findByText(/en attente d'une seconde personne/);
    expect(executeButton()).toBeNull();
    expect(screen.queryByRole('button', { name: "Voir l'aperçu" })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Fermer' }));
    await user.click(screen.getByRole('button', { name: "Ouvrir l'étape Soldes non réclamés" }));
    expect(screen.getByText(/en attente d'une seconde personne/)).toBeInTheDocument();
    expect(executeButton()).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('200 sans changement de la liste : « Exécuter » exige un nouvel aperçu 200', async () => {
    const { user } = await toConfirm();
    post.mockResolvedValueOnce(DONE); // la liste relue rend encore l'étape « À faire »
    await user.click(confirm());
    await screen.findByText('Étape exécutée : Soldes non réclamés.');
    expect(executeButton()).toBeNull();
    expect(screen.queryByText('Bénéficiaire A')).toBeNull();
    const before = previewCalls().length;
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await screen.findByText('Bénéficiaire A');
    expect(previewCalls().length).toBe(before + 1);
    expect(executeButton()).toBeInTheDocument();
  });

  it('réponse inconnue : aperçu remis à zéro', async () => {
    const { user } = await toConfirm();
    post.mockResolvedValueOnce({ event_id: EVENT_ID, step: 'PITCH_FEES', status: 'DONE' });
    await user.click(confirm());
    await screen.findByText(/Réponse inattendue/);
    expect(executeButton()).toBeNull();
  });

  it("pendant un envoi : pas de second envoi, aperçu, fermeture ni changement d'étape", async () => {
    const { user } = await toConfirm();
    let release: (v: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => (release = r)));
    await user.click(confirm());
    expect(await screen.findByRole('button', { name: 'Envoi…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: "Voir l'aperçu" })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: "Ouvrir l'étape Consignes non rendues" }),
    ).toBeDisabled();
    const before = previewCalls().length;
    await user.click(screen.getByRole('button', { name: "Voir l'aperçu" }));
    await user.click(screen.getByRole('button', { name: 'Envoi…' }));
    expect(previewCalls().length).toBe(before);
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('checkbox')).toBeInTheDocument(); // confirmation non démontée
    release(DONE);
    await screen.findByText(/Étape exécutée/);
  });

  it('refus 409 définitif : nouvelle clé au nouvel essai, saisie et message conservés', async () => {
    const { user } = await toConfirm(world({ conditions: [NOT_MET] }));
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 409,
        code: 'CLOSING_CONDITION_NOT_MET',
        detail: 'Étape précédente',
      }),
    );
    await user.click(confirm());
    expect(await screen.findByText(/Condition non remplie : Étape précédente/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
    post.mockResolvedValueOnce(DONE);
    await user.click(confirm());
    await screen.findByText(/Étape exécutée/);
    expect(post.mock.calls[1]![3].idempotencyKey).not.toBe(post.mock.calls[0]![3].idempotencyKey);
  });

  it("422 à l'exécution : message générique, pas de condition nommée (B4)", async () => {
    const { user } = await toConfirm();
    post.mockRejectedValueOnce(
      new ApiFailure({ status: 422, code: 'VALIDATION_FAILED', detail: 'Détail interne' }),
    );
    await user.click(confirm());
    await screen.findByRole('alert');
    expect(screen.queryByText(/Condition non remplie/)).toBeNull();
  });

  it.each([
    ['5xx', new ApiFailure({ status: 503, code: 'SERVICE_UNAVAILABLE' })],
    ['réseau', new ApiFailure({ status: 0, code: 'NETWORK_ERROR' })],
  ])('%s : même clé au nouvel essai', async (_n, failure) => {
    const { user } = await toConfirm();
    post.mockRejectedValueOnce(failure);
    await user.click(confirm());
    await screen.findByRole('alert');
    post.mockResolvedValueOnce(DONE);
    await user.click(confirm());
    await screen.findByText(/Étape exécutée/);
    expect(post.mock.calls[1]![3].idempotencyKey).toBe(post.mock.calls[0]![3].idempotencyKey);
  });
});
