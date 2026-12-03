// En-têtes de sécurité servis sur toutes les pages (revue post-fusion de la mission 14).
import nextConfig from '../../../next.config';

describe('en-têtes de sécurité', () => {
  it('toutes les routes : CSP minimale, cadre interdit, pas de détection de type', async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === '/:path*');
    const h = Object.fromEntries((all?.headers ?? []).map((x) => [x.key, x.value]));
    expect(h['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(h['Content-Security-Policy']).toContain("object-src 'none'");
    expect(h['Content-Security-Policy']).toContain("base-uri 'self'");
    expect(h['X-Frame-Options']).toBe('DENY');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('same-origin');
  });
});
