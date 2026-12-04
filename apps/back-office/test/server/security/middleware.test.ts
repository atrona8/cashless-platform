/** @jest-environment node */
import { NextRequest } from 'next/server';
import nextConfig from '../../../next.config';
import { config, middleware } from '@/middleware';

const req = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3100${path}`, { headers });
const csp = (res: Response) => res.headers.get('Content-Security-Policy')!;
const nonceOf = (c: string) => /'nonce-([^']+)'/.exec(c)![1];

describe('middleware CSP', () => {
  const saved = process.env.BO_ENV;
  afterEach(() => {
    if (saved === undefined) delete process.env.BO_ENV;
    else process.env.BO_ENV = saved;
  });

  it('nonce différent à deux requêtes consécutives, présent dans la réponse', () => {
    process.env.BO_ENV = 'production';
    const a = middleware(req('/fr/events'));
    const b = middleware(req('/fr/events'));
    expect(nonceOf(csp(a))).not.toBe(nonceOf(csp(b)));
    expect(csp(a)).toContain(`'nonce-${nonceOf(csp(a))}'`);
  });

  it('x-nonce et CSP transmis à la requête aval, avec le même nonce que la réponse', () => {
    const res = middleware(req('/fr/events'));
    expect(res.headers.get('x-middleware-request-x-nonce')).toBe(nonceOf(csp(res)));
    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(csp(res));
  });

  it('un x-nonce ou une CSP forgés par le client sont écrasés', () => {
    const res = middleware(
      req('/fr/events', { 'x-nonce': 'abc', 'content-security-policy': 'script-src *' }),
    );
    expect(res.headers.get('x-middleware-request-x-nonce')).not.toBe('abc');
    expect(res.headers.get('x-middleware-request-x-nonce')).toBe(nonceOf(csp(res)));
    expect(csp(res)).not.toContain('script-src *');
    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(csp(res));
  });

  it.each([
    ['production', false],
    ['prod-typo', false],
    ['', false],
    [undefined, false],
    ['development', true],
    ['test', true],
  ])('BO_ENV=%j → unsafe-eval : %s', (value, evalAllowed) => {
    if (value === undefined) delete process.env.BO_ENV;
    else process.env.BO_ENV = value;
    expect(csp(middleware(req('/fr/events'))).includes("'unsafe-eval'")).toBe(evalAllowed);
  });

  it('couvre le relais /api/bff et /auth (CSP posée, jamais de redirection de langue)', () => {
    for (const p of ['/api/bff/getEvent', '/auth/reauth/done', '/auth/logout']) {
      const res = middleware(req(p));
      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
      expect(csp(res)).toContain("script-src 'self' 'nonce-");
    }
  });

  it('/_next/* (webpack-hmr, data) : CSP posée, jamais de redirection de langue', () => {
    for (const p of ['/_next/webpack-hmr', '/_next/data/build/fr/events.json']) {
      const res = middleware(req(p));
      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
      expect(csp(res)).toContain("script-src 'self' 'nonce-");
    }
  });

  it('la redirection vers la langue porte aussi la CSP', () => {
    const res = middleware(req('/events'));
    expect(res.status).toBe(307);
    expect(csp(res)).toContain("frame-ancestors 'none'");
  });

  it('le matcher exclut exactement _next/static, _next/image et favicon.ico', () => {
    expect(config.matcher).toHaveLength(1);
    const re = new RegExp(`^${config.matcher[0]}$`);
    for (const p of ['/_next/static/a.js', '/_next/image', '/_next/image/x', '/favicon.ico'])
      expect(re.test(p)).toBe(false);
    for (const p of [
      '/',
      '/fr',
      '/en/events',
      '/api/bff/getEvent',
      '/auth/callback',
      '/auth/reauth/done',
      '/_next/data/x.json',
    ])
      expect(re.test(p)).toBe(true);
  });
});

describe('next.config.ts', () => {
  it('ne pose plus de CSP statique et garde les autres en-têtes', async () => {
    const rules = await nextConfig.headers!();
    const keys = rules.flatMap((r) => r.headers.map((h) => h.key));
    expect(keys).not.toContain('Content-Security-Policy');
    expect(keys).toEqual(
      expect.arrayContaining([
        'X-Frame-Options',
        'X-Content-Type-Options',
        'Referrer-Policy',
        'Permissions-Policy',
      ]),
    );
  });
});
