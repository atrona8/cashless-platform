jest.mock('next/navigation', () => jest.requireActual('../support/navigation').navigationMock());
jest.mock('@/lib/api/bff-client', () => {
  const actual = jest.requireActual('@/lib/api/bff-client');
  return { ...actual, bffGet: jest.fn(), bffPost: jest.fn() };
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { SupervisorActions } from '@/features/devices/supervisor-actions';
import { renderWithShell } from '../support/render';

const get = bffGet as jest.Mock;
const post = bffPost as jest.Mock;
const ID = '00000000-0000-4000-8000-000000000001';
const REASON = 'Terminal réinitialisé en usine après chute';
const created = { approval_request_id: '66666666-6666-4666-8666-666666666666' };
const SUP = { roles: ['SUPERVISOR'] } as const;

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({});
  let n = 0;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
});

const fileOf = (content: string, name = 'journal.json') =>
  new File([content], name, { type: 'application/json' });
const submit = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getAllByRole('button', { name }).at(-1)!);

describe('levée d’un numéro manquant', () => {
  it('envoie numéro et motif, annonce une demande en attente', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="ACTIVE" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Lever le numéro' }));
    await user.type(screen.getByLabelText('Numéro manquant à lever'), '86');
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    post.mockResolvedValue(created);
    await submit(user, 'Envoyer la demande');
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'waiveSeqGap',
      { device_id: ID, seq: '86' },
      { reason: REASON },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText(/Demande créée, en attente d'une autre personne/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Demandes à approuver' })).toHaveAttribute(
      'href',
      `/fr/approvals/${created.approval_request_id}`,
    );
  });

  it('bloque un motif de 9 caractères et un numéro invalide sans appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="ACTIVE" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Lever le numéro' }));
    await user.type(screen.getByLabelText('Motif (obligatoire)'), '123456789');
    await submit(user, 'Envoyer la demande');
    expect(await screen.findByText(/Numéro invalide/)).toBeVisible();
    await user.type(screen.getByLabelText('Numéro manquant à lever'), '86');
    await submit(user, 'Envoyer la demande');
    expect(
      await screen.findByText('Le motif doit comporter au moins 10 caractères.'),
    ).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    ['SEQ_GAP_NOT_FOUND', "Ce numéro n'est pas un trou de séquence connu de ce terminal."],
    [
      'BATCH_IN_PROGRESS',
      'Un lot de ce terminal est encore en cours de traitement : réessayez plus tard.',
    ],
  ])('affiche le refus 409 %s', async (code, message) => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="ACTIVE" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Lever le numéro' }));
    await user.type(screen.getByLabelText('Numéro manquant à lever'), '86');
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    post.mockRejectedValue(new ApiFailure({ status: 409, code }));
    await submit(user, 'Envoyer la demande');
    expect(await screen.findByText(message)).toBeVisible();
  });

  it('absent sans le droit', () => {
    renderWithShell(<SupervisorActions deviceId={ID} status="ACTIVE" />, {
      roles: ['OPERATOR_ADMIN'],
    });
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('import du journal', () => {
  it('proposé seulement pour un terminal révoqué', () => {
    renderWithShell(<SupervisorActions deviceId={ID} status="SUSPENDED" />, SUP);
    expect(screen.queryByRole('button', { name: 'Importer le journal' })).toBeNull();
  });

  it('envoie les lots tels que lus, avec le motif', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="REVOKED" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Importer le journal' }));
    const batches = [{ header: { batch_id: 'b1', sig: 'AA==' }, operations: [{ seq: 5 }] }];
    await user.upload(
      screen.getByLabelText('Fichier du journal (JSON)'),
      fileOf(JSON.stringify(batches)),
    );
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    post.mockResolvedValue(created);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    await submit(user, 'Envoyer la demande');
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      'importDeviceJournal',
      { device_id: ID },
      { batches, reason: REASON },
      { idempotencyKey: expect.any(String) },
    );
    expect(await screen.findByText(/Demande créée/)).toBeVisible();
  });

  it('refuse un fichier qui n’est pas du JSON ou pas une liste, sans appel', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="REVOKED" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Importer le journal' }));
    const input = screen.getByLabelText('Fichier du journal (JSON)');
    fireEvent.change(input, { target: { files: [fileOf('pas du json')] } });
    expect(await screen.findByText("Ce fichier n'est pas un JSON valide.")).toBeVisible();
    fireEvent.change(input, { target: { files: [fileOf('{"a":1}')] } });
    expect(await screen.findByText(/liste des lots exportés/)).toBeVisible();
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await submit(user, 'Envoyer la demande');
    expect(post).not.toHaveBeenCalled();
  });

  it('plafond de l’opération (256 Kio) : message clair, aucun envoi, plafond non relevé', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="REVOKED" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Importer le journal' }));
    const big = [{ pad: 'x'.repeat(256 * 1024) }];
    fireEvent.change(screen.getByLabelText('Fichier du journal (JSON)'), {
      target: { files: [fileOf(JSON.stringify(big))] },
    });
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await new Promise((r) => setTimeout(r, 50));
    await submit(user, 'Envoyer la demande');
    expect(await screen.findByText(/dépasse la taille acceptée \(256 Kio/)).toBeVisible();
    expect(post).not.toHaveBeenCalled();
  });

  it('affiche le refus 400 (signature, chaîne) et le 409', async () => {
    const user = userEvent.setup();
    renderWithShell(<SupervisorActions deviceId={ID} status="REVOKED" />, SUP);
    await user.click(screen.getByRole('button', { name: 'Importer le journal' }));
    fireEvent.change(screen.getByLabelText('Fichier du journal (JSON)'), {
      target: { files: [fileOf('[{"a":1}]')] },
    });
    await user.type(screen.getByLabelText('Motif (obligatoire)'), REASON);
    await new Promise((r) => setTimeout(r, 50));
    post.mockRejectedValueOnce(new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' }));
    await submit(user, 'Envoyer la demande');
    expect(await screen.findByText(/signature ou chaîne de hachage invalide/)).toBeVisible();
    post.mockRejectedValueOnce(new ApiFailure({ status: 409, code: 'CONFLICT_STATE' }));
    await submit(user, 'Envoyer la demande');
    expect(await screen.findByText(/Import impossible/)).toBeVisible();
  });
});
