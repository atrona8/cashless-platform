// Cloisonnement (research R-03) : seul src/db/ touche `pg` et les jetons des pools ; aucun `SET app.` dans src/.
// La transaction de plateforme (contrat platform-access) n'est importée que par les services de plateforme.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(__dirname, '../../src');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.ts') ? [path] : [];
  });
}

const files = sources(SRC).map((path) => ({
  path: relative(SRC, path).split(sep).join('/'),
  text: readFileSync(path, 'utf8'),
}));
const imports = (text: string): string[] =>
  [...text.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]!);

describe('architecture', () => {
  it('aucun fichier hors db/ n’importe pg (valeurs) ni le jeton du pool', () => {
    const offenders = files
      .filter((file) => !file.path.startsWith('db/'))
      .filter(
        (file) =>
          imports(file.text).some((source) => source.endsWith('pool.token')) ||
          // `import type` de pg est permis (types seulement, aucune connexion possible).
          /^import\s+(?!type\b)[^;]*from\s+'pg'/m.test(file.text),
      )
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });

  it('un pool n’est créé que par db/create-pool.ts (coupure de la base sans arrêt du processus, charte NODE-1)', () => {
    const creators = files.filter((file) => /new\s+(pg\.)?Pool\s*\(/.test(file.text));
    expect(creators.map((file) => file.path)).toEqual(['db/create-pool.ts']);
  });

  it('le démarrage commun applique les délais HTTP de la configuration (charte NODE-3)', () => {
    const bootstrap = files.find((file) => file.path === 'processes/bootstrap.ts')!.text;
    const serve = bootstrap.slice(bootstrap.indexOf('export async function serve('));
    expect(serve.indexOf('applyHttpTimeouts(app, config.http);')).toBeGreaterThan(0);
    expect(serve.indexOf('applyHttpTimeouts(')).toBeLessThan(serve.indexOf('app.listen('));
  });

  it('aucun SET app. dans src/ (set_config(…, true) seulement)', () => {
    expect(
      files.filter((file) => /SET\s+(LOCAL\s+)?app\./i.test(file.text)).map((f) => f.path),
    ).toEqual([]);
  });

  it('les jetons des pools ne sont pas exportés par DbModule', () => {
    const module = files.find((file) => file.path === 'db/db.module.ts');
    expect(module?.text).toMatch(/exports:\s*\[TenantTx, PlatformTx, APP_CONFIG\]/);
  });

  it('PlatformTx n’est importée que par db/, idempotency/, approval/ et les fichiers de plateforme', () => {
    const allowed = [
      /^db\//,
      /^idempotency\//,
      /^approval\//,
      /^organization\/platform\//,
      /^configuration\/jurisdiction[^/]*$/,
      /^configuration\/platform-[^/]*$/,
    ];
    const offenders = files
      .filter((file) => imports(file.text).some((source) => source.endsWith('/platform-tx')))
      .filter((file) => !allowed.some((pattern) => pattern.test(file.path)))
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });

  it('la transaction de plateforme ne pose jamais de prestataire', () => {
    const platformTx = files.find((file) => file.path === 'db/platform-tx.ts');
    expect(platformTx?.text).toMatch(/set_config\('app\.scope', 'platform', true\)/);
    expect(platformTx?.text.replace(/^\s*\/\/.*$/gm, '')).not.toMatch(/app\.operator_id/);
  });

  it('seul db/ nomme le pool de la plateforme', () => {
    expect(
      files
        .filter((file) => !file.path.startsWith('db/') && file.text.includes('PG_PLATFORM_POOL'))
        .map((f) => f.path),
    ).toEqual([]);
  });

  // ----- Mission bracelets-nfc : séparation des droits sur le service de clés (SPECIFICATION §3.2, NFR-005) -----

  type SourceFile = { path: string; text: string };
  /** Fichier visé par l'import `source` écrit dans `from` (chemin relatif de src/), ou null (paquet externe). */
  function resolveImport(
    from: string,
    source: string,
    byPath: Map<string, SourceFile>,
  ): string | null {
    if (!source.startsWith('.')) return null;
    const parts = from.split('/').slice(0, -1);
    for (const segment of source.split('/')) {
      if (segment === '.' || segment === '') continue;
      if (segment === '..') parts.pop();
      else parts.push(segment);
    }
    const base = parts.join('/');
    return byPath.has(`${base}.ts`) ? `${base}.ts` : `${base}/index.ts`;
  }

  /** Fichiers atteignables depuis `entry` en suivant les imports relatifs (analyse statique). */
  function reachable(entry: string, list: readonly SourceFile[] = files): Set<string> {
    const byPath = new Map(list.map((file) => [file.path, file]));
    const seen = new Set<string>();
    const queue = [entry];
    while (queue.length > 0) {
      const current = queue.pop()!;
      if (seen.has(current)) continue;
      const file = byPath.get(current);
      if (!file) continue;
      seen.add(current);
      for (const source of imports(file.text)) {
        const target = resolveImport(current, source, byPath);
        if (target !== null) queue.push(target);
      }
    }
    return seen;
  }

  /** Fichiers de `from` (dans `among`) qui importent directement `target`. */
  function directImporters(
    list: readonly SourceFile[],
    among: ReadonlySet<string>,
    target: string,
  ): string[] {
    const byPath = new Map(list.map((file) => [file.path, file]));
    return list
      .filter((file) => among.has(file.path))
      .filter((file) =>
        imports(file.text).some((source) => resolveImport(file.path, source, byPath) === target),
      )
      .map((file) => file.path);
  }

  const BASE_ROOTS = {
    public: 'processes/public.module.ts',
    'tag-keys': 'processes/tag-keys.module.ts',
    personalization: 'processes/personalization.module.ts',
    'tag-check': 'processes/tag-check.module.ts',
    'key-admin': 'processes/key-admin.module.ts',
    maintenance: 'processes/maintenance.module.ts',
    'snapshot-content': 'processes/snapshot-content.module.ts',
    'snapshot-signer': 'processes/snapshot-signer.module.ts',
    // Mission passerelle-locale, WP10 : processus `edge`, aucun droit de clé.
    edge: 'processes/edge.module.ts',
    // Mission 11a, WP06 (OP-N76) : processus `vendor-pin`, aucun droit de clé.
    'vendor-pin': 'processes/vendor-pin.module.ts',
  } as const;
  // Processus des lots WP11 (snapshot-content) et WP13 (snapshot-signer) : leurs lots ajoutent leur
  // racine ici ; tant que le fichier n'existe pas, la liste ne les attend pas.
  const LATER_ROOTS = {
    'snapshot-content': 'processes/snapshot-content.module.ts',
    'snapshot-signer': 'processes/snapshot-signer.module.ts',
  } as const;
  type ProcessName = keyof typeof BASE_ROOTS | keyof typeof LATER_ROOTS;
  const ROOTS = {
    ...BASE_ROOTS,
    ...Object.fromEntries(
      Object.entries(LATER_ROOTS).filter(([, path]) => files.some((file) => file.path === path)),
    ),
  } as Record<ProcessName, string>;
  const PROCESS_NAMES = Object.keys(ROOTS) as ProcessName[];
  /**
   * Droits de chaque processus sur le service de clés (tableau de §3.2 ; décision du porteur n° 6 pour la commande ;
   * décision du 30/10 : `sign` au seul snapshot-signer, `key-admin` ne reçoit jamais `sign`).
   */
  const CAPABILITIES: Record<ProcessName, string[]> = {
    public: [],
    'tag-keys': ['decrypt'],
    personalization: ['mac', 'dataKey'],
    'tag-check': ['mac', 'decrypt'],
    'key-admin': ['keyAdmin'],
    maintenance: [],
    'snapshot-content': ['dataKey', 'decrypt'],
    'snapshot-signer': ['sign'],
    edge: [],
    'vendor-pin': [],
  };
  const PORT_TOKEN: Record<string, string> = {
    mac: 'MAC_PORT',
    dataKey: 'DATA_KEY_PORT',
    decrypt: 'DECRYPT_PORT',
    keyAdmin: 'KEY_ADMIN_PORT',
    sign: 'SIGN_PORT',
  };
  const code = (text: string): string =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  // Écart C-006 (accepté par le porteur, 30/11/2026 ; mission 12b-2, interfaces.md §8) : le public ne reçoit que le
  // signataire lié de `device-keys/`. Exemption ÉTROITE et figée : ces trois fichiers du service de clés, et
  // seulement par `device-keys/device-keys.module.ts`. L'agrandir exige une décision du porteur et un ADR.
  const KMS_EXEMPT = ['kms/kms.module.ts', 'kms/kms.ports.ts', 'kms/fake-kms.ts'] as const;
  const KMS_ENTRY = 'device-keys/device-keys.module.ts';
  const TOKENS_AND_MODULE =
    /KmsModule|MAC_PORT|DATA_KEY_PORT|DECRYPT_PORT|KEY_ADMIN_PORT|SIGN_PORT/;

  /** Ce que `entry` atteint du service de clés en violation de la borne C-006 (liste vide : borne respectée). */
  function publicKmsViolations(list: readonly SourceFile[], entry: string): string[] {
    const seen = reachable(entry, list);
    const found: string[] = [];
    for (const target of KMS_EXEMPT)
      for (const importer of directImporters(list, seen, target))
        if (importer !== KMS_ENTRY && !importer.startsWith('kms/'))
          found.push(`${importer} importe ${target}`);
    for (const path of seen) {
      if ((KMS_EXEMPT as readonly string[]).includes(path)) continue;
      const text = code(list.find((f) => f.path === path)!.text);
      if (TOKENS_AND_MODULE.test(text)) found.push(`${path} nomme le module ou un jeton de port`);
    }
    return found;
  }

  it('l’API publique n’atteint le service de clés que par device-keys/device-keys.module.ts', () => {
    const seen = reachable(ROOTS.public);
    expect(seen.has('app.module.ts')).toBe(true);
    // Les trois fichiers exemptés ne sont atteints que si le seul importeur permis l'est.
    if (KMS_EXEMPT.some((path) => seen.has(path))) expect(seen.has(KMS_ENTRY)).toBe(true);
    expect(publicKmsViolations(files, ROOTS.public)).toEqual([]);
    // Le seul importeur de kms.module.ts atteint par le public est device-keys.module.ts (vide tant que WP03 et
    // WP04 ne l'importent pas).
    const importers = directImporters(files, seen, 'kms/kms.module.ts');
    expect(importers.filter((path) => path !== KMS_ENTRY)).toEqual([]);
  });

  it('device-keys/ ne nomme jamais le module du service de clés, KMS_PROVIDER ni un jeton de port', () => {
    const inDir = files.filter((file) => file.path.startsWith('device-keys/'));
    expect(inDir.length).toBeGreaterThanOrEqual(5);
    expect(
      inDir
        .filter((file) =>
          new RegExp(`${TOKENS_AND_MODULE.source}|KMS_PROVIDER`).test(code(file.text)),
        )
        .map((file) => file.path),
    ).toEqual([]);
  });

  // Fabriques du signataire lié : un second signataire lié à d'autres références élargirait l'écart C-006. Seuls
  // leur définition et `device-keys.module.ts` les nomment. WP07 (`cli/device-keys.ts`) aura besoin d'un signataire
  // lié à la clé qu'il crée : il n'est PAS exempté d'avance (décision du porteur et ADR à prévoir).
  const SIGNER_FACTORIES =
    /\b(createDeviceKeysParts|createDeviceSigningKeys|buildDeviceKeysRuntime|createDeviceSigningKms|bindDeviceSigningKeys)\b/;
  const FACTORY_FILES = [
    'device-keys/device-keys.module.ts',
    'device-keys/device-signing-keys.ts',
    'kms/kms.module.ts',
  ];
  // Décision du porteur (30/11/2026, option A) : LISTE FERMÉE de commandes hors processus qui nomment une fabrique du
  // signataire lié. Trois conditions, testées plus bas : aucune racine de `ROOTS` ne les atteint, elles refusent de
  // tourner si NODE_ENV=production, elles ne signent qu'avec la clé qu'elles viennent de créer. Toute entrée de plus
  // exige une décision du porteur et un ADR.
  const FACTORY_EXEMPT: readonly string[] = ['cli/device-keys.ts'];
  const factoryNamers = (
    list: readonly SourceFile[],
    exempt: readonly string[] = FACTORY_EXEMPT,
  ): string[] =>
    list
      .filter((file) => !FACTORY_FILES.includes(file.path))
      .filter((file) => !exempt.includes(file.path))
      .filter((file) => SIGNER_FACTORIES.test(code(file.text)))
      .map((file) => file.path);

  it('aucun fichier de src/ hors device-keys.module.ts (et des définitions) ne nomme une fabrique du signataire lié', () => {
    expect(factoryNamers(files)).toEqual([]);
    for (const name of [
      'createDeviceKeysParts',
      'createDeviceSigningKeys',
      'buildDeviceKeysRuntime',
      'createDeviceSigningKms',
      'bindDeviceSigningKeys',
    ])
      expect(
        factoryNamers([...files, { path: 'cli/autre.ts', text: `const f = ${name}(x);` }]),
      ).toEqual(['cli/autre.ts']);
    // Les trois fichiers exemptés nomment bien chacun leur fabrique (l'assertion n'est pas vide de sens).
    for (const path of FACTORY_FILES)
      expect(SIGNER_FACTORIES.test(code(files.find((f) => f.path === path)!.text))).toBe(true);
  });

  it('exemption des commandes hors processus : liste fermée, nécessaire, jamais atteinte par une racine', () => {
    expect(FACTORY_EXEMPT).toContain('cli/device-keys.ts');
    for (const path of FACTORY_EXEMPT) {
      // Chaque entrée existe et nomme bien une fabrique (sinon l'exemption ne sert à rien).
      const file = files.find((f) => f.path === path);
      expect(file).toBeDefined();
      expect(SIGNER_FACTORIES.test(code(file!.text))).toBe(true);
      // Condition 1 : aucune racine de processus ne l'atteint, et aucun fichier ne l'importe.
      for (const root of Object.values(ROOTS)) expect(reachable(root).has(path)).toBe(false);
      expect(directImporters(files, new Set(files.map((f) => f.path)), path)).toEqual([]);
    }
    // Sans l'exemption, la commande serait signalée : la liste est bien ce qui la permet.
    expect(factoryNamers(files, [])).toEqual([...FACTORY_EXEMPT].sort());
    // Contrôle : un fichier hors liste qui nomme une fabrique reste attrapé.
    expect(
      factoryNamers([
        ...files,
        { path: 'cli/autre.ts', text: 'const f = bindDeviceSigningKeys(x);' },
      ]),
    ).toEqual(['cli/autre.ts']);
    // Contrôle : un fichier exempté atteint depuis une racine est attrapé.
    const mutated = files.map((file) =>
      file.path === ROOTS.public
        ? { ...file, text: `${file.text}\nimport { m } from '../cli/device-keys';` }
        : file,
    );
    expect(reachable(ROOTS.public, mutated).has('cli/device-keys.ts')).toBe(true);
  });

  it('commande device-keys (exemptée) : refus en production avant toute lecture, signataire lié à la seule clé créée', () => {
    const text = code(files.find((f) => f.path === 'cli/device-keys.ts')!.text);
    // Condition 2 : le refus précède la lecture des arguments, des réglages et tout appel à KMS (test de comportement :
    // test/unit/cli/device-keys.spec.ts).
    const main = text.slice(text.indexOf('export async function main'));
    const refusal = main.indexOf("=== 'production'");
    expect(refusal).toBeGreaterThan(0);
    for (const later of ['parseArgs(', 'loadConfig(', 'createKms(', 'createDeviceSigningKms('])
      expect(main.indexOf(later)).toBeGreaterThan(refusal);
    // Condition 3 : une seule fabrique, liée à la référence créée ; ni référence configurée, ni autre fabrique.
    expect(text.match(/\bbindDeviceSigningKeys\(/g)).toHaveLength(1);
    expect(text).toMatch(/refs:\s*\{\s*ca:\s*ref,\s*token:\s*ref\s*\}/);
    expect(text).not.toMatch(
      /createDeviceKeysParts|createDeviceSigningKeys|buildDeviceKeysRuntime|deviceCaKeyRef|deviceTokenKeyRef/,
    );
  });

  it('device-keys/public-keys.ts n’atteint que lui-même (aucun accès transitif au service de clés)', () => {
    expect([...reachable('device-keys/public-keys.ts')]).toEqual(['device-keys/public-keys.ts']);
    for (const target of ['../kms/kms.ports', './device-signing-keys', './device-keys.module']) {
      const mutated = files.map((file) =>
        file.path === 'device-keys/public-keys.ts'
          ? { ...file, text: `${file.text}\nimport { z } from '${target}';` }
          : file,
      );
      expect(reachable('device-keys/public-keys.ts', mutated).size).toBeGreaterThan(1);
    }
  });

  it('C-006 (contrôle) : un importeur du service de clés hors device-keys.module.ts est attrapé', () => {
    const root = 'x/root.ts';
    const withRoot = (extra: SourceFile[], extraImports: string[]): SourceFile[] => [
      ...files.filter((file) => !extra.some((e) => e.path === file.path)),
      ...extra,
      {
        path: root,
        text: `import { p } from '../processes/public.module';\n${extraImports.map((i, n) => `import { e${n} } from '${i}';`).join('\n')}`,
      },
    ];
    expect(publicKmsViolations(withRoot([], []), root)).toEqual([]);
    for (const [path, target] of [
      ['device-ca/x.ts', '../kms/kms.module'],
      ['device-tokens/x.ts', '../kms/kms.module'],
      ['device-ca/y.ts', '../kms/kms.ports'],
      ['device-tokens/y.ts', '../kms/fake-kms'],
    ] as const) {
      const evil = { path, text: `import { x } from '${target}';` };
      const violations = publicKmsViolations(
        withRoot([evil], [`../${path.replace('.ts', '')}`]),
        root,
      );
      expect(violations).toContain(`${path} importe ${target.replace('../', '') + '.ts'}`);
    }
    // Cas permis (WP03, WP04) : un fichier qui importe device-keys.module.ts et device-signing-keys.ts.
    const allowed = {
      path: 'device-ca/ok.ts',
      text: "import { a } from '../device-keys/device-keys.module';\nimport { b } from '../device-keys/device-signing-keys';",
    };
    expect(publicKmsViolations(withRoot([allowed], ['../device-ca/ok']), root)).toEqual([]);
    // Le module d'un processus à droits de clés atteint par le public : importe kms.module.ts.
    const tagKeys = files.find((file) => file.path === 'processes/tag-keys.module.ts')!;
    expect(
      publicKmsViolations(withRoot([tagKeys], ['../processes/tag-keys.module']), root).length,
    ).toBeGreaterThan(0);
    // device-keys.module.ts lui-même est permis ; mais un fichier de device-keys/ qui nomme SIGN_PORT ne l'est pas.
    const named = { path: 'device-keys/key-check.ts', text: 'const t = SIGN_PORT;' };
    expect(publicKmsViolations(withRoot([named], ['../device-keys/key-check']), root)).toContain(
      'device-keys/key-check.ts nomme le module ou un jeton de port',
    );
  });

  /** Fichiers de `device-keys/` que les processus qui n'ont pas droit à ce signataire atteignent. */
  function deviceKeysReachers(
    list: readonly SourceFile[],
    roots: Record<string, string>,
  ): string[] {
    const found: string[] = [];
    for (const [name, root] of Object.entries(roots)) {
      if (name === 'public' || name === 'key-admin') continue;
      // `public-keys.ts` (lecture du matériel public, aucun droit de clé) est permis aux vérificateurs de jetons.
      for (const path of reachable(root, list))
        if (path.startsWith('device-keys/') && path !== 'device-keys/public-keys.ts')
          found.push(`${name} : ${path}`);
    }
    return found;
  }

  it('aucun processus autre que public et key-admin n’atteint le signataire de device-keys/', () => {
    expect(deviceKeysReachers(files, ROOTS)).toEqual([]);
    const mutated = files.map((file) =>
      file.path === ROOTS['tag-keys']
        ? { ...file, text: `${file.text}\nimport { k } from '../device-keys/device-keys.module';` }
        : file,
    );
    expect(deviceKeysReachers(mutated, ROOTS)).toContain(
      'tag-keys : device-keys/device-keys.module.ts',
    );
    // Le matériel public ne touche jamais le service de clés.
    const publicKeys = files.find((file) => file.path === 'device-keys/public-keys.ts')!;
    expect(imports(publicKeys.text).filter((source) => /kms/.test(source))).toEqual([]);
  });

  it.each(PROCESS_NAMES)('processus %s : demande exactement ses droits de clé', (name) => {
    const text = code(files.find((file) => file.path === ROOTS[name])!.text);
    const requested = /KmsModule\.forCapabilities\(\[([^\]]*)\]\)/.exec(text)?.[1];
    const list =
      requested === undefined ? [] : [...requested.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    expect(list.sort()).toEqual([...CAPABILITIES[name]].sort());
  });

  it.each(PROCESS_NAMES)(
    'processus %s : aucun fichier atteignable n’injecte un port de clé hors de ses droits',
    (name) => {
      const allowed = CAPABILITIES[name].map((capability) => PORT_TOKEN[capability]!);
      const offenders = [...reachable(ROOTS[name])]
        .filter((path) => !path.startsWith('kms/'))
        .flatMap((path) => {
          const text = code(files.find((file) => file.path === path)!.text);
          return Object.values(PORT_TOKEN)
            .filter((token) => !allowed.includes(token) && new RegExp(`\\b${token}\\b`).test(text))
            .map((token) => `${path} : ${token}`);
        });
      expect(offenders).toEqual([]);
    },
  );

  it('le droit de créer ou de désactiver une clé n’est atteignable que depuis la commande d’administration', () => {
    const users = files
      .filter((file) => !file.path.startsWith('kms/') && /\bKEY_ADMIN_PORT\b/.test(code(file.text)))
      .map((file) => file.path);
    for (const name of PROCESS_NAMES.filter((n) => n !== 'key-admin')) {
      const seen = reachable(ROOTS[name]);
      expect(users.filter((path) => seen.has(path))).toEqual([]);
    }
  });

  it('le droit de signer n’est atteignable que depuis snapshot-signer, jamais depuis key-admin', () => {
    const users = files
      .filter((file) => !file.path.startsWith('kms/') && /\bSIGN_PORT\b/.test(code(file.text)))
      .map((file) => file.path);
    for (const name of PROCESS_NAMES.filter((n) => n !== 'snapshot-signer')) {
      const seen = reachable(ROOTS[name]);
      expect(users.filter((path) => seen.has(path))).toEqual([]);
    }
    expect(CAPABILITIES['key-admin']).not.toContain('sign');
  });

  it('chaque processus des clés n’ouvre que le pool de son rôle, jamais celui de l’API ni de la plateforme', () => {
    for (const name of ['tag-keys', 'personalization', 'tag-check', 'key-admin'] as const) {
      const text = code(files.find((file) => file.path === ROOTS[name])!.text);
      expect(text).toContain(`ProcessDbModule.forProcess('${name}')`);
      expect(text).not.toMatch(/\bDbModule\b(?!\.)/);
      const seen = reachable(ROOTS[name]);
      expect([...seen].filter((path) => path.endsWith('/platform-tx.ts'))).toEqual([]);
    }
    const processDb = code(files.find((file) => file.path === 'db/process-db.module.ts')!.text);
    expect(processDb).toContain('PG_POOL');
    expect(processDb).not.toMatch(
      /PG_PLATFORM_POOL|platform-tx|platformDatabaseUrl|config\.databaseUrl/,
    );
  });

  // Mission hors-ligne-snapshots-lots, WP10 (OP-N75) : les purges des terminaux sortent de l'API publique.
  it('processus maintenance : le pool de son rôle seul, jamais DbModule ni platform-tx', () => {
    const text = code(files.find((file) => file.path === ROOTS.maintenance)!.text);
    expect(text).toContain('MaintenanceDbModule');
    expect(text).not.toMatch(/\bDbModule\b(?!\.)/);
    expect(text).not.toMatch(/\b(AuditModule|KmsModule)\b/);
    const seen = reachable(ROOTS.maintenance);
    expect([...seen].filter((path) => path.endsWith('/platform-tx.ts'))).toEqual([]);
    expect(seen.has('db/db.module.ts')).toBe(false);
    expect(seen.has('device-identity/device-maintenance.ts')).toBe(true);
  });

  it('les purges des terminaux (device-maintenance.ts) ne sont pas atteignables depuis l’API publique', () => {
    expect(reachable(ROOTS.public).has('device-identity/device-maintenance.ts')).toBe(false);
  });

  it('maintenance-db.module.ts ne nomme ni le pool de la plateforme ni la chaîne de l’API', () => {
    const module = code(files.find((file) => file.path === 'db/maintenance-db.module.ts')!.text);
    expect(module).toContain('PG_POOL');
    expect(module).toContain('maintenanceDatabaseUrl');
    expect(module).not.toMatch(
      /PG_PLATFORM_POOL|platform-tx|platformDatabaseUrl|config\.databaseUrl/,
    );
  });

  // Exemption étroite (décision du porteur, 04/11/2026 ; ADR-150, OP-N97) : le service des snapshots met en forme
  // l'enveloppe `pwd_pack_enc` (chiffrée sous K_v) que le contrat sert au terminal. Ce nom, et lui seul, est permis
  // dans ce fichier, et nulle part ailleurs. Liste figée : l'agrandir exige une décision du porteur et un ADR.
  const SECRET_NAME_EXEMPTIONS: ReadonlyArray<{ file: string; name: string }> = [
    { file: 'offline/snapshots/offline-snapshots.service.ts', name: 'pwd_pack_enc' },
  ];
  const secretNames = (path: string, text: string): boolean => {
    const allowed = SECRET_NAME_EXEMPTIONS.filter((e) => e.file === path).map((e) => e.name);
    const stripped = allowed.reduce((t, name) => t.split(name).join(''), text);
    return (
      /pwd_pack_enc|pwd_pack_dek_id|encrypted_dek|offline_snapshot_rows/.test(stripped) ||
      /SELECT\s+(m\.)?\*\s+FROM\s+media\b/i.test(stripped)
    );
  };

  it('l’API publique ne fait jamais SELECT * sur media ni ne nomme une colonne secrète', () => {
    const seen = reachable(ROOTS.public);
    const offenders = [...seen].filter((path) =>
      secretNames(path, code(files.find((file) => file.path === path)!.text)),
    );
    expect(offenders).toEqual([]);
  });

  it('exemption des noms secrets : liste figée, un seul nom dans un seul fichier', () => {
    expect(SECRET_NAME_EXEMPTIONS).toEqual([
      { file: 'offline/snapshots/offline-snapshots.service.ts', name: 'pwd_pack_enc' },
    ]);
    expect(files.some((f) => f.path === SECRET_NAME_EXEMPTIONS[0]!.file)).toBe(true);
  });

  it('exemption des noms secrets (contrôle) : le même nom ailleurs, ou un autre nom, est attrapé', () => {
    const exempt = SECRET_NAME_EXEMPTIONS[0]!.file;
    expect(secretNames(exempt, 'const a = e.pwd_pack_enc;')).toBe(false);
    expect(secretNames('offline/other.service.ts', 'const a = e.pwd_pack_enc;')).toBe(true);
    for (const name of ['pwd_pack_dek_id', 'encrypted_dek', 'offline_snapshot_rows'])
      expect(secretNames(exempt, `x.${name}`)).toBe(true);
    expect(secretNames(exempt, 'SELECT * FROM media')).toBe(true);
  });

  // Mission 11a, WP06 (OP-N76, ADR-121) : le secret des empreintes de PIN n'existe que dans le processus
  // `vendor-pin`. L'exemption de `config/config.ts` (transition WP04) est levée par WP07 : `AppConfig`
  // ne porte plus le champ ; seule la fonction `vendorPinSettings` du processus le lit (voir plus bas).
  const PIN_SECRET_NAME = /\bvendorPinSecret\b|\bVENDOR_PIN_SECRET\b/;
  const PIN_SECRET_SETTINGS_FILE = 'config/config.ts';

  it('le secret des PIN (VENDOR_PIN_SECRET) n’est lu que par le processus vendor-pin', () => {
    const readers = files
      .filter((file) => PIN_SECRET_NAME.test(code(file.text)))
      .map((file) => file.path)
      .filter((path) => path !== PIN_SECRET_SETTINGS_FILE);
    expect(readers.length).toBeGreaterThan(0);
    const inPinProcess = reachable(ROOTS['vendor-pin']);
    expect(readers.filter((path) => !inPinProcess.has(path))).toEqual([]);
    const inPublic = reachable(ROOTS.public);
    expect(readers.filter((path) => inPublic.has(path))).toEqual([]);
    // Le seul lecteur du champ de configuration du processus est son module serveur.
    expect(readers).toContain('vendor-pin/vendor-pin-server.module.ts');
  });

  it('WP07 : hors vendor-pin/, seul config/config.ts nomme le secret (vendorPinSettings), jamais AppConfig', () => {
    const outside = files
      .filter((file) => PIN_SECRET_NAME.test(code(file.text)))
      .map((file) => file.path)
      .filter((path) => !path.startsWith('vendor-pin/'));
    expect(outside).toEqual([PIN_SECRET_SETTINGS_FILE]);
    // Exemption nommée : le champ n'est plus dans `AppConfig`, ni lu par `loadConfig`.
    const config = code(files.find((file) => file.path === PIN_SECRET_SETTINGS_FILE)!.text);
    const appConfig = config.slice(
      config.indexOf('export interface AppConfig'),
      config.indexOf('\n}\n', config.indexOf('export interface AppConfig')),
    );
    expect(appConfig.length).toBeGreaterThan(100);
    expect(appConfig).not.toMatch(PIN_SECRET_NAME);
    const loader = config.slice(config.indexOf('export function loadConfig'));
    expect(loader.slice(0, loader.indexOf('\nexport '))).not.toMatch(PIN_SECRET_NAME);
  });

  it('processus vendor-pin : le pool de son rôle seul, ni PlatformTx, ni pool de l’API, ni KmsModule', () => {
    const text = code(files.find((file) => file.path === ROOTS['vendor-pin'])!.text);
    expect(text).toContain("ProcessDbModule.forProcess('vendor-pin')");
    expect(text).not.toMatch(/\bDbModule\b(?!\.)/);
    expect(text).not.toMatch(/\b(KmsModule|DeviceIdentityModule)\b/);
    const seen = reachable(ROOTS['vendor-pin']);
    expect([...seen].filter((path) => path.endsWith('/platform-tx.ts'))).toEqual([]);
    expect(seen.has('db/db.module.ts')).toBe(false);
    expect(seen.has('kms/kms.module.ts')).toBe(false);
    expect(seen.has('device-identity/device-identity.module.ts')).toBe(false);
    const poolTokens = [...seen].filter((path) =>
      imports(files.find((file) => file.path === path)!.text).some((s) =>
        /pool\.token$|platform-tx$/.test(s),
      ),
    );
    expect(poolTokens.every((path) => path.startsWith('db/'))).toBe(true);
  });

  // ----- Mission 11a : OP-N151 (PIN en transit) et OP-N159 (c) (argon2 hors de l'API) -----

  /** Appels qui écrivent ou journalisent : le champ `pin` n'y figure jamais hors de `vendor-pin/`. */
  const SINKS =
    /(?:\.query|\.record|\.log\w*|\.warn|\.error|\.info|\.debug|\.verbose|\.write|console\.\w+|logger\.\w+|Logger\.\w+)\s*\(/g;
  /** Texte de l'appel qui commence à `start` (parenthèses équilibrées). */
  function callText(text: string, start: number): string {
    let depth = 0;
    for (let i = start; i < text.length; i += 1) {
      if (text[i] === '(') depth += 1;
      if (text[i] === ')' && --depth === 0) return text.slice(start, i + 1);
    }
    return text.slice(start);
  }
  /** Appels d'écriture ou de journal dont les arguments nomment le PIN (`pin`, `.pin`, `pin:`). */
  function pinSinks(text: string): string[] {
    const source = code(text);
    return [...source.matchAll(SINKS)]
      .map((m) => callText(source, m.index! + m[0].length - 1))
      .filter((call) => /(?<![A-Za-z0-9_])pin(?![A-Za-z0-9_])/.test(call));
  }

  it('OP-N151 : hors de vendor-pin/, aucun fichier ne persiste ni ne journalise le champ pin', () => {
    const offenders = files
      .filter((file) => !file.path.startsWith('vendor-pin/'))
      .filter((file) => pinSinks(file.text).length > 0)
      .map((file) => file.path);
    expect(offenders).toEqual([]);
    // Les fichiers qui manipulent le champ sont connus (liste figée) : un nouveau est à relire.
    const handlers = files
      .filter((file) => !file.path.startsWith('vendor-pin/'))
      .filter((file) =>
        /(?<![A-Za-z0-9_'.-])(?:input|body|call)\.pin\b|\{ pin \}/.test(code(file.text)),
      )
      .map((file) => file.path)
      .sort();
    expect(handlers).toEqual([
      // Mission E (WP10) : PIN du valideur transmis au royaume des terminaux, jamais écrit ni journalisé.
      'approval/issue/approval-token.service.ts',
      // Mission E (WP07) : activation du caissier, le PIN ne va qu'à `TerminalIdentity.setPin`.
      'identity/cashier-access/activate.service.ts',
      // Mission E (WP08) : PIN du caissier transmis au royaume des terminaux (session), jamais écrit ni journalisé.
      'identity/staff-session/staff-session.service.ts',
      // Mission E (WP09) : l'activation lit `pin` du corps et le confie au processus `vendor-pin`.
      'vendors/vendor-activation.service.ts',
      'vendors/vendor-pin.client.ts',
      'vendors/vendor-sessions.service.ts',
      'vendors/vendors.dto.ts',
    ]);
  });

  it('OP-N151 (contrôle) : un appel de journal ou d’écriture qui nomme le pin est attrapé', () => {
    expect(
      pinSinks("this.audit.record(client, { action: 'X', after: { pin: input.pin } });"),
    ).toHaveLength(1);
    expect(pinSinks("client.query('INSERT INTO t VALUES ($1)', [pin]);")).toHaveLength(1);
    expect(pinSinks('logger.warn(`essai ${input.pin}`);')).toHaveLength(1);
    expect(pinSinks("client.query('SELECT 1', [pinHash]);")).toHaveLength(0);
    expect(pinSinks("// logger.warn(pin)\n const x = 'pin';")).toHaveLength(0);
  });

  it('OP-N159 (c) : aucun import de vendor-pin.hasher, vendor-pin.digester ni argon2 hors de vendor-pin/', () => {
    const importers = (pattern: RegExp): string[] =>
      files
        .filter((file) => !file.path.startsWith('vendor-pin/'))
        .filter((file) => imports(file.text).some((source) => pattern.test(source)))
        .map((file) => file.path)
        .sort();
    expect(importers(/(^|\/)vendor-pin\.digester$/)).toEqual([]);
    expect(importers(/^argon2$/)).toEqual([]);
    // Seule exemption nommée : le dérivé d'idempotence du PIN (ADR-126) résout `VendorPinHasher`.
    expect(importers(/(^|\/)vendor-pin\.hasher$/)).toEqual([
      'idempotency/idempotency.interceptor.ts',
    ]);
    // `vendors/` n'atteint ni le hacheur ni argon2 : le motif du PIN vient d'un module neutre.
    const reached = reachable('vendors/vendors.dto.ts');
    expect([...reached].filter((path) => /vendor-pin\.(hasher|digester)\.ts$/.test(path))).toEqual(
      [],
    );
    expect(code(files.find((file) => file.path === 'common/pin-pattern.ts')!.text)).not.toMatch(
      /\bimport\b/,
    );
  });

  it('chaque point d’entrée passe par le démarrage commun, qui applique la garde de production', () => {
    const mains = files.filter((file) => /^main(\.[a-z-]+)?\.ts$/.test(file.path));
    expect(mains.map((file) => file.path).sort()).toEqual([
      'main.edge.ts',
      'main.key-admin.ts',
      'main.maintenance.ts',
      'main.notifier.ts',
      'main.personalization.ts',
      'main.psp-poller.ts',
      'main.snapshot-content.ts',
      'main.snapshot-signer.ts',
      'main.tag-check.ts',
      'main.tag-keys.ts',
      'main.ts',
      'main.vendor-pin.ts',
    ]);
    for (const main of mains) expect(code(main.text)).toMatch(/\b(serve|runWorkers)\(/);
    const bootstrap = code(files.find((file) => file.path === 'processes/bootstrap.ts')!.text);
    expect(bootstrap.match(/assertProcessIsSafe\(app\)/g)).toHaveLength(2);
    expect(bootstrap).toMatch(/assertNoFakeInProduction\(config\.production/);
  });

  // Mission 11b, D4 : `cashless_app` n'a plus UPDATE sur `anomaly`. Un verrou de ligne (`FOR UPDATE`, `FOR SHARE`, ...)
  // ou une écriture directe côté API échoue en 42501 en production (régression de `cash-due.service.ts`, cycle 3).
  // Les clôtures passent par des fonctions SECURITY DEFINER de la base.
  it('aucun verrou ni UPDATE/DELETE direct sur la table anomaly dans src/', () => {
    const offenders = files
      .filter((f) => /\b(?:FROM|UPDATE|DELETE\s+FROM)\s+(?:public\.)?anomaly\b/i.test(f.text))
      .filter((f) => {
        const text = f.text.replace(/\/\/.*$/gm, '');
        const writes = /\b(?:UPDATE|DELETE\s+FROM)\s+(?:public\.)?anomaly\b/i.test(text);
        const locks = [...text.matchAll(/`[^`]*\banomaly\b[^`]*`/gis)].some((m) =>
          /\bFOR\s+(?:NO\s+KEY\s+)?(?:UPDATE|SHARE|KEY\s+SHARE)\b/i.test(m[0]),
        );
        return writes || locks;
      })
      .map((f) => f.path);
    expect(offenders).toEqual([]);
  });

  // ----- Mission 12b-1, WP10 : clients des services externes (décisions D3 et D6 du porteur, 26/11/2026) -----

  /** Fichiers hors de `allowedPrefix` dont le code importe `pkg` (import, import dynamique, require). */
  const importersOf = (
    list: ReadonlyArray<{ path: string; text: string }>,
    pkg: string,
    allowedPrefix: string,
  ): string[] => {
    const escaped = pkg.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    const pattern = new RegExp(
      `(?:from|import\\s*\\(|require\\s*\\()\\s*['"]${escaped}(?:/[^'"]*)?['"]`,
    );
    return list
      .filter((file) => !file.path.startsWith(allowedPrefix))
      .filter((file) => pattern.test(code(file.text)))
      .map((file) => file.path);
  };

  it('(a) @aws-sdk/client-kms n’est importé que sous src/kms/aws/', () => {
    expect(importersOf(files, '@aws-sdk/client-kms', 'kms/aws/')).toEqual([]);
    // Le garde-fou voit bien un import interdit (mutation : un import ajouté ailleurs ferait échouer le test).
    const mutated = [
      ...files,
      { path: 'kms/kms.module.ts', text: "import { KMSClient } from '@aws-sdk/client-kms';" },
      { path: 'x/dynamic.ts', text: "const m = await import('@aws-sdk/client-kms');" },
      { path: 'x/required.ts', text: "const m = require('@aws-sdk/client-kms');" },
    ];
    expect(importersOf(mutated, '@aws-sdk/client-kms', 'kms/aws/')).toEqual([
      'kms/kms.module.ts',
      'x/dynamic.ts',
      'x/required.ts',
    ]);
    // Les deux autres clients AWS restent dans leur dossier.
    expect(importersOf(files, '@aws-sdk/client-secrets-manager', 'psp/')).toEqual([]);
    // ADR-417 (mission RS), ADR-411 : un second compartiment S3, pour les photos, dans un seul
    // fichier.
    expect(importersOf(files, '@aws-sdk/client-s3', 'sealing/')).toEqual([
      'receipts/s3-photo-store.ts',
    ]);
  });

  it('(b) le processus public n’atteint src/kms/aws/ que par kms/kms.module.ts, lui-même seulement par device-keys.module.ts', () => {
    for (const entry of ['main.ts', ROOTS.public]) {
      const seen = reachable(entry);
      expect(seen.size).toBeGreaterThan(10);
      // L'atteignabilité transitive par kms.module.ts est permise (écart C-006) ; tout autre accès ne l'est pas.
      if ([...seen].some((path) => path.startsWith('kms/aws/')))
        expect(seen.has('kms/kms.module.ts')).toBe(true);
      expect(
        directImporters(files, seen, 'kms/kms.module.ts').filter((path) => path !== KMS_ENTRY),
      ).toEqual([]);
    }
    // Seuls kms.module.ts et le module de destruction (ADR-440, au seul `key-admin`) atteignent le
    // client réel (test (a), inchangé en substance).
    const users = files
      .filter((file) => !file.path.startsWith('kms/aws/'))
      .filter((file) =>
        imports(file.text).some((source) =>
          file.path.startsWith('kms/') ? /^\.\/aws\//.test(source) : /\/kms\/aws\//.test(source),
        ),
      )
      .map((file) => file.path);
    expect(users.sort()).toEqual(['kms/key-destruction.module.ts', 'kms/kms.module.ts']);
    for (const entry of ['main.ts', ROOTS.public])
      expect(reachable(entry).has('kms/key-destruction.module.ts')).toBe(false);
  });

  it('(c) src/psp/fake/ n’est importé que par psp.providers.ts', () => {
    const offenders = files
      .filter((file) => !file.path.startsWith('psp/fake/') && file.path !== 'psp/psp.providers.ts')
      .filter((file) => imports(file.text).some((source) => /(^|\/)fake\//.test(source)))
      .map((file) => file.path);
    expect(offenders).toEqual([]);
  });

  it('(d) les adaptateurs wave, paydunya et stripe n’importent pas axios : seul psp/http/ le fait', () => {
    const adapters = files.filter((file) => /^psp\/(wave|paydunya|stripe)\//.test(file.path));
    expect(adapters.length).toBeGreaterThanOrEqual(3);
    expect(importersOf(adapters, 'axios', 'psp/http/')).toEqual([]);
    // Mission W : le client de l'API Cloud de Meta (`whatsapp/whatsapp-client.ts`) est le seul autre importateur.
    // ADR-346 : le client d'administration de Keycloak (`identity/staff-accounts/identity-accounts.ts`) aussi.
    // Mission E : le client du royaume des terminaux (`terminal-identity.ts`) aussi.
    expect(importersOf(files, 'axios', 'psp/http/')).toEqual([
      'identity/staff-accounts/identity-accounts.ts',
      'identity/staff-accounts/terminal-identity.ts',
      // Mission RE (ADR-476) : adaptateur Firebase des alertes, adresses fixes.
      'notifier/fcm-push-sender.ts',
      'whatsapp/whatsapp-client.ts',
    ]);
    expect(
      importersOf(
        [...adapters, { path: 'psp/wave/x.ts', text: "import axios from 'axios';" }],
        'axios',
        'psp/http/',
      ),
    ).toEqual(['psp/wave/x.ts']);
  });

  it('les adaptateurs réels ne sont construits que par leurs fabriques', () => {
    const sites = (klass: string, allowed: string[], list = files) =>
      list
        .filter((file) => new RegExp(`\\bnew\\s+${klass}\\s*\\(`).test(code(file.text)))
        .map((file) => file.path)
        .filter((path) => !allowed.includes(path));
    const rules: Array<[string, string[]]> = [
      ['S3SealCopy', ['sealing/sealing.module.ts']],
      ['AwsKms', ['kms/kms.module.ts']],
      ['AwsKeyDestruction', ['kms/key-destruction.module.ts']],
      ['PayDunyaPspAdapter', ['psp/psp.providers.ts']],
      ['WavePspAdapter', ['psp/psp.providers.ts']],
      ['StripePspAdapter', ['psp/psp.providers.ts']],
      ['AwsSecretsManagerStore', ['psp/psp.providers.ts']],
    ];
    for (const [klass, allowed] of rules)
      expect({ klass, hors: sites(klass, allowed) }).toEqual({ klass, hors: [] });
    // Mutation : une construction ailleurs est vue.
    const mutated = [...files, { path: 'x/y.ts', text: 'const c = new S3SealCopy(client, cfg);' }];
    expect(sites('S3SealCopy', ['sealing/sealing.module.ts'], mutated)).toEqual(['x/y.ts']);
  });
});
