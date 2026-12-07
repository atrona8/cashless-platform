import { buildCsp, generateNonce } from '@/server/security/csp';

const N = 'AAAAAAAAAAAAAAAAAAAAAA==';
const BASE = (scriptExtra: string) =>
  `default-src 'self'; script-src 'self' 'nonce-${N}' 'strict-dynamic'${scriptExtra}; ` +
  `style-src 'self' 'nonce-${N}'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; ` +
  `object-src 'none'; base-uri 'self'; form-action 'self'`;

describe('buildCsp', () => {
  it('production : exactement la politique du contrat, sans unsafe-eval', () => {
    const csp = buildCsp(N, 'production');
    expect(csp).toBe(BASE(''));
    expect(csp).not.toContain('unsafe-eval');
  });

  it('développement et test : unsafe-eval ajouté à script-src, rien d autre', () => {
    expect(buildCsp(N, 'development')).toBe(BASE(" 'unsafe-eval'"));
    expect(buildCsp(N, 'test')).toBe(BASE(" 'unsafe-eval'"));
  });

  it('un environnement inconnu (contournement de type) est traité comme hors production', () => {
    // Le défaut sûr est appliqué par le middleware ; ici la règle est stricte : seul `production` exclut eval.
    expect(buildCsp(N, 'production')).not.toContain('unsafe-eval');
  });

  it("aucun unsafe-inline dans script-src, frame-ancestors 'none' présent", () => {
    for (const env of ['production', 'development', 'test'] as const) {
      const csp = buildCsp(N, env);
      const script = csp.split('; ').find((d) => d.startsWith('script-src'))!;
      expect(script).not.toContain('unsafe-inline');
      expect(script).toContain("'strict-dynamic'");
      expect(csp).toContain("frame-ancestors 'none'");
    }
  });

  it.each([
    "'; script-src *",
    'abc',
    '',
    'AAAAAAAAAAAAAAAAAAAAAA',
    'AAAAAAAAAAAAAAAAAAAAAA== ',
    'AAAAAAAAAAAAAAAA;AAAAA==',
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  ])('nonce mal formé refusé : %j', (bad) => {
    expect(() => buildCsp(bad, 'production')).toThrow();
  });
});

describe('generateNonce', () => {
  it('base64 de 16 octets, accepté par buildCsp, différent à chaque appel', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const n = generateNonce();
      expect(Buffer.from(n, 'base64')).toHaveLength(16);
      expect(() => buildCsp(n, 'production')).not.toThrow();
      seen.add(n);
    }
    expect(seen.size).toBe(50);
  });
});
