// Contrôle « aucune donnée personnelle dans l'URL » (mission K, profil de l'utilisateur, ADR-353, FR-011).
// Une URL finit dans les journaux d'accès, les historiques de navigateur et les outils de supervision : la date de
// naissance, le sexe, la ville, le quartier, la photo et le numéro de téléphone ne passent donc jamais en paramètre de
// chemin (`in: path`) ni de requête (`in: query`), direct ou par `$ref` vers `components/parameters`. Ils voyagent dans
// le corps JSON. Le test parcourt `openapi.yaml` ; l'aide `findPiiParams` est éprouvée sur un contrat d'essai.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTRACT = resolve(HERE, '..', '..', 'packages/contracts/openapi.yaml');
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
const EXACT = new Set(['phone', 'birth_date', 'sex', 'city', 'district', 'photo']);

/** Nom interdit : un des noms du profil, ou tout nom qui contient `phone` ou `birth`. */
export function isPiiName(name) {
  const lower = String(name).toLowerCase();
  return EXACT.has(lower) || lower.includes('phone') || lower.includes('birth');
}

/** Paramètres `in: path` ou `in: query` au nom interdit : [{ where, name, in }]. */
export function findPiiParams(spec) {
  const found = [];
  const check = (param, where) => {
    let p = param;
    let at = where;
    if (p && typeof p.$ref === 'string') {
      const key = /^#\/components\/parameters\/(.+)$/.exec(p.$ref)?.[1];
      p = spec.components?.parameters?.[key];
      at = `${where} -> ${param.$ref}`;
      assert.ok(p, `$ref de paramètre pendant : ${param.$ref} (${where})`);
    }
    if ((p.in === 'path' || p.in === 'query') && isPiiName(p.name)) {
      found.push({ where: at, name: p.name, in: p.in });
    }
  };
  for (const [name, p] of Object.entries(spec.components?.parameters ?? {})) {
    check(p, `components/parameters/${name}`);
  }
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const p of item.parameters ?? []) check(p, `${path} (chemin)`);
    for (const method of METHODS) {
      for (const p of item[method]?.parameters ?? []) check(p, `${method.toUpperCase()} ${path}`);
    }
  }
  return found;
}

test("le contrat n'a aucun paramètre de chemin ou de requête qui porte une donnée du profil", () => {
  const spec = parse(readFileSync(CONTRACT, 'utf8'));
  assert.ok(Object.keys(spec.paths).length > 100, 'contrat lu en entier');
  assert.deepEqual(findPiiParams(spec), []);
});

test('contrôle positif : un paramètre ?phone= ou un chemin {birth_date} est détecté', () => {
  const spec = {
    components: {
      parameters: { Ville: { name: 'city', in: 'query', schema: { type: 'string' } } },
    },
    paths: {
      '/a': { get: { parameters: [{ name: 'phone', in: 'query' }] } },
      '/b/{birth_date}': { parameters: [{ name: 'birth_date', in: 'path', required: true }] },
      '/c': { get: { parameters: [{ $ref: '#/components/parameters/Ville' }] } },
      '/d': { get: { parameters: [{ name: 'customer_phone_number', in: 'query' }] } },
      '/e': {
        get: {
          parameters: [
            { name: 'limit', in: 'query' },
            { name: 'phone', in: 'header' },
          ],
        },
      },
    },
  };
  const found = findPiiParams(spec).map((f) => `${f.name}:${f.in}`);
  assert.deepEqual(found.sort(), [
    'birth_date:path',
    'city:query',
    'city:query',
    'customer_phone_number:query',
    'phone:query',
  ]);
});
