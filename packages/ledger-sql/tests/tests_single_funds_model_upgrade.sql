-- Mise à jour d'une base par 0146 puis 0149 (mission MU, lots WP02 et WP13 ; FR-005, C-004) : une
-- base qui contient l'ancien modèle, ou dont la banque n'est pas à la plateforme, n'est ni
-- convertie ni modifiée. La suite ramène le schéma à l'état 0145 DANS SA TRANSACTION (colonnes et
-- déclencheur de 0106 compris), puis rejoue le texte des deux migrations.
-- Lancer depuis packages/ledger-sql (les fichiers de migration sont lus par `cat`).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();
\set migration `cat migrations/0146_single_funds_model_guard.sql`
\set retrait `cat migrations/0149_drop_funds_model.sql`

CREATE FUNCTION pg_temp.id(p text) RETURNS uuid LANGUAGE sql IMMUTABLE AS
  $$ SELECT ('00000000-0000-0000-0000-' || lpad(p, 12, '0'))::uuid $$;
-- Texte de la migration, exécuté comme par migrate.ts : en bloc, tout ou rien.
CREATE TEMP TABLE m (version int, sql text);
INSERT INTO m VALUES (146, :'migration'), (149, :'retrait');
CREATE FUNCTION pg_temp.upgrade(p int DEFAULT 146) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE (SELECT sql FROM m WHERE version = p);
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
GRANT SELECT ON m TO PUBLIC;

-- ===== État 0145 ================================================================================
DROP TRIGGER ledger_platform_holder_guard ON ledger;
DROP TRIGGER account_platform_holder_guard ON account;
DROP FUNCTION ledger_platform_holder_guard(), account_platform_holder_guard();
ALTER TABLE event ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY'
  CONSTRAINT event_funds_model_check CHECK (funds_model IN ('LEGACY', 'PLATFORM'));
ALTER TABLE ledger ADD COLUMN funds_model text NOT NULL DEFAULT 'LEGACY'
  CONSTRAINT ledger_funds_model_check CHECK (funds_model IN ('LEGACY', 'PLATFORM'));
CREATE FUNCTION event_funds_model_frozen() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$ BEGIN RETURN NEW; END $$;
CREATE TRIGGER event_funds_model_frozen BEFORE UPDATE OF funds_model ON event
  FOR EACH ROW EXECUTE FUNCTION event_funds_model_frozen();

INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('146a00'), 'PLATFORM', 'Plateforme 0146', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('146a01'), 'OPERATOR', 'Prestataire 0146', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code)
VALUES (pg_temp.id('146b01'), 'ORGANIZER', pg_temp.id('146a01'), 'Organisateur 0146', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('146c01'), 'SN', 146002, '2026-01-01', 'LEGAL_ACCOUNT');
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer)
VALUES (pg_temp.id('146d01'), pg_temp.id('146a01'), pg_temp.id('146b01'), 'Ancien', 'XOF',
        'Africa/Dakar', pg_temp.id('146c01'), 'ORGANIZER', 'ORGANIZER');
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('146101'), pg_temp.id('146a01'), 'EVENT', pg_temp.id('146d01'), 'XOF',
        pg_temp.id('146b01'), pg_temp.id('146b01'));
CREATE FUNCTION pg_temp.etat() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ',
    (SELECT string_agg(funds_model, ',') FROM event),
    (SELECT string_agg(funds_model || ':' || funds_holder_id, ',') FROM ledger),
    (SELECT string_agg(pg_get_constraintdef(oid), ' ' ORDER BY conname) FROM pg_constraint
      WHERE conname IN ('event_funds_model_check', 'ledger_funds_model_check')),
    (SELECT count(*) FROM pg_trigger WHERE tgname LIKE '%platform_holder_guard'),
    (SELECT string_agg(relname || relforcerowsecurity, ',' ORDER BY relname) FROM pg_class
      WHERE oid IN ('event'::regclass, 'ledger'::regclass, 'account'::regclass, 'party'::regclass)))
$$;
CREATE FUNCTION pg_temp.code_ancien() RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
  VALUES (pg_temp.id('146a01'), 'EVENT', pg_temp.id('146d09'), 'XOF', pg_temp.id('146b01'),
          pg_temp.id('146b01'));
  RETURN 'ok';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM;
END $$;
CREATE TEMP TABLE avant AS SELECT pg_temp.etat() AS e;
GRANT SELECT ON avant TO PUBLIC;

-- ===== 1. Ancien modèle : arrêt, rien de modifié ================================================
SELECT is(pg_temp.upgrade(),
  'CL001 Modèle unique : 1 événement(s) et 1 grand(s) livre(s) de l''ancien modèle. '
  || 'Régénérer cette base ; rien n''a été modifié.',
  'base de l''ancien modèle : la mise à jour s''arrête avec le nombre et la conduite à tenir');
SELECT is(pg_temp.etat(), (SELECT e FROM avant), 'arrêt : lignes, contraintes et RLS intactes');

-- Grand livre seul resté à l'ancien modèle (base à moitié convertie à la main).
UPDATE event SET funds_model = 'PLATFORM';
SELECT alike(pg_temp.upgrade(), 'CL001 Modèle unique : 0 événement(s) et 1 grand(s)%',
  'un seul grand livre de l''ancien modèle suffit à arrêter');

-- ===== 2. Titulaire non conforme dans une base PLATFORM =========================================
UPDATE ledger SET funds_model = 'PLATFORM';
SELECT alike(pg_temp.upgrade(), 'CL001 Modèle unique : 1 grand(s) livre(s) et 0 compte(s)%',
  'grand livre tenu par l''organisateur : arrêt');
UPDATE ledger SET funds_holder_id = pg_temp.id('146a00');
INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side)
VALUES (pg_temp.id('146a01'), pg_temp.id('146101'), 'A-BANQUE', 'ASSET', 'BANK',
        pg_temp.id('146b01'), 'D');
SELECT alike(pg_temp.upgrade(), 'CL001 Modèle unique : 0 grand(s) livre(s) et 1 compte(s)%',
  'banque tenue par l''organisateur : arrêt');

-- ===== 3. Exécutant soumis à la RLS forcée : il voit tout de même les lignes =====================
CREATE ROLE mu02_proprietaire NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE, CREATE ON SCHEMA public TO mu02_proprietaire;
ALTER TABLE event OWNER TO mu02_proprietaire;
ALTER TABLE ledger OWNER TO mu02_proprietaire;
ALTER TABLE account OWNER TO mu02_proprietaire;
ALTER TABLE party OWNER TO mu02_proprietaire;
SET LOCAL ROLE mu02_proprietaire;
SELECT alike(pg_temp.upgrade(), 'CL001 Modèle unique : 0 grand(s) livre(s) et 1 compte(s)%',
  'propriétaire sans BYPASSRLS : la banque non conforme est vue malgré la RLS');
RESET ROLE;
UPDATE account SET owner_party_id = pg_temp.id('146a00') WHERE code = 'A-BANQUE';

-- ===== 4. Base conforme : la mise à jour passe ===================================================
SET LOCAL ROLE mu02_proprietaire;
SELECT is(pg_temp.upgrade(), 'ok', 'base conforme : 0146 s''applique');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM pg_trigger WHERE tgname LIKE '%platform_holder_guard'), 2,
  'les deux déclencheurs sont posés');
SELECT is((SELECT bool_and(relforcerowsecurity) FROM pg_class WHERE oid IN ('event'::regclass,
    'ledger'::regclass, 'account'::regclass, 'party'::regclass)), true,
  'la RLS forcée est rétablie sur les quatre tables');
SELECT is((SELECT count(*)::int FROM pg_constraint
            WHERE conrelid IN ('event'::regclass, 'ledger'::regclass)
              AND pg_get_constraintdef(oid) LIKE '%funds_model%'), 2,
  'une seule contrainte de modèle par table : remplacée, non doublée');

-- ===== 5. 0149 : une ligne hors PLATFORM arrête le retrait, même cachée par la RLS ==============
CREATE FUNCTION pg_temp.colonnes() RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ',
    (SELECT string_agg(attrelid::regclass::text, ',' ORDER BY attrelid::regclass::text)
       FROM pg_attribute WHERE attname = 'funds_model' AND NOT attisdropped
        AND attrelid IN ('event'::regclass, 'ledger'::regclass)),
    (SELECT count(*) FROM pg_trigger WHERE tgname = 'event_funds_model_frozen'),
    (SELECT count(*) FROM pg_proc WHERE proname = 'event_funds_model_frozen'),
    (SELECT string_agg(relname || relforcerowsecurity, ',' ORDER BY relname) FROM pg_class
      WHERE oid IN ('event'::regclass, 'ledger'::regclass)))
$$;
ALTER FUNCTION event_funds_model_frozen() OWNER TO mu02_proprietaire;
ALTER TABLE event DROP CONSTRAINT event_funds_model_check;
ALTER TABLE ledger DROP CONSTRAINT ledger_funds_model_check;
DELETE FROM avant;
UPDATE event SET funds_model = 'LEGACY';
INSERT INTO avant VALUES (pg_temp.colonnes());
SET LOCAL ROLE mu02_proprietaire;
SELECT is(pg_temp.upgrade(149),
  'CL001 Modèle unique : 1 événement(s) et 0 grand(s) livre(s) hors du modèle de la plateforme. '
  || 'Régénérer cette base ; rien n''a été modifié.',
  '0149 : un événement de l''ancien modèle arrête le retrait, RLS forcée comprise');
RESET ROLE;
SELECT is(pg_temp.colonnes(), (SELECT e FROM avant), 'arrêt : colonnes, gel et RLS intacts');
UPDATE event SET funds_model = 'PLATFORM';
UPDATE ledger SET funds_model = 'LEGACY';
SET LOCAL ROLE mu02_proprietaire;
SELECT alike(pg_temp.upgrade(149), 'CL001 Modèle unique : 0 événement(s) et 1 grand(s)%',
  '0149 : un grand livre de l''ancien modèle arrête aussi le retrait');
RESET ROLE;
UPDATE ledger SET funds_model = 'PLATFORM';

-- ===== 6. Base conforme : colonnes retirées, contrôle du titulaire entier =======================
SET LOCAL ROLE mu02_proprietaire;
SELECT is(pg_temp.upgrade(149), 'ok', 'base conforme : 0149 s''applique');
RESET ROLE;
SELECT is(pg_temp.colonnes(), '0 0 eventtrue,ledgertrue',
  'colonnes, déclencheur et fonction retirés ; RLS forcée rétablie');
SELECT is((SELECT count(*)::int FROM pg_trigger WHERE tgname LIKE '%platform_holder_guard'), 2,
  'les deux contrôles du titulaire restent posés');
SELECT alike((SELECT pg_temp.code_ancien()), 'CL001 Modèle unique : seule la plateforme%',
  'après 0149 : un grand livre tenu par l''organisateur reste refusé');

SELECT * FROM finish();
ROLLBACK;
