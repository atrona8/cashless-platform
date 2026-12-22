// Contrôle d'une photo de reçu (mission RS, WP07 ; FR-109, ADR-352) : base64 stricte, JPEG ou PNG
// reconnus à leurs octets magiques, 2 097 152 octets décodés au plus.
import { createHash } from 'node:crypto';
import {
  checkReceipt,
  RECEIPT_MAX_BYTES,
  ReceiptRejectedError,
} from '../../../src/receipts/receipt-format';
import { tinyPng } from '../../integration/receipts/receipt-png';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const b64 = (bytes: Buffer) => bytes.toString('base64');
const jpegOf = (size: number) => Buffer.concat([JPEG, Buffer.alloc(size - JPEG.length, 1)]);

const rejected = (input: string): ReceiptRejectedError => {
  try {
    checkReceipt(input);
  } catch (error) {
    expect(error).toBeInstanceOf(ReceiptRejectedError);
    return error as ReceiptRejectedError;
  }
  throw new Error('accepté');
};

describe('checkReceipt', () => {
  it('JPEG : octets, type et empreinte du clair', () => {
    const result = checkReceipt(b64(JPEG));
    expect(result.bytes.equals(JPEG)).toBe(true);
    expect(result.mediaType).toBe('image/jpeg');
    expect(result.sha256).toBe(createHash('sha256').update(JPEG).digest('hex'));
  });

  it('PNG 1×1', () => {
    const png = tinyPng();
    expect(checkReceipt(b64(png)).mediaType).toBe('image/png');
  });

  it('les octets font foi : un PNG « annoncé » JPEG par ailleurs reste un PNG', () => {
    expect(checkReceipt(b64(tinyPng())).mediaType).toBe('image/png');
  });

  it('octets magiques suivis de bruit : accepté (seul le format annoncé est contrôlé)', () => {
    expect(checkReceipt(b64(Buffer.concat([PNG_MAGIC, Buffer.alloc(9, 7)]))).mediaType).toBe(
      'image/png',
    );
  });

  it('2 097 152 octets accepté, 2 097 153 refusé', () => {
    expect(RECEIPT_MAX_BYTES).toBe(2_097_152);
    expect(checkReceipt(b64(jpegOf(2_097_152))).bytes).toHaveLength(2_097_152);
    // Même longueur en base64 que la borne : seul le contrôle des octets décodés le refuse.
    rejected(b64(jpegOf(2_097_153)));
    rejected(b64(jpegOf(3_000_000)));
  });

  it.each([
    ['vide', ''],
    ['espaces', ` ${b64(JPEG)}`],
    ['retour à la ligne', `${b64(JPEG).slice(0, 4)}\n${b64(JPEG).slice(4)}`],
    ['caractère hors alphabet', `${b64(JPEG)}!`],
    ['base64url', Buffer.from([0xff, 0xd8, 0xff, 0xfb, 0xff]).toString('base64url')],
    ['préfixe data:', `data:image/jpeg;base64,${b64(JPEG)}`],
    ['GIF', b64(Buffer.from('GIF89a-contenu'))],
    ['WebP', b64(Buffer.from('RIFF\0\0\0\0WEBPVP8 '))],
    ['PDF', b64(Buffer.from('%PDF-1.7 contenu'))],
    ['SVG', b64(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))],
    ['HTML nommé .png', b64(Buffer.from('<!doctype html><script>x</script>'))],
    ['magique tronqué', b64(JPEG.subarray(0, 2))],
    ['PNG à un octet magique faux', b64(Buffer.concat([PNG_MAGIC.subarray(0, 7), JPEG]))],
  ])('refusé : %s', (_label, input) => {
    rejected(input);
  });

  it('refus d’un non-texte', () => {
    rejected(undefined as unknown as string);
    rejected(42 as unknown as string);
  });

  it('le message de refus ne cite ni le début de la photo ni sa longueur', () => {
    const input = b64(Buffer.from('GIF89a-SECRET-1234567'));
    const error = rejected(input);
    const text = `${error.message} ${error.stack?.split('\n')[0]} ${JSON.stringify(error)}`;
    expect(text).not.toContain(input.slice(0, 8));
    expect(text).not.toContain('SECRET');
    expect(text).not.toContain(String(input.length));
    expect(error.message).toBe('RECEIPT_REJECTED');
  });
});
