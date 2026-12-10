jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SearchScreen } from '@/features/search/search-screen';
import { navigationSpies } from '../support/navigation';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const WALLET = '33333333-3333-4333-8333-333333333333';
const KYC_ID = '66666666-6666-4666-8666-666666666666';
const APPROVAL_ID = '77777777-7777-4777-8777-777777777777';
const LAST4 = 'AB12';
const SEND = "Enregistrer l'identification";
const REVOKE = "Révoquer l'identification";

const wallet = {
  wallet_id: WALLET,
  status: 'ACTIVE',
  event_id: '55555555-5555-4555-8555-555555555555',
  currency: 'XOF',
  paid_balance: 0,
  promo_balance: 0,
  deposit: 0,
  media: [],
  customer_ref: null,
};
const created = {
  kyc_verification_id: KYC_ID,
  customer_id: '88888888-8888-4888-8888-888888888888',
  method: 'DESK',
  id_type: 'PASSPORT',
  id_country: 'SN',
  id_last4: LAST4,
  id_expires_on: '2099-12-31',
  status: 'VERIFIED',
};

const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
  jest.spyOn(console, m).mockImplementation(() => undefined),
);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  navigationSpies.search = `tab=wallet&walletId=${WALLET}`;
  navigationSpies.pathname = '/fr/search';
  get.mockResolvedValue(wallet);
});
afterAll(() => consoleSpies.forEach((s) => s.mockRestore()));

/** Choisit une option d'une liste de choix (Combobox) : ouvre la liste puis clique l'option. */
async function pick(name: string | RegExp, option: string | RegExp): Promise<void> {
  const box = screen.getByRole('combobox', { name });
  await userEvent.click(box);
  // La liste n'affiche que les 100 premiers résultats : on filtre en tapant le nom.
  if (!box.hasAttribute('readonly'))
    await userEvent.type(box, option instanceof RegExp ? option.source : option);
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

async function openForm() {
  const r = renderWithShell(<SearchScreen />);
  await userEvent.click(await screen.findByRole('button', { name: 'Identifier' }));
  return r;
}

async function fill(over: { country?: string; last4?: string; date?: string } = {}) {
  await pick('Type de pièce', 'Passeport');
  await pick(/Pays de délivrance/, over.country ?? /Sénégal/);
  const last4 = over.last4 ?? 'ab12';
  if (last4) await userEvent.type(screen.getByLabelText(/4 derniers caractères/), last4);
  await userEvent.type(screen.getByLabelText(/Date d'expiration/), over.date ?? '2099-12-31');
}

function noPersonalData(extra: unknown[] = []) {
  const all = JSON.stringify([
    consoleSpies.map((s) => s.mock.calls),
    { ...localStorage },
    { ...sessionStorage },
    window.location.href,
    extra,
  ]);
  expect(all).not.toContain(LAST4);
}

describe('identification', () => {
  it('envoie le corps exact avec wallet_id seul et normalise la saisie', async () => {
    post.mockResolvedValue(created);
    const { queryClient } = await openForm();
    await fill();
    expect(screen.getByRole('combobox', { name: /Pays de délivrance/ })).toHaveValue('Sénégal');
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(await screen.findByText('Identification enregistrée')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      'createKycVerification',
      {},
      {
        wallet_id: WALLET,
        id_type: 'PASSPORT',
        id_country: 'SN',
        id_last4: LAST4,
        id_expires_on: '2099-12-31',
      },
      { idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    );
    expect(post.mock.calls[0][2]).not.toHaveProperty('customer_id');
    expect(screen.getByText(/Statut : Vérifiée/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(LAST4);
    noPersonalData([
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.queryKey),
    ]);
    // Formulaire rouvert : champs vides.
    await userEvent.click(screen.getByRole('button', { name: 'Identifier' }));
    expect(screen.getByLabelText(/4 derniers caractères/)).toHaveValue('');
    expect(screen.getByRole('combobox', { name: /Pays de délivrance/ })).toHaveValue('');
  });

  it('limite id_last4 à 4 caractères majuscules et bloque les champs vides', async () => {
    await openForm();
    await userEvent.type(screen.getByLabelText(/4 derniers caractères/), 'ab123');
    expect(screen.getByLabelText(/4 derniers caractères/)).toHaveValue('AB12');
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Choisissez un type de pièce.')).toBeInTheDocument();
  });

  it('bloque un id_last4 vide quand le reste est valide', async () => {
    await openForm();
    await fill({ last4: '' });
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/1 à 4 caractères/)).toBeInTheDocument();
  });

  it('refuse une date impossible', async () => {
    await openForm();
    await fill({ date: '2099-02-31' });
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/Date invalide/)).toBeInTheDocument();
  });

  it('avertit d une pièce expirée sans bloquer', async () => {
    post.mockResolvedValue({ ...created, id_expires_on: '2001-01-01' });
    await openForm();
    await fill({ date: '2001-01-01' });
    expect(screen.getByText(/déjà expirée/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    await screen.findByText('Identification enregistrée');
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('même clé d idempotence au second envoi après échec', async () => {
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }))
      .mockResolvedValueOnce(created);
    await openForm();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    await screen.findByText('Identification enregistrée');
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(post.mock.calls[1][2]).toEqual(post.mock.calls[0][2]);
  });

  it('ACCOUNT_REQUIRED et FORBIDDEN : messages distincts, aucune donnée de pièce ailleurs', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 422, code: 'ACCOUNT_REQUIRED' }));
    await openForm();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(await screen.findByText(/doit avoir un compte/)).toBeInTheDocument();
    noPersonalData();
    post.mockRejectedValueOnce(new ApiFailure({ status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(await screen.findByText(/dont vous êtes titulaire/)).toBeInTheDocument();
    expect(screen.queryByText(/doit avoir un compte/)).not.toBeInTheDocument();
    noPersonalData();
  });

  it('erreur de champ de l API sous le champ concerné', async () => {
    post.mockRejectedValueOnce(
      new ApiFailure({
        status: 422,
        code: 'VALIDATION_FAILED',
        fieldErrors: [{ pointer: '/id_expires_on', message: 'Date refusée' }],
      }),
    );
    await openForm();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(await screen.findByText('Date refusée')).toBeInTheDocument();
    expect(screen.queryByText(/Certaines informations/)).not.toBeInTheDocument();
  });

  it('REAUTH_REQUIRED : invite de réauthentification et reprise avec la même clé', async () => {
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    post
      .mockRejectedValueOnce(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }))
      .mockResolvedValueOnce(created);
    await openForm();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    expect(await screen.findByRole('button', { name: 'Se réauthentifier' })).toBeInTheDocument();
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: window.location.origin,
        data: { type: 'bo-reauth-done' },
      }),
    );
    await screen.findByText('Identification enregistrée');
    expect(post.mock.calls[1][3].idempotencyKey).toBe(post.mock.calls[0][3].idempotencyKey);
    expect(post.mock.calls[1][2].id_last4).toBe(LAST4);
    open.mockRestore();
  });

  it('messages en anglais', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 422, code: 'ACCOUNT_REQUIRED' }));
    renderWithShell(<SearchScreen />, { locale: 'en' });
    await userEvent.click(await screen.findByRole('button', { name: 'Identify' }));
    await pick('Document type', 'Passport');
    await pick(/Issuing country/, /Senegal/);
    await userEvent.type(screen.getByLabelText(/Last 4 characters/), LAST4);
    await userEvent.type(screen.getByLabelText(/Expiry date/), '2099-12-31');
    await userEvent.click(screen.getByRole('button', { name: 'Save identification' }));
    expect(await screen.findByText(/must have an account/)).toBeInTheDocument();
  });

  it('actions absentes sans droit', async () => {
    renderWithShell(<SearchScreen />, { roles: ['SUPERVISOR'] });
    await screen.findByText('Statut');
    expect(screen.queryByRole('button', { name: 'Identifier' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REVOKE })).toBeNull();
  });

  it('CASHIER identifie sans révoquer ; OPERATOR_ADMIN révoque sans identifier', async () => {
    const a = renderWithShell(<SearchScreen />, { roles: ['CASHIER'] });
    await screen.findByRole('button', { name: 'Identifier' });
    expect(screen.queryByRole('button', { name: REVOKE })).toBeNull();
    a.unmount();
    renderWithShell(<SearchScreen />, { roles: ['OPERATOR_ADMIN'] });
    await screen.findByRole('button', { name: REVOKE });
    expect(screen.queryByRole('button', { name: 'Identifier' })).not.toBeInTheDocument();
  });
});

describe('révocation', () => {
  async function startRevoke() {
    post.mockResolvedValueOnce(created);
    await openForm();
    await fill();
    await userEvent.click(screen.getByRole('button', { name: SEND }));
    await screen.findByText('Identification enregistrée');
    await userEvent.click(screen.getByRole('button', { name: REVOKE }));
    return screen.getByRole('dialog');
  }

  it('202 : lien vers la demande, jamais « révoquée »', async () => {
    const dlg = await startRevoke();
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL_ID, action: 'KYC_REVOCATION' });
    await userEvent.type(within(dlg).getByLabelText(/Motif/), 'Pièce falsifiée constatée');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Demander la révocation' }));
    const link = await screen.findByRole('link', { name: 'Ouvrir la demande' });
    expect(link).toHaveAttribute('href', `/fr/approvals/${APPROVAL_ID}`);
    expect(post).toHaveBeenLastCalledWith(
      'revokeKycVerification',
      { kyc_verification_id: KYC_ID },
      { reason: 'Pièce falsifiée constatée' },
      { idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/) },
    );
    expect(screen.getByText('Demande créée')).toBeInTheDocument();
    expect(screen.queryByText(/révoquée/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Identifiant de l'identification")).toHaveValue('');
    noPersonalData();
  });

  it('motif de 9 caractères bloqué, 10 accepté', async () => {
    const dlg = await startRevoke();
    await userEvent.type(within(dlg).getByLabelText(/Motif/), '123456789');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Demander la révocation' }));
    expect(await within(dlg).findByText(/au moins 10 caractères/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1); // l'identification seulement
    await userEvent.type(within(dlg).getByLabelText(/Motif/), '0');
    post.mockResolvedValueOnce({ approval_request_id: APPROVAL_ID });
    await userEvent.click(within(dlg).getByRole('button', { name: 'Demander la révocation' }));
    await screen.findByText('Demande créée');
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('identifiant saisi : UUID validé, sinon aucun appel', async () => {
    renderWithShell(<SearchScreen />);
    const field = await screen.findByLabelText("Identifiant de l'identification");
    await userEvent.type(field, 'pas-un-uuid');
    await userEvent.click(screen.getByRole('button', { name: REVOKE }));
    expect(screen.getByText(/UUID est attendu/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, KYC_ID);
    await userEvent.click(screen.getByRole('button', { name: REVOKE }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('409 : erreur affichée et aucune demande créée', async () => {
    const dlg = await startRevoke();
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await userEvent.type(within(dlg).getByLabelText(/Motif/), 'Motif suffisamment long');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Demander la révocation' }));
    await waitFor(() => expect(within(dlg).getByRole('alert')).toBeInTheDocument());
    expect(screen.queryByText('Demande créée')).not.toBeInTheDocument();
  });
});

describe('apparence (CSP)', () => {
  it('portefeuille, panneau et formulaire d’identification : aucun attribut style', async () => {
    const r = await openForm();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.body.querySelector('[style]')).toBeNull();
    r.unmount();
  });
});
