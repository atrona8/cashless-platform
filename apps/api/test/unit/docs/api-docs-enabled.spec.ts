// `API_DOCS=0` ferme la documentation de l'API sur la démo publique ; absente, elle reste ouverte hors production.
import type { INestApplication } from '@nestjs/common';
import { apiDocsEnabled, mountApiDocs } from '../../../src/docs/api-docs';

describe('API_DOCS', () => {
  const avant = process.env.API_DOCS;
  afterEach(() => {
    if (avant === undefined) delete process.env.API_DOCS;
    else process.env.API_DOCS = avant;
  });

  it.each([
    [{}, true],
    [{ API_DOCS: '1' }, true],
    [{ API_DOCS: '0' }, false],
  ])('%j -> %s', (env, attendu) => {
    expect(apiDocsEnabled(env)).toBe(attendu);
  });

  it('0 : aucune route montée, hors production aussi', () => {
    process.env.API_DOCS = '0';
    const get = jest.fn();
    const app = { getHttpAdapter: () => ({ getInstance: () => ({ get }) }) };
    expect(mountApiDocs(app as unknown as INestApplication, { production: false })).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });
});
