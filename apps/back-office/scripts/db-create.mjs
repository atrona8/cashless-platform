// Crée en local la base `cashless_bo` et le rôle `cashless_bo_app` (idempotent). Refuse en production.
// Connexion d'administration : BO_SESSION_DATABASE_ADMIN_URL (défaut : serveur local du dépôt, port 5433).
import pg from 'pg';

if (process.env.BO_ENV === 'production') {
  console.error('db:create est refusé quand BO_ENV=production');
  process.exit(1);
}

const adminUrl =
  process.env.BO_SESSION_DATABASE_ADMIN_URL ?? 'postgres://postgres@127.0.0.1:5433/postgres';
const password = process.env.BO_SESSION_DB_PASSWORD ?? 'cashless_bo_app_local';
const client = new pg.Client({ connectionString: adminUrl });

try {
  await client.connect();
  const role = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'cashless_bo_app'");
  const verb = role.rowCount ? 'ALTER' : 'CREATE';
  const { rows } = await client.query(
    `SELECT format('${verb} ROLE cashless_bo_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', $1::text) AS sql`,
    [password],
  );
  await client.query(rows[0].sql);
  const db = await client.query("SELECT 1 FROM pg_database WHERE datname = 'cashless_bo'");
  if (!db.rowCount) await client.query('CREATE DATABASE cashless_bo');
  console.log('base cashless_bo et rôle cashless_bo_app prêts');
} catch (err) {
  console.error(`db:create a échoué : ${err.code ?? err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
