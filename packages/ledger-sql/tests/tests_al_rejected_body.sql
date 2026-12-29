-- Mission AL, lot WP14 (migration 0157, post-roles.sql § 36 ; ADR-435, NFR-004) : contenu des
-- notifications refusées — pgTAP.
-- TEST DE LIMITE de l'ADR-435 : taille (64 Kio), durée (30 jours), plafond (1 000 lignes par jour
-- et par compte, les inconnus partageant le leur) et lecture (aucun rôle). Il échoue si l'une
-- s'élargit. A FAIRE RELIRE PAR UNE PERSONNE : les droits attendus ci-dessous font foi.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;
CREATE FUNCTION pg_temp.zero() RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT '00000000-0000-0000-0000-000000000000'::uuid $$;

-- Deux configurations de paiement connues ; les clés étrangères et déclencheurs ne sont pas
-- l'objet de cette suite.
SET LOCAL session_replication_role = replica;
INSERT INTO psp_configuration (psp_configuration_id, operator_id, organizer_id, method, provider,
  holder_party_id, secret_ref, valid_from, created_by)
SELECT pg_temp.id(c), pg_temp.id('14a001'), pg_temp.id('14b001'), 'WAVE', 'WAVE',
       pg_temp.id('14b001'), 'psp/' || pg_temp.id('14b001') || '/' || c, now(), pg_temp.id('14e001')
  FROM unnest(ARRAY['14c001', '14c002']) c;
SET LOCAL session_replication_role = origin;

-- 1. Droits exacts : aucun rôle ne lit ni n'écrit les tables --------------------------------------
SELECT is((SELECT count(*)::int FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
            WHERE c.oid IN ('psp_rejected_body'::regclass, 'psp_rejected_body_quota'::regclass)
              AND a.grantee <> c.relowner), 0, 'tables : aucun droit de table');
SELECT is((SELECT count(*)::int FROM pg_attribute WHERE attacl IS NOT NULL
            AND attrelid IN ('psp_rejected_body'::regclass, 'psp_rejected_body_quota'::regclass)),
  0, 'tables : aucun droit de colonne');
SELECT is((SELECT count(*)::int FROM pg_roles r,
             unnest(ARRAY['psp_rejected_body', 'psp_rejected_body_quota']) t
            WHERE r.rolname LIKE 'cashless\_%'
              AND (has_table_privilege(r.oid, t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')
                   OR has_any_column_privilege(r.oid, t, 'SELECT, INSERT, UPDATE'))), 0,
  'aucun rôle cashless_* n''a de droit effectif');
SELECT is((SELECT string_agg(f || ':' || coalesce((SELECT string_agg(r.rolname, ','
              ORDER BY r.rolname) FROM pg_roles r
             WHERE r.rolname LIKE 'cashless\_%' AND r.rolname <> 'cashless_bo_app'
               AND has_function_privilege(r.oid, f::regprocedure, 'EXECUTE')), '-'), ' ' ORDER BY f)
             FROM unnest(ARRAY['keep_rejected_webhook_body(uuid,text,bytea)',
               'purge_rejected_webhook_bodies(integer)',
               'record_rejected_body_drops(uuid,integer)']) f),
  'keep_rejected_webhook_body(uuid,text,bytea):cashless_app '
  'purge_rejected_webhook_bodies(integer):cashless_maint '
  'record_rejected_body_drops(uuid,integer):cashless_app', 'fonctions : EXECUTE exact');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['keep_rejected_webhook_body(uuid,text,bytea)',
              'purge_rejected_webhook_bodies(integer)',
              'record_rejected_body_drops(uuid,integer)']) f
            WHERE has_function_privilege('public', f::regprocedure, 'EXECUTE')), 0,
  'PUBLIC : aucune de ces fonctions');
SELECT ok((SELECT bool_and(relrowsecurity AND relforcerowsecurity) FROM pg_class
            WHERE oid IN ('psp_rejected_body'::regclass, 'psp_rejected_body_quota'::regclass)),
  'RLS activée et forcée');
SELECT is((SELECT string_agg(attname, ',' ORDER BY attname) FROM pg_attribute
            WHERE attrelid = 'psp_rejected_body'::regclass AND attnum > 0 AND NOT attisdropped),
  'body,body_size,bucket,expires_at,id,psp_configuration_id,reason,received_at',
  'colonnes exactes : aucun en-tête, aucune adresse');

SET LOCAL ROLE cashless_app;
SELECT is(pg_temp.code('SELECT 1 FROM psp_rejected_body'), '42501', 'API : ne lit pas');
SELECT is(pg_temp.code('SELECT 1 FROM psp_rejected_body_quota'), '42501', 'API : compteur fermé');
SELECT is(pg_temp.code('DELETE FROM psp_rejected_body'), '42501', 'API : n''efface pas');
SELECT is(pg_temp.code('SELECT purge_rejected_webhook_bodies(10)'), '42501', 'API : ne purge pas');
SELECT is(keep_rejected_webhook_body(pg_temp.id('14c001'), 'SIGNATURE_INVALID', '\x00ff41'), true,
  'API : écrit par la fonction');
RESET ROLE;

-- 2. Contenu gardé, taille --------------------------------------------------------------------------
SELECT is((SELECT encode(body, 'hex') || '/' || body_size || '/' || reason || '/'
             || (bucket = pg_temp.id('14c001'))::text || '/'
             || (psp_configuration_id = pg_temp.id('14c001'))::text FROM psp_rejected_body),
  '00ff41/3/SIGNATURE_INVALID/true/true', 'octets gardés tels quels');
SELECT is((SELECT expires_at - received_at FROM psp_rejected_body), interval '30 days',
  'effacement à 30 jours');
SELECT ok(keep_rejected_webhook_body(pg_temp.id('14c001'), 'BODY_TOO_LARGE',
  convert_to(repeat('x', 70000), 'UTF8')), 'corps géant : accepté, coupé');
SELECT is((SELECT octet_length(body) || '/' || body_size FROM psp_rejected_body
            WHERE reason = 'BODY_TOO_LARGE'), '65536/70000', 'coupé à 64 Kio, taille reçue notée');
SELECT is(pg_temp.code($$INSERT INTO psp_rejected_body (bucket, reason, expires_at, body_size, body)
   VALUES (pg_temp.zero(), 'UNKNOWN_CONFIG', now() + interval '1 day', 65537,
           convert_to(repeat('x', 65537), 'UTF8'))$$), '23514', 'table : jamais plus de 64 Kio');
SELECT is(pg_temp.code($$INSERT INTO psp_rejected_body (bucket, reason, expires_at, body_size, body)
   VALUES (pg_temp.zero(), 'UNKNOWN_CONFIG', now() + interval '31 days', 1, '\x41')$$), '23514',
  'table : jamais plus de 30 jours');
SELECT is(keep_rejected_webhook_body(NULL, 'UNKNOWN_CONFIG', NULL), false, 'corps absent : rien');
SELECT is(keep_rejected_webhook_body(NULL, 'UNKNOWN_CONFIG', ''::bytea), false, 'corps vide : rien');
SELECT is(pg_temp.code($$SELECT keep_rejected_webhook_body(NULL, 'AUTRE', '\x41')$$), 'CL001',
  'motif inconnu refusé');

-- 3. Plafond ----------------------------------------------------------------------------------------
-- Un inconnu change d'identifiant à chaque envoi : un seul compteur, un seul plafond.
SELECT is((SELECT count(*) FILTER (WHERE kept)::int FROM (
    SELECT keep_rejected_webhook_body(
             CASE WHEN g % 2 = 0 THEN gen_random_uuid() END, 'UNKNOWN_CONFIG', '\x41') AS kept
      FROM generate_series(1, 1000) g) s), 1000, '1 000 lignes admises pour les inconnus');
SELECT is(keep_rejected_webhook_body(gen_random_uuid(), 'UNKNOWN_CONFIG', '\x41'), false,
  'la 1 001e est refusée en silence');
SELECT is((SELECT count(*)::int FROM psp_rejected_body WHERE bucket = pg_temp.zero()), 1000,
  'jamais plus de 1 000 lignes');
SELECT is((SELECT count(*)::int || '/' || max(kept) FROM psp_rejected_body_quota
            WHERE bucket = pg_temp.zero()), '1/1000', 'un seul compteur, borné');
SELECT is((SELECT count(*)::int FROM psp_rejected_body_quota), 2,
  'autant de compteurs que de comptes connus, plus un');
SELECT ok(keep_rejected_webhook_body(pg_temp.id('14c002'), 'SIGNATURE_INVALID', '\x41'),
  'un autre compte a son propre plafond');
SELECT is(pg_temp.code('UPDATE psp_rejected_body_quota SET kept = 1001'), '23514',
  'le compteur ne dépasse pas 1 000');
-- Le lendemain (UTC), le plafond repart.
UPDATE psp_rejected_body_quota SET day = day - 1 WHERE bucket = pg_temp.zero();
SELECT ok(keep_rejected_webhook_body(NULL, 'UNKNOWN_CONFIG', '\x41'), 'jour suivant : de nouveau');

-- 4. Purge ------------------------------------------------------------------------------------------
DELETE FROM psp_rejected_body;
INSERT INTO psp_rejected_body (bucket, reason, received_at, expires_at, body_size, body)
SELECT pg_temp.zero(), 'UNKNOWN_CONFIG', now() - age, now() - age + interval '30 days', 1, '\x41'
  FROM unnest(ARRAY[interval '45 days', interval '31 days', interval '30 days 1 second',
                    interval '29 days 23 hours', interval '0']) age;
INSERT INTO psp_rejected_body_quota (bucket, day, kept)
VALUES (pg_temp.zero(), (now() AT TIME ZONE 'UTC')::date - 40, 7);
SET LOCAL ROLE cashless_maint;
SELECT is(pg_temp.code('SELECT 1 FROM psp_rejected_body'), '42501', 'maintenance : ne lit pas');
SELECT is(purge_rejected_webhook_bodies(2), 2, 'purge par lots');
SELECT is(purge_rejected_webhook_bodies(100), 1, 'le reste des échus');
SELECT is(purge_rejected_webhook_bodies(100), 0, 'plus rien');
SELECT is(pg_temp.code('SELECT purge_rejected_webhook_bodies(0)'), 'CL001', 'lot nul refusé');
SELECT is(pg_temp.code('SELECT purge_rejected_webhook_bodies(5001)'), 'CL001', 'lot borné');
SELECT is(pg_temp.code('SELECT purge_rejected_webhook_bodies(NULL)'), 'CL001', 'lot exigé');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM psp_rejected_body), 2, 'les moins de 30 jours restent');
SELECT is((SELECT count(*)::int FROM psp_rejected_body_quota
            WHERE day < (now() AT TIME ZONE 'UTC')::date - 1), 0, 'anciens compteurs effacés');

-- 5. Contenus non gardés : comptés avec les refus, motif BODY_DROPPED -----------------------------
SET LOCAL ROLE cashless_app;
SELECT record_rejected_body_drops(pg_temp.id('14c001'), 3);
SELECT record_rejected_body_drops(pg_temp.id('14c001'), 4);
SELECT record_rejected_body_drops(gen_random_uuid(), 5);
SELECT record_rejected_body_drops(NULL, 6);
SELECT is(pg_temp.code('SELECT record_rejected_body_drops(NULL, 0)'), 'CL001', 'nombre nul refusé');
SELECT is(pg_temp.code('SELECT record_rejected_body_drops(NULL, -1)'), 'CL001', 'jamais à rebours');
SELECT is(pg_temp.code('SELECT record_rejected_body_drops(NULL, 1000001)'), 'CL001', 'borné');
RESET ROLE;
-- Somme par compte : une minute peut tourner entre deux appels.
SELECT is((SELECT sum(count)::int FROM psp_webhook_rejection
            WHERE reason = 'BODY_DROPPED' AND psp_configuration_id = pg_temp.id('14c001')
              AND operator_id = pg_temp.id('14a001')), 7,
  'compte connu : cumulé, à son prestataire');
SELECT is((SELECT sum(count)::int FROM psp_webhook_rejection
            WHERE reason = 'BODY_DROPPED' AND config_key = pg_temp.zero()
              AND operator_id IS NULL), 11, 'inconnus : un seul compte');

SELECT * FROM finish();
ROLLBACK;
