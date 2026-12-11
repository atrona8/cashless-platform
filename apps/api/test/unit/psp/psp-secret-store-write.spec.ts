// Dépôt d'un secret PSP dans le coffre (ADR-348 ; CLAUDE.md règle 3) : coffre fichier (aller-retour, jamais
// d'écrasement, aucun lien symbolique, fichier 0600), coffre AWS (création seule), et BORNE : le dépôt reste en
// écriture seule (aucune route ne rend un secret, aucun coffre ne remplace un secret existant).
import { mkdtemp, mkdir, readFile, readdir, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { AwsSecretsManagerStore } from '../../../src/psp/aws/secrets-manager-store';
import { FakePspSecretStore } from '../../../src/psp/fake/fake-psp-secret-store';
import { FilePspSecretStore } from '../../../src/psp/file/file-psp-secret-store';
import { PspSecretError, type PspSecretDocument } from '../../../src/psp/psp-secret-store.port';
import { parsePspSecretCreate } from '../../../src/psp-configurations/psp-configurations.dto';

const HOLDER = '0b8a3c5e-1d2f-4a6b-9c8d-7e6f5a4b3c2d';
const REF = `psp/${HOLDER}/stripe-0123456789ab`;
const DOC: PspSecretDocument = {
  provider: 'STRIPE',
  credentials: { secret_key: 'sk_test_CANARY' },
  notification: 'whsec_CANARY',
};
const binding = { holderPartyId: HOLDER, secretRef: REF, provider: 'STRIPE' as const };

describe('coffre fichier : dépôt', () => {
  let dir: string;
  let store: FilePspSecretStore;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'coffre-'));
    store = new FilePspSecretStore(dir, new FakePspSecretStore());
  });

  it('aller-retour : le fichier déposé (0600, dossier 0700) est relu par le coffre avec les identifiants réels', async () => {
    await store.store(binding, DOC);
    const file = join(dir, HOLDER, 'stripe-0123456789ab.json');
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect((await stat(join(dir, HOLDER))).mode & 0o777).toBe(0o700);
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(DOC);
    const secrets = await store.get({ ...binding, configurationId: 'x' });
    expect(secrets.credentials).toMatchObject({ provider: 'STRIPE' });
    expect((secrets.credentials as { secretKey: { reveal(): string } }).secretKey.reveal()).toBe(
      'sk_test_CANARY',
    );
    expect(secrets.notification.current.reveal()).toBe('whsec_CANARY');
  });

  it('jamais d’écrasement : EXISTS, le premier dépôt reste intact', async () => {
    await store.store(binding, DOC);
    await expect(
      store.store(binding, { ...DOC, credentials: { secret_key: 'autre' } }),
    ).rejects.toEqual(new PspSecretError('EXISTS'));
    expect(
      JSON.parse(await readFile(join(dir, HOLDER, 'stripe-0123456789ab.json'), 'utf8')),
    ).toEqual(DOC);
  });

  it('référence d’un autre titulaire, chemin remontant ou dossier en lien symbolique : refusés, rien d’écrit', async () => {
    await expect(
      store.store({ ...binding, holderPartyId: '11111111-1111-4111-8111-111111111111' }, DOC),
    ).rejects.toEqual(new PspSecretError('HOLDER_MISMATCH'));
    await expect(
      store.store({ ...binding, secretRef: `psp/${HOLDER}/../x` }, DOC),
    ).rejects.toBeInstanceOf(PspSecretError);
    const outside = await mkdtemp(join(tmpdir(), 'dehors-'));
    await symlink(outside, join(dir, HOLDER));
    await expect(store.store(binding, DOC)).rejects.toEqual(new PspSecretError('REF_INVALID'));
    expect(await readdir(outside)).toEqual([]);
  });

  it('coffre illisible (dossier racine absent et non créable) : UNAVAILABLE, sans valeur dans l’erreur', async () => {
    const file = join(dir, 'pas-un-dossier');
    await mkdir(join(dir, 'x'));
    const broken = new FilePspSecretStore(join(file, 'sous'), new FakePspSecretStore());
    await import('node:fs/promises').then((fs) => fs.writeFile(file, ''));
    const error = await broken.store(binding, DOC).catch((e: unknown) => e);
    expect(error).toEqual(new PspSecretError('UNAVAILABLE'));
    expect(String((error as Error).message)).not.toContain('CANARY');
  });
});

describe('coffre AWS : dépôt', () => {
  const client = (fail?: string) => {
    const sent: Array<{ name: string; input: unknown }> = [];
    const send = (command: { constructor: { name: string }; input: unknown }) => {
      sent.push({ name: command.constructor.name, input: command.input });
      if (fail) return Promise.reject(Object.assign(new Error('x'), { name: fail }));
      return Promise.resolve({});
    };
    return { sent, client: { send } as unknown as SecretsManagerClient };
  };

  it('CreateSecret sous la référence, document JSON ; ResourceExists = EXISTS, autre erreur = UNAVAILABLE', async () => {
    const ok = client();
    await new AwsSecretsManagerStore(ok.client).store(binding, DOC);
    expect(ok.sent).toEqual([
      { name: 'CreateSecretCommand', input: { Name: REF, SecretString: JSON.stringify(DOC) } },
    ]);
    await expect(
      new AwsSecretsManagerStore(client('ResourceExistsException').client).store(binding, DOC),
    ).rejects.toEqual(new PspSecretError('EXISTS'));
    await expect(
      new AwsSecretsManagerStore(client('AccessDeniedException').client).store(binding, DOC),
    ).rejects.toEqual(new PspSecretError('UNAVAILABLE'));
  });
});

describe('borne : dépôt en écriture seule (ADR-348, règle 3)', () => {
  const src = (path: string) => readFileSync(join(__dirname, '../../../src', path), 'utf8');

  it('aucun coffre ne remplace, ne modifie ni ne supprime un secret existant', () => {
    for (const file of [
      'psp/aws/secrets-manager-store.ts',
      'psp/file/file-psp-secret-store.ts',
      'psp/fake/fake-psp-secret-store.ts',
    ]) {
      const source = src(file);
      expect(source).not.toMatch(
        /PutSecretValue|UpdateSecret|DeleteSecret|RestoreSecret|RotateSecret|\bunlink\(|\brm\(|flag: 'w'/,
      );
    }
    expect(src('psp/file/file-psp-secret-store.ts')).toContain("flag: 'wx'");
  });

  it('le contrat ne rend jamais d’identifiants : aucune réponse ne vise PspSecretCreate ni un champ credentials', () => {
    const spec = parse(
      readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
    ) as { paths: Record<string, Record<string, { responses?: unknown }>> };
    const responses = JSON.stringify(
      Object.values(spec.paths).flatMap((ops) =>
        Object.values(ops).map((op) => op?.responses ?? null),
      ),
    );
    expect(responses).not.toContain('PspSecretCreate');
    const stored = JSON.stringify(
      (
        parse(
          readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
        ) as {
          components: { schemas: Record<string, unknown> };
        }
      ).components.schemas.PspSecretStored,
    );
    expect(stored).not.toMatch(/credentials|notification|secret_key|api_key/);
  });
});

describe('corps de storePspSecret', () => {
  it('PayDunya : la clé maître devient le secret de notification ; espaces autour refusés', () => {
    expect(
      parsePspSecretCreate({
        holder_party_id: HOLDER,
        provider: 'PAYDUNYA',
        credentials: { master_key: 'm', private_key: 'p', token: 't' },
      }).notification,
    ).toBe('m');
    expect(() =>
      parsePspSecretCreate({
        holder_party_id: HOLDER,
        provider: 'STRIPE',
        credentials: { secret_key: ' sk ' },
        notification_secret: 'w',
      }),
    ).toThrow();
  });
});
