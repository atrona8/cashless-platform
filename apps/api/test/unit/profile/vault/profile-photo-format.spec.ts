// Contrôle de format de la photo du profil (mission K, WP05, interfaces.md §3.1).
import {
  ProfilePhotoRejectedError,
  checkProfilePhoto,
} from '../../../../src/profile/vault/profile-photo-format';

const MAX = 2_097_152;
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Image factice de `size` octets commençant par `magic` (jamais une vraie photo). */
const padded = (magic: Buffer, size: number): Buffer =>
  Buffer.concat([magic, Buffer.alloc(size - magic.length, 0x41)]);

const rejected = (value: string): ProfilePhotoRejectedError => {
  try {
    checkProfilePhoto(value);
  } catch (error) {
    expect(error).toBeInstanceOf(ProfilePhotoRejectedError);
    return error as ProfilePhotoRejectedError;
  }
  throw new Error('refus attendu');
};

describe('checkProfilePhoto', () => {
  it('accepte un JPEG minimal et rend ses octets', () => {
    const jpeg = Buffer.concat([JPEG_MAGIC, Buffer.from([0xe0, 0x00, 0x10])]);
    const out = checkProfilePhoto(jpeg.toString('base64'));
    expect(out.mediaType).toBe('image/jpeg');
    expect(out.bytes.equals(jpeg)).toBe(true);
  });

  it('accepte un PNG 1x1 minimal', () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==',
      'base64',
    );
    const out = checkProfilePhoto(png.toString('base64'));
    expect(out.mediaType).toBe('image/png');
    expect(out.bytes.equals(png)).toBe(true);
  });

  it('accepte exactement 2 097 152 octets et refuse 2 097 153', () => {
    expect(checkProfilePhoto(padded(JPEG_MAGIC, MAX).toString('base64')).bytes.length).toBe(MAX);
    rejected(padded(JPEG_MAGIC, MAX + 1).toString('base64'));
    rejected(padded(PNG_MAGIC, MAX + 1).toString('base64'));
  });

  it('refuse sur la longueur base64, avant tout décodage', () => {
    const spy = jest.spyOn(Buffer, 'from');
    try {
      rejected('A'.repeat(Math.ceil((MAX / 3) * 4) + 8));
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it.each([
    ['vide', ''],
    ['base64 invalide', '@@@@'],
    ['base64 avec espaces', '/9j/ 4AAQ'],
    ['base64 non canonique', '/9j/4B=='],
    ['base64 url-safe', '_9j_4A'],
  ])('refuse : %s', (_name, value) => {
    rejected(value);
  });

  it.each([
    ['GIF', Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1')],
    ['WebP', Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ', 'latin1')],
    ['PDF', Buffer.from('%PDF-1.4\n', 'latin1')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>', 'utf8')],
    ['HTML déguisé', Buffer.from('<html><script>1</script></html>', 'utf8')],
    ['PNG tronqué', PNG_MAGIC.subarray(0, 7)],
    ['JPEG tronqué', JPEG_MAGIC.subarray(0, 2)],
  ])('refuse : %s', (_name, bytes) => {
    rejected(bytes.toString('base64'));
  });

  it('le message est fixe et ne cite ni octet ni taille', () => {
    const a = rejected(padded(JPEG_MAGIC, MAX + 1).toString('base64'));
    const b = rejected('@@@@');
    expect(a.message).toBe(b.message);
    expect(a.message).not.toMatch(/\d/);
    expect(String(a)).toBe('ProfilePhotoRejectedError: ' + a.message);
  });
});
