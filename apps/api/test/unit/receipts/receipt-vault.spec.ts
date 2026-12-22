// Coffre des photos de reçus (mission RS, WP07 ; FR-109, NFR-003, ADR-352) : AES-256-GCM, octets
// `iv ‖ chiffré ‖ tag`, `kid` à part, AAD liée au prestataire et à l'achat.
import { randomBytes, randomUUID } from 'node:crypto';
import { ReceiptVault, ReceiptVaultError } from '../../../src/receipts/receipt-vault';
import { tinyPng } from '../../integration/receipts/receipt-png';

const K1 = randomBytes(32);
const K2 = randomBytes(32);
const vault = (keys: Array<[string, Buffer]> = [['k1', K1]], active = 'k1') =>
  new ReceiptVault({ receiptKeyring: new Map(keys), receiptActiveKid: active });
const ids = { operatorId: randomUUID(), otherPaymentId: randomUUID() };
const clear = tinyPng('PHOTO-SENTINELLE-COFFRE');

const failure = (fn: () => unknown): ReceiptVaultError => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ReceiptVaultError);
    return error as ReceiptVaultError;
  }
  throw new Error('aucune erreur');
};

describe('ReceiptVault', () => {
  it('aller-retour ; le chiffré fait la taille du clair + 28 octets et ne le contient pas', () => {
    const sealed = vault().sealReceipt(clear, ids);
    expect(sealed.kid).toBe('k1');
    expect(sealed.ciphertext).toHaveLength(clear.length + 28);
    expect(sealed.ciphertext.includes(Buffer.from('PHOTO-SENTINELLE'))).toBe(false);
    expect(vault().openReceipt(sealed.ciphertext, sealed.kid, ids).equals(clear)).toBe(true);
  });

  it('deux scellements du même clair donnent deux chiffrés', () => {
    const a = vault().sealReceipt(clear, ids).ciphertext;
    const b = vault().sealReceipt(clear, ids).ciphertext;
    expect(a.equals(b)).toBe(false);
    expect(a.subarray(0, 12).equals(b.subarray(0, 12))).toBe(false);
  });

  it.each([
    ['iv', 0],
    ['chiffré', 12],
    ['tag', -1],
  ])('un octet modifié (%s) : ouverture refusée', (_label, at) => {
    const { ciphertext, kid } = vault().sealReceipt(clear, ids);
    const altered = Buffer.from(ciphertext);
    altered[at < 0 ? altered.length - 1 : at]! ^= 1;
    expect(failure(() => vault().openReceipt(altered, kid, ids)).code).toBe(
      'RECEIPT_VAULT_OPEN_FAILED',
    );
  });

  it('autre prestataire, autre achat : refusés', () => {
    const { ciphertext, kid } = vault().sealReceipt(clear, ids);
    for (const other of [
      { ...ids, operatorId: randomUUID() },
      { ...ids, otherPaymentId: randomUUID() },
      { operatorId: ids.otherPaymentId, otherPaymentId: ids.operatorId },
    ])
      expect(failure(() => vault().openReceipt(ciphertext, kid, other)).code).toBe(
        'RECEIPT_VAULT_OPEN_FAILED',
      );
  });

  it('identifiants écrits en majuscules : même donnée associée', () => {
    const { ciphertext, kid } = vault().sealReceipt(clear, ids);
    const upper = {
      operatorId: ids.operatorId.toUpperCase(),
      otherPaymentId: ids.otherPaymentId.toUpperCase(),
    };
    expect(vault().openReceipt(ciphertext, kid, upper).equals(clear)).toBe(true);
  });

  it('kid inconnu ou remplacé : refusé ; rotation : l’ancienne clé ouvre encore', () => {
    const old = vault().sealReceipt(clear, ids);
    const rotated = vault(
      [
        ['k1', K1],
        ['k2', K2],
      ],
      'k2',
    );
    expect(rotated.openReceipt(old.ciphertext, old.kid, ids).equals(clear)).toBe(true);
    expect(rotated.sealReceipt(clear, ids).kid).toBe('k2');
    expect(failure(() => rotated.openReceipt(old.ciphertext, 'k2', ids)).code).toBe(
      'RECEIPT_VAULT_OPEN_FAILED',
    );
    expect(failure(() => rotated.openReceipt(old.ciphertext, 'k9', ids)).code).toBe(
      'RECEIPT_VAULT_UNKNOWN_KID',
    );
    expect(failure(() => vault().openReceipt(Buffer.alloc(27), 'k1', ids)).code).toBe(
      'RECEIPT_VAULT_OPEN_FAILED',
    );
  });

  it('anneau mal formé : clé de 31 octets, kid invalide, kid actif absent', () => {
    for (const build of [
      () => vault([['k1', randomBytes(31)]]),
      () => vault([['mauvais kid', K1]], 'mauvais kid'),
      () => vault([['k1', K1]], 'k2'),
    ])
      expect(failure(build).code).toBe('RECEIPT_VAULT_CONFIG');
  });

  it('ni l’erreur ni le coffre ne laissent voir la clé, l’enveloppe ou le clair', () => {
    const v = vault();
    const { ciphertext } = v.sealReceipt(clear, ids);
    const error = failure(() => v.openReceipt(ciphertext, 'k9', ids));
    const text = [String(error), JSON.stringify(error), String(v), JSON.stringify(v)].join(' ');
    for (const secret of [K1, ciphertext, clear])
      for (const form of ['hex', 'base64'] as const)
        expect(text).not.toContain(secret.toString(form).slice(0, 16));
    expect(error.message).toBe(error.code);
    expect(Object.keys(v)).toEqual([]);
  });
});
