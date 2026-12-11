// Faux coffre en mémoire, hors production seulement. Aucune lecture d'environnement ni de fichier.
import { createHmac } from 'node:crypto';
import {
  PspSecretError,
  type PspSecretDocument,
  type PspSecretBinding,
  type PspSecretStore,
  type PspSecrets,
} from '../psp-secret-store.port';
import { Secret } from '../secret';

const REF_PATTERN =
  /^psp\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\/([A-Za-z0-9._-]+)$/;

function parseRef(secretRef: string): { holder: string; name: string } {
  const match = REF_PATTERN.exec(secretRef);
  // Un nom qui commence par un point (`.`, `..`, `.x`) est refusé : aucun chemin hors du titulaire.
  const holder = match?.[1];
  const name = match?.[2];
  if (holder === undefined || name === undefined || name.startsWith('.'))
    throw new PspSecretError('REF_INVALID');
  return { holder: holder.toLowerCase(), name };
}

/**
 * Secret de test PUBLIC (sa valeur est dans le dépôt) : il ne sert qu'à dériver les secrets des références de démo
 * `psp/<titulaire>/demo-<moyen>`, jamais ailleurs (OP-N121, ADR-181). Hors production seulement : ce faux coffre est
 * refusé au démarrage en production (`assertNoFakeInProduction`).
 */
export const DEMO_PSP_PUBLIC_SECRET = 'cashless-demo-psp-public-test-secret-not-a-secret';
const DEMO_NAME = /^demo-(wave|om|card)$/;

function demoSecrets(holder: string, name: string): PspSecrets {
  const derive = (label: string): Secret =>
    Secret.of(
      createHmac('sha256', DEMO_PSP_PUBLIC_SECRET)
        .update(`${label}/${holder}/${name}`)
        .digest('hex'),
    );
  return {
    credentials: { provider: 'FAKE', key: derive('adapter') },
    notification: { current: derive('notification'), previous: null, previousValidUntil: null },
  };
}

const asSecret = (value: string | Secret): Secret =>
  typeof value === 'string' ? Secret.of(value) : value;

export class FakePspSecretStore implements PspSecretStore {
  readonly isFake = true;
  private readonly entries = new Map<string, PspSecrets>();

  put(
    secretRef: string,
    value: {
      key?: string | Secret;
      /** Ancien nom de `key`, gardé pour les tests hors de la carte du lot. */
      adapter?: string | Secret;
      current: string | Secret;
      previous?: string | Secret;
      previousValidUntil?: Date;
    },
  ): void {
    const { holder, name } = parseRef(secretRef);
    // Un précédent sans échéance vaudrait sans limite (A23).
    if (value.previous !== undefined && value.previousValidUntil === undefined)
      throw new Error('secret précédent sans échéance refusé');
    this.entries.set(`${holder}/${name}`, {
      credentials: {
        provider: 'FAKE',
        key:
          (value.key ?? value.adapter) === undefined
            ? null
            : asSecret((value.key ?? value.adapter)!),
      },
      notification: {
        current: asSecret(value.current),
        previous: value.previous === undefined ? null : asSecret(value.previous),
        previousValidUntil: value.previousValidUntil ?? null,
      },
    });
  }

  get(binding: PspSecretBinding): Promise<PspSecrets> {
    try {
      const { holder, name } = parseRef(binding.secretRef);
      if (holder !== binding.holderPartyId.toLowerCase())
        throw new PspSecretError('HOLDER_MISMATCH');
      const found = this.entries.get(`${holder}/${name}`);
      if (found === undefined) {
        // Références de démo seulement ; toute autre référence reste introuvable.
        if (DEMO_NAME.test(name)) return Promise.resolve(demoSecrets(holder, name));
        throw new PspSecretError('NOT_FOUND');
      }
      return Promise.resolve({
        credentials: { ...found.credentials },
        notification: { ...found.notification },
      });
    } catch (error) {
      return Promise.reject(error);
    }
  }

  /** Dépôt (ADR-348), hors production : rangé comme `put` (identifiants FAKE), jamais d'écrasement. */
  store(
    binding: Omit<PspSecretBinding, 'configurationId'>,
    document: PspSecretDocument,
  ): Promise<void> {
    try {
      const { holder, name } = parseRef(binding.secretRef);
      if (holder !== binding.holderPartyId.toLowerCase())
        throw new PspSecretError('HOLDER_MISMATCH');
      if (this.entries.has(`${holder}/${name}`)) throw new PspSecretError('EXISTS');
      const key = Object.values(document.credentials)[0];
      this.put(binding.secretRef, {
        ...(key === undefined ? {} : { key }),
        current: document.notification,
      });
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }
}
