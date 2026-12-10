// WP14 (reste M2 de la revue 14k) : tout dialogue du back-office a un piège de focus (Tab piégé, Échap, focus rendu).
// Règle : un fichier de `src/` qui écrit lui-même `role="dialog"` (ou `<dialog`) appelle `useModalFocus(` au moins
// autant de fois qu'il a de dialogues, et pose `ref=` sur chacun. Les écrans qui passent par `WriteDialog`,
// `SidePanel` ou un composant de dialogue existant (ex. `FieldsDialog`) n'écrivent pas le rôle : ils sont acceptés.
// Seules les deux bases qui portent leur propre piège (`write-dialog.tsx`, `side-panel.tsx`) sont exemptées.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const APP_ROOT = resolve(__dirname, '../../..');
const SRC = join(APP_ROOT, 'src');
const BASES = new Set(['src/components/write-dialog.tsx', 'src/components/ui/side-panel.tsx']);
const DIALOG =
  /<(?:[A-Za-z]+)\b[^<>]*?\brole=(?:"(?:alert)?dialog"|\{'(?:alert)?dialog'\})[^<>]*>|<dialog\b[^<>]*>/g;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

/** Dialogues sans piège de focus : « fichier : N dialogue(s), M appel(s) de useModalFocus, K sans ref ». */
export function withoutFocusTrap(sources: Record<string, string>): string[] {
  const out: string[] = [];
  for (const [file, src] of Object.entries(sources)) {
    if (BASES.has(file)) continue;
    const tags = src.match(DIALOG) ?? [];
    if (tags.length === 0) continue;
    const traps = (src.match(/\buseModalFocus\(/g) ?? []).length;
    const noRef = tags.filter((t) => !/\bref=/.test(t)).length;
    if (traps < tags.length || noRef > 0)
      out.push(
        `${file} : ${tags.length} dialogue(s), ${traps} appel(s) de useModalFocus, ${noRef} sans ref`,
      );
  }
  return out.sort();
}

const sources = Object.fromEntries(
  walk(SRC).map((f) => [relative(APP_ROOT, f), readFileSync(f, 'utf8')]),
);

describe('piège de focus des dialogues', () => {
  it('lit les sources et trouve des dialogues', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const withRole = Object.values(sources).filter((s) => (s.match(DIALOG) ?? []).length > 0);
    expect(withRole.length).toBeGreaterThan(15);
  });

  it('tout dialogue écrit à la main passe par useModalFocus', () => {
    expect(withoutFocusTrap(sources)).toEqual([]);
  });

  it('les bases exemptées portent leur propre piège (Tab et Échap)', () => {
    for (const base of BASES) {
      expect(sources[base]).toBeDefined();
      expect(sources[base]).toMatch(/'Tab'/);
      expect(sources[base]).toMatch(/'Escape'/);
    }
  });

  it('sensibilité : un faux dialogue sans piège est signalé, un dialogue piégé non', () => {
    const fake = `<div role="dialog" aria-modal="true" className="x">…</div>`;
    expect(withoutFocusTrap({ 'src/features/x/fake.tsx': fake })).toHaveLength(1);
    // Piège appelé mais pas de ref sur le dialogue : signalé aussi.
    expect(
      withoutFocusTrap({ 'src/features/x/b.tsx': `useModalFocus(root, f);\n${fake}` }),
    ).toHaveLength(1);
    const ok = `useModalFocus(root, close);\n<div ref={root} role="dialog" aria-modal="true">…</div>`;
    expect(withoutFocusTrap({ 'src/features/x/ok.tsx': ok })).toEqual([]);
    // Deux dialogues, un seul piège : signalé.
    expect(
      withoutFocusTrap({ 'src/features/x/two.tsx': `${ok}\n${ok.split('\n')[1]}` }),
    ).toHaveLength(1);
    // Un écran qui compose WriteDialog / SidePanel / FieldsDialog n'écrit pas le rôle : accepté.
    const composed = `<WriteDialog title="t" /><SidePanel open /><FieldsDialog />`;
    expect(withoutFocusTrap({ 'src/features/x/c.tsx': composed })).toEqual([]);
  });
});
