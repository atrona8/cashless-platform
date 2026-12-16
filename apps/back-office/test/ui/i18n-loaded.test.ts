// Une traduction écrite doit être chargée : sans import, la langue retombe en silence sur le français.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '../../src/features');
const missing = readdirSync(root).flatMap((dir) => {
  const index = join(root, dir, 'messages.ts');
  if (!existsSync(index)) return [];
  const source = readFileSync(index, 'utf8');
  return ['fr', 'en', 'es', 'it', 'pt']
    .filter((l) => existsSync(join(root, dir, `messages.${l}.json`)))
    .filter((l) => !source.includes(`messages.${l}.json`))
    .map((l) => `${dir}: ${l}`);
});

it('chaque fichier de traduction d’un écran est chargé', () => {
  expect(missing).toEqual([]);
});
