// Configuration et refus du stockage des photos (mission RS, WP07 ; ADR-417, règle 2) : factice,
// service non essayé, compartiment absent ou partagé avec les scellements : démarrage refusé en
// production. Public : écrire et lire. Maintenance : supprimer seulement, sans clé.
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { APP_CONFIG, photoStoreSettings } from '../../../src/config/config';
import { EXTERNAL_SERVICES } from '../../../src/external-services/services';
import {
  assertNoFakeInProduction,
  FakeInProductionError,
  UntriedInProductionError,
} from '../../../src/kms/production-guard';
import { LocalPhotoStore } from '../../../src/receipts/local-photo-store';
import {
  createPhotoAccess,
  createPhotoEraser,
  createPhotoStore,
} from '../../../src/receipts/photo-store.module';
import { assertProcessIsSafe } from '../../../src/processes/bootstrap';
import { PHOTO_ACCESS, PHOTO_ERASER } from '../../../src/security/port-tokens';

const REAL = { PHOTO_STORE_BUCKET: 'photos', SEAL_COPY_BUCKET: 'scellements' };
const production = (env: Record<string, string> = {}) =>
  photoStoreSettings({ NODE_ENV: 'production', AWS_REGION: 'eu-west-3', ...env });
const LISTED = ['photo-store'] as const;

describe('photoStoreSettings', () => {
  it('hors production : faux par défaut, dossier absolu', () => {
    const settings = photoStoreSettings({ NODE_ENV: 'test' });
    expect(settings.mode).toBe('fake');
    expect(isAbsolute(settings.dir)).toBe(true);
    expect(photoStoreSettings({ NODE_ENV: 'test', PHOTO_STORE_DIR: '/var/x' }).dir).toBe('/var/x');
  });

  it('valeurs refusées', () => {
    const env = { NODE_ENV: 'test' };
    expect(() => photoStoreSettings({ ...env, PHOTO_STORE: 's3' })).toThrow(/PHOTO_STORE :/);
    expect(() => photoStoreSettings({ ...env, PHOTO_STORE_DIR: 'relatif' })).toThrow(
      /PHOTO_STORE_DIR/,
    );
  });

  it('production : absent = real ; « fake » posé refusé', () => {
    expect(production().mode).toBe('real');
    expect(() => production({ PHOTO_STORE: 'fake' })).toThrow(/« fake » refusé en production/);
  });
});

describe('fabriques : refus en production', () => {
  /** Ce que voit la garde de démarrage d'un processus qui porte ce seul fournisseur. */
  const startup = (token: symbol, provider: object) => () =>
    assertProcessIsSafe({
      get: (asked: symbol) => {
        if (asked === APP_CONFIG) return { production: true };
        if (asked === token) return provider;
        throw new Error('absent de ce processus');
      },
    } as never);

  it('« photo-store » non essayé : démarrage refusé, et aucun appel possible', async () => {
    expect(EXTERNAL_SERVICES).toContain('photo-store');
    for (const env of [REAL, {}]) {
      const access = createPhotoAccess(production(env));
      const eraser = createPhotoEraser(production(env));
      for (const [token, port] of [
        [PHOTO_ACCESS, access],
        [PHOTO_ERASER, eraser],
      ] as const) {
        expect(startup(token, port)).toThrow(UntriedInProductionError);
        expect(startup(token, port)).toThrow(/photo-store n'a pas été essayé/);
      }
      const objectKey = `receipts/${randomUUID()}`;
      await expect(access.put(objectKey, Buffer.from('x'))).rejects.toThrow(/NotTried/);
      await expect(access.get(objectKey)).rejects.toThrow(/NotTried/);
      await expect(eraser.delete(objectKey)).rejects.toThrow(/NotTried/);
    }
  });

  it('factice construit à la main en configuration de production : refusé, même listé', () => {
    const settings = { ...production(REAL), mode: 'fake' as const };
    expect(() => createPhotoStore(settings, LISTED)).toThrow(FakeInProductionError);
    expect(() =>
      assertNoFakeInProduction(true, { x: new LocalPhotoStore('/tmp/x') }, LISTED),
    ).toThrow(FakeInProductionError);
  });

  it('service listé : sans compartiment, ou compartiment des scellements : refusé', () => {
    expect(() => createPhotoStore(production(), LISTED)).toThrow(/compartiment non configuré/);
    expect(() =>
      createPhotoStore(production({ ...REAL, PHOTO_STORE_BUCKET: 'scellements' }), LISTED),
    ).toThrow(/compartiment des scellements/);
    expect(createPhotoStore(production(REAL), LISTED).isFake).toBe(false);
  });

  it('compartiment des scellements refusé hors production aussi', () => {
    const settings = photoStoreSettings({
      NODE_ENV: 'test',
      AWS_REGION: 'eu-west-3',
      PHOTO_STORE: 'real',
      PHOTO_STORE_BUCKET: 'b',
      SEAL_COPY_BUCKET: 'b',
    });
    expect(() => createPhotoStore(settings)).toThrow(/compartiment des scellements/);
  });

  it('public : écrire et lire seulement ; maintenance : supprimer seulement', async () => {
    const settings = photoStoreSettings({
      NODE_ENV: 'test',
      PHOTO_STORE_DIR: join('/tmp', `photos-${randomUUID()}`),
    });
    const access = createPhotoAccess(settings);
    const eraser = createPhotoEraser(settings);
    const methods = (o: object) =>
      Object.entries(o)
        .filter(([, v]) => typeof v === 'function')
        .map(([k]) => k)
        .sort();
    expect(methods(access)).toEqual(['get', 'put']);
    expect(methods(eraser)).toEqual(['delete']);
    expect(Object.getPrototypeOf(access)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(eraser)).toBe(Object.prototype);
    for (const port of [access, eraser]) expect(port.isFake).toBe(true);
    const objectKey = `receipts/${randomUUID()}`;
    await access.put(objectKey, Buffer.from('x'));
    await eraser.delete(objectKey);
    await expect(access.get(objectKey)).resolves.toBeNull();
  });
});

describe('portée des modules', () => {
  const SRC = join(__dirname, '../../../src');
  /** Fichiers atteints depuis `entry` par les imports relatifs. */
  function reachable(entry: string): string[] {
    const seen = new Set<string>();
    const queue = [join(SRC, entry)];
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      let text: string;
      try {
        text = readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      seen.add(file);
      for (const [, source] of text.matchAll(/from\s+'(\.[^']*)'/g)) {
        const base = resolve(dirname(file), source!);
        queue.push(`${base}.ts`, join(base, 'index.ts'));
      }
    }
    return [...seen].map((f) => relative(SRC, f));
  }

  const importersOf = (name: string): string[] =>
    readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .filter((f) =>
        new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from`).test(
          readFileSync(join(SRC, f), 'utf8'),
        ),
      );

  it('la maintenance atteint l’effaceur, jamais le coffre ni le module d’écriture et lecture', () => {
    const files = reachable('processes/maintenance.module.ts');
    expect(files).toContain(join('receipts', 'photo-store.module.ts'));
    expect(files).not.toContain(join('receipts', 'receipt-vault.ts'));
    expect(importersOf('PhotoStoreModule')).toEqual(['app.module.ts']);
  });

  it('le droit de supprimer n’est importé que par le travailleur d’effacement', () => {
    expect(importersOf('PhotoEraserModule')).toEqual([join('receipts', 'receipt-purge.worker.ts')]);
    expect(reachable('app.module.ts')).not.toContain(join('receipts', 'receipt-purge.worker.ts'));
  });
});
