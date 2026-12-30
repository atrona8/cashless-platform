// Mission 9b, WP14 (règle 3 et 4 de CLAUDE.md) : chaque écart accepté ou renforcement de la mission est consigné.
// Ce test lit les documents du dépôt (aucune base) et échoue si :
//   - une entrée OP-N131 à OP-N149 manque dans POINTS_OUVERTS.md (tableaux et fiche) ou n'est reprise par aucun ADR ;
//   - un ADR-197 à ADR-214 manque, ou ne cite aucun OP ;
//   - une dette n'est pas reportée dans PRD.md et PROMPTS-A-ENVOYER.md ;
//   - un test cité dans ces fiches n'existe plus sous ce nom ;
//   - le code des alertes d'exploitation envoie quelque chose à une personne (limite d'OP-N132 : à mettre à jour avec
//     la mission 12b, qui lève la limite).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '../../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const OPS = Array.from({ length: 19 }, (_, i) => `OP-N${131 + i}`);
const ADRS = Array.from({ length: 18 }, (_, i) => `ADR-${197 + i}`);

// Section N du fichier des points ouverts, bornée à la section suivante (les missions suivantes ajoutent les leurs).
const sectionOf = (text: string, heading: string): string => {
  const start = text.indexOf(heading);
  const next = text.indexOf('\n## ', start + heading.length);
  return next === -1 ? text.slice(start) : text.slice(start, next + 1);
};

const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};

describe('consignation de la mission 9b', () => {
  const ops = read('docs/POINTS_OUVERTS.md');
  const adr = read('docs/DECISIONS_ADR.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');

  it.each(OPS)('%s : ligne du tableau, fiche et reprise par un ADR', (op) => {
    expect(ops).toMatch(new RegExp(`^\\| ${op} \\|`, 'm'));
    expect(ops).toMatch(new RegExp(`^### ${op} — `, 'm'));
    // OP-N149 est un trou dans la preuve, pas un écart accepté : aucun ADR.
    if (op !== 'OP-N149') expect(adr).toContain(op);
  });

  it.each(ADRS)('%s : fiche présente et rattachée à un OP', (id) => {
    const match = adr.match(
      new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
    );
    expect(match).not.toBeNull();
    expect(match![0]).toMatch(/OP-N\d+/);
  });

  it.each(OPS.filter((op) => op !== 'OP-N146'))(
    '%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md',
    (op) => {
      expect(prd).toContain(op);
      expect(prompts).toContain(op);
    },
  );

  it('les tests cités dans les fiches de la mission existent', () => {
    const start = ops.indexOf('## 10. Mission 9b');
    const adrStart = adr.indexOf('## ADR-197');
    const text = ops.slice(start) + adr.slice(adrStart);
    const names = new Set([...text.matchAll(/`([\w./-]+\.(?:spec\.ts|sql))`/g)].map((m) => m[1]!));
    const files = [
      ...walk(join(ROOT, 'apps/api/test')),
      ...walk(join(ROOT, 'packages/ledger-sql')),
      // Mission 11a (WP12) : les fiches de la 9b citent aussi `register.spec.ts` et
      // `commands-other.spec.ts` de l'outil de site ; ces fichiers existent sous `tools/`.
      ...walk(join(ROOT, 'tools/edge-admin/test')),
      // Mission 10a (WP11) : les fiches de la 10a (WP10, WP11) citent `production-refusals.spec.ts` de la passerelle, sous
      // `apps/gateway/test` ; le contrôle d'existence reste entier (le fichier doit y être).
      ...walk(join(ROOT, 'apps/gateway/test')),
      // Mission 14c (WP11) : les OP-N247 à OP-N255 citent le parcours de captures du back-office,
      // `apps/back-office/e2e/demo/captures.spec.ts` ; le contrôle d'existence reste entier.
      ...walk(join(ROOT, 'apps/back-office/e2e')),
    ].map((f) => relative(ROOT, f));
    const missing = [...names].filter((name) => {
      const base = name.split('/').pop()!;
      return !files.some((f) => f.endsWith(`/${base}`) && (name === base || f.endsWith(name)));
    });
    // `post-roles.sql` n'est pas un test : seul un nom de test ou de suite est cherché.
    expect(missing.filter((m) => /spec\.ts$|tests_/.test(m))).toEqual([]);
    expect(names.size).toBeGreaterThan(20);
  });

  it('OP-N132 : le code des alertes ne contient aucun envoi à une personne', () => {
    const dir = join(ROOT, 'apps/api/src/processes');
    const sources = walk(dir).filter((f) => f.endsWith('.ts'));
    const alertSources = [
      join(ROOT, 'apps/api/src/processes/ops-alerts.ts'),
      ...walk(join(ROOT, 'apps/api/src/processes/controls')).filter((f) => f.endsWith('.ts')),
      ...walk(join(ROOT, 'apps/api/src/sealing')).filter((f) => f.endsWith('.ts')),
    ].filter((f) => existsSync(f));
    expect(alertSources.length).toBeGreaterThan(1);
    expect(sources.length).toBeGreaterThan(0);
    const sender =
      /OtpSender|nodemailer|sendgrid|twilio|axios|node-fetch|\bfetch\(|from 'node:https?'|from 'https?'|slack|webhook/i;
    for (const file of alertSources)
      expect({
        file: relative(ROOT, file),
        sends: sender.test(readFileSync(file, 'utf8')),
      }).toEqual({
        file: relative(ROOT, file),
        sends: false,
      });
    // Le seul canal en dehors de l'audit et du journal : la notification de la base.
    expect(readFileSync(alertSources[0]!, 'utf8')).toContain('ops_raise_alert');
    expect(readFileSync(alertSources[0]!, 'utf8')).toContain('pg_notify');
  });
});

// Mission 11b, WP11 (cycle 2, OP-N194 levé) : même contrôle pour OP-N185 à OP-N198 et ADR-235, ADR-236.
describe('consignation de la mission 11b', () => {
  const OPS_11B = Array.from({ length: 14 }, (_, i) => `OP-N${185 + i}`);
  const ops = read('docs/POINTS_OUVERTS.md');
  const adr = read('docs/DECISIONS_ADR.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');
  const section15 = sectionOf(ops, '## 15. Mission 11b');

  it.each(OPS_11B)('%s : ligne du tableau, fiche du §15 et reprise par ADR-236', (op) => {
    expect(ops).toMatch(new RegExp(`^\\| ${op} \\|`, 'm'));
    expect(section15).toMatch(new RegExp(`^- \\*\\*${op}[ .(]`, 'm'));
    const adr236 = adr.slice(adr.indexOf('## ADR-236'));
    expect(adr236).toContain(op);
  });

  it.each(OPS_11B)('%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md', (op) => {
    expect(prd).toContain(op);
    expect(prompts).toContain(op);
  });

  it.each(['ADR-235', 'ADR-236'])('%s : fiche présente et rattachée à un OP', (id) => {
    const match = adr.match(
      new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
    );
    expect(match).not.toBeNull();
    expect(match![0]).toMatch(/OP-N\d+/);
  });

  it('OP-N170 est levé par la mission 11b ; OP-N194 est levé', () => {
    expect(ops).toMatch(/^\| OP-N170 \|.*\*\*levé\*\* le 25\/11\/2026/m);
    expect(ops).toMatch(/^\| OP-N194 \|.*\*\*Levé le 25\/11\/2026\*\*/m);
  });

  it('OP-N185 bloque la production (confirmé par le porteur)', () => {
    expect(ops).toMatch(/^\| OP-N185 \|.*\| Non \| \*\*Oui\*\* \(confirmé par le porteur/m);
  });

  it('les tests cités dans le §15 existent', () => {
    const names = new Set(
      [...section15.matchAll(/`([\w./-]+\.(?:spec\.ts|sql))`/g)].map((m) => m[1]!),
    );
    const files = [
      ...walk(join(ROOT, 'apps/api/test')),
      ...walk(join(ROOT, 'packages/ledger-sql')),
    ].map((f) => relative(ROOT, f));
    const missing = [...names].filter((name) => {
      const base = name.split('/').pop()!;
      return !files.some((f) => f.endsWith(`/${base}`));
    });
    expect(missing.filter((m) => /spec\.ts$|tests_/.test(m))).toEqual([]);
    expect(names.size).toBeGreaterThan(10);
  });
});

// Mission 12b-1, WP13 (règle 3 de CLAUDE.md) : OP-N199 à OP-N212 et ADR-237 à ADR-240.
// Aucune base : lit les documents et deux fichiers de code dont l'état est une limite consignée
// (exception Android, extensions Apple).
describe('consignation de la mission 12b-1', () => {
  const OPS_12B1 = Array.from({ length: 14 }, (_, i) => `OP-N${199 + i}`);
  // Chaque OP est repris par l'ADR qui porte son écart ou sa limite.
  const ADR_OF: Record<string, string> = {
    'OP-N199': 'ADR-238',
    'OP-N200': 'ADR-238',
    'OP-N201': 'ADR-238',
    'OP-N202': 'ADR-239',
    'OP-N203': 'ADR-239',
    'OP-N212': 'ADR-238',
  };
  const ops = read('docs/POINTS_OUVERTS.md');
  const adr = read('docs/DECISIONS_ADR.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');
  const section16 = sectionOf(ops, '## 16. Mission 12b-1');
  const adrSection = (id: string): string => {
    const match = adr.match(
      new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
    );
    expect(match).not.toBeNull();
    return match![0];
  };

  it('le §16 existe et les OP sont numérotés sans trou ni doublon', () => {
    expect(section16.startsWith('## 16. Mission 12b-1')).toBe(true);
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    expect(rows.filter((op) => op === 'OP-N198')).toHaveLength(1);
    for (const op of OPS_12B1) expect(rows.filter((r) => r === op)).toHaveLength(1);
    // La 12b-2 ajoute OP-N213 à OP-N217, la mission A OP-N218 à OP-N221 (§18) : au-delà, un numéro non consigné
    // échoue. La mission B ajoute OP-N222 à OP-N229 (§19). La mission J ajoute OP-N236 à OP-N245 (OP-N245 : revue post-fusion, ADR-314).
    // La mission 14b ajoute OP-N246 (ADR-317), la mission 14c OP-N247 à OP-N255 (ADR-318).
    // Mission 14d : OP-N256 à OP-N261 (ADR-319), OP-N262 (revue post-fusion).
    // Mission 14e : OP-N263 à OP-N270 (ADR-320). Mission 14f : OP-N271 à OP-N285 (ADR-321 à ADR-325).
    // Mission 14h : OP-N286 à OP-N289 (ADR-326, ADR-327). Mission 14i : OP-N290 à OP-N295 (ADR-328).
    // CI, job court (09/12/2026) : OP-N296 (ADR-329). Mission 14k : OP-N297 à OP-N299 (ADR-330), OP-N300 (ADR-331),
    // OP-N301 (limite sans ADR), OP-N302 (revue post-fusion).
    // Mission 14m : OP-N303 à OP-N312 (ADR-332 à ADR-339), OP-N313 à OP-N315 (ADR-340, WP15), mission W : OP-N316 à OP-N320 (ADR-341 à ADR-343).
    // OP-N321 : démo PSP réels (PR #56, ADR-345) ; OP-N322 : comptes du personnel créés par le back-office (ADR-346) ;
    // OP-N323 : identifiants PSP saisis dans le back-office (ADR-348).
    // Mission C : OP-N324, OP-N325 (ADR-351, ADR-352). Mission K : OP-N326 à OP-N328 (ADR-353 à ADR-355),
    // OP-N329 (ADR-356), OP-N330 (revue post-fusion, ADR-357).
    // Mission E (personnel et droits) : OP-N331 à OP-N344 (ADR-358 à ADR-371) ; consignés par `consignation-e.spec.ts`.
    // Mission AU : OP-N345 à OP-N347 (reprise de la PR #68, ADR-373 à ADR-375), OP-N348 et OP-N349 (ADR-377,
    // ADR-378), OP-N350 et OP-N351 (ADR-379, ADR-380), OP-N352 et OP-N353 (dettes de WP16 et de WP07) ; consignés par
    // `consignation-au.spec.ts`.
    // Revue de la spécification v3 (PR #73) : OP-N354 à OP-N366 (§20, ADR-383 à ADR-393).
    // Revue post-fusion de la mission AU (PR #76) : OP-N367 à OP-N370.
    // Phase 3 de l’audit : OP-N371 et OP-N372 (ADR-398), OP-N373 (ADR-399), OP-N374 (ADR-401), OP-N375 (ADR-404), OP-N376 (ADR-406).
    // Mission 14o : OP-N377 (ADR-410). Mission RS : OP-N378 (ADR-413), OP-N379 (WP05), OP-N380 (mission AR), OP-N381 (WP14),
    // OP-N382 à OP-N384 (ADR-420), OP-N385 (ADR-422), OP-N386 (ADR-426).
    // Mission MU : OP-N387 (ADR-429), OP-N388 (ADR-430).
    // Mission AL : OP-N407 (ADR-433), OP-N408 (ADR-434), OP-N409 (ADR-435), OP-N410 (ADR-436), OP-N411 (sans ADR),
    // OP-N412 (ADR-440), OP-N413 (ADR-441), OP-N414 (ADR-443).
    // OP-N415 (ADR-441), OP-N416, OP-N417 (ADR-447), OP-N418, OP-N419 (ADR-444, ADR-433), OP-N420 (ADR-448), OP-N421 (ADR-449) ;
    // OP-N422 à OP-N435 : limites consignées à la clôture de la mission (WP19).
    // Reprise de la PR #86 : OP-N436 à OP-N450 (ADR-456 à ADR-470), OP-N451 (ADR-457), OP-N452 (ADR-460), OP-N453 (ADR-462).
    // Mission RE : OP-N454 à OP-N456 (ADR-475), OP-N457 (ADR-476), OP-N458 à OP-N467 (relectures et parcours, sans ADR).
    // Mission PE : OP-N468, OP-N469 (ADR-477), OP-N470, OP-N471 (antérieurs à PE, trouvés en cours de mission).
    expect(rows.filter((r) => Number(r.slice(4)) > 388)).toEqual(
      Array.from({ length: 471 - 407 + 1 }, (_, i) => `OP-N${407 + i}`),
    );
  });

  it.each(OPS_12B1)('%s : ligne du tableau, fiche du §16 et reprise par un ADR', (op) => {
    expect(ops).toMatch(new RegExp(`^\\| ${op} \\|`, 'm'));
    expect(section16).toMatch(new RegExp(`^- \\*\\*${op}[ .(]`, 'm'));
    expect(adrSection(ADR_OF[op] ?? 'ADR-240')).toContain(op);
  });

  it.each(OPS_12B1)('%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md', (op) => {
    expect(prd).toContain(op);
    expect(prompts).toContain(op);
  });

  it.each(['ADR-237', 'ADR-238', 'ADR-239', 'ADR-240'])(
    '%s : fiche présente, rattachée à un OP, avec risque ou raison et report',
    (id) => {
      const text = adrSection(id);
      expect(text).toMatch(/OP-N\d+/);
      expect(text).toMatch(/\*\*Report\.\*\*/);
      if (id !== 'ADR-237') expect(text).toMatch(/Mission qui le lève|Missions qui les lèvent/);
    },
  );

  it('ADR-237 porte la ligne lue par check-baseline-decision.mjs (D9)', () => {
    expect(adrSection('ADR-237')).toMatch(/^Décision du porteur : 26\/11\/2026 ADR-237$/m);
  });

  it('les écarts de sécurité ont un risque, une mission et une condition de levée', () => {
    for (const id of ['ADR-238', 'ADR-239']) {
      const text = adrSection(id);
      expect(text).toMatch(/\*\*Risque\.\*\*/);
      expect(text).toMatch(/\*\*Mission qui le lève\.\*\*/);
      expect(text).toMatch(/\*\*Condition de levée\.\*\*/);
      expect(text).toMatch(/\*\*Test de borne/);
    }
  });

  it('décisions du porteur du 27/11/2026 (OP-N202, OP-N203, mission 13)', () => {
    const row = (op: string) => ops.match(new RegExp(`^\\| ${op} \\|.*$`, 'm'))![0];
    expect(row('OP-N203')).toContain('Décision du porteur : 27/11/2026');
    expect(row('OP-N202')).toContain('Décision du porteur : 27/11/2026');
    expect(row('OP-N202')).not.toMatch(/proposition de l'Agent/);
    expect(adrSection('ADR-239')).not.toMatch(/proposition de l'Agent/);
    expect(prompts).toMatch(/proposé, en attente du porteur/);
    for (const op of ['OP-N207', 'OP-N208', 'OP-N211'])
      expect(row(op)).toContain('Mission 13 (décision du porteur du 27/11/2026)');
    expect(row('OP-N205')).toMatch(/puis décision du porteur/);
    expect(row('OP-N205')).not.toContain('Mission 13');
    expect(row('OP-N209')).toContain('`S3SealCopy`');
    expect(adrSection('ADR-240')).not.toMatch(/ou décision du porteur/);
  });

  it('Apple et RKP sont reportés à la mission 12 dans PROMPTS et PRD', () => {
    const mission12 = prompts.slice(
      prompts.indexOf('## Mission 12 — App terminal'),
      prompts.indexOf('## Mission 12b — '),
    );
    expect(mission12).toContain('OP-N202');
    expect(mission12).toContain('OP-N203');
    expect(mission12).toContain('apple_validation_category_01');
    expect(prd).toMatch(/OP-N203[^]*mission 12/);
  });

  it('OP-N212 : exemple de hash PayDunya à confirmer, bloque la mise en production de PayDunya', () => {
    expect(ops).toMatch(/^\| OP-N212 \|.*\| Mission 12b \(essai réel/m);
    expect(section16).toContain('27/11/2026');
    expect(adrSection('ADR-238')).toContain('OP-N212');
    expect(prd).toMatch(/OP-N212[^]*essai réel/);
    expect(prompts).toMatch(/OP-N212\*\*[^]*essai réel/);
  });

  it('OP-N209 bloque la production et la liste des services essayés est vide', () => {
    expect(ops).toMatch(/^\| OP-N209 \|.*\| Non \| \*\*Oui\*\* \|/m);
    const list = read('apps/api/src/external-services/production-enabled.ts');
    expect(list).toMatch(/PRODUCTION_ENABLED_SERVICES: readonly ExternalService\[\] = \[\];/);
  });

  it('les tests cités dans le §16 existent', () => {
    // Les tests manquants (OP-N202, OP-N203, OP-N207) sont nommés sans apostrophes inversées.
    const names = new Set(
      [...section16.matchAll(/`([\w./-]+\.(?:spec\.ts|sql))`/g)].map((m) => m[1]!),
    );
    const files = [
      ...walk(join(ROOT, 'apps/api/test')),
      ...walk(join(ROOT, 'packages/ledger-sql')),
    ].map((f) => relative(ROOT, f));
    const missing = [...names].filter((name) => {
      const base = name.split('/').pop()!;
      return !files.some((f) => f.endsWith(`/${base}`));
    });
    expect(missing).toEqual([]);
    expect(names.size).toBeGreaterThan(15);
  });

  it('OP-N202 : l’exception Android reste limitée à une seule racine', () => {
    const src = read('apps/api/src/attestation/android-key-attestation.ts');
    expect(src).toContain('settings.expiredExemptRootKeys ?? [GOOGLE_FACTORY_ROOT_SPKI_SHA256]');
    // Une seule empreinte de 64 caractères hexadécimaux : celle de la racine d'usine.
    expect(src.match(/\b[0-9a-f]{64}\b/g)).toHaveLength(1);
  });

  it('OP-N203 : App Attest ne contrôle pas encore les extensions Apple (mission 12)', () => {
    for (const file of ['ios-app-attest.ts', 'ios-app-attest-assertion.ts']) {
      const src = read(`apps/api/src/attestation/${file}`);
      expect(src).not.toContain('apple_validation_category_01');
      expect(src).not.toContain('apple_bundle_version_01');
    }
  });
});

// Mission 12b-2, WP08 (règle 3 de CLAUDE.md) : OP-N213 (écart C-006) à OP-N217, ADR-241 et ADR-242, OP-N73 levé
// côté code. Aucune base : lit les documents et le test d'architecture dont la liste d'exemption est une limite
// consignée. Un OP ou un ADR retiré, ou une exemption ajoutée sans consignation, fait échouer ce bloc.
describe('consignation de la mission 12b-2', () => {
  const OPS_12B2 = ['OP-N213', 'OP-N214', 'OP-N215', 'OP-N216', 'OP-N217'];
  const ADR_OF_12B2: Record<string, string> = {
    'OP-N213': 'ADR-241',
    'OP-N214': 'ADR-242',
    'OP-N215': 'ADR-242',
    'OP-N216': 'ADR-242',
    'OP-N217': 'ADR-242',
  };
  const ops = read('docs/POINTS_OUVERTS.md');
  const adr = read('docs/DECISIONS_ADR.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');
  const section17 = sectionOf(ops, '## 17. Mission 12b-2');
  const row = (op: string): string => ops.match(new RegExp(`^\\| ${op} \\|.*$`, 'm'))![0];
  const adrSection = (id: string): string => {
    const match = adr.match(
      new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
    );
    expect(match).not.toBeNull();
    return match![0];
  };
  // Les documents sont rédigés avec des retours à la ligne : les phrases se cherchent sur le texte aplati.
  const flat = (text: string): string => text.replace(/\s*\n[\s>]*/g, ' ');
  const adrFlat = (id: string): string => flat(adrSection(id));

  it('le §17 existe et OP-N213 à OP-N217 sont numérotés sans trou ni doublon', () => {
    expect(section17.startsWith('## 17. Mission 12b-2')).toBe(true);
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    for (const op of OPS_12B2) expect(rows.filter((r) => r === op)).toHaveLength(1);
  });

  it.each(OPS_12B2)('%s : ligne du tableau, fiche du §17 et reprise par un ADR', (op) => {
    expect(row(op)).toContain('12b-2');
    expect(section17).toMatch(new RegExp(`^- \\*\\*${op}[ .(]`, 'm'));
    expect(adrSection(ADR_OF_12B2[op]!)).toContain(op);
  });

  it.each(OPS_12B2)('%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md', (op) => {
    expect(prd).toContain(op);
    expect(prompts).toContain(op);
  });

  it('ADR-241 : ligne lue par check-baseline-decision.mjs seule sur sa ligne, D1 à D5 et décision A', () => {
    expect(adrSection('ADR-241')).toMatch(/^Décision du porteur : 30\/11\/2026 ADR-241$/m);
    const text = adrFlat('ADR-241');
    for (const decision of ['**D1.**', '**D2.**', '**D3.**', '**D4.**', '**D5 ', '**Décision A '])
      expect(text).toContain(decision);
    expect(text).toContain('OP-N213');
    expect(text).toContain('cli/device-keys.ts');
    expect(text).toMatch(/\*\*Report\.\*\*/);
    // Numérotation : la SPEC 2.0 réutilise ADR-233 à ADR-241 avec un autre sens, rien n'est renuméroté.
    expect(text).toContain('PR #31');
    expect(text).toContain('ADR-243 à ADR-306');
    expect(text).toMatch(/\*\*Mission qui le lève\.\*\*/);
    expect(text).toMatch(/\*\*Condition de levée\.\*\*/);
    expect(text).toMatch(/\*\*Risque\.\*\*/);
    expect(text).toMatch(/\*\*Test de borne\*\*/);
  });

  it('ADR-242 : limites rattachées à OP-N214 à OP-N217, avec leur report', () => {
    const text = adrFlat('ADR-242');
    for (const op of ['OP-N214', 'OP-N215', 'OP-N216', 'OP-N217']) expect(text).toContain(op);
    expect(text).toMatch(/\*\*Report\.\*\*/);
    expect(text).toMatch(/Missions qui les lèvent/);
  });

  it('OP-N73 et ADR-119 : levé côté code, en attente de l’essai réel, sans texte effacé', () => {
    expect(row('OP-N73')).toMatch(/levé côté code, en attente de l'essai réel/);
    expect(row('OP-N73')).toContain('Reste à la 12b');
    expect(row('OP-N73')).toMatch(/\*\*Oui\*\* \(démarrage refusé en production\)/);
    const fiche = flat(ops.slice(ops.indexOf('### OP-N73 —'), ops.indexOf('### OP-N74 —')));
    expect(fiche).toContain('Aucun en production tant que la garde tient');
    expect(fiche).toMatch(/levé côté code, en attente de l'essai réel/);
    const adr119 = adrFlat('ADR-119');
    expect(adr119).toMatch(/levé côté code par la mission 12b-2, en attente de l'essai réel/);
    expect(adr119).toContain('**bloque la production**');
    expect(flat(prompts)).toMatch(/OP-N73 levé côté code, en attente de l'essai réel/);
    expect(flat(prd)).toMatch(/OP-N73 est levé côté code, en attente de l'essai réel/);
  });

  // Décisions du porteur du 01/12/2026 : chaque classement (bloque la production ou non, mission) est gardé.
  // Une ligne change de classement, ou redevient une proposition : ce test échoue.
  const DECISION = '**décision du porteur du 01/12/2026**';
  const classement = (op: string): { bloque: string; mission: string } => {
    const cells = row(op).split(/\s\|\s/);
    // `| OP | texte | levé | bloque | mission |` : les deux dernières cellules.
    return {
      bloque: cells[cells.length - 2]!,
      mission: cells[cells.length - 1]!.replace(/\s*\|$/, ''),
    };
  };

  it.each(['OP-N213', 'OP-N214', 'OP-N215', 'OP-N216'])(
    '%s : ne bloque pas la production, mission 13, décision du porteur du 01/12/2026',
    (op) => {
      const { bloque, mission } = classement(op);
      expect(bloque).toMatch(/^Non \(/);
      expect(bloque).not.toContain('Oui');
      expect(bloque).toContain(DECISION);
      expect(mission).toMatch(/mission 13/i);
      expect(mission).toContain(DECISION);
      expect(row(op)).not.toMatch(/en attente|proposition|À décider/i);
    },
  );

  it('OP-N213 : réexamen à l’audit de sécurité externe ; le porteur a classé, pas de ligne de décision', () => {
    expect(classement('OP-N213').mission).toContain('audit de sécurité externe');
    expect(row('OP-N213')).not.toMatch(/Décision du porteur :/);
    expect(adrFlat('ADR-241')).toMatch(
      /Classement « bloque la production »\.\*\* `Non`, \*\*décision du porteur du 01\/12\/2026/,
    );
    expect(adrFlat('ADR-241')).not.toMatch(
      /en attente de confirmation|Le porteur n'a pas encore classé/,
    );
    expect(flat(section17)).toContain(
      'Bloque la production : Non, décision du porteur du 01/12/2026',
    );
    expect(flat(prompts)).toMatch(
      /OP-N213[^]*« bloque la production » : `Non` \(décision du porteur du 01\/12\/2026\)/,
    );
    expect(flat(prd)).toMatch(
      /mission 13\*\*, réexamen à l'audit de sécurité externe ;\s*« bloque la production » : `Non`/,
    );
  });

  it('OP-N215 : point (2) accepté avec test à écrire en mission 13 ; point (6) sorti en OP-N217', () => {
    expect(classement('OP-N215').mission).toContain(
      'point (2) accepté, test à écrire en mission 13',
    );
    expect(row('OP-N215')).toContain('sortie en OP-N217');
    const fiche = flat(
      section17.slice(section17.indexOf('- **OP-N215.**'), section17.indexOf('- **OP-N216.**')),
    );
    expect(fiche).toContain('accepté par le porteur le 01/12/2026');
    expect(fiche).toContain('test à écrire en mission 13');
    expect(fiche).toContain('(6) **Clé retirée gardée sans borne codée**');
    expect(fiche).toContain('sorti en OP-N217');
    expect(fiche).toContain('le point (6) en sort, OP-N217');
  });

  it('OP-N217 : bloque la production (Oui), mission 13, condition de levée, rattaché à ADR-242', () => {
    const { bloque, mission } = classement('OP-N217');
    expect(bloque).toMatch(/^\*\*Oui\*\* \(/);
    expect(bloque).toContain(DECISION);
    expect(mission).toMatch(/^Mission 13/);
    expect(mission).toContain('borne codée');
    expect(mission).toContain('Clé compromise');
    const fiche = flat(
      section17.slice(
        section17.indexOf('- **OP-N217.**'),
        section17.indexOf('### OP-N73, OP-N209'),
      ),
    );
    expect(fiche).toContain('**Bloque la production : Oui.**');
    expect(fiche).toContain('**Mission qui le lève : mission 13.**');
    expect(fiche).toContain('Condition de levée');
    expect(fiche).toContain('Rattaché à ADR-242');
    const adr242 = adrFlat('ADR-242');
    expect(adr242).toMatch(/OP-N217 : bloque la production \(Oui\)\*\*, mission 13/);
    expect(adr242).toContain('Clé compromise');
    expect(adr242).toContain('décision du porteur du 01/12/2026');
  });

  it('OP-N217 : test de borne cité (au plus quatre clés ; clé sortie de la liste refusée) et existant', () => {
    const fiche = flat(
      section17.slice(
        section17.indexOf('- **OP-N217.**'),
        section17.indexOf('### OP-N73, OP-N209'),
      ),
    );
    expect(fiche).toContain('`public-keys.spec.ts`');
    expect(fiche).toContain('`rotation.spec.ts`');
    const keys = read('apps/api/test/unit/device-keys/public-keys.spec.ts');
    expect(keys).toContain("it('5 entrées : refus'");
    expect(keys).toContain("it('5 clés : refus'");
    expect(keys).toContain('4 autorités au plus');
    expect(keys).toContain('4 clés au plus');
    const rotation = read('apps/api/test/integration/devices/rotation.spec.ts');
    expect(rotation).toMatch(/it\('4\. sortie de liste/);
    expect(rotation).toMatch(/it\('3\. clé retirée/);
  });

  it('OP-N217 : reporté dans PRD.md et PROMPTS-A-ENVOYER.md (mission 13, bloque la production)', () => {
    const mission13 = prompts.slice(prompts.indexOf('## Mission 13 — Recette V1'));
    expect(flat(mission13)).toMatch(/OP-N217[^]*bloque la production/);
    expect(flat(mission13)).toContain('« Clé compromise »');
    expect(flat(prompts)).toMatch(/OP-N214 à OP-N217/);
    expect(flat(prd)).toMatch(
      /OP-N217 \(clé retirée parce que compromise, sans borne codée\) bloque la production\*\*/,
    );
    expect(flat(prd)).toContain('« Clé compromise »');
  });

  it('plus aucune proposition « en attente du porteur » pour OP-N213 à OP-N217', () => {
    const zones = [
      flat(section17),
      adrFlat('ADR-241').slice(adrFlat('ADR-241').indexOf('Écart de sécurité C-006')),
      adrFlat('ADR-242'),
      ...OPS_12B2.map(row),
    ];
    for (const zone of zones)
      expect(zone).not.toMatch(
        /en attente (de confirmation )?du porteur|proposé, en attente|Proposition, non décisive/,
      );
  });

  it('OP-N209 : deux services de plus, tag-keys démarre avec le seul JWKS, S3SealCopy conservé', () => {
    const line = row('OP-N209');
    expect(line).toContain('`S3SealCopy`');
    expect(line).toContain('device-ca');
    expect(line).toContain('device-token-signer');
    expect(line).toMatch(/`tag-keys` démarre en production avec le seul JWKS/);
    expect(line).toMatch(/\| Non \| \*\*Oui\*\* \|/);
    expect(adrFlat('ADR-241')).toMatch(/`tag-keys` démarre en production avec le seul JWKS/);
  });

  it('la liste fermée des exemptions de la décision A est celle que OP-N213 et ADR-241 citent', () => {
    const arch = read('apps/api/test/unit/architecture.spec.ts');
    const list = arch.match(/const FACTORY_EXEMPT: readonly string\[\] = \[([^\]]*)\];/);
    expect(list).not.toBeNull();
    const paths = [...list![1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    expect(paths).toEqual(['cli/device-keys.ts']);
    for (const path of paths) {
      expect(section17).toContain(path);
      expect(adrSection('ADR-241')).toContain(path);
    }
  });

  it('PRODUCTION_ENABLED_SERVICES reste vide : device-ca et device-token-signer non levés', () => {
    const list = read('apps/api/src/external-services/production-enabled.ts');
    expect(list).toMatch(/PRODUCTION_ENABLED_SERVICES: readonly ExternalService\[\] = \[\];/);
  });

  it('les tests cités dans le §17 existent', () => {
    const names = new Set(
      [...section17.matchAll(/`([\w./-]+\.(?:spec\.ts|sql))`/g)].map((m) => m[1]!),
    );
    const files = walk(join(ROOT, 'apps/api/test')).map((f) => relative(ROOT, f));
    const missing = [...names].filter((name) => {
      const base = name.split('/').pop()!;
      return !files.some((f) => f.endsWith(`/${base}`));
    });
    expect(missing).toEqual([]);
    expect(names.size).toBeGreaterThan(15);
  });

  it('les documents de passation et de services sont présents', () => {
    for (const path of ['docs/passation-12b-2/preuves.md', 'docs/passation-12b-2/note-equipes.md'])
      expect(existsSync(join(ROOT, path))).toBe(true);
    const services = read('docs/SERVICES-EXTERNES.md');
    expect(services).toContain('`device-ca`');
    expect(services).toContain('`device-token-signer`');
    expect(services).toMatch(/Une seule personne lance `create-token-key` à la fois/);
  });
});

// Mission 14f, WP13 (règles 3 et 4 de CLAUDE.md) : OP-N271 à OP-N285 et ADR-321 à ADR-325. Aucune base : lit les
// documents et quelques fichiers de code dont l'état est une limite consignée. Un OP ou un ADR retiré, ou une limite
// élargie sans mise à jour de ces fiches, fait échouer ce bloc.
describe('consignation de la mission 14f', () => {
  const OPS_14F = Array.from({ length: 15 }, (_, i) => `OP-N${271 + i}`);
  const ADRS_14F = ['ADR-321', 'ADR-322', 'ADR-323', 'ADR-324', 'ADR-325'];
  // Écarts qui affaiblissent la sécurité : ADR qui les porte.
  const ADR_OF_14F: Record<string, string> = {
    'OP-N271': 'ADR-322',
    'OP-N275': 'ADR-323',
    'OP-N277': 'ADR-321',
    'OP-N278': 'ADR-323',
  };
  const ops = read('docs/POINTS_OUVERTS.md');
  const adr = read('docs/DECISIONS_ADR.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');
  const row = (op: string): string => ops.match(new RegExp(`^\\| ${op} \\|.*$`, 'm'))![0];
  const adrSection = (id: string): string => {
    const match = adr.match(
      new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
    );
    expect(match).not.toBeNull();
    return match![0];
  };

  it.each(OPS_14F)('%s : ligne du tableau, une seule fois, avec un porteur de la levée', (op) => {
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    expect(rows.filter((r) => r === op)).toHaveLength(1);
    expect(row(op).split(' | ').length).toBeGreaterThanOrEqual(4);
  });

  it.each(OPS_14F)('%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md', (op) => {
    // PRD.md cite la plage OP-N271 à OP-N285 et chaque numéro utile ; un OP absent des deux échoue.
    expect(prd).toContain(op);
    expect(prompts).toContain(op);
  });

  it.each(ADRS_14F)('%s : fiche présente et rattachée à un OP', (id) => {
    expect(adrSection(id)).toMatch(/OP-N\d+/);
  });

  it('chaque écart de sécurité accepté a un risque, une mission, une condition de levée et un test de borne', () => {
    for (const [op, id] of Object.entries(ADR_OF_14F)) {
      const text = adrSection(id).replace(/\s*\n\s*/g, ' ');
      expect(text).toContain(op);
      expect(text).toMatch(/\*\*Risque\.?\*\*/);
      expect(text).toMatch(/\*\*Mission qui le lève\.\*\*/);
      expect(text).toMatch(/\*\*Condition de levée\.\*\*/);
      expect(text).toMatch(/\*\*Test de borne\.?\*\*/);
    }
  });

  it('ADR-321 porte la ligne lue par check-baseline-decision.mjs', () => {
    expect(adrSection('ADR-321')).toMatch(/^Décision du porteur : 07\/12\/2026 ADR-321$/m);
  });

  it('OP-N271 et OP-N279 bloquent la production, OP-N275 et OP-N272 non', () => {
    expect(row('OP-N271')).toMatch(/\| Non \| \*\*Oui\*\* \|/);
    expect(row('OP-N279')).toMatch(/\| Non \| \*\*Oui\*\* \|/);
    expect(row('OP-N275')).toMatch(/\| Non \| Non \|/);
    expect(row('OP-N272')).toMatch(/\| Non \| Non tant que `NONE`/);
  });

  it('OP-N285 : levé seulement avec la preuve de bout en bout nommée', () => {
    // Levé le 07/12/2026 après l'essai réel (accord du porteur) : la ligne doit citer le parcours qui le prouve.
    expect(row('OP-N285')).toContain('levé le 07/12/2026');
    expect(row('OP-N285')).toContain('apps/back-office/e2e/demo/op-n285.spec.ts');
    expect(row('OP-N285')).toContain('[200, 401 REAUTH_REQUIRED, 200]');
  });

  it('OP-N280 : la liste des relectures humaines cite les fichiers de sécurité de la mission', () => {
    const list = row('OP-N280');
    for (const file of [
      'smtp-vault.ts',
      '0111_operator_email_settings.sql',
      'smtp-host-guard.ts',
      'smtp-mail-sender.ts',
      'recent-auth.guard.ts',
      'oidc-verifier.ts',
      'contract-baseline.json',
      'pin-dialog.tsx',
      'enrollment-dialog.tsx',
      'email-settings-form.tsx',
    ])
      expect(list).toContain(file);
    for (const file of list.matchAll(/`((?:apps|packages|tools)\/[\w./[\]-]+)`/g))
      expect(existsSync(join(ROOT, file[1]!))).toBe(true);
  });

  it('OP-N271 : le coffre SMTP n’importe rien de kms/ ni aucun droit KMS n’est ajouté', () => {
    const src = read('apps/api/src/operator-settings/smtp-vault.ts');
    expect(src).not.toMatch(/from '[^']*\/kms\//);
    expect(src).not.toMatch(/DataKeyPort|DecryptPort|KmsClient/);
  });

  // La mission 14i ajoute la réauthentification aux écritures de la redevance et des jours fermés (NFR-003 de la
  // 14i, renforcement) : la liste s'allonge, les autres écritures du personnel restent sans (OP-N277). La 14k l'ajoute
  // au retrait d'un administrateur de la plateforme (`revokePlatformAdmin`, ADR-330). La 14m (ADR-332) en ajoute cinq :
  // la liste finale (WP15) est exacte, dans les deux sens (un contrôleur imprévu ou manquant fait échouer).
  it('OP-N277 : seuls les contrôleurs listés exigent l’authentification récente', () => {
    const using = walk(join(ROOT, 'apps/api/src'))
      .filter((f) => f.endsWith('.controller.ts'))
      .filter((f) => /@RequireRecentAuth\(/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(ROOT, f))
      .sort();
    const existing = [
      'apps/api/src/identity/users/platform-admins.list.controller.ts',
      'apps/api/src/operator-settings/email-settings.controller.ts',
      'apps/api/src/operator-settings/mail/test-email.controller.ts',
      'apps/api/src/platform/closed-days/closed-days.controller.ts',
      'apps/api/src/royalty/royalty.controller.ts',
    ];
    // Ajoutés par la 14m (§ 6 de interfaces-lots.md) : validation SUP-08 (WP03), déblocage OPE-14 (WP04, contrôleur
    // existant), compte SMS (WP06), audit d'un prestataire et code du caissier (WP09).
    const planned14m = [
      'apps/api/src/audit/operator-audit-read.controller.ts',
      'apps/api/src/chargebacks/chargebacks.controller.ts',
      'apps/api/src/identity/cashier-access/cashier-access.controller.ts',
      'apps/api/src/operator-settings/sms/sms-account.controller.ts',
      'apps/api/src/sale-reversal-requests/sale-reversal-requests.controller.ts',
    ];
    // Mission E (WP14, FR-017) : créer, attribuer, retirer, désactiver, réactiver (`users`, `user-lifecycle`), PIN et
    // création de vendeur (`vendors`), création de commerçant (`tenant`). Le renvoi du code (`cashier-access`) est déjà
    // listé ci-dessus ; `consignation-e.spec.ts` rejoue chaque opération sans authentification récente.
    const plannedE = [
      'apps/api/src/identity/users/user-lifecycle.controller.ts',
      'apps/api/src/identity/users/users.controller.ts',
      'apps/api/src/organization/tenant/tenant.controller.ts',
      'apps/api/src/vendors/vendors.controller.ts',
    ];
    // Mission AU (WP16, ADR-380) : administrateurs du commerçant (MCH-08), trois écritures à réauthentification récente.
    const plannedAU = ['apps/api/src/merchants/merchant-admins.controller.ts'];
    // Mission RS (ADR-424, renforcement) : `exportPayoutBatch`, fichier des versements.
    const plannedRS = ['apps/api/src/payouts/payout-batches.controller.ts'];
    // Mission AL (WP13, ADR-434, contrat A7) : réglage des comptes SMS, lecture et écriture (renforcement).
    const plannedAL = ['apps/api/src/operator-settings/sms/sms-policy.controller.ts'];
    const allowed = new Set([
      ...existing,
      ...planned14m,
      ...plannedE,
      ...plannedAU,
      ...plannedRS,
      ...plannedAL,
    ]);
    expect(using.filter((f) => !allowed.has(f))).toEqual([]);
    expect([...allowed].filter((f) => !using.includes(f))).toEqual([]);
  });

  it('OP-N278 : la garde anti-SSRF ne couvre pas encore SIIT, 64:ff9b:1::/48 ni fec0::/10', () => {
    const src = read('apps/api/src/operator-settings/mail/smtp-host-guard.ts');
    expect(src).not.toContain('64:ff9b:1');
    expect(src).not.toMatch(/fec0/i);
  });

  it('OP-N275 : le limiteur d’essais reste en mémoire du processus', () => {
    const src = read('apps/api/src/operator-settings/mail/test-email.limiter.ts');
    expect(src).toContain('new Map<string, number[]>()');
    expect(src).not.toMatch(/from '[^']*(database|repository|pg)[^']*'/);
  });

  it('OP-N279 : mail.smtp reste hors PRODUCTION_ENABLED_SERVICES', () => {
    const list = read('apps/api/src/external-services/production-enabled.ts');
    expect(list).toMatch(/PRODUCTION_ENABLED_SERVICES: readonly ExternalService\[\] = \[\];/);
    const services = read('docs/SERVICES-EXTERNES.md');
    for (const word of ['mail.smtp', 'SMTP_KEYRING', 'SMTP_ACTIVE_KID', 'MAIL_SMTP_REAL'])
      expect(services).toContain(word);
  });
});

describe('clôture de la mission AL : chaque point laissé est consigné et reporté (règle 3)', () => {
  const ops = read('docs/POINTS_OUVERTS.md');
  const prd = read('PRD.md');
  const prompts = read('PROMPTS-A-ENVOYER.md');
  const section21 = sectionOf(ops, '## 21. Mission AL');
  const OPS_AL = Array.from({ length: 435 - 415 + 1 }, (_, i) => `OP-N${415 + i}`);

  it.each(OPS_AL)('%s : ligne du tableau et fiche du §21', (op) => {
    expect(ops).toMatch(new RegExp(`^\\| ${op} \\|`, 'm'));
    expect(section21).toMatch(new RegExp(`^- \\*\\*${op}[ .(,]`, 'm'));
  });

  it('OP-N434 bloque la production et le dit', () => {
    expect(ops).toMatch(/^\| OP-N434 \|.*bloque la mise en production/m);
    for (const doc of [prd, prompts]) expect(doc).toContain('OP-N434');
  });

  it('OP-N420 reste ouvert jusqu’à la relecture humaine de 0164', () => {
    expect(ops).toMatch(/^\| OP-N420 \|.*jusqu'à la relecture de `0164` par une personne/m);
  });
});

describe('consignation de la mission RE', () => {
  const ops = read('docs/POINTS_OUVERTS.md');
  const reports = [read('PRD.md'), read('PROMPTS-A-ENVOYER.md')];
  const OPS_RE = Array.from({ length: 14 }, (_, i) => `OP-N${454 + i}`);

  it.each(OPS_RE)('%s : ligne du tableau et fiche', (op) => {
    expect(ops).toMatch(new RegExp(`^\\| ${op} \\|`, 'm'));
    expect(ops).toMatch(new RegExp(`^- \\*\\*${op}, `, 'm'));
  });

  it.each(OPS_RE.slice(2))('%s : reportée dans PRD.md et PROMPTS-A-ENVOYER.md', (op) => {
    for (const doc of reports) expect(doc).toContain(op);
  });

  it('les preuves de la mission citent des fichiers de test qui existent', () => {
    const proofs = read('docs/passation-RE/preuves.md');
    const names = [
      ...proofs.matchAll(/`((?:apps|packages)\/[\w./-]+\.(?:spec\.tsx?|test\.tsx?|sql))`/g),
    ];
    expect(names.length).toBeGreaterThan(10);
    expect(names.map((m) => m[1]!).filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
    for (const id of [
      ...Array.from({ length: 21 }, (_, i) => `FR-${String(i + 1).padStart(3, '0')}`),
      ...Array.from({ length: 5 }, (_, i) => `NFR-00${i + 1}`),
      ...Array.from({ length: 4 }, (_, i) => `SC-00${i + 1}`),
    ])
      expect(proofs).toMatch(new RegExp(`^\\| ${id} \\|`, 'm'));
  });
});
