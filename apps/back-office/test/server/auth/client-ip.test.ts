import { clientIp, normalizeIp } from '@/server/auth/client-ip';

const req = (headers: Record<string, string>) => new Request('http://x/', { headers });

describe('adresse du client', () => {
  it('hops = 0 : X-Forwarded-For forgé ignoré, adresse de x-real-ip', () => {
    const r = req({ 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '10.0.0.7' });
    expect(clientIp(r, 0)).toBe('10.0.0.7');
  });

  it('hops = 0 sans x-real-ip : unknown, même avec X-Forwarded-For forgé', () => {
    expect(clientIp(req({ 'x-forwarded-for': '1.2.3.4' }), 0)).toBe('unknown');
    expect(clientIp(req({ 'x-forwarded-for': '9.9.9.9, 8.8.8.8' }), 0)).toBe('unknown');
  });

  it('hops = n : n-ième élément depuis la droite', () => {
    const r = req({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1, 2.2.2.2', 'x-real-ip': '10.0.0.7' });
    expect(clientIp(r, 1)).toBe('2.2.2.2');
    expect(clientIp(r, 2)).toBe('1.1.1.1');
    expect(clientIp(r, 3)).toBe('6.6.6.6');
  });

  it("liste plus courte que n : repli sur le socket, jamais sur l'élément de gauche", () => {
    const r = req({ 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '10.0.0.7' });
    expect(clientIp(r, 2)).toBe('10.0.0.7');
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6' }), 2)).toBe('unknown');
  });

  it('valeurs illisibles, vides ou trop longues : unknown', () => {
    for (const bad of ['', 'abc', '1.2.3', '1.2.3.4:80', '999.1.1.1', 'a'.repeat(100)]) {
      expect(clientIp(req({ 'x-real-ip': bad }), 0)).toBe('unknown');
    }
    expect(clientIp(req({ 'x-forwarded-for': 'x, not-an-ip' }), 1)).toBe('unknown');
  });

  it('une même adresse a une seule forme (IPv6, IPv4-mappée)', () => {
    expect(normalizeIp('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(normalizeIp('::FFFF:0102:0304')).toBe('1.2.3.4');
    expect(normalizeIp('2001:DB8:0:0:0:0:0:1')).toBe('2001:db8::1');
    expect(normalizeIp('2001:db8::1')).toBe('2001:db8::1');
    expect(clientIp(req({ 'x-real-ip': '::ffff:10.0.0.7' }), 0)).toBe('10.0.0.7');
  });
});

describe('adresse du client en production', () => {
  const saved = process.env.BO_ENV;
  beforeEach(() => {
    process.env.BO_ENV = 'production';
  });
  afterEach(() => {
    process.env.BO_ENV = saved;
  });

  it("x-real-ip n'est jamais cru : hops = 0 ou X-Forwarded-For absent ou trop court", () => {
    expect(clientIp(req({ 'x-real-ip': '10.0.0.7' }), 0)).toBe('unknown');
    expect(clientIp(req({ 'x-real-ip': '10.0.0.7' }), 1)).toBe('unknown');
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6', 'x-real-ip': '10.0.0.7' }), 2)).toBe(
      'unknown',
    );
  });

  it('hops = 1 : dernier élément de X-Forwarded-For', () => {
    expect(
      clientIp(req({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2', 'x-real-ip': '9.9.9.9' }), 1),
    ).toBe('2.2.2.2');
  });
});
