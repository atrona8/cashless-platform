// Génère src/generated/audit-codes.ts : codes d'action et types d'objet du journal d'audit, extraits des sources
// (union `AuditAction` de l'API, littéraux `objectType: '…'` de l'API, `INSERT INTO audit_log` des migrations).
// `--check` : sort en code 1 si le fichier généré diffère de ce que produiraient les sources.
// `--union <fichier>` remplace le fichier de l'union, `--root <dossier>` la racine des sources, `--out <fichier>` le
// fichier écrit ou comparé (contrôle du contrôle : copie temporaire modifiée, jamais le dépôt).
// Commande : node apps/back-office/scripts/gen-audit-codes.mjs [--check] (aucun script npm : `package.json` est
// hors du périmètre du lot).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const OUT = fileURLToPath(new URL('../src/generated/audit-codes.ts', import.meta.url));
const HEADER =
  '// Généré par scripts/gen-audit-codes.mjs depuis les sources de l’API et des migrations. Ne pas modifier à la main.\n';

function walk(dir, accept, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, accept, out);
    else if (accept(entry.name)) out.push(path);
  }
  return out;
}

/** Membres de l'union `AuditAction` (littéraux entre apostrophes, commentaires ignorés). */
export function extractUnionActions(source) {
  const m = /export type AuditAction\s*=([\s\S]*?);/.exec(source);
  if (!m) throw new Error('union AuditAction introuvable');
  const body = m[1].replace(/\/\/[^\n]*/g, '');
  return [...body.matchAll(/'([A-Za-z0-9_]+)'/g)].map((x) => x[1]);
}

/** Littéraux `objectType: '…'` d'un fichier de l'API. */
export function extractApiObjectTypes(source) {
  return [...source.matchAll(/\bobjectType:\s*'([A-Za-z0-9_]+)'/g)].map((x) => x[1]);
}

/** Découpe les arguments au premier niveau d'un texte entre parenthèses (apostrophes et parenthèses imbriquées). */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let inQuote = false;
  let current = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inQuote) {
      current += c;
      if (c === "'") {
        if (text[i + 1] === "'") {
          current += "'";
          i += 1;
        } else inQuote = false;
      }
      continue;
    }
    if (c === "'") inQuote = true;
    if (c === '(') depth += 1;
    if (c === ')') depth -= 1;
    if (c === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += c;
  }
  if (current.trim() !== '') parts.push(current.trim());
  return parts;
}

/** Texte entre la parenthèse ouvrante à `from` et sa fermante (apostrophes respectées). */
function balanced(text, from) {
  let depth = 0;
  let inQuote = false;
  for (let i = from; i < text.length; i += 1) {
    const c = text[i];
    if (inQuote) {
      if (c === "'") inQuote = false;
      continue;
    }
    if (c === "'") inQuote = true;
    else if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return [text.slice(from + 1, i), i];
    }
  }
  return null;
}

const stripSqlComments = (sql) => sql.replace(/--[^\n]*/g, '');
const literalOf = (arg) => {
  const lit = arg && /^'([A-Za-z0-9_]+)'$/.exec(arg);
  return lit ? lit[1] : null;
};

/** Arguments bruts (colonnes `action` et `object_type`) de chaque `INSERT INTO audit_log (…) VALUES (…)`. */
function auditInserts(sql) {
  const found = [];
  const re = /INSERT INTO audit_log\s*\(/gi;
  let m;
  while ((m = re.exec(sql))) {
    const cols = balanced(sql, m.index + m[0].length - 1);
    if (!cols) continue;
    const after = /^\s*VALUES\s*\(/i.exec(sql.slice(cols[1] + 1));
    if (!after) continue; // INSERT … SELECT : aucune constante lisible
    const values = balanced(sql, cols[1] + 1 + after[0].length - 1);
    if (!values) continue;
    const names = splitTopLevel(cols[0]);
    const args = splitTopLevel(values[0]);
    const arg = (name) => (names.includes(name) ? args[names.indexOf(name)] : undefined);
    found.push({ index: m.index, action: arg('action'), objectType: arg('object_type') });
  }
  return found;
}

/** Constantes `action` et `object_type` des `INSERT INTO audit_log (…) VALUES (…)` d'une migration. */
export function extractMigrationCodes(rawSql) {
  const sql = stripSqlComments(rawSql);
  const actions = [];
  const objectTypes = [];
  for (const ins of auditInserts(sql)) {
    const action = literalOf(ins.action);
    const objectType = literalOf(ins.objectType);
    if (action) actions.push(action);
    if (objectType) objectTypes.push(objectType);
  }
  return { actions, objectTypes };
}

/**
 * Fonctions SQL qui écrivent dans `audit_log` avec l'action (ou le type d'objet) tirée d'un de leurs paramètres :
 * `{ name, actionAt, objectTypeAt }` (position du paramètre, ou -1).
 */
export function extractAuditWrappers(rawSql) {
  const sql = stripSqlComments(rawSql);
  const wrappers = [];
  const re = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([A-Za-z0-9_]+)\s*\(/gi;
  const heads = [];
  let m;
  while ((m = re.exec(sql)))
    heads.push({ name: m[1], start: m.index, open: m.index + m[0].length - 1 });
  heads.forEach((h, i) => {
    const params = balanced(sql, h.open);
    if (!params) return;
    const names = splitTopLevel(params[0]).map((p) => p.split(/\s+/)[0]);
    const body = sql.slice(params[1], heads[i + 1]?.start ?? sql.length);
    for (const ins of auditInserts(body)) {
      const actionAt = names.indexOf(ins.action ?? '');
      const objectTypeAt = names.indexOf(ins.objectType ?? '');
      if (actionAt >= 0 || objectTypeAt >= 0) {
        wrappers.push({ name: h.name, actionAt, objectTypeAt });
      }
    }
  });
  return wrappers;
}

/** Littéraux passés à la position `at` dans tous les appels `name(…)` d'un texte (SQL ou TypeScript). */
export function extractWrapperCalls(rawText, name, at) {
  const text = stripSqlComments(rawText);
  const out = [];
  const re = new RegExp(`\\b${name}\\s*\\(`, 'g');
  let m;
  while ((m = re.exec(text))) {
    const args = balanced(text, m.index + m[0].length - 1);
    const lit = args && literalOf(splitTopLevel(args[0])[at]);
    if (lit) out.push(lit);
  }
  return out;
}

function merge(entries) {
  const map = new Map();
  for (const [code, source] of entries) {
    const set = map.get(code) ?? new Set();
    set.add(source);
    map.set(code, set);
  }
  return [...map.keys()]
    .sort()
    .map((code) => ({ code, source: [...map.get(code)].sort().join('+') }));
}

export function extractAuditCodes({ root = ROOT, unionFile } = {}) {
  const union = unionFile ?? join(root, 'apps/api/src/audit/audit.service.ts');
  const actions = extractUnionActions(readFileSync(union, 'utf8')).map((c) => [c, 'union']);
  const objectTypes = [];
  const apiDir = join(root, 'apps/api/src');
  for (const file of walk(apiDir, (n) => n.endsWith('.ts'))) {
    for (const t of extractApiObjectTypes(readFileSync(file, 'utf8'))) objectTypes.push([t, 'api']);
  }
  const migrations = join(root, 'packages/ledger-sql/migrations');
  const sqlFiles = walk(migrations, (n) => n.endsWith('.sql')).map((f) => readFileSync(f, 'utf8'));
  const wrappers = new Map();
  for (const sql of sqlFiles) {
    const found = extractMigrationCodes(sql);
    for (const a of found.actions) actions.push([a, 'migration']);
    for (const t of found.objectTypes) objectTypes.push([t, 'migration']);
    for (const w of extractAuditWrappers(sql))
      wrappers.set(`${w.name}/${w.actionAt}/${w.objectTypeAt}`, w);
  }
  // Appels des fonctions d'audit à paramètre (ex. edge_admin_audit) : migrations et code de l'API.
  const texts = [
    ...sqlFiles.map((t) => [t, 'migration']),
    ...walk(apiDir, (n) => n.endsWith('.ts')).map((f) => [readFileSync(f, 'utf8'), 'api']),
  ];
  for (const w of wrappers.values()) {
    for (const [text, source] of texts) {
      if (w.actionAt >= 0) {
        for (const c of extractWrapperCalls(text, w.name, w.actionAt)) actions.push([c, source]);
      }
      if (w.objectTypeAt >= 0) {
        for (const c of extractWrapperCalls(text, w.name, w.objectTypeAt)) {
          objectTypes.push([c, source]);
        }
      }
    }
  }
  return { actions: merge(actions), objectTypes: merge(objectTypes) };
}

export function renderAuditCodes({ actions, objectTypes }) {
  const list = (name, items) =>
    `export const ${name} = [\n` +
    items.map((i) => `  { code: '${i.code}', source: '${i.source}' },`).join('\n') +
    '\n] as const;\n';
  return (
    HEADER +
    list('AUDIT_ACTIONS', actions) +
    '\n' +
    list('AUDIT_OBJECT_TYPES', objectTypes) +
    "\nexport type AuditActionCode = (typeof AUDIT_ACTIONS)[number]['code'];\n" +
    "export type AuditObjectTypeCode = (typeof AUDIT_OBJECT_TYPES)[number]['code'];\n"
  );
}

function option(args, name) {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}

function main() {
  const args = process.argv.slice(2);
  const out = option(args, '--out') ?? OUT;
  const root = option(args, '--root') ?? ROOT;
  const contenu = renderAuditCodes(extractAuditCodes({ root, unionFile: option(args, '--union') }));
  if (args.includes('--check')) {
    const actuel = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (actuel !== contenu) {
      console.error(
        `${relative(ROOT, out)} diffère des sources : lancer node apps/back-office/scripts/gen-audit-codes.mjs.`,
      );
      process.exit(1);
    }
  } else {
    writeFileSync(out, contenu);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
