// Inventaire des champs (US6, interfaces-lots § 5) : chaque lot d'écran dépose un fragment `<lot>.json` ici.
// Le test valide le format, l'existence du fichier et du champ, la justification des champs libres, et refuse
// `libre` sur un champ qui est un paramètre ou une propriété `enum` du contrat pour l'opération désignée.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parse } from 'yaml';

const APP_ROOT = resolve(__dirname, '../../..');
const DIR = __dirname;
const NATURES = [
  'énumération',
  'référentiel',
  'identifiant',
  'texte-libre',
  'nombre',
  'montant',
  'date',
] as const;
const CONTROLS = ['liste', 'recherche', 'date', 'libre', 'nombre'] as const;

export interface InventoryEntry {
  screen: string;
  file: string;
  field: string;
  nature: string;
  control: string;
  source: string | null;
  justification: string | null;
}

type Schema = {
  enum?: unknown[];
  $ref?: string;
  allOf?: Schema[];
  properties?: Record<string, Schema>;
};
type Param = { name: string; in: string; $ref?: string; schema?: Schema };
type Oper = {
  operationId?: string;
  parameters?: Param[];
  requestBody?: { content?: Record<string, { schema?: Schema }> };
};
type Spec = { paths: Record<string, Record<string, unknown>> };

const spec = parse(
  readFileSync(resolve(APP_ROOT, '../../packages/contracts/openapi.yaml'), 'utf8'),
) as Spec;

/** Suit un `$ref` JSON-pointer (`#/components/schemas/X/properties/kind` compris), de proche en proche. */
function deref<T extends { $ref?: string }>(s: T | undefined): T | undefined {
  let cur: unknown = s;
  for (let i = 0; i < 10 && cur && typeof cur === 'object' && '$ref' in cur; i++) {
    const ref = (cur as { $ref: string }).$ref;
    cur = ref
      .replace(/^#\//, '')
      .split('/')
      .reduce<unknown>((acc, k) => (acc as Record<string, unknown> | undefined)?.[k], spec);
  }
  return cur as T | undefined;
}

function isEnum(s: Schema | undefined): boolean {
  const d = deref(s);
  if (!d) return false;
  if (Array.isArray(d.enum)) return true;
  return (d.allOf ?? []).some(isEnum);
}

function properties(s: Schema | undefined): Record<string, Schema> {
  const d = deref(s);
  if (!d) return {};
  return Object.assign({}, ...(d.allOf ?? []).map(properties), d.properties ?? {});
}

/** Noms des paramètres et propriétés du corps de l'opération dont la valeur est une énumération du contrat. */
export function enumFieldsOf(operationId: string): Set<string> | null {
  for (const item of Object.values(spec.paths)) {
    for (const op of Object.values(item)) {
      if (!op || typeof op !== 'object' || (op as Oper).operationId !== operationId) continue;
      const o = op as Oper;
      const names = new Set<string>();
      const params = [
        ...((item as unknown as { parameters?: Param[] }).parameters ?? []),
        ...(o.parameters ?? []),
      ].map((p) => deref(p) as Param);
      for (const p of params) if (isEnum(p.schema)) names.add(p.name);
      const body = o.requestBody?.content?.['application/json']?.schema;
      for (const [k, v] of Object.entries(properties(body))) if (isEnum(v)) names.add(k);
      return names;
    }
  }
  return null;
}

/** Problèmes d'une entrée ; liste vide si elle est conforme. */
export function checkEntry(e: InventoryEntry): string[] {
  const out: string[] = [];
  const at = `${e.screen} / ${e.field}`;
  for (const k of ['screen', 'file', 'field', 'nature', 'control'] as const) {
    if (typeof e[k] !== 'string' || e[k] === '') out.push(`${at} : « ${k} » absent`);
  }
  if (!(NATURES as readonly string[]).includes(e.nature))
    out.push(`${at} : nature « ${e.nature} »`);
  if (!(CONTROLS as readonly string[]).includes(e.control))
    out.push(`${at} : contrôle « ${e.control} »`);
  if (e.source !== null && typeof e.source !== 'string') out.push(`${at} : source invalide`);
  if (typeof e.source === 'string' && !e.source.startsWith('local:') && !enumFieldsOf(e.source))
    out.push(`${at} : source « ${e.source} » inconnue (opération du contrat ou « local:… »)`);
  if (e.control === 'libre') {
    if (typeof e.justification !== 'string' || e.justification.trim().length < 10)
      out.push(`${at} : un champ libre exige une justification`);
  } else if (e.justification !== null && e.justification !== undefined) {
    out.push(`${at} : la justification ne s'écrit que pour un champ libre`);
  }
  if (typeof e.file === 'string' && e.file !== '') {
    const full = join(APP_ROOT, e.file);
    if (!existsSync(full)) out.push(`${at} : fichier absent (${e.file})`);
    else if (typeof e.field === 'string' && !readFileSync(full, 'utf8').includes(e.field))
      out.push(`${at} : le fichier ${e.file} ne contient pas le champ`);
  }
  if (e.control === 'libre' && e.source) {
    const enums = enumFieldsOf(e.source);
    if (enums?.has(e.field))
      out.push(
        `${at} : « ${e.field} » est une énumération du contrat (${e.source}) : liste obligatoire`,
      );
  }
  return out;
}

const fragments = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => [f, JSON.parse(readFileSync(join(DIR, f), 'utf8')) as InventoryEntry[]] as const);

describe('inventaire des champs', () => {
  it('trouve au moins un fragment', () => {
    expect(fragments.length).toBeGreaterThan(0);
  });

  it.each(fragments)('%s : format, fichiers, justifications, énumérations', (_f, entries) => {
    expect(Array.isArray(entries)).toBe(true);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.flatMap(checkEntry)).toEqual([]);
  });

  it.each(fragments)('%s : aucune entrée en double', (_f, entries) => {
    const keys = entries.map((e) => `${e.screen}|${e.file}|${e.field}`);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
});

describe('sensibilité du test (un fragment fautif échoue)', () => {
  const ok: InventoryEntry = {
    screen: 'ANO',
    file: 'src/features/anomalies/anomalies-list.tsx',
    field: 'kind',
    nature: 'énumération',
    control: 'liste',
    source: 'listAnomalies',
    justification: null,
  };

  it('accepte une entrée conforme', () => {
    expect(checkEntry(ok)).toEqual([]);
  });

  it('refuse libre sur un paramètre enum du contrat', () => {
    const bad = { ...ok, control: 'libre', justification: 'texte de justification' };
    expect(checkEntry(bad).join()).toMatch(/énumération du contrat/);
  });

  it('refuse libre sur une propriété enum du corps', () => {
    expect(enumFieldsOf('createEvent')?.size).toBeGreaterThan(0);
    const field = [...(enumFieldsOf('createEvent') ?? [])][0]!;
    const bad = {
      ...ok,
      file: 'src/features/events/event-wizard.tsx',
      field,
      control: 'libre',
      source: 'createEvent',
      justification: 'texte de justification',
    };
    expect(checkEntry(bad).join()).toMatch(/énumération du contrat/);
  });

  it('refuse libre sans justification', () => {
    expect(checkEntry({ ...ok, field: 'status', control: 'libre', source: null })[0]).toMatch(
      /justification/,
    );
  });

  it("refuse une source qui n'est pas une opération du contrat", () => {
    expect(checkEntry({ ...ok, source: 'opérationInventée' }).join()).toMatch(/source/);
  });

  it('refuse un fichier ou un champ introuvable, une nature inconnue', () => {
    expect(checkEntry({ ...ok, file: 'src/absent.tsx' }).join()).toMatch(/fichier absent/);
    expect(checkEntry({ ...ok, field: 'zzz_inexistant' }).join()).toMatch(/ne contient pas/);
    expect(checkEntry({ ...ok, nature: 'autre' }).join()).toMatch(/nature/);
  });
});
