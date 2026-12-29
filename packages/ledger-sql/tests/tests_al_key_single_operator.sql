-- Une référence de clé de bracelets appartient à un seul prestataire (mission AL, lot WP21,
-- migration 0161 ; SPEC §7.7, ADR-442) — pgTAP, écrit à la main.
-- Lancer depuis packages/ledger-sql (la migration est lue par `cat`). La concurrence (deux
-- transactions) est prouvée par apps/api/test/integration/media/key-single-operator.spec.ts.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
\set migration `cat migrations/0161_tag_key_single_operator.sql`

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
-- Résultat d'une instruction : 'ok', ou le SQLSTATE et le message du refus.
CREATE FUNCTION pg_temp.essai(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p;
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.ajout(p_operator text, p_index int, p_ref text) RETURNS text
LANGUAGE sql AS $$
  SELECT pg_temp.essai(format(
    'INSERT INTO tag_key (operator_id, key_index, kms_key_ref) VALUES (%L, %s, %L)',
    pg_temp.id(p_operator), p_index, p_ref))
$$;

INSERT INTO party (id, kind, legal_name, country_code) VALUES
 (pg_temp.id('161a01'), 'OPERATOR', 'Prestataire A', 'SN'),
 (pg_temp.id('161a02'), 'OPERATOR', 'Prestataire B', 'CI');

\set refus '23503 insert or update on table "tag_key" violates foreign key constraint "tag_key_ref_owner_fkey"'

-- ===== 1. Même prestataire : inchangé ===========================================================
SELECT is(pg_temp.ajout('161a01', 1, 'test:161:a'), 'ok', 'première clé de A');
SELECT is(pg_temp.ajout('161a01', 2, 'test:161:a'), 'ok',
  'même prestataire : la même référence sous un second index reste admise');
SELECT is(pg_temp.ajout('161a02', 1, 'test:161:b'), 'ok', 'B garde sa propre référence');
SELECT is(pg_temp.essai(format(
  'UPDATE tag_key SET status = ''DECRYPT_ONLY'' WHERE operator_id = %L', pg_temp.id('161a01'))),
  'ok', 'mise à jour d''état : inchangée');

-- ===== 2. Deux prestataires : refus =============================================================
SELECT is(pg_temp.ajout('161a02', 2, 'test:161:a'), :'refus',
  'insertion par B d''une référence de A : refusée, sans la référence ni l''autre prestataire');
SELECT is(pg_temp.essai(format(
  'UPDATE tag_key SET kms_key_ref = ''test:161:a'' WHERE operator_id = %L', pg_temp.id('161a02'))),
  :'refus', 'modification de la référence vers celle de A : refusée');
SELECT is(pg_temp.essai(format(
  'UPDATE tag_key SET operator_id = %L WHERE operator_id = %L AND key_index = 2',
  pg_temp.id('161a02'), pg_temp.id('161a01'))), :'refus',
  'changement de prestataire d''une ligne : refusé');
-- La référence reste à A même quand aucune ligne ne la porte plus (la clé existe encore au KMS).
SELECT is(pg_temp.essai(format(
  'UPDATE tag_key SET kms_key_ref = ''test:161:a3'' WHERE operator_id = %L AND key_index = 1',
  pg_temp.id('161a01'))), 'ok', 'A change la référence d''une de ses lignes (propriétaire)');
DELETE FROM tag_key WHERE operator_id = pg_temp.id('161a01') AND key_index = 2;
SELECT is(pg_temp.ajout('161a02', 2, 'test:161:a'), :'refus',
  'une référence déjà portée par A ne passe pas à B après disparition de la ligne');

-- ===== 3. Écriture directe du rôle qui crée les clés, sous RLS ==================================
SET LOCAL ROLE cashless_keyadmin;
SELECT set_config('app.operator_id', pg_temp.id('161a02')::text, true) \g /dev/null
SELECT is(pg_temp.ajout('161a02', 3, 'test:161:a3'), :'refus',
  'cashless_keyadmin pour B : la référence d''un autre prestataire est refusée');
SELECT is(pg_temp.ajout('161a02', 3, 'test:161:b3'), 'ok',
  'cashless_keyadmin : une référence libre passe');
RESET ROLE;

-- ===== 4. Variantes d'écriture d'une clé AWS : ARN complet seul =================================
SELECT alike(pg_temp.ajout('161a01', 10, v), '23514 %"tag_key_kms_key_ref_full_form"',
  'forme abrégée refusée : ' || v)
  FROM unnest(ARRAY[
    '0f8fad5b-d9cb-469f-a165-70867728950e', '0F8FAD5B-D9CB-469F-A165-70867728950E',
    'mrk-1234abcd12ab34cd56ef1234567890ab', 'alias/bracelets',
    'arn:aws:kms:eu-west-3:111122223333:alias/bracelets']) v;
-- Un blanc ajouté ferait passer la même clé pour une autre.
SELECT alike(pg_temp.ajout('161a02', 12, v), '23514 %"tag_key_kms_key_ref_full_form"',
  'blanc refusé : ' || quote_literal(v))
  FROM unnest(ARRAY[
    ' arn:aws:kms:eu-west-3:111122223333:key/0f8fad5b-d9cb-469f-a165-70867728950e',
    'arn:aws:kms:eu-west-3:111122223333:key/0f8fad5b-d9cb-469f-a165-70867728950e ',
    E'arn:aws:kms:eu-west-3:111122223333:key/0f8fad5b-d9cb-469f-a165-70867728950e\n',
    ' alias/bracelets', E'test:161:\tb12']) v;
SELECT is(pg_temp.ajout('161a01', 11,
  'arn:aws:kms:eu-west-3:111122223333:key/0f8fad5b-d9cb-469f-a165-70867728950e'), 'ok',
  'ARN complet d''une clé : admis');

-- ===== 5. Clé d'emballage : commune par conception, non gardée ==================================
SELECT is(pg_temp.essai(format(
  'INSERT INTO tag_data_key (operator_id, key_index, version, wrapping_kms_key_ref, encrypted_dek)
   VALUES (%L, 1, 1, ''test:161:emballage'', ''\x01''), (%L, 1, 1, ''test:161:emballage'', ''\x01'')',
  pg_temp.id('161a01'), pg_temp.id('161a02'))), 'ok',
  'la même clé d''emballage sert plusieurs prestataires');

-- ===== 6. Droits : personne d'autre que le propriétaire ========================================
SELECT is((SELECT coalesce(string_agg(r.rolname || ':' || p, ' ' ORDER BY r.rolname, p), '')
             FROM pg_roles r,
                  unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES',
                               'TRIGGER']) p
            WHERE r.rolname ~ '^cashless_'
              AND (has_table_privilege(r.oid, 'tag_key_ref_owner', p)
                   OR (p IN ('SELECT','INSERT','UPDATE','REFERENCES')
                       AND has_any_column_privilege(r.oid, 'tag_key_ref_owner', p)))), '',
  'tag_key_ref_owner : aucun rôle cashless_* n''a le moindre droit');
SELECT is((SELECT count(*)::int FROM pg_class c, aclexplode(c.relacl) a
            WHERE c.oid = 'tag_key_ref_owner'::regclass AND a.grantee <> c.relowner), 0,
  'tag_key_ref_owner : aucun droit à PUBLIC ni à un autre que le propriétaire');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'tag_key_ref_owner'::regclass)
          AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tag_key_ref_owner'),
  'tag_key_ref_owner : RLS activée sans politique (fermée même si un droit était accordé)');
SELECT ok((SELECT relforcerowsecurity FROM pg_class WHERE oid = 'tag_key'::regclass),
  'tag_key : RLS toujours forcée');
SELECT ok((SELECT prosecdef AND proconfig = ARRAY['search_path=public, pg_temp'] FROM pg_proc
            WHERE oid = 'tag_key_reserve_ref()'::regprocedure),
  'tag_key_reserve_ref : SECURITY DEFINER, search_path fixé, pg_temp en dernier');
SELECT is((SELECT count(*)::int FROM pg_proc p, aclexplode(p.proacl) a
            WHERE p.oid = 'tag_key_reserve_ref()'::regprocedure AND a.grantee <> p.proowner), 0,
  'tag_key_reserve_ref : EXECUTE au propriétaire seul');

-- ===== 7. Base existante : arrêt sur un partage, rien de modifié ni corrigé =====================
CREATE TEMP TABLE m (sql text);
INSERT INTO m VALUES (:'migration');
GRANT SELECT ON m TO PUBLIC;
CREATE FUNCTION pg_temp.upgrade() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE (SELECT sql FROM m);
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
CREATE FUNCTION pg_temp.etat() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ',
    (SELECT string_agg(operator_id || ':' || key_index || ':' || kms_key_ref, ','
                       ORDER BY operator_id, key_index) FROM tag_key),
    (SELECT relforcerowsecurity FROM pg_class WHERE oid = 'tag_key'::regclass),
    to_regclass('public.tag_key_ref_owner'))
$$;
-- État d'avant 0161, avec un partage.
DROP TRIGGER tag_key_reserve_ref ON tag_key;
DROP FUNCTION tag_key_reserve_ref();
ALTER TABLE tag_key DROP CONSTRAINT tag_key_ref_owner_fkey,
                    DROP CONSTRAINT tag_key_kms_key_ref_full_form;
DROP TABLE tag_key_ref_owner;
SELECT is(pg_temp.ajout('161a02', 4, 'test:161:a3'), 'ok', 'avant 0161 : le partage est possible');
CREATE TEMP TABLE avant AS SELECT pg_temp.etat() AS e;
SELECT is(pg_temp.upgrade(),
  'CL001 Clés de bracelets : 1 référence(s) portée(s) par plusieurs prestataires. Les départager '
  || 'à la main avant de migrer (tag_key groupée par kms_key_ref) ; rien n''a été modifié.',
  'un partage existant arrête la migration, sans nommer la clé ni les prestataires');
SELECT is(pg_temp.etat(), (SELECT e FROM avant), 'arrêt : lignes, RLS et schéma intacts');

-- Partage départagé à la main : la migration passe et reprend l'existant.
DELETE FROM tag_key WHERE operator_id = pg_temp.id('161a02') AND key_index = 4;
SELECT is(pg_temp.upgrade(), 'ok', 'sans partage : la migration passe');
SELECT ok((SELECT relforcerowsecurity FROM pg_class WHERE oid = 'tag_key'::regclass),
  'après la migration : RLS de tag_key rétablie');
SELECT is(pg_temp.ajout('161a02', 4, 'test:161:a3'), :'refus',
  'les références posées avant la migration sont gardées');

-- ===== 8. Propriétaire sans BYPASSRLS (base gérée) : la RLS forcée ne cache rien ================
DROP TRIGGER tag_key_reserve_ref ON tag_key;
DROP FUNCTION tag_key_reserve_ref();
ALTER TABLE tag_key DROP CONSTRAINT tag_key_ref_owner_fkey,
                    DROP CONSTRAINT tag_key_kms_key_ref_full_form;
DROP TABLE tag_key_ref_owner;
SELECT is(pg_temp.ajout('161a02', 5, 'test:161:a3'), 'ok', 'partage reposé avant 0161');
CREATE ROLE cashless_al21_proprietaire NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT CREATE, USAGE ON SCHEMA public TO cashless_al21_proprietaire;
ALTER TABLE tag_key OWNER TO cashless_al21_proprietaire;
SET LOCAL ROLE cashless_al21_proprietaire;
SELECT set_config('app.operator_id', pg_temp.id('161a01')::text, true) \g /dev/null
SELECT alike(pg_temp.upgrade(), 'CL001 Clés de bracelets : 1 référence(s)%',
  'propriétaire sous RLS : le partage d''un autre prestataire est vu, la migration s''arrête');
RESET ROLE;
DELETE FROM tag_key WHERE operator_id = pg_temp.id('161a02') AND key_index = 5;
SET LOCAL ROLE cashless_al21_proprietaire;
SELECT is(pg_temp.upgrade(), 'ok', 'propriétaire sous RLS : la migration passe sans partage');
SELECT set_config('app.operator_id', pg_temp.id('161a02')::text, true) \g /dev/null
SELECT is(pg_temp.ajout('161a02', 5, 'test:161:a3'), :'refus',
  'propriétaire sous RLS : références reprises et toujours gardées');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
