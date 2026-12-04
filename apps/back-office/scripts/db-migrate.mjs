// Applique db/migrations dans l'ordre (suivi : bo_schema_migrations), puis db/grants.sql.
// Connexion du propriétaire : BO_SESSION_DATABASE_OWNER_URL (jamais l'URL de l'application). Rejouable.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import pg from 'pg';

const ownerUrl = process.env.BO_SESSION_DATABASE_OWNER_URL;
if (!ownerUrl) {
  console.error('Variable obligatoire absente : BO_SESSION_DATABASE_OWNER_URL');
  process.exit(1);
}
const dir = fileURLToPath(new URL('../db/', import.meta.url));
const client = new pg.Client({ connectionString: ownerUrl });

try {
  await client.connect();
  await client.query(
    `CREATE TABLE IF NOT EXISTS bo_schema_migrations (
       name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`,
  );
  const files = readdirSync(`${dir}migrations`)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const done = await client.query('SELECT 1 FROM bo_schema_migrations WHERE name = $1', [file]);
    if (done.rowCount) continue;
    try {
      await client.query('BEGIN');
      await client.query(readFileSync(`${dir}migrations/${file}`, 'utf8'));
      await client.query('INSERT INTO bo_schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`migration appliquée : ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  }
  await client.query(readFileSync(`${dir}grants.sql`, 'utf8'));
  console.log('droits appliqués');
} catch (err) {
  console.error(`db:migrate a échoué : ${err.code ?? err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
