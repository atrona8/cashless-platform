// Coffre « fichier » des secrets PSP, DÉVELOPPEMENT ET DÉMONSTRATION SEULEMENT (mission 14n) : permet de poser des
// clés de test (Stripe `sk_test_…`) sur un poste sans AWS. Un fichier JSON par référence `psp/<détenteur>/<nom>`,
// rangé sous `<dossier>/<détenteur>/<nom>.json`, de la forme du coffre AWS (`docs/SERVICES-EXTERNES.md` § 2.4).
// Une référence sans fichier retombe sur le faux coffre (références `demo-*` des fournisseurs simulés).
// `isFake = true` : la garde de production refuse ce coffre (aucun faux en production) ; `loadConfig` et
// `createPspSecretStore` le refusent déjà avant. Aucune valeur lue n'est journalisée ni reprise dans une erreur.
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import {
  PspSecretError,
  type PspSecretDocument,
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
    /** Le repli sur le faux coffre ne vaut que si l'adaptateur de ce fournisseur est simulé (jamais pour un réel). */
    private readonly fallbackAllowed: (provider: PspSecretBinding['provider']) => boolean = () =>
      false,
  ) {}

  async get(binding: PspSecretBinding): Promise<PspSecrets> {
    // Même contrôle que le coffre AWS : la référence appartient au détenteur ; aucun chemin hors du dossier.
    assertRefBelongsToHolder(binding);
    const [, holder, ...name] = binding.secretRef.split('/');
    const file = join(this.directory, holder!, `${name.join('/')}.json`);
    let text: string;
    try {
      // Aucun lien symbolique (dossier du détenteur ou fichier) ; le chemin réel reste sous le dossier du coffre.
      for (const path of [join(this.directory, holder!), file])
        if ((await lstat(path)).isSymbolicLink()) throw new PspSecretError('REF_INVALID');
      const root = await realpath(this.directory);
      if (!(await realpath(file)).startsWith(root + sep)) throw new PspSecretError('REF_INVALID');
      text = await readFile(file, 'utf8');
    } catch (error) {
      if (error instanceof PspSecretError) throw error;
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        // Référence absente : repli seulement pour un fournisseur simulé ; en réel, refus visible (référence mal tapée).
        if (this.fallbackAllowed(binding.provider)) return this.fallback.get(binding);
        throw new PspSecretError('NOT_FOUND');
      }
      throw new PspSecretError('UNAVAILABLE');
    }
    const { credentials, current } = parsePspSecretDocument(text, binding);
    return {
      credentials,
      // Pas de version précédente dans un fichier : le secret de notification courant seul.
      notification: { current, previous: null, previousValidUntil: null },
    };
  }

  /**
   * Dépôt (ADR-348) : `<dossier>/<détenteur>/<nom>.json`, dossier 0700 et fichier 0600, création exclusive (`wx` :
   * jamais d'écrasement), aucun lien symbolique, chemin réel sous le dossier du coffre.
   */
  async store(
    binding: Omit<PspSecretBinding, 'configurationId'>,
    document: PspSecretDocument,
  ): Promise<void> {
    assertRefBelongsToHolder({ ...binding, configurationId: '' });
    const [, holder, ...name] = binding.secretRef.split('/');
    const folder = join(this.directory, holder!);
    const file = join(folder, `${name.join('/')}.json`);
    try {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      if ((await lstat(folder)).isSymbolicLink()) throw new PspSecretError('REF_INVALID');
      const root = await realpath(this.directory);
      if (!(await realpath(folder)).startsWith(root + sep)) throw new PspSecretError('REF_INVALID');
      await writeFile(file, JSON.stringify(document, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error instanceof PspSecretError) throw error;
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new PspSecretError('EXISTS');
      throw new PspSecretError('UNAVAILABLE');
    }
  }
}
