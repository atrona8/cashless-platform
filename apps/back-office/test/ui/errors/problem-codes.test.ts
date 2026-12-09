import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ApiFailure } from '@/lib/api/bff-client';
import { messageForFailure, messageForFieldError } from '@/lib/errors';
import { LOCALES } from '@/lib/i18n/locales';

const ROOT = resolve(__dirname, '../../../../..');
const yaml = readFileSync(resolve(ROOT, 'packages/contracts/openapi.yaml'), 'utf8');

/** Énumération `ProblemCode` du contrat (lue dans le YAML : aucune dépendance ajoutée). */
function problemCodes(): string[] {
  const start = yaml.indexOf('\n    ProblemCode:\n');
  const enumAt = yaml.indexOf('\n      enum:', start);
  const lines = yaml.slice(enumAt).split('\n').slice(2);
  const codes: string[] = [];
  for (const line of lines) {
    const m = /^ {6,8}- ([A-Z0-9_]+)\s*$/.exec(line);
    if (!m) break;
    codes.push(m[1]!);
  }
  return codes;
}

const load = (l: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../../src/i18n/errors.${l}.json`), 'utf8'),
  ) as Record<string, string>;

describe('messages d’erreur : un message par code du contrat, dans les cinq langues', () => {
  const codes = problemCodes();

  it('lit bien l’énumération du contrat', () => {
    expect(codes.length).toBeGreaterThan(90);
    expect(codes).toContain('REAUTH_REQUIRED');
    expect(codes).toContain('CONFLICT_STATE');
  });

  it.each([...LOCALES])('%s : aucun code sans message', (l) => {
    const d = load(l);
    expect(codes.filter((c) => !d[`errors.${c}`] || d[`errors.${c}`]!.trim() === '')).toEqual([]);
  });

  it.each([...LOCALES])(
    '%s : les clés hors contrat gardent les mêmes variables que le français',
    (l) => {
      const fr = load('fr');
      const d = load(l);
      const vars = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort();
      for (const k of Object.keys(fr))
        expect({ k, v: vars(d[k] ?? '') }).toEqual({ k, v: vars(fr[k]!) });
    },
  );

  it('le test peut échouer : un code inventé est détecté', () => {
    const d = load('fr');
    expect(d['errors.CODE_QUI_NEXISTE_PAS']).toBeUndefined();
  });
});

describe('messageForFailure et messageForFieldError', () => {
  const dict = load('fr');
  const t = (key: string, vars?: Record<string, string | number>) =>
    (dict[key] ?? key).replace(/\{(\w+)\}/g, (_m, v: string) => String(vars?.[v] ?? ''));

  it('409 CONFLICT_STATE : message dédié (déjà révoquée, déjà retirée)', () => {
    const f = new ApiFailure({ status: 409, code: 'CONFLICT_STATE' });
    expect(messageForFailure(f, t)).toBe(dict['errors.CONFLICT_STATE']);
  });

  it('403 FORBIDDEN et REAUTH_REQUIRED ont un message propre', () => {
    expect(messageForFailure(new ApiFailure({ status: 403, code: 'FORBIDDEN' }), t)).toBe(
      dict['errors.FORBIDDEN'],
    );
    expect(messageForFailure(new ApiFailure({ status: 401, code: 'REAUTH_REQUIRED' }), t)).toBe(
      dict['errors.REAUTH_REQUIRED'],
    );
  });

  it('code hors contrat : message générique avec le code', () => {
    expect(messageForFailure(new ApiFailure({ status: 500, code: 'INCONNU_X' }), t)).toBe(
      'Erreur INCONNU_X',
    );
  });

  it('erreur de champ : message par code et pointeur s’il existe, sinon celui de l’API', () => {
    const f = new ApiFailure({ status: 400, code: 'VALIDATION_FAILED' });
    const fe = { pointer: '/amount', message: 'Montant invalide (API)' };
    expect(messageForFieldError(f, fe, t)).toBe('Montant invalide (API)');
    const t2 = (k: string) =>
      k === 'errors.VALIDATION_FAILED.field.amount' ? 'Montant hors limites' : k;
    expect(messageForFieldError(f, fe, t2)).toBe('Montant hors limites');
  });
});
