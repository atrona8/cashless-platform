#!/usr/bin/env node
// Contrôle de stabilité du contrat (mission 8, NFR-012, SC-006, C-002).
//
// Compare `packages/contracts/openapi.yaml` à la référence épinglée (commit d2a7c538, SHA-256 dans
// `contract-baseline.json`) et n'admet que les ajouts facultatifs listés dans ce même fichier, à leurs pointeurs
// EXACTS et avec l'empreinte de leur contenu. Liste blanche stricte : dans le doute, REFUSÉE.
// Seules exceptions aux « ajouts » : un relâchement épinglé (ADR-187) et une description réécrite épinglée
// (ADR-215), chacun à son pointeur exact, avec le texte ou la valeur d'avant et l'empreinte d'après.
//
// Codes de sortie (seul 2 prouve un refus) :
//   0  aucune différence refusée
//   2  au moins une différence REFUSÉE (chaque pointeur refusé est nommé)
//   1  panne ou erreur d'usage : fichier absent, YAML invalide, module `yaml` absent, référence introuvable ou
//      falsifiée (SHA-256 différente de la valeur épinglée), option inconnue
//
// Retraits (mission B, ADR-307, WP08) : un retrait n'est admis que s'il est épinglé un par un dans
// le tableau facultatif `admitted_removals` de la référence (absent = vide), sous trois formes :
//   {pointer, kind: 'removal', sha256, decision} : sous-arbre retiré, au pointeur EXACT (ni parent
//       ni enfant). sha256 = SHA-256 hexadécimal de `canonical(sous-arbre de la RÉFÉRENCE)`, soit
//       le JSON sans espace, clés triées, `undefined` devenu `null`, en UTF-8, tel que `yaml.parse`
//       le donne (jamais le texte YAML). Exemple : sous-arbre {b:[true,null],a:1} -> sha256 de
//       `{"a":1,"b":[true,null]}`.
//   {pointer: <tableau>, kind: 'enum-removal', value, decision} : UNE valeur retirée d'un tableau
//       (enum, tags), comparée par `canonical`, sans indice ; aucune valeur ajoutée, ordre des
//       restantes inchangé.
//   Nom retiré d'un tableau `required` : admis seulement si `<parent>/properties/<nom>` a sa
//       propre entrée `removal`.
// `decision` doit être de la forme ADR-<n>, avec un titre `## ADR-<n> ` dans le fichier d'ADR.
// Une opération portant `x-edge-available` ne peut jamais être retirée (décompte contrôlé), et un
// `$ref` du candidat qui ne mène à rien est refusé.
//
// Usage : node tools/contract-stability/check.mjs [--candidate <openapi.yaml>] [--baseline-file <fichier>]
//                                                 [--baseline-json <contract-baseline.json>]
//                                                 [--adr-file <DECISIONS_ADR.md>] [--list-removals]
//   --candidate      contrat à contrôler (défaut : packages/contracts/openapi.yaml du dépôt)
//   --baseline-file  lit la référence dans ce fichier au lieu de `git show` ; sa SHA-256 est vérifiée aussi
//   --baseline-json  autre fichier de référence épinglée (essais seulement)
//   --adr-file       fichier des ADR (défaut : docs/DECISIONS_ADR.md ; essais seulement)
//   --list-removals  lecture seule : JSON des retraits du candidat ({pointer, kind, sha256},
//                    ou {pointer, kind: 'enum-removal', value} pour un élément de tableau) ; code 0
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXIT_OK = 0;
export const EXIT_FAIL = 1;
export const EXIT_REFUSED = 2;

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..', '..');
const DEFAULT_BASELINE_JSON = resolve(HERE, 'contract-baseline.json');
const DEFAULT_ADR_FILE = resolve(REPO_ROOT, 'docs/DECISIONS_ADR.md');
const DEFAULT_CANDIDATE = resolve(REPO_ROOT, 'packages/contracts/openapi.yaml');
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
/** Schémas qui ne doivent être référencés que par ces routes (condition 2 de la liste blanche). */
const EDGE_ONLY_SCHEMAS = {
  ReplicationPage: ['/paths/~1edge~1replication-feed/'],
  EdgeSyncBatch: ['/paths/~1edge~1sync-batches/'],
};

class ToolFailure extends Error {}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const escapeToken = (token) => String(token).replace(/~/g, '~0').replace(/\//g, '~1');

/** JSON canonique (clés triées) : l'ordre des clés et les commentaires ne comptent pas. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

export const sha256Hex = (data) => createHash('sha256').update(data).digest('hex');
export const subtreeHash = (value) => sha256Hex(canonical(value));

const deepEqual = (a, b) => canonical(a) === canonical(b);

/**
 * Différences sémantiques (pointeur JSON, ajout | retrait | changement). Un sous-arbre ajouté ou retiré est
 * rapporté une seule fois, à sa racine.
 */
export function diff(a, b, pointer = '', out = []) {
  if (deepEqual(a, b)) return out;
  if (isObject(a) && isObject(b)) {
    for (const key of Object.keys(a)) {
      const p = `${pointer}/${escapeToken(key)}`;
      if (!(key in b)) out.push({ kind: 'REMOVE', pointer: p, before: a[key] });
      else diff(a[key], b[key], p, out);
    }
    for (const key of Object.keys(b)) {
      if (!(key in a))
        out.push({ kind: 'ADD', pointer: `${pointer}/${escapeToken(key)}`, after: b[key] });
    }
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const common = Math.min(a.length, b.length);
    if (a.length === b.length) {
      a.forEach((item, i) => diff(item, b[i], `${pointer}/${i}`, out));
      return out;
    }
    const prefixEqual = a.slice(0, common).every((item, i) => deepEqual(item, b[i]));
    if (!prefixEqual) {
      out.push({ kind: 'CHANGE', pointer, before: a, after: b });
    } else if (b.length > a.length) {
      for (let i = common; i < b.length; i += 1) {
        out.push({ kind: 'ADD', pointer: `${pointer}/${i}`, after: b[i] });
      }
    } else {
      for (let i = common; i < a.length; i += 1) {
        out.push({ kind: 'REMOVE', pointer: `${pointer}/${i}`, before: a[i] });
      }
    }
    return out;
  }
  out.push({ kind: 'CHANGE', pointer, before: a, after: b });
  return out;
}

/** Opérations (méthode + chemin) portant `x-edge-available` : on compte les opérations, pas les lignes. */
export function edgeAvailableOperations(spec) {
  const found = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    if (!isObject(item)) continue;
    for (const method of HTTP_METHODS) {
      if (isObject(item[method]) && 'x-edge-available' in item[method]) {
        found.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return found.sort();
}

/**
 * Seul remplacement admis dans l'ensemble `x-edge-available` (décision du porteur du 21/12/2026, ADR-351) :
 * `createCashTopup` (POST /topups/cash) devient `createDeskTopup` (POST /topups/desk). Il n'est admis que si
 * l'ancien chemin disparaît ET le nouveau le remplace avec le nouvel `operationId`, rien d'autre ne changeant.
 * Tout autre ajout, retrait ou remplacement reste refusé.
 */
export const PINNED_EDGE_REPLACEMENTS = Object.freeze([
  Object.freeze({
    from: 'POST /topups/cash',
    to: 'POST /topups/desk',
    operationId: 'createDeskTopup',
    decision: 'ADR-351',
  }),
]);

function applyPinnedEdgeReplacements(before, after, candidate) {
  let out = before;
  for (const r of PINNED_EDGE_REPLACEMENTS) {
    const [method, path] = [r.from.split(' ')[0].toLowerCase(), r.from.split(' ')[1]];
    const [, toPath] = r.to.split(' ');
    const ok =
      out.includes(r.from) &&
      !out.includes(r.to) &&
      !after.includes(r.from) &&
      after.includes(r.to) &&
      candidate.paths?.[path] === undefined &&
      candidate.paths?.[toPath]?.[method]?.operationId === r.operationId;
    if (ok) out = out.map((x) => (x === r.from ? r.to : x)).sort();
  }
  return out;
}

/** Tous les `$ref` d'un document avec le pointeur de leur emplacement. */
function collectRefs(node, pointer = '', out = []) {
  if (Array.isArray(node)) {
    node.forEach((item, i) => collectRefs(item, `${pointer}/${i}`, out));
  } else if (isObject(node)) {
    for (const [key, value] of Object.entries(node)) {
      const p = `${pointer}/${escapeToken(key)}`;
      if (key === '$ref' && typeof value === 'string') out.push({ at: p, target: value });
      else collectRefs(value, p, out);
    }
  }
  return out;
}

const schemaOfRef = (target) => /^#\/components\/schemas\/([^/]+)/.exec(target)?.[1] ?? null;
const isUnder = (pointer, root) => pointer === root || pointer.startsWith(`${root}/`);

const unescapeToken = (t) => t.replace(/~1/g, '/').replace(/~0/g, '~');
/** Valeur d'un pointeur JSON dans un document : { found, value }. */
function resolvePointer(doc, pointer) {
  let node = doc;
  for (const raw of pointer.split('/').slice(1)) {
    const t = unescapeToken(raw);
    if (Array.isArray(node) && /^\d+$/.test(t) && Number(t) < node.length) node = node[Number(t)];
    else if (isObject(node) && Object.hasOwn(node, t)) node = node[t];
    else return { found: false };
  }
  return { found: true, value: node };
}
const parentPointer = (pointer) => pointer.slice(0, pointer.lastIndexOf('/'));
const isIndexed = (pointer) => /\/\d+$/.test(pointer);

/** Compare deux tableaux comme multiensembles (par `canonical`) : retirés, ajoutés, ordre. */
function arrayDelta(a, b) {
  const counts = new Map();
  for (const item of b) counts.set(canonical(item), (counts.get(canonical(item)) ?? 0) + 1);
  const removed = [];
  const kept = [];
  for (const item of a) {
    const key = canonical(item);
    if ((counts.get(key) ?? 0) > 0) {
      counts.set(key, counts.get(key) - 1);
      kept.push(item);
    } else removed.push(item);
  }
  const added = b.length - kept.length;
  // `tail` : éléments ajoutés, seulement s'ils sont tous en fin de tableau après les éléments gardés.
  const prefixKept = canonical(kept) === canonical(b.slice(0, kept.length));
  return {
    removed,
    added,
    sameOrder: canonical(kept) === canonical(b),
    tail: prefixKept ? b.slice(kept.length) : null,
  };
}

/** Identifiants `ADR-<n>` ayant un titre `## ADR-<n> ` dans le texte du fichier d'ADR. */
export function adrIdsOf(text) {
  return new Set([...text.matchAll(/^## (ADR-\d+) /gm)].map((m) => m[1]));
}

/** Retraits constatés (aide `--list-removals`) : rien n'est admis ici. */
export function listRemovals(baseline, candidate) {
  const out = [];
  for (const d of diff(baseline, candidate)) {
    const arrayPointer =
      (d.kind === 'REMOVE' || d.kind === 'CHANGE') && isIndexed(d.pointer)
        ? parentPointer(d.pointer)
        : d.pointer;
    const before = resolvePointer(baseline, arrayPointer).value;
    const after = resolvePointer(candidate, arrayPointer).value;
    if (Array.isArray(before) && Array.isArray(after) && d.kind !== 'ADD') {
      if (out.some((o) => o.pointer === arrayPointer)) continue;
      for (const value of arrayDelta(before, after).removed) {
        out.push({ pointer: arrayPointer, kind: 'enum-removal', value });
      }
    } else if (d.kind === 'REMOVE') {
      out.push({ pointer: d.pointer, kind: 'removal', sha256: subtreeHash(d.before) });
    }
  }
  return out;
}

/**
 * Classe chaque différence. `whitelist` : [{ pointer, kind, sha256, ... }] du fichier de référence épinglée.
 * Retourne [{ verdict: 'ADMISE'|'REFUSÉE', kind, pointer, reason }].
 */
export function classify(baseline, candidate, whitelist, opts = {}) {
  const entries = new Map(whitelist.map((w) => [w.pointer, w]));
  const removals = (opts.removals ?? []).filter(isObject);
  const adrIds = opts.adrIds ?? new Set();
  const decisionOk = (decision) =>
    typeof decision === 'string' && /^ADR-\d+$/.test(decision) && adrIds.has(decision);
  /** Une entrée `removal` valide pour ce sous-arbre retiré : { ok, reason }. */
  const removalProof = (pointer, before) => {
    const entry = removals.find((e) => e.kind === 'removal' && e.pointer === pointer);
    if (!entry) return { ok: false, reason: 'retrait sans entrée removal à ce pointeur exact' };
    if (typeof entry.sha256 !== 'string' || subtreeHash(before) !== entry.sha256) {
      return { ok: false, reason: 'retrait : empreinte différente du sous-arbre retiré' };
    }
    if (!decisionOk(entry.decision)) {
      return { ok: false, reason: 'retrait : décision absente, vide ou pas un ADR présent' };
    }
    return { ok: true };
  };

  // Tableaux dont des valeurs sont retirées : `enum-removal`, ou nom retiré d'un `required`.
  const arrayResults = [];
  const handled = [];
  const arrayPointers = new Set();
  for (const d of diff(baseline, candidate)) {
    const p =
      (d.kind === 'REMOVE' || d.kind === 'CHANGE') && isIndexed(d.pointer)
        ? parentPointer(d.pointer)
        : d.pointer;
    if (d.kind !== 'ADD') arrayPointers.add(p);
  }
  for (const pointer of arrayPointers) {
    const a = resolvePointer(baseline, pointer).value;
    const b = resolvePointer(candidate, pointer).value;
    if (!Array.isArray(a) || !Array.isArray(b)) continue;
    const { removed, added, sameOrder, tail } = arrayDelta(a, b);
    const isRequired = pointer.endsWith('/required');
    const own = removals.filter((e) => e.kind === 'enum-removal' && e.pointer === pointer);
    if (!isRequired && own.length === 0) continue;
    const base = { kind: 'REMOVE', pointer };
    let reason = null;
    // Valeurs ajoutées en fin de tableau : admises seulement si chacune est déjà épinglée (`enum-value`, même
    // tableau, même empreinte, un pointeur par valeur), comme avant le retrait d'une valeur voisine (mission B).
    const pinnedTail = () => {
      if (added === 0 || isRequired || tail === null || tail.length !== added) return false;
      const pool = whitelist.filter(
        (w) => w.kind === 'enum-value' && parentPointer(w.pointer) === pointer,
      );
      return tail.every((item) => {
        const i = pool.findIndex((w) => w.sha256 === subtreeHash(item));
        if (i < 0) return false;
        pool.splice(i, 1);
        return true;
      });
    };
    if (removed.length === 0 || (added !== 0 ? !pinnedTail() : !sameOrder)) {
      reason = 'tableau : ajout, réordonnancement ou aucun retrait';
    } else if (isRequired) {
      const parent = parentPointer(pointer);
      for (const name of removed) {
        const target = `${parent}/properties/${escapeToken(name)}`;
        const gone = !resolvePointer(candidate, target).found;
        const proof = removalProof(target, resolvePointer(baseline, target).value);
        if (typeof name !== 'string' || !gone || !proof.ok) {
          reason = `required : ${name} retiré sans retrait admis de ${target}`;
          break;
        }
      }
    } else {
      for (const value of removed) {
        const entry = own.find((e) => canonical(e.value) === canonical(value));
        if (!entry || !decisionOk(entry.decision)) {
          reason = `valeur retirée sans entrée enum-removal valide : ${canonical(value)}`;
          break;
        }
      }
    }
    if (reason === null) {
      arrayResults.push({
        ...base,
        pointer,
        verdict: 'ADMISE',
        reason: isRequired ? 'retrait admis (required)' : 'retrait admis (enum-removal)',
      });
    } else if (!isRequired) {
      arrayResults.push({ ...base, pointer, verdict: 'REFUSÉE', reason });
    } else continue;
    handled.push(pointer);
  }

  const results = diff(baseline, candidate)
    .filter((d) => !handled.some((root) => isUnder(d.pointer, root)))
    .map((d) => {
      const base = { kind: d.kind, pointer: d.pointer };
      const segments = d.pointer.split('/');
      if (segments.includes('required') && d.kind !== 'ADD') {
        return { ...base, verdict: 'REFUSÉE', reason: 'tableau required préexistant touché' };
      }
      // Relâchement étroit (ADR-187) : UN seul pointeur, valeur d'avant et valeur d'après épinglées.
      const relax = entries.get(d.pointer);
      if (d.kind === 'CHANGE' && relax?.kind === 'relaxation') {
        const same = deepEqual(d.before, relax.before) && subtreeHash(d.after) === relax.sha256;
        return same
          ? { ...base, verdict: 'ADMISE', reason: 'liste blanche (relaxation)' }
          : { ...base, verdict: 'REFUSÉE', reason: 'relâchement différent de celui épinglé' };
      }
      // Description réécrite (ADR-215, mission 9b) : UN seul pointeur finissant par `/description`, texte d'avant
      // égal à celui épinglé et empreinte du texte d'après épinglée. Aucun autre champ ne peut changer ainsi.
      if (d.kind === 'CHANGE' && relax?.kind === 'description') {
        const same =
          d.pointer.endsWith('/description') &&
          typeof d.before === 'string' &&
          typeof d.after === 'string' &&
          d.before === relax.before &&
          subtreeHash(d.after) === relax.sha256;
        return same
          ? { ...base, verdict: 'ADMISE', reason: 'liste blanche (description)' }
          : { ...base, verdict: 'REFUSÉE', reason: 'description différente de celle épinglée' };
      }
      if (d.kind === 'REMOVE' && !isIndexed(d.pointer)) {
        const proof = removalProof(d.pointer, d.before);
        if (proof.ok) return { ...base, verdict: 'ADMISE', reason: 'liste blanche (removal)' };
        return { ...base, verdict: 'REFUSÉE', reason: proof.reason };
      }
      if (d.kind !== 'ADD') {
        return { ...base, verdict: 'REFUSÉE', reason: `${d.kind} : seul un ajout est admis` };
      }
      const entry = entries.get(d.pointer);
      if (!entry) {
        return { ...base, verdict: 'REFUSÉE', reason: 'ajout hors de la liste blanche exacte' };
      }
      if (subtreeHash(d.after) !== entry.sha256) {
        return {
          ...base,
          verdict: 'REFUSÉE',
          reason: 'contenu différent de celui épinglé dans la liste blanche',
        };
      }
      if (entry.kind === 'parameter') {
        const p = d.after;
        if (!isObject(p) || p.in !== 'query' || p.required === true || p.name !== entry.name) {
          return { ...base, verdict: 'REFUSÉE', reason: 'paramètre : query et facultatif exigés' };
        }
      }
      return { ...base, verdict: 'ADMISE', reason: `liste blanche (${entry.kind})` };
    });

  results.push(...arrayResults);
  const admittedRoots = results.filter((r) => r.verdict === 'ADMISE').map((r) => r.pointer);
  const refused = (pointer, reason) =>
    results.push({ verdict: 'REFUSÉE', kind: 'REF', pointer, reason });

  // Condition 4 : aucun `$ref` hors périmètre ne pointe vers un schéma nouveau.
  const baseSchemas = new Set(Object.keys(baseline.components?.schemas ?? {}));
  const newSchemas = new Set(
    Object.keys(candidate.components?.schemas ?? {}).filter((n) => !baseSchemas.has(n)),
  );
  for (const ref of collectRefs(candidate)) {
    const name = schemaOfRef(ref.target);
    if (name && newSchemas.has(name) && !admittedRoots.some((root) => isUnder(ref.at, root))) {
      refused(ref.at, `$ref vers le schéma nouveau ${name} depuis un emplacement hors périmètre`);
    }
    if (name && EDGE_ONLY_SCHEMAS[name]) {
      const allowed = EDGE_ONLY_SCHEMAS[name].some((prefix) => ref.at.startsWith(prefix));
      const baseHasIt = collectRefs(baseline).some((r) => r.at === ref.at);
      if (!allowed && !baseHasIt)
        refused(ref.at, `${name} ne doit être référencé que sous /edge/*`);
    }
  }

  // `$ref` pendant : tout renvoi interne du candidat doit mener à quelque chose (retraits compris).
  for (const ref of collectRefs(candidate)) {
    if (ref.target.startsWith('#/') && !resolvePointer(candidate, ref.target.slice(1)).found) {
      refused(ref.at, `$ref pendant : ${ref.target} est absent du candidat`);
    }
  }

  // Décompte et ensemble des opérations x-edge-available : inchangés (16), au seul remplacement épinglé près.
  const before = applyPinnedEdgeReplacements(
    edgeAvailableOperations(baseline),
    edgeAvailableOperations(candidate),
    candidate,
  );
  const after = edgeAvailableOperations(candidate);
  if (before.join('|') !== after.join('|')) {
    refused(
      'x-edge-available',
      `ensemble des opérations modifié (${before.length} -> ${after.length})`,
    );
  }
  return results;
}

function parseArgs(argv) {
  const opts = {};
  const known = new Set(['--candidate', '--baseline-file', '--baseline-json', '--adr-file']);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--list-removals') {
      opts['list-removals'] = true;
    } else if (known.has(argv[i]) && argv[i + 1] !== undefined) {
      opts[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    } else {
      throw new ToolFailure(`usage : option inconnue ou sans valeur : ${argv[i]}`);
    }
  }
  return opts;
}

function readText(file, what) {
  if (!existsSync(file)) throw new ToolFailure(`${what} introuvable : ${file}`);
  return readFileSync(file, 'utf8');
}

async function loadYaml() {
  try {
    return (await import('yaml')).parse;
  } catch (err) {
    throw new ToolFailure(`module yaml absent : ${err.message}`);
  }
}

function parseSpec(parse, text, what) {
  let doc;
  try {
    doc = parse(text);
  } catch (err) {
    throw new ToolFailure(`${what} : YAML invalide : ${String(err.message).split('\n')[0]}`);
  }
  if (!isObject(doc) || !isObject(doc.paths) || !isObject(doc.components)) {
    throw new ToolFailure(`${what} : pas un contrat OpenAPI (paths ou components absent)`);
  }
  return doc;
}

function loadPinned(file) {
  let pinned;
  try {
    pinned = JSON.parse(readText(file, 'référence épinglée'));
  } catch (err) {
    if (err instanceof ToolFailure) throw err;
    throw new ToolFailure(`référence épinglée : JSON invalide : ${err.message}`);
  }
  const ok =
    typeof pinned?.baseline?.commit === 'string' &&
    /^[0-9a-f]{64}$/.test(pinned?.baseline?.sha256 ?? '') &&
    typeof pinned.baseline.path === 'string' &&
    Array.isArray(pinned.admitted_additions) &&
    (pinned.admitted_removals === undefined || Array.isArray(pinned.admitted_removals));
  if (!ok) throw new ToolFailure('référence épinglée : structure invalide');
  return pinned;
}

function loadBaselineText(pinned, opts) {
  let text;
  if (opts['baseline-file']) {
    text = readText(opts['baseline-file'], 'fichier de référence');
  } else {
    try {
      text = execFileSync('git', ['show', `${pinned.baseline.commit}:${pinned.baseline.path}`], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      throw new ToolFailure(
        `référence introuvable (git show ${pinned.baseline.commit}) : ${String(err.stderr ?? err.message).trim()}`,
      );
    }
  }
  const actual = sha256Hex(text);
  if (actual !== pinned.baseline.sha256) {
    throw new ToolFailure(
      `référence falsifiée ou différente : SHA-256 ${actual} au lieu de ${pinned.baseline.sha256}`,
    );
  }
  return text;
}

export async function run(argv) {
  const opts = parseArgs(argv);
  const pinned = loadPinned(opts['baseline-json'] ?? DEFAULT_BASELINE_JSON);
  const parse = await loadYaml();
  const baseline = parseSpec(parse, loadBaselineText(pinned, opts), 'référence');
  const candidate = parseSpec(
    parse,
    readText(opts.candidate ?? DEFAULT_CANDIDATE, 'contrat candidat'),
    'candidat',
  );
  const expected = pinned.baseline.x_edge_available_operations;
  if (expected !== undefined && edgeAvailableOperations(baseline).length !== expected) {
    throw new ToolFailure(`référence : le décompte x-edge-available n'est pas ${expected}`);
  }

  if (opts['list-removals']) {
    console.log(JSON.stringify(listRemovals(baseline, candidate), null, 2));
    return EXIT_OK;
  }
  const removals = pinned.admitted_removals ?? [];
  const adrIds = removals.length
    ? adrIdsOf(readText(opts['adr-file'] ?? DEFAULT_ADR_FILE, "fichier d'ADR"))
    : new Set();
  const results = classify(baseline, candidate, pinned.admitted_additions, { removals, adrIds });
  for (const r of results) console.log(`${r.verdict} ${r.kind} ${r.pointer} (${r.reason})`);
  const refused = results.filter((r) => r.verdict === 'REFUSÉE');
  console.log(
    `Total : ${results.length} différence(s), ${results.length - refused.length} admise(s), ${refused.length} refusée(s)`,
  );
  for (const r of refused) console.log(`Pointeur refusé : ${r.pointer}`);
  return refused.length ? EXIT_REFUSED : EXIT_OK;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await run(process.argv.slice(2));
  } catch (err) {
    console.error(
      `[contract-stability] PANNE : ${err instanceof ToolFailure ? err.message : err.stack}`,
    );
    process.exitCode = EXIT_FAIL;
  }
}
