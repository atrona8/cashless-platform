// Test de limite d'ADR-440 (SPEC §7.7, ADR-439) : la destruction d'une clé, et la lecture
// `kms:DescribeKey` qui la reprend, sont un droit à part du processus `key-admin`. Aucun autre
// appelant ne le reçoit, ni par le type ni à l'exécution. Élargir une de ces listes élargit le
// droit : décision du porteur et ADR.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AwsKeyDestruction } from '../../../src/kms/aws/aws-key-destruction';
import { AwsKms } from '../../../src/kms/aws/aws-kms';
import { KeyDestructionModule } from '../../../src/kms/key-destruction.module';
import { KmsModule, createDeviceSigningKms, createKms } from '../../../src/kms/kms.module';
import { FakeKms } from '../../../src/kms/fake-kms';
import { KMS_PROVIDER, FakeInProductionError } from '../../../src/kms/production-guard';
import {
  KEY_DESTRUCTION_PORT,
  KMS_PORT_TOKENS,
  type KeyAdminPort,
  type KmsCapability,
} from '../../../src/kms/kms.ports';
import { APP_CONFIG, loadConfig, type AppConfig } from '../../../src/config/config';

const SRC = join(__dirname, '../../../src');
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.ts') ? [path] : [];
  });
type SourceFile = { path: string; text: string };
const files: SourceFile[] = sources(SRC).map((path) => ({
  path: relative(SRC, path).split(sep).join('/'),
  // Sans les commentaires : ils peuvent nommer le droit sans le donner.
  text: readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"])\/\/.*$/gm, '$1'),
}));
const naming = (pattern: RegExp, list: readonly SourceFile[] = files): string[] =>
  list
    .filter((file) => pattern.test(file.text))
    .map((file) => file.path)
    .sort();
/** Import statique, dynamique ou `require` d'un module dont le chemin finit par `name`. */
const importing = (name: string, list: readonly SourceFile[] = files): string[] =>
  naming(new RegExp(`(from\\s+|import\\(\\s*|require\\(\\s*)['"][^'"]*/${name}['"]`), list);

const ADAPTER = 'kms/aws/aws-key-destruction.ts';
const MODULE = 'kms/key-destruction.module.ts';

describe('ADR-440 : le droit de détruire une clé est au seul processus key-admin', () => {
  it('DescribeKey et ScheduleKeyDeletion ne sont appelés que par leur adaptateur', () => {
    expect(naming(/\bDescribeKeyCommand\b/)).toEqual([ADAPTER]);
    expect(naming(/\bScheduleKeyDeletionCommand\b/)).toEqual([ADAPTER]);
    // Une seule lecture : la reprise d'une destruction.
    const adapter = files.find((file) => file.path === ADAPTER)!.text;
    expect(adapter.match(/new DescribeKeyCommand\(/g)).toHaveLength(1);
  });

  it('l’adaptateur et son module n’ont qu’un importeur chacun', () => {
    expect(importing('aws-key-destruction')).toEqual([MODULE]);
    expect(importing('key-destruction\\.module')).toEqual(['processes/key-admin.module.ts']);
  });

  it('le jeton n’est nommé que par son port, son module et le travailleur des clés', () => {
    expect(naming(/\bKEY_DESTRUCTION_PORT\b/)).toEqual([
      MODULE,
      'kms/kms.ports.ts',
      'media/keys/key-admin.worker.ts',
    ]);
  });

  it('contrôle : les trois formes d’import ajoutées ailleurs seraient vues', () => {
    const mutated = [
      { path: 'cli/a.ts', text: "import { X } from '../kms/key-destruction.module';" },
      { path: 'cli/b.ts', text: "await import('../kms/key-destruction.module');" },
      { path: 'cli/c.ts', text: "require('../kms/key-destruction.module');" },
    ];
    expect(importing('key-destruction\\.module', mutated)).toEqual([
      'cli/a.ts',
      'cli/b.ts',
      'cli/c.ts',
    ]);
  });

  it('aucun droit de `createKms`, ni l’adaptateur complet, ne porte la destruction', () => {
    const config = loadConfig({ NODE_ENV: 'test', AWS_REGION: 'eu-west-3', KMS_BACKEND: 'real' });
    const every = Object.keys(KMS_PORT_TOKENS) as KmsCapability[];
    expect(createKms(config, every)).not.toHaveProperty('scheduleKeyDeletion');
    expect(createDeviceSigningKms(config)).not.toHaveProperty('scheduleKeyDeletion');
    expect('scheduleKeyDeletion' in new AwsKms({} as never)).toBe(false);
  });

  it('le typage refuse la destruction aux autres appelants', () => {
    const admin = {} as KeyAdminPort;
    // @ts-expect-error ADR-440 : la destruction n'est pas dans le droit d'administration
    expect(admin.scheduleKeyDeletion).toBeUndefined();
    // @ts-expect-error ADR-440 : aucun droit de `createKms` ne donne la destruction
    const cap: KmsCapability = 'keyDestroy';
    expect(cap).toBe('keyDestroy');
  });
});

describe('ADR-440 : le port de destruction du processus key-admin', () => {
  const compile = (config: AppConfig) => {
    @Module({
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
    })
    class ConfigOnly {}
    return Test.createTestingModule({
      imports: [
        { module: ConfigOnly, global: true },
        KmsModule.forCapabilities(['keyAdmin']),
        KeyDestructionModule,
      ],
    }).compile();
  };

  it('faux : le même objet que les autres ports, une seule mémoire des clés', async () => {
    const app = await compile(loadConfig({ NODE_ENV: 'test' }));
    const port = app.get<unknown>(KEY_DESTRUCTION_PORT);
    expect(port).toBeInstanceOf(FakeKms);
    expect(port).toBe(app.get<unknown>(KMS_PROVIDER, { strict: false }));
  });

  it('réel : l’adaptateur AWS de destruction', async () => {
    const env = { NODE_ENV: 'test', AWS_REGION: 'eu-west-3', KMS_BACKEND: 'real' };
    const app = await compile(loadConfig(env));
    expect(app.get<unknown>(KEY_DESTRUCTION_PORT)).toBeInstanceOf(AwsKeyDestruction);
  });

  it('faux en configuration de production : démarrage refusé', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const externalModes = { ...config.externalModes, kms: 'fake' as const };
    await expect(compile({ ...config, production: true, externalModes })).rejects.toThrow(
      FakeInProductionError,
    );
  });
});
