jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { MyProfileScreen } from '@/features/profile/my-profile-screen';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const incomplete = {
  birth_date: null,
  sex: null,
  city: null,
  district: null,
  has_photo: false,
  complete: false,
  updated_at: null,
  phone: null,
  phone_verified: false,
};
const FUTURE = '2999-01-01';

beforeEach(() => {
  jest.clearAllMocks();
  get.mockImplementation(async (op: string) => (op === 'getMyStaffUserProfile' ? incomplete : {}));
  post.mockResolvedValue(undefined);
});

describe('Mon profil : formulaire', () => {
  it('propose trois sexes, dont « Ne souhaite pas répondre », et n’impose rien au chargement', async () => {
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    const select = (await screen.findByLabelText('Sexe')) as HTMLSelectElement;
    expect([...select.options].map((o) => o.text)).toEqual([
      'Choisir',
      'Femme',
      'Homme',
      'Ne souhaite pas répondre',
    ]);
    expect(screen.getByText('Profil incomplet')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('refuse une date de naissance dans le futur, sans appel', async () => {
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    const date = await screen.findByLabelText('Date de naissance');
    fireEvent.change(date, { target: { value: FUTURE } });
    fireEvent.change(screen.getByLabelText('Sexe'), { target: { value: 'MALE' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/ne peut pas être dans le futur/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('refuse un sexe hors liste (aucun choix), sans appel', async () => {
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    fireEvent.change(await screen.findByLabelText('Date de naissance'), {
      target: { value: '1990-05-01' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Choisissez une réponse.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('enregistre date, sexe, ville et quartier ; clé d’idempotence, aucune donnée en URL', async () => {
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    fireEvent.change(await screen.findByLabelText('Date de naissance'), {
      target: { value: '1990-05-01' },
    });
    fireEvent.change(screen.getByLabelText('Sexe'), { target: { value: 'FEMALE' } });
    await userEvent.type(screen.getByLabelText('Ville'), 'Dakar');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [op, params, body, opts] = post.mock.calls[0]!;
    expect(op).toBe('putMyStaffUserProfile');
    expect(params).toEqual({});
    expect(body).toEqual({
      birth_date: '1990-05-01',
      sex: 'FEMALE',
      city: 'Dakar',
      district: null,
    });
    expect(opts.idempotencyKey).toEqual(expect.any(String));
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument();
    for (const c of get.mock.calls) expect(JSON.stringify(c.slice(1))).not.toMatch(/1990|Dakar/);
  });

  it('une date refusée par l’API affiche un message sans reprendre la valeur', async () => {
    post.mockRejectedValueOnce(new ApiFailure({ status: 422, code: 'PROFILE_BIRTH_DATE_INVALID' }));
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    fireEvent.change(await screen.findByLabelText('Date de naissance'), {
      target: { value: '1990-05-01' },
    });
    fireEvent.change(screen.getByLabelText('Sexe'), { target: { value: 'MALE' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const alert = await screen.findByText('Date de naissance non valide.');
    expect(alert.textContent).not.toMatch(/1990/);
  });
});

describe('Mon profil : photo', () => {
  const file = (type: string, size: number) => {
    const f = new File(['x'], 'p', { type });
    Object.defineProperty(f, 'size', { value: size });
    return f;
  };
  it('refuse un GIF et une photo de plus de 2 Mio avant tout envoi', async () => {
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    const input = (await screen.findByLabelText(/Choisir une photo/)) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file('image/gif', 10)] } });
    expect(await screen.findByText(/JPEG ou PNG seulement/)).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [file('image/png', 2 * 1024 * 1024 + 1)] } });
    expect(await screen.findByText('Photo trop lourde : 2 Mio au plus.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer la photo' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('envoie un PNG valide en base64 et affiche la photo lue depuis la réponse (URL data:)', async () => {
    const PNG =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    get.mockImplementation(async (op: string) =>
      op === 'getMyStaffUserProfile'
        ? { ...incomplete, has_photo: true }
        : { media_type: 'image/png', data_base64: PNG },
    );
    const { container } = renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    const img = await screen.findByAltText('Photo de profil');
    expect(img.getAttribute('src')).toBe(`data:image/png;base64,${PNG}`);
    expect(container.querySelector('img[src^="http"]')).toBeNull();
    const bytes = Uint8Array.from(atob(PNG), (c) => c.charCodeAt(0));
    fireEvent.change(screen.getByLabelText(/Choisir une photo/), {
      target: { files: [new File([bytes], 'p.png', { type: 'image/png' })] },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la photo' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [op, , body] = post.mock.calls[0]!;
    expect(op).toBe('putMyStaffProfilePhoto');
    expect(body).toEqual({ media_type: 'image/png', data_base64: PNG });
  });
});

describe('Mon profil : numéro', () => {
  it('refuse un numéro mal formé sans appel, puis demande le code et le confirme', async () => {
    post.mockImplementation(async (op: string) =>
      op === 'requestStaffPhoneVerification'
        ? { challenge_id: '33333333-3333-4333-8333-333333333333', expires_in: 300 }
        : undefined,
    );
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    const phone = await screen.findByLabelText(/Numéro à vérifier/);
    await userEvent.type(phone, '0612');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le code' }));
    expect(await screen.findByText(/Numéro invalide/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.clear(phone);
    await userEvent.type(phone, '+221771234567');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le code' }));
    const code = await screen.findByLabelText(/Code reçu/);
    await userEvent.type(code, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le code' }));
    expect(await screen.findByText('Le code comporte 6 chiffres.')).toBeInTheDocument();
    await userEvent.clear(code);
    await userEvent.type(code, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le code' }));
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(
        'confirmStaffPhoneVerification',
        {},
        { challenge_id: '33333333-3333-4333-8333-333333333333', code: '123456' },
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
    expect(await screen.findByText('Numéro vérifié.')).toBeInTheDocument();
  });

  it.each([
    ['OTP_INVALID', 400, undefined, 'Code incorrect ou expiré.'],
    ['OTP_RATE_LIMITED', 429, 42, 'Trop de demandes. Réessayez dans 42 s.'],
    ['PHONE_UNAVAILABLE', 409, undefined, 'Ce numéro ne peut pas être utilisé.'],
  ])('%s : message propre', async (code, status, retry, text) => {
    post.mockImplementation(async (op: string) => {
      if (op === 'requestStaffPhoneVerification')
        return { challenge_id: '33333333-3333-4333-8333-333333333333', expires_in: 300 };
      throw new ApiFailure({ status, code, retryAfterSeconds: retry });
    });
    renderWithShell(<MyProfileScreen />, { roles: ['SUPERVISOR'] });
    await userEvent.type(await screen.findByLabelText(/Numéro à vérifier/), '+221771234567');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le code' }));
    await userEvent.type(await screen.findByLabelText(/Code reçu/), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le code' }));
    const alert = await screen.findByText(text);
    expect(alert.textContent).not.toMatch(/\+221/);
  });
});
