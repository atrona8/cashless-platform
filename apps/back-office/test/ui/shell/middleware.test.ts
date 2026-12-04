/** @jest-environment node */
import { NextRequest } from 'next/server';
import { config, middleware } from '@/middleware';

const req = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3100${path}`, { headers });

describe('middleware', () => {
  it('pose x-pathname (chemin + requête) sur une page avec langue', () => {
    const res = middleware(req('/en/events?x=1'));
    expect(res.headers.get('x-middleware-request-x-pathname')).toBe('/en/events?x=1');
    expect(res.status).toBe(200);
  });

  it('écrase un x-pathname envoyé par le client', () => {
    const res = middleware(req('/fr/events', { 'x-pathname': '//evil.example' }));
    expect(res.headers.get('x-middleware-request-x-pathname')).toBe('/fr/events');
  });

  it('chemin sans langue → 307 vers /fr + chemin', () => {
    const res = middleware(req('/events?x=1'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3100/fr/events?x=1');
    expect(middleware(req('/')).headers.get('location')).toBe('http://localhost:3100/fr');
  });

  it('le matcher exclut seulement les statiques de Next ; /api et /auth passent, sans redirection', () => {
    const re = new RegExp(`^${config.matcher[0]}$`);
    for (const p of ['/_next/static/a.js', '/_next/image', '/favicon.ico'])
      expect(re.test(p)).toBe(false);
    for (const p of ['/fr', '/en/events', '/events', '/', '/api/bff/getEvent', '/auth/logout'])
      expect(re.test(p)).toBe(true);
    for (const p of ['/api/bff/getEvent', '/auth/logout', '/robots.txt'])
      expect(middleware(req(p)).headers.get('location')).toBeNull();
  });
});
