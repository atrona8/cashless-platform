import { expect, test } from '@playwright/test';

test('la racine répond et redirige vers /fr', async ({ request }) => {
  const reponse = await request.get('/', { maxRedirects: 0 });
  expect(reponse.status()).toBeLessThan(500);
  expect(reponse.headers()['location']).toContain('/fr');
});
