// Coffre « fichier » des secrets PSP, DÉVELOPPEMENT ET DÉMONSTRATION SEULEMENT (mission 14n) : permet de poser des
// clés de test (Stripe `sk_test_…`) sur un poste sans AWS. Un fichier JSON par référence `psp/<détenteur>/<nom>`,
// rangé sous `<dossier>/<détenteur>/<nom>.json`, de la forme du coffre AWS (`docs/SERVICES-EXTERNES.md` § 2.4).
// Une référence sans fichier retombe sur le faux coffre (références `demo-*` des fournisseurs simulés).
// `isFake = true` : la garde de production refuse ce coffre (aucun faux en production) ; `loadConfig` et
// `createPspSecretStore` le refusent déjà avant. Aucune valeur lue n'est journalisée ni reprise dans une erreur.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PspSecretError,
  type PspSecretBinding,
  type PspSecretStore,
  type PspSecrets,
} from '../psp-secret-store.port';
import { assertRefBelongsToHolder, parsePspSecretDocument } from '../aws/secrets-manager-store';

export class FilePspSecretStore implements PspSecretStore {
  readonly isFake = true;

  constructor(
    private readonly directory: string,
    /** Faux coffre de repli, fourni par `psp.providers.ts` (borne OP-N81). */
    private readonly fallback: PspSecretStore,
  ) {}

  async get(binding: PspSecretBinding): Promise<PspSecrets> {
    // Même contrôle que le coffre AWS : la référence appartient au détenteur ; aucun chemin hors du dossier.
    assertRefBelongsToHolder(binding);
    const [, holder, ...name] = binding.secretRef.split('/');
    const file = join(this.directory, holder!, `${name.join('/')}.json`);
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return this.fallback.get(binding);
      throw new PspSecretError('UNAVAILABLE');
    }
    const { credentials, current } = parsePspSecretDocument(text, binding);
    return {
      credentials,
      // Pas de version précédente dans un fichier : le secret de notification courant seul.
      notification: { current, previous: null, previousValidUntil: null },
    };
  }
}
