// Tests du contrôle de stabilité (T1 à T14 de contract-stability-check.md et cas additionnels).
// Chaque cas fabrique un contrat d'essai dans un dossier temporaire à partir de la référence (jamais le dépôt), appelle
// l'outil comme un processus et vérifie le code de sortie ET le pointeur nommé. Un comparateur « toujours 0 » ferait
// échouer chaque cas de refus (code 0 au lieu de 2) ; un comparateur « toujours 2 » ferait échouer T10 et T11.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { canonical, subtreeHash } from './check.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const TOOL = join(HERE, 'check.mjs');
const PINNED = JSON.parse(readFileSync(join(HERE, 'contract-baseline.json'), 'utf8'));
const REAL = join(ROOT, 'packages/contracts/openapi.yaml');
const ADDITIONS = join(
  ROOT,
  'kitty-specs/passerelle-locale-01M6NM1S/contracts/replication-page-additions.yaml',
);
const TMP = mkdtempSync(join(tmpdir(), 'contract-stability-'));
const BASE_TEXT = execFileSync(
  'git',
  ['show', `${PINNED.baseline.commit}:${PINNED.baseline.path}`],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
const fresh = () => parse(BASE_TEXT);
let counter = 0;

function runTool(args) {
  const r = spawnSync('node', [TOOL, ...args], { encoding: 'utf8', cwd: ROOT });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

/** Écrit un contrat muté et prouve que la mutation a eu lieu avant l'appel. */
function candidate(mutate, { expectDifferent = true } = {}) {
  const doc = fresh();
  mutate(doc);
  assert.equal(
    expectDifferent,
    canonical(doc) !== canonical(fresh()),
    'la mutation doit changer le contrat',
  );
  counter += 1;
  const file = join(TMP, `candidate-${counter}.yaml`);
  writeFileSync(file, stringify(doc));
  return file;
}

function expectRefused(mutate, pointer) {
  const { code, out } = runTool(['--candidate', candidate(mutate)]);
  assert.equal(code, 2, out);
  assert.ok(out.includes(`Pointeur refusé : ${pointer}`) || out.includes(pointer), out);
}

const feed = (d) => d.paths['/edge/replication-feed'].get;

test('T1 operationId renommé', () => {
  expectRefused((d) => {
    d.paths['/payments'].post.operationId = 'createPaymentX';
  }, '/paths/~1payments/post/operationId');
});
test('T2 code 409 retiré de POST /payments', () => {
  expectRefused((d) => {
    delete d.paths['/payments'].post.responses['409'];
  }, '/paths/~1payments/post/responses/409');
});
test('T3 required ajouté à ReplicationPage', () => {
  expectRefused((d) => {
    d.components.schemas.ReplicationPage.required.push('has_more_x');
  }, '/components/schemas/ReplicationPage/required/7');
});
test('T4 propriété ajoutée à OfflineSnapshot (schéma partagé)', () => {
  expectRefused((d) => {
    d.components.schemas.OfflineSnapshot.properties.extra = { type: 'string' };
  }, '/components/schemas/OfflineSnapshot/properties/extra');
});
test('T5 paramètre obligatoire ajouté', () => {
  expectRefused((d) => {
    feed(d).parameters.push({
      name: 'x',
      in: 'query',
      required: true,
      schema: { type: 'integer' },
    });
  }, '/paths/~1edge~1replication-feed/get/parameters/4');
});
test('T6 description de getEdgeReplicationFeed modifiée', () => {
  expectRefused((d) => {
    feed(d).description += ' ';
  }, '/paths/~1edge~1replication-feed/get/description');
});
test('T7 x-edge-available retiré', () => {
  const op = Object.entries(fresh().paths).find(([, i]) =>
    Object.values(i).some((o) => o && o['x-edge-available'] !== undefined),
  );
  const method = Object.keys(op[1]).find((m) => op[1][m]?.['x-edge-available'] !== undefined);
  expectRefused((d) => {
    delete d.paths[op[0]][method]['x-edge-available'];
  }, 'x-edge-available');
});
test('T8 route nouvelle POST /edge/nouvelle', () => {
  expectRefused((d) => {
    d.paths['/edge/nouvelle'] = {
      post: { operationId: 'nouvelle', responses: { 200: { description: 'x' } } },
    };
  }, '/paths/~1edge~1nouvelle');
});
test('T9 valeur retirée de DeviceStatus', () => {
  expectRefused((d) => {
    d.components.schemas.DeviceStatus.enum.pop();
  }, '/components/schemas/DeviceStatus/enum');
});
test('T10 copie identique : code 0, zéro différence', () => {
  const file = candidate(() => {}, { expectDifferent: false });
  const { code, out } = runTool(['--candidate', file]);
  assert.equal(code, 0, out);
  assert.match(out, /Total : 0 différence/);
});

/** Fusion programmatique de l'extrait, indépendante de l'édition de openapi.yaml. */
function mergeAdditions(d) {
  // Mission RS (ADR-351) : `createCashTopup` devient `createDeskTopup` dans les descriptions (occurrence_map.yaml) ;
  // l'extrait de la mission 8 porte l'ancien nom, les empreintes épinglées portent le nouveau.
  const add = parse(
    readFileSync(ADDITIONS, 'utf8').replaceAll('createCashTopup', 'createDeskTopup'),
  );
  feed(d).parameters.push(...add.paths['/edge/replication-feed'].get.parameters);
  const rp = add.components.schemas.ReplicationPage.properties;
  const target = d.components.schemas.ReplicationPage.properties;
  for (const [k, v] of Object.entries(rp)) {
    if (k === 'wallets') {
      Object.assign(target.wallets.items.properties, v.items.properties);
    } else target[k] = v;
  }
  Object.assign(
    d.components.schemas.EdgeSyncBatch.properties,
    add.components.schemas.EdgeSyncBatch.properties,
  );
  for (const [k, v] of Object.entries(add.components.schemas)) {
    if (k.startsWith('Edge') && k !== 'EdgeSyncBatch') d.components.schemas[k] = v;
  }
  // Mission B (ADR-307) : `REFUND_WINDOW` est retirée du statut d'événement ; l'empreinte épinglée de
  // `EdgeEventSettings` est celle d'après (recalculée à la baisse), l'extrait de la mission 8 porte l'ancienne.
  const st = d.components.schemas.EdgeEventSettings.properties.status;
  st.enum = st.enum.filter((v) => v !== 'REFUND_WINDOW');
}
test('T11 les seuls ajouts de l extrait : code 0, uniquement ADMISE', () => {
  const { code, out } = runTool(['--candidate', candidate(mergeAdditions)]);
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /REFUSÉE/);
  assert.match(out, /Total : 23 différence\(s\), 23 admise\(s\), 0 refusée/);
});
test('T11 bis : le openapi.yaml réel du dépôt est admis', () => {
  const { code, out } = runTool(['--candidate', REAL]);
  assert.equal(code, 0, out);
  // 29 ajouts de la mission 8, puis 42 de la mission 9b (ADR-215), puis 4 de la mission 10a (ADR-225),
  // puis 32 de la mission 11b (ADR-235) : 10 chemins, 18 schémas, 4 propriétés facultatives, puis 194 lignes
  // `x-roles` des opérations déjà présentes dans la référence (WP04 ; les opérations ajoutées par les
  // missions portent la leur dans l'empreinte de leur chemin ou de leur opération) : 116 + 194 = 310, puis 3 de la
  // mission 12b-1 (D9) : description de receivePspWebhook, contenu formulaire, description de pspHmac = 313 ;
  // mission 12b-2 (D5) : deux réponses 503 et deux descriptions de plus = 317.
  // mission A (passerelle reportée en V2, ADR-307, ADR-308) : 17 de plus (5 x-release et 5 descriptions des
  // opérations /edge/*, la réponse 422 et la description de requestDebitAuthorityChange, la valeur et la
  // description de ProblemCode, deux `deprecated` et deux descriptions de cash_topup_offline) = 334.
  // mission B (retrait des remboursements, ADR-307) : 334 - 22 entrées sans objet (opérations et schémas retirés,
  // lignes x-roles des 9 opérations de la référence retirées, descriptions revenues à celles de la référence) +
  // 15 descriptions réécrites de la référence + 56 retraits = 373.
  // mission J (ADR-313) : 5 chemins, 10 schémas, funds_model, 2 valeurs d'enum, 1 description, 3 retraits de
  // `issuer` et le nom retiré de `required` d'Event, plus les empreintes des schémas touchés = 393.
  // mission 14f (ADR-321) : 4 chemins, 5 schémas du prestataire plus 4 codes ProblemCode et sa
  // description = 402 (décompte mesuré).
  // mission 14h (ADR-326) : 4 chemins, 7 schémas et les descriptions de listDevices et de getDevice = 415 (les deux
  // lignes x-roles de ces opérations existaient déjà dans la référence : empreintes seules).
  // mission 14i (ADR-328) : 17 chemins et 20 schémas = 452 (aucune ligne x-roles existante modifiée).
  // mission 14k (ADR-330) : 3 chemins, la méthode get de /kyc-verifications et 5 schémas = 461.
  // mission 14m (ADR-332) : 17 chemins, 25 schémas, la description de ProblemCode et les deux lignes (description,
  // x-roles) de requestWalletUnblock, premier x-roles existant modifié = 504 (décompte mesuré).
  // createStaffAccount (ADR-346) : 1 chemin et 2 schémas = 508.
  // storePspSecret (ADR-348) : 1 chemin et 2 schémas = 511.
  // createOrganizerConfigVersion (ADR-349) : description réécrite (x-roles : empreinte seule) = 512.
  // getOperatorDeskDebt (ADR-350) : 1 chemin = 513 ; mission K (ADR-353) : 17 chemins, 8 schémas, 3 codes = 538.
  // mission E (ADR-358 à ADR-372) : opérations du personnel, des caissiers et des vendeurs, PIN tiré par le serveur
  // (retraits ADR-307) = 586 (décompte mesuré).
  // reprise de la PR #68 (audit AU-1, AU-3, AU-4 ; ADR-373 à ADR-376) : 3 réponses 202 et leurs descriptions, 2 chemins
  // d'invitation, le renommage deposit_cash_return_single_max ; la description de disableUser est celle de E = 602
  // (décompte mesuré).
  // audit AU, WP05 (ADR-377) : descriptions de listVendors et de getVendor (x-roles : empreintes seules) = 604.
  // mission AU, WP16 (ADR-380) : administrateurs du commerçant (MCH-08), 2 chemins et 1 schéma ajoutés, le chemin et
  // le schéma `MerchantAdmin` de la 14m re-épinglés = 607 (décompte mesuré).
  // mission AU, WP18 (ADR-381) : propriété facultative `kc_sync_pending` de StaffUser = 608 (décompte mesuré).
  // mission RS (ADR-351, ADR-413) : guichet « Autre » (createDeskTopup, trois lectures, perte), versements D, F, G,
  // 12 codes ProblemCode, retrait de createCashTopup = 662 ; WP15 (ADR-418, ADR-420) : rejectPayoutResult et ses deux
  // schémas = 665, + comptage terminal révoqué (ADR-422) = 670 (décompte mesuré).
  // mission MU (ADR-428, ADR-429) : FundsModel et funds_model retirés (-2), 2 chemins et 2 schémas du virement PSP
  // (+4) ; PSP_SETTLEMENT reste compté dans la ligne de l'énumération ApprovalAction = 672 (décompte mesuré).
  // mission AL (contract-delta.md) : ajouts A1 à A10 et rétrécissement R1 = 688 (décompte mesuré).
  // mission AL, WP16 (ADR-445, ADR-446) : taxe et hors taxe par article, 503 sur deux lectures = 693 (décompte mesuré).
  // mission RE (ADR-475) : 2 chemins et 5 schémas = 700 (la valeur d'enum et sa description sont dans des
  // sous-arbres déjà ajoutés : empreintes seules).
  // mission RE, WP06 (ADR-476) : 4 chemins, 4 schémas et WalletMovement.corrects_id = 709.
  // mission PE (ADR-477) : 3 chemins et 3 schémas = 715 (champs d'OtherPaymentGap et valeurs d'ApprovalAction
  // dans des entrées déjà comptées : empreintes seules).
  assert.match(out, /715 admise\(s\), 0 refusée/);
});
test('T12 SHA-256 épinglée fausse : code 1', () => {
  const wrong = join(TMP, 'baseline-wrong.json');
  writeFileSync(
    wrong,
    JSON.stringify({ ...PINNED, baseline: { ...PINNED.baseline, sha256: '0'.repeat(64) } }),
  );
  const { code, out } = runTool(['--baseline-json', wrong, '--candidate', REAL]);
  assert.equal(code, 1, out);
  assert.doesNotMatch(out, /ADMISE/);
});
test('T12 bis : fichier de référence falsifié : code 1', () => {
  const fake = join(TMP, 'fake-baseline.yaml');
  writeFileSync(fake, `${BASE_TEXT}\n# falsifié\n`);
  assert.equal(runTool(['--baseline-file', fake, '--candidate', REAL]).code, 1);
});
test('T12 ter : commit de référence absent : code 1', () => {
  const missing = join(TMP, 'baseline-missing.json');
  writeFileSync(
    missing,
    JSON.stringify({ ...PINNED, baseline: { ...PINNED.baseline, commit: 'f'.repeat(40) } }),
  );
  assert.equal(runTool(['--baseline-json', missing, '--candidate', REAL]).code, 1);
});
test('T13 valeur ajoutée à ShortfallReason ou OfflineRejectReason', () => {
  for (const name of ['ShortfallReason', 'OfflineRejectReason']) {
    expectRefused((d) => {
      d.components.schemas[name].enum.push('NOUVELLE_VALEUR');
    }, `/components/schemas/${name}/enum/`);
  }
});
test('T14 autre propriété sur EdgeSyncBatch, ou staff_token_audit dans required', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.EdgeSyncBatch.properties.autre = { type: 'string' };
  }, '/components/schemas/EdgeSyncBatch/properties/autre');
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.EdgeSyncBatch.required.push('staff_token_audit');
  }, '/components/schemas/EdgeSyncBatch/required/');
});

// ---- Cas additionnels visant les trous
test('propriété ajoutée à EdgeDevice hors de la liste blanche exacte', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.EdgeDevice.properties.secret = { type: 'string' };
  }, '/components/schemas/EdgeDevice');
});
test('$ref de DeviceConfig vers EdgeDevice', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.DeviceConfig.properties.edge = { $ref: '#/components/schemas/EdgeDevice' };
  }, '/components/schemas/DeviceConfig/properties/edge');
});
test('nouveau schéma sans préfixe Edge', () => {
  expectRefused((d) => {
    d.components.schemas.Passerelle = { type: 'object' };
  }, '/components/schemas/Passerelle');
});
test('schéma Edge* nouveau non listé', () => {
  expectRefused((d) => {
    d.components.schemas.EdgeAutre = { type: 'object' };
  }, '/components/schemas/EdgeAutre');
});
test('schéma Edge* atteint depuis une route hors /edge/*', () => {
  const { code, out } = runTool([
    '--candidate',
    candidate((d) => {
      mergeAdditions(d);
      d.paths['/payments'].post.requestBody.content['application/json'].schema = {
        $ref: '#/components/schemas/EdgeDevice',
      };
    }),
  ]);
  assert.equal(code, 2, out);
  assert.match(out, /\$ref vers le schéma nouveau EdgeDevice/);
});
test('ReplicationPage référencé hors /edge/*', () => {
  const { code, out } = runTool([
    '--candidate',
    candidate((d) => {
      d.paths['/payments'].post.requestBody.content['application/json'].schema = {
        $ref: '#/components/schemas/ReplicationPage',
      };
    }),
  ]);
  assert.equal(code, 2, out);
});
test('paramètre ajouté non facultatif ou à un autre rang', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    feed(d).parameters[4].required = true;
  }, '/paths/~1edge~1replication-feed/get/parameters/4');
  expectRefused((d) => {
    mergeAdditions(d);
    const p = feed(d).parameters;
    p.unshift(p.pop());
  }, '/paths/~1edge~1replication-feed/get/parameters');
});
test('contenu d un ajout admis modifié', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.EdgeStaff.properties.email = { type: 'string' };
  }, '/components/schemas/EdgeStaff');
});
test('required préexistant de wallets touché', () => {
  expectRefused((d) => {
    mergeAdditions(d);
    d.components.schemas.ReplicationPage.properties.wallets.items.required.push('kyc_verified');
  }, '/components/schemas/ReplicationPage/properties/wallets/items/required/4');
});
test('x-edge-available ajouté à une 17e opération', () => {
  expectRefused((d) => {
    d.paths['/edge/sync-batches'].post['x-edge-available'] = true;
  }, 'x-edge-available');
});
test('RS remplacement épinglé x-edge-available : createCashTopup -> createDeskTopup admis (ADR-351)', () => {
  const { code, out } = runTool(['--candidate', REAL]);
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /x-edge-available/);
});
/** Contrat réel du dépôt, muté puis écrit : pour les cas qui portent sur la mission RS (la référence n'a pas `/topups/desk`). */
function expectRealRefused(mutate, pointer) {
  const doc = parse(readFileSync(REAL, 'utf8'));
  mutate(doc);
  counter += 1;
  const file = join(TMP, `real-${counter}.yaml`);
  writeFileSync(file, stringify(doc));
  const { code, out } = runTool(['--candidate', file]);
  assert.equal(code, 2, out);
  assert.ok(out.includes(`REFUSÉE REF ${pointer}`), out);
}
test('RS un autre remplacement de l ensemble x-edge-available reste refusé', () => {
  expectRealRefused((d) => {
    const flag = d.paths['/edge/sync-batches'].post['x-edge-available'];
    delete d.paths['/edge/sync-batches'].post['x-edge-available'];
    d.paths['/payments'].post['x-edge-available'] = flag;
  }, 'x-edge-available');
});
test('RS le remplacement épinglé sans retrait de l ancien chemin reste refusé', () => {
  expectRealRefused((d) => {
    d.paths['/topups/cash'] = { post: { ...d.paths['/topups/desk'].post } };
  }, 'x-edge-available');
});
test('RS le remplacement épinglé sans l operationId createDeskTopup reste refusé', () => {
  expectRealRefused((d) => {
    d.paths['/topups/desk'].post.operationId = 'autreOperation';
  }, 'x-edge-available');
});
test('ordre des clés et commentaires changés : pas de refus à tort', () => {
  const doc = fresh();
  const reordered = Object.fromEntries(Object.entries(doc).reverse());
  const file = join(TMP, 'reordered.yaml');
  writeFileSync(file, `# commentaire\n${stringify(reordered)}\n# autre commentaire\n`);
  assert.notEqual(readFileSync(file, 'utf8'), BASE_TEXT);
  const { code, out } = runTool(['--candidate', file]);
  assert.equal(code, 0, out);
});
test('pannes : candidat inexistant, YAML invalide, option inconnue : code 1', () => {
  assert.equal(runTool(['--candidate', join(TMP, 'nexiste-pas.yaml')]).code, 1);
  const bad = join(TMP, 'bad.yaml');
  writeFileSync(bad, 'a: [unclosed\n  b: : :\n');
  assert.equal(runTool(['--candidate', bad]).code, 1);
  assert.equal(runTool(['--bogus', 'x']).code, 1);
});

// --- WP25 partie A (ADR-185, ADR-187) : le relâchement de minItems est admis à UN pointeur et à UNE valeur.
const REAL_DOC = () => parse(readFileSync(REAL, 'utf8'));
function realCandidate(mutate) {
  const doc = REAL_DOC();
  mutate(doc);
  counter += 1;
  const file = join(TMP, `real-${counter}.yaml`);
  writeFileSync(file, stringify(doc));
  return file;
}
const ops = (d) => d.components.schemas.EdgeSyncBatch.properties.operations;
test('WP25 relâchement de minItems : seule la valeur 0 au pointeur épinglé est admise', () => {
  assert.equal(ops(REAL_DOC()).minItems, 0);
  const wrongValue = runTool(['--candidate', realCandidate((d) => (ops(d).minItems = 2))]);
  assert.equal(wrongValue.code, 2, wrongValue.out);
  assert.match(
    wrongValue.out,
    /Pointeur refusé : \/components\/schemas\/EdgeSyncBatch\/properties\/operations\/minItems/,
  );
});
test('WP25 le relâchement ne vaut pas pour un autre pointeur (maxItems de operations)', () => {
  const r = runTool(['--candidate', realCandidate((d) => (ops(d).maxItems = 501))]);
  assert.equal(r.code, 2, r.out);
  assert.match(
    r.out,
    /Pointeur refusé : \/components\/schemas\/EdgeSyncBatch\/properties\/operations\/maxItems/,
  );
});
test('WP25 le relâchement de minItems ailleurs (autre tableau) reste refusé', () => {
  const r = runTool([
    '--candidate',
    realCandidate((d) => {
      d.components.schemas.EdgeSyncBatch.properties.device_batches.minItems = 0;
    }),
  ]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /device_batches\/minItems/);
});
test('WP25 le texte de x-empty-batch et spend_order sont épinglés (contenu modifié : refusé)', () => {
  const a = runTool([
    '--candidate',
    realCandidate((d) => {
      d.components.schemas.EdgeSyncBatch['x-empty-batch'].description += ' x';
    }),
  ]);
  assert.equal(a.code, 2, a.out);
  const b = runTool([
    '--candidate',
    realCandidate((d) => {
      d.components.schemas.ReplicationPage.properties.edge_terms.properties.spend_order.enum.push(
        'X',
      );
    }),
  ]);
  assert.equal(b.code, 2, b.out);
  assert.match(b.out, /ReplicationPage\/properties\/edge_terms/);
});

// ADR-215 (mission 9b) : description réécrite admise seulement au pointeur épinglé, avec le texte épinglé.
const IDEM = '/components/parameters/IdempotencyKey/description';
test('ADR-215 description épinglée : le texte exact du dépôt est admis', () => {
  const real = parse(readFileSync(REAL, 'utf8'));
  const { code, out } = runTool([
    '--candidate',
    candidate((d) => {
      d.components.parameters.IdempotencyKey.description =
        real.components.parameters.IdempotencyKey.description;
    }),
  ]);
  assert.equal(code, 0, out);
  assert.ok(out.includes(`ADMISE CHANGE ${IDEM} (liste blanche (description))`), out);
});
test('ADR-215 description épinglée : un autre texte au même pointeur est refusé', () => {
  expectRefused((d) => {
    d.components.parameters.IdempotencyKey.description += ' x';
  }, IDEM);
});
test('ADR-215 une entrée description ne vaut que pour une clé description (operationId refusé)', () => {
  const pointer = '/paths/~1payments/post/operationId';
  const forged = join(TMP, 'baseline-description-ailleurs.json');
  const before = fresh().paths['/payments'].post.operationId;
  writeFileSync(
    forged,
    JSON.stringify({
      ...PINNED,
      admitted_additions: [
        ...PINNED.admitted_additions,
        { pointer, kind: 'description', before, sha256: subtreeHash('createPaymentX') },
      ],
    }),
  );
  const file = candidate((d) => {
    d.paths['/payments'].post.operationId = 'createPaymentX';
  });
  const { code, out } = runTool(['--candidate', file, '--baseline-json', forged]);
  assert.equal(code, 2, out);
  assert.ok(out.includes(`Pointeur refusé : ${pointer}`), out);
});
test('ADR-215 description épinglée : texte d avant différent, refusé', () => {
  const real = parse(readFileSync(REAL, 'utf8'));
  const forged = join(TMP, 'baseline-description-avant.json');
  writeFileSync(
    forged,
    JSON.stringify({
      ...PINNED,
      admitted_additions: PINNED.admitted_additions.map((w) =>
        w.pointer === IDEM ? { ...w, before: `${w.before} autre` } : w,
      ),
    }),
  );
  const file = candidate((d) => {
    d.components.parameters.IdempotencyKey.description =
      real.components.parameters.IdempotencyKey.description;
  });
  const { code, out } = runTool(['--candidate', file, '--baseline-json', forged]);
  assert.equal(code, 2, out);
  assert.ok(out.includes(`Pointeur refusé : ${IDEM}`), out);
});

// ---- WP08 (mission B, ADR-307) : retrait admis, épinglé un par un par empreinte et par décision.
const ADR_FILE = join(TMP, 'adr-essai.md');
writeFileSync(ADR_FILE, '# ADR\n\n## ADR-307 — Retrait de test\n\ntexte\n');
const OP_PATH = '/media/{media_id}/cash-due-refunds';
const OP_PTR = '/paths/~1media~1{media_id}~1cash-due-refunds';
const REMOVED_VALUE = 'WALLET_REFUND';
const ENUM_PTR = '/components/schemas/TransactionType/enum';

function pinnedWith(removals) {
  counter += 1;
  const file = join(TMP, `pinned-${counter}.json`);
  writeFileSync(file, JSON.stringify({ ...PINNED, admitted_removals: removals }));
  return file;
}
/** Entrée `removal` valide (empreinte calculée sur la référence). */
const removal = (pointer, value, decision = 'ADR-307') => ({
  pointer,
  kind: 'removal',
  sha256: subtreeHash(value),
  decision,
});
const enumRemoval = (value, pointer = ENUM_PTR, decision = 'ADR-307') => ({
  pointer,
  kind: 'enum-removal',
  value,
  decision,
});
function runRemoval(mutate, removals, { adr = ADR_FILE } = {}) {
  return runTool([
    '--candidate',
    candidate(mutate),
    '--baseline-json',
    pinnedWith(removals),
    '--adr-file',
    adr,
  ]);
}
const dropOp = (d) => delete d.paths[OP_PATH];
const dropEnum = (value) => (d) => {
  const e = d.components.schemas.TransactionType.enum;
  e.splice(e.indexOf(value), 1);
};
function refusedAt(r, pointer) {
  assert.equal(r.code, 2, r.out);
  assert.ok(r.out.includes(`Pointeur refusé : ${pointer}`), r.out);
}

test('WP08 1 retrait admis d une opération sans x-edge-available : code 0, ADMISE', () => {
  assert.equal(edgeOpsOf(fresh()), edgeOpsOf(fresh()));
  const r = runRemoval(dropOp, [removal(OP_PTR, fresh().paths[OP_PATH])]);
  assert.equal(r.code, 0, r.out);
  assert.ok(r.out.includes(`ADMISE REMOVE ${OP_PTR} (liste blanche (removal))`), r.out);
});
function edgeOpsOf(d) {
  return JSON.stringify(d.paths[OP_PATH]).includes('x-edge-available');
}
test('WP08 2 le même retrait sans entrée : code 2, pointeur nommé', () => {
  const r = runRemoval(dropOp, []);
  refusedAt(r, OP_PTR);
  assert.match(r.out, /sans entrée removal/);
});
test('WP08 3 empreinte fausse (un caractère changé) : code 2', () => {
  const good = removal(OP_PTR, fresh().paths[OP_PATH]);
  const bad = {
    ...good,
    sha256: `${good.sha256.startsWith('0') ? '1' : '0'}${good.sha256.slice(1)}`,
  };
  const r = runRemoval(dropOp, [bad]);
  refusedAt(r, OP_PTR);
  assert.match(r.out, /empreinte/);
});
test('WP08 4 décision absente du fichier d ADR, libre ou vide : code 2', () => {
  const value = fresh().paths[OP_PATH];
  for (const decision of ['ADR-999', 'porteur', '', null, 'ADR-12x']) {
    const r = runRemoval(dropOp, [removal(OP_PTR, value, decision)]);
    refusedAt(r, OP_PTR);
    assert.match(r.out, /décision/);
  }
  // casse de la forme : refusée aussi
  refusedAt(runRemoval(dropOp, [removal(OP_PTR, value, 'adr-307')]), OP_PTR);
});
test('WP08 5 retrait plus large (chemin entier) ou plus étroit (méthode) : code 2', () => {
  const item = fresh().paths['/payments'];
  const methodPtr = '/paths/~1payments/post';
  const entry = removal(methodPtr, item.post);
  const wide = runRemoval((d) => delete d.paths['/payments'], [entry]);
  refusedAt(wide, '/paths/~1payments');
  const narrow = runRemoval((d) => delete d.paths['/payments'].post.responses['409'], [entry]);
  refusedAt(narrow, '/paths/~1payments/post/responses/409');
});
test('WP08 6 retrait admis et ajout hors liste blanche dans le même candidat : code 2', () => {
  const r = runRemoval(
    (d) => {
      dropOp(d);
      d.components.schemas.Nouveau = { type: 'object' };
    },
    [removal(OP_PTR, fresh().paths[OP_PATH])],
  );
  refusedAt(r, '/components/schemas/Nouveau');
});
test('WP08 7 enum-removal : valeur épinglée retirée au milieu admise, le reste refusé', () => {
  const entry = enumRemoval(REMOVED_VALUE);
  const enumValues = fresh().components.schemas.TransactionType.enum;
  const idx = enumValues.indexOf(REMOVED_VALUE);
  assert.ok(idx > 0 && idx < enumValues.length - 1, 'valeur au milieu du tableau');
  const ok = runRemoval(dropEnum(REMOVED_VALUE), [entry]);
  assert.equal(ok.code, 0, ok.out);
  assert.ok(ok.out.includes(`ADMISE REMOVE ${ENUM_PTR}`), ok.out);
  const other = runRemoval(
    (d) => {
      dropEnum(REMOVED_VALUE)(d);
      dropEnum('BREAKAGE')(d);
    },
    [entry],
  );
  refusedAt(other, ENUM_PTR);
  refusedAt(runRemoval(dropEnum(REMOVED_VALUE), [enumRemoval('BREAKAGE')]), ENUM_PTR);
  const added = runRemoval(
    (d) => {
      dropEnum(REMOVED_VALUE)(d);
      d.components.schemas.TransactionType.enum.push('NOUVELLE');
    },
    [entry],
  );
  refusedAt(added, ENUM_PTR);
  const reordered = runRemoval(
    (d) => {
      dropEnum(REMOVED_VALUE)(d);
      d.components.schemas.TransactionType.enum.reverse();
    },
    [entry],
  );
  refusedAt(reordered, ENUM_PTR);
  const noDecision = runRemoval(dropEnum(REMOVED_VALUE), [
    enumRemoval(REMOVED_VALUE, ENUM_PTR, 'x'),
  ]);
  refusedAt(noDecision, ENUM_PTR);
});
test('WP09 enum-removal et valeur ajoutée déjà épinglée (enum-value) dans le même tableau', () => {
  const ptr = '/components/schemas/ProblemCode/enum';
  const [first, second] = fresh().components.schemas.ProblemCode.enum;
  const NEW = 'VALEUR_AJOUTEE_ESSAI';
  const pin = (value, pointer = `${ptr}/96`) => ({
    ...PINNED,
    admitted_removals: [enumRemoval(first, ptr), enumRemoval(second, ptr)],
    admitted_additions: [
      ...PINNED.admitted_additions,
      { pointer, kind: 'enum-value', sha256: subtreeHash(value) },
    ],
  });
  const run = (mutate, pinned) => {
    counter += 1;
    const file = join(TMP, `pinned-ev-${counter}.json`);
    writeFileSync(file, JSON.stringify(pinned));
    return runTool([
      '--candidate',
      candidate(mutate),
      '--baseline-json',
      file,
      '--adr-file',
      ADR_FILE,
    ]);
  };
  const dropAndAppend = (d) => {
    const e = d.components.schemas.ProblemCode.enum;
    e.splice(0, 2);
    e.push(NEW);
  };
  const ok = run(dropAndAppend, pin(NEW));
  assert.equal(ok.code, 0, ok.out);
  assert.ok(ok.out.includes(`ADMISE REMOVE ${ptr}`), ok.out);
  // la valeur ajoutée n'est pas épinglée : refusée
  refusedAt(run(dropAndAppend, pin('AUTRE_VALEUR')), ptr);
  // l'entrée d'une autre valeur ne vaut pas pour celle-ci, et une entrée ne sert qu'une fois
  refusedAt(
    run((d) => {
      dropAndAppend(d);
      d.components.schemas.ProblemCode.enum.push(NEW);
    }, pin(NEW)),
    ptr,
  );
  // la valeur ajoutée n'est pas en fin de tableau : refusée
  refusedAt(
    run((d) => {
      const e = d.components.schemas.ProblemCode.enum;
      e.splice(0, 2);
      e.splice(3, 0, NEW);
    }, pin(NEW)),
    ptr,
  );
  // l'entrée d'une valeur épinglée dans un autre tableau ne vaut pas ici
  refusedAt(run(dropAndAppend, pin(NEW, '/components/schemas/EventStatus/enum/9')), ptr);
});
test('WP08 8 étiquette de /tags (valeur objet) : admise avec entrée, refusée sans', () => {
  const tag = fresh().tags[0];
  const drop = (d) => d.tags.splice(0, 1);
  const ok = runRemoval(drop, [enumRemoval(tag, '/tags')]);
  assert.equal(ok.code, 0, ok.out);
  refusedAt(runRemoval(drop, []), '/tags');
  refusedAt(runRemoval(drop, [enumRemoval({ ...tag, name: 'Autre' }, '/tags')]), '/tags');
});
test('WP08 9 required : retrait admis seulement avec le retrait admis de la propriété', () => {
  const wallet = fresh().components.schemas.Wallet;
  const propPtr = '/components/schemas/Wallet/properties/refund';
  const dropRefund = (d) => {
    const s = d.components.schemas.Wallet;
    delete s.properties.refund;
    s.required.splice(s.required.indexOf('refund'), 1);
  };
  assert.ok(wallet.required.includes('refund'));
  const ok = runRemoval(dropRefund, [removal(propPtr, wallet.properties.refund)]);
  assert.equal(ok.code, 0, ok.out);
  assert.ok(ok.out.includes('ADMISE REMOVE /components/schemas/Wallet/required'), ok.out);
  const lone = runRemoval(
    (d) => {
      const s = d.components.schemas.Wallet;
      s.required.splice(s.required.indexOf('refund'), 1);
    },
    [removal(propPtr, wallet.properties.refund)],
  );
  refusedAt(lone, '/components/schemas/Wallet/required');
  const other = runRemoval(
    (d) => {
      dropRefund(d);
      const s = d.components.schemas.Wallet;
      s.required.splice(s.required.indexOf('currency'), 1);
    },
    [removal(propPtr, wallet.properties.refund)],
  );
  refusedAt(other, '/components/schemas/Wallet/required');
  const noEntry = runRemoval(dropRefund, []);
  assert.equal(noEntry.code, 2, noEntry.out);
});
test('WP08 10 opération x-edge-available retirée avec entrée valide : code 2 (décompte)', () => {
  const ptr = '/paths/~1device~1heartbeat';
  const r = runRemoval(
    (d) => delete d.paths['/device/heartbeat'],
    [removal(ptr, fresh().paths['/device/heartbeat'])],
  );
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /Pointeur refusé : x-edge-available/);
});
test('WP08 11 $ref pendant après un retrait admis : code 2', () => {
  const ptr = '/components/schemas/TransactionType';
  const r = runRemoval(
    (d) => delete d.components.schemas.TransactionType,
    [removal(ptr, fresh().components.schemas.TransactionType)],
  );
  assert.equal(r.code, 2, r.out);
  assert.ok(r.out.includes(`ADMISE REMOVE ${ptr}`), r.out);
  assert.match(r.out, /\$ref pendant : #\/components\/schemas\/TransactionType/);
});
test('WP08 12 --list-removals : liste pointeur et empreinte, n écrit rien, code 0', () => {
  const file = candidate((d) => {
    dropOp(d);
    dropEnum(REMOVED_VALUE)(d);
  });
  const before = readFileSync(file, 'utf8');
  const r = runTool(['--candidate', file, '--list-removals']);
  assert.equal(r.code, 0, r.out);
  const list = JSON.parse(r.out);
  assert.deepEqual(
    list.find((e) => e.kind === 'removal'),
    { pointer: OP_PTR, kind: 'removal', sha256: subtreeHash(fresh().paths[OP_PATH]) },
  );
  assert.deepEqual(
    list.find((e) => e.kind === 'enum-removal'),
    { pointer: ENUM_PTR, kind: 'enum-removal', value: REMOVED_VALUE },
  );
  assert.equal(readFileSync(file, 'utf8'), before);
  assert.doesNotMatch(r.out, /ADMISE|decision/);
});
test('WP08 13 admitted_removals absent ou mal formé', () => {
  // absent : le retrait reste refusé comme avant (T1 à T14 et ADR-215 le prouvent aussi)
  refusedAt(runRemoval(dropOp, undefined), OP_PTR);
  counter += 1;
  const bad = join(TMP, `pinned-bad-${counter}.json`);
  writeFileSync(bad, JSON.stringify({ ...PINNED, admitted_removals: { pointer: OP_PTR } }));
  assert.equal(runTool(['--candidate', candidate(dropOp), '--baseline-json', bad]).code, 1);
});

test('WP09 bis : autant de valeurs ajoutées (épinglées) que retirées, longueur égale, admis ; non épinglées, refusé', () => {
  const ptr = '/components/schemas/ProblemCode/enum';
  const [first, second] = fresh().components.schemas.ProblemCode.enum;
  const A = 'VALEUR_AJOUTEE_UN';
  const B = 'VALEUR_AJOUTEE_DEUX';
  const len = fresh().components.schemas.ProblemCode.enum.length;
  const pinned = (values) => ({
    ...PINNED,
    admitted_removals: [enumRemoval(first, ptr), enumRemoval(second, ptr)],
    admitted_additions: [
      ...PINNED.admitted_additions,
      ...values.map((v, i) => ({
        pointer: `${ptr}/${len - 2 + i}`,
        kind: 'enum-value',
        sha256: subtreeHash(v),
      })),
    ],
  });
  const run = (pin) => {
    counter += 1;
    const file = join(TMP, `pinned-eq-${counter}.json`);
    writeFileSync(file, JSON.stringify(pin));
    return runTool([
      '--candidate',
      candidate((d) => {
        const e = d.components.schemas.ProblemCode.enum;
        e.splice(0, 2);
        e.push(A, B);
      }),
      '--baseline-json',
      file,
      '--adr-file',
      ADR_FILE,
    ]);
  };
  const ok = run(pinned([A, B]));
  assert.equal(ok.code, 0, ok.out);
  refusedAt(run(pinned([A, 'AUTRE'])), ptr);
});
