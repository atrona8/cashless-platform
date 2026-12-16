// NFR-004 : chaque texte existe en français et en anglais, mêmes clés, aucune valeur vide.
import fs from 'node:fs';
import path from 'node:path';
import { PROBLEM_CODES } from '@cashless/contracts';

const SRC = path.resolve(__dirname, '../../src');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
}

/** Paires (fr, en) : `messages.{fr,en}.json` partout, `src/i18n/*.{fr,en}.json`. */
export function findPairs(): Array<[string, string]> {
  const files = walk(SRC).filter((f) => f.endsWith('.json'));
  const frFiles = files.filter(
    (f) =>
      /messages\.fr\.json$/.test(f) ||
      (path.dirname(f) === path.join(SRC, 'i18n') && /\.fr\.json$/.test(f)),
  );
  const enFiles = files.filter(
    (f) =>
      /messages\.en\.json$/.test(f) ||
      (path.dirname(f) === path.join(SRC, 'i18n') && /\.en\.json$/.test(f)),
  );
  const pairs = new Map<string, [string?, string?]>();
  for (const f of frFiles)
    pairs.set(f.replace(/\.fr\.json$/, ''), [f, pairs.get(f.replace(/\.fr\.json$/, ''))?.[1]]);
  for (const f of enFiles) {
    const k = f.replace(/\.en\.json$/, '');
    pairs.set(k, [pairs.get(k)?.[0], f]);
  }
  return [...pairs.values()].map(([fr, en]) => [fr ?? '', en ?? ''] as [string, string]);
}

const rel = (f: string) => (f ? path.relative(SRC, f) : '(absent)');

describe('NFR-004 — clés fr/en', () => {
  const pairs = findPairs();

  it('trouve au moins les textes communs et les erreurs', () => {
    expect(pairs.map(([fr]) => path.basename(fr))).toEqual(
      expect.arrayContaining(['common.fr.json', 'errors.fr.json']),
    );
  });

  it.each(pairs.map((p) => [rel(p[0] || p[1]), p] as const))(
    '%s : paire complète',
    (_n, [fr, en]) => {
      expect(fr && fs.existsSync(fr) ? 'fr présent' : `fr absent pour ${rel(en)}`).toBe(
        'fr présent',
      );
      expect(en && fs.existsSync(en) ? 'en présent' : `en absent pour ${rel(fr)}`).toBe(
        'en présent',
      );
      const a = JSON.parse(fs.readFileSync(fr, 'utf8')) as Record<string, unknown>;
      const b = JSON.parse(fs.readFileSync(en, 'utf8')) as Record<string, unknown>;
      expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
      for (const [k, v] of [...Object.entries(a), ...Object.entries(b)]) {
        expect(
          typeof v === 'string' && v.trim() !== '' ? 'ok' : `valeur vide ou non texte : ${k}`,
        ).toBe('ok');
      }
    },
  );

  it('errors.<code> ne vise que des ProblemCode du contrat ou des codes propres au back-office', () => {
    const own = new Set([
      'SESSION_EXPIRED',
      'NETWORK_ERROR',
      'UNKNOWN',
      'generic',
      'RATE_LIMITED_NO_DELAY',
      // Refus de l'API (mission H) pas encore dans l'énumération du contrat : message prêt (AU, FR-011).
      'APP_USE_NOT_ALLOWED',
    ]);
    const errors = JSON.parse(
      fs.readFileSync(path.join(SRC, 'i18n/errors.fr.json'), 'utf8'),
    ) as Record<string, string>;
    for (const key of Object.keys(errors)) {
      const code = key.split('.')[1] ?? '';
      expect(
        own.has(code) || (PROBLEM_CODES as readonly string[]).includes(code) ? 'ok' : key,
      ).toBe('ok');
    }
  });
});
