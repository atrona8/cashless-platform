// En-têtes de sécurité statiques servis sur toutes les pages (revue post-fusion de la mission 14).
// La CSP n'en fait plus partie : elle est posée par le middleware, avec un nonce (test/server/security).
import nextConfig from '../../../next.config';

describe('en-têtes de sécurité', () => {
  it('toutes les routes : cadre interdit, pas de détection de type, plus de CSP statique', async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === '/:path*');
    const h = Object.fromEntries((all?.headers ?? []).map((x) => [x.key, x.value]));
    expect(h['Content-Security-Policy']).toBeUndefined();
    expect(h['X-Frame-Options']).toBe('DENY');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('same-origin');
    expect(h['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()');
  });
});
