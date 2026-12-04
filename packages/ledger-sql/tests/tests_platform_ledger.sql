-- Modèle des fonds PLATFORM : colonnes funds_model, grand livre d'événement, caisse (migration 0106 ;
-- mission J, conversion en UV, lot WP01 ; ADR-313 ; FR-001, FR-009, FR-010, C-003, C-006) — pgTAP,
-- écrit à la main (pas un fichier généré).
-- Lancer : PGDATABASE=<base> bash docs/passation-J/scripts/pgtap.sh tests/tests_platform_ledger.sql
-- Couvre : grand livre PLATFORM (titulaires, C-CONVERSION), détenteur organisateur, prestataire et
-- tiers ; grand livre LEGACY identique à l'existant (liste écrite en dur) ; caisse et comptes PSP ;
-- immuabilité du modèle ; défaut LEGACY des lignes existantes.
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
CREATE FUNCTION pg_temp.msg(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ' ' || SQLERRM; END $$;
CREATE FUNCTION pg_temp.op() RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('app.operator_id', pg_temp.id('106a01')::text, true) $$;

-- Données (propriétaire). La partie plateforme de la suite est la plus ancienne : c'est elle que
-- retient open_event_ledger, même si la base en contient déjà une.
INSERT INTO party (id, kind, legal_name, created_at)
VALUES (pg_temp.id('106a00'), 'PLATFORM', 'Plateforme 0106', '1900-01-01');
INSERT INTO party (id, kind, legal_name, country_code)
VALUES (pg_temp.id('106a01'), 'OPERATOR', 'Prestataire 0106', 'SN');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 (pg_temp.id('106b01'), 'ORGANIZER', pg_temp.id('106a01'), 'Organisateur 0106', 'SN'),
 (pg_temp.id('106b02'), 'THIRD_PARTY', pg_temp.id('106a01'), 'Compte cantonné 0106', 'SN');
INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
VALUES (pg_temp.id('106c01'), 'SN', 106001, '2026-01-01', 'LEGAL_ACCOUNT');
-- Événements : d01 PLATFORM/organisateur, d02 PLATFORM/prestataire, d03 PLATFORM/tiers,
-- d04 LEGACY/organisateur, d05 LEGACY/tiers, d06 PLATFORM sans grand livre, d07 sans funds_model
-- posé (défaut), d08 LEGACY/prestataire.
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, funds_holder_party_id, status, funds_model)
SELECT pg_temp.id(e), pg_temp.id('106a01'), pg_temp.id('106b01'), 'Événement ' || e, 'XOF',
       'Africa/Dakar', pg_temp.id('106c01'), h, i,
       CASE h WHEN 'THIRD_PARTY' THEN pg_temp.id('106b02') END, 'LIVE', m
  FROM (VALUES ('106d01','ORGANIZER','ORGANIZER','PLATFORM'),
               ('106d02','OPERATOR','OPERATOR','PLATFORM'),
               ('106d03','THIRD_PARTY','ORGANIZER','PLATFORM'),
               ('106d04','ORGANIZER','ORGANIZER','LEGACY'),
               ('106d05','THIRD_PARTY','ORGANIZER','LEGACY'),
               ('106d06','ORGANIZER','ORGANIZER','PLATFORM'),
               ('106d08','OPERATOR','OPERATOR','LEGACY')) AS v(e, h, i, m);
INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                   funds_holder, issuer, status)
VALUES (pg_temp.id('106d07'), pg_temp.id('106a01'), pg_temp.id('106b01'), 'Sans modèle posé', 'XOF',
        'Africa/Dakar', pg_temp.id('106c01'), 'ORGANIZER', 'ORGANIZER', 'LIVE');
SELECT pg_temp.op();
SELECT open_event_ledger(pg_temp.id(e))
  FROM (VALUES ('106d01'), ('106d02'), ('106d03'), ('106d04'), ('106d05'), ('106d07'),
               ('106d08')) AS v(e);

CREATE FUNCTION pg_temp.lg(p_event text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = pg_temp.id(p_event) $$;
CREATE FUNCTION pg_temp.own(p_event text, p_code text) RETURNS uuid LANGUAGE sql AS
  $$ SELECT owner_party_id FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;
CREATE FUNCTION pg_temp.n_acc(p_event text, p_code text) RETURNS int LANGUAGE sql AS
  $$ SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg(p_event) AND code = p_code $$;

-- Plan de comptes d'un grand livre LEGACY, écrit en dur (0105 l. 223-282, sans L-ESP-A-RENDRE).
-- Titulaires : H détenteur, O organisateur, P prestataire, T plateforme, N aucun.
CREATE TEMP TABLE expected_account (code text, family text, purpose text, owner text, side text,
                                    neg boolean, hot boolean);
INSERT INTO expected_account VALUES
 ('A-TRANSIT','ASSET','CASH_TRANSIT','H','D',false,false),
 ('A-BANQUE','ASSET','BANK','H','D',false,false),
 ('L-ORG-COM','CLAIM','ORG_COM','O','C',false,true),
 ('L-ORG-PLACE','CLAIM','ORG_PLACE','O','C',false,false),
 ('L-ORG-FFEST','CLAIM','ORG_FFEST','O','C',false,false),
 ('L-ORG-TVA','CLAIM','ORG_TAX','O','C',false,true),
 ('L-ORG-CASSE','CLAIM','ORG_CASSE','O','C',false,false),
 ('L-ORG-CAUTION','CLAIM','ORG_DEPOSIT','O','C',false,false),
 ('L-ORG-CAUTION-ACQ','CLAIM','ORG_DEPOSIT_FORFEIT','O','C',false,false),
 ('L-ORG-PROMO','CLAIM','ORG_PROMO','O','D',true,false),
 ('L-ORG-FPSP','CLAIM','ORG_FPSP','O','D',true,true),
 ('L-ORG-FPREST','CLAIM','ORG_FPREST','O','D',true,false),
 ('L-ORG-PERTES','CLAIM','ORG_PERTES','O','D',true,false),
 ('L-ORG-CREANCES','CLAIM','ORG_RECEIVABLE','O','D',true,false),
 ('L-ORG-VERS','CLAIM','ORG_VERS','O','D',true,false),
 ('L-OPE-FRAIS','CLAIM','OPE_FRAIS','P','C',false,false),
 ('L-OPE-TVA','CLAIM','OPE_TAX','P','C',false,false),
 ('L-OPE-CASSE','CLAIM','OPE_CASSE','P','C',false,false),
 ('L-OPE-FPSP','CLAIM','OPE_FPSP','P','D',true,true),
 ('L-OPE-PERTES','CLAIM','OPE_PERTES','P','D',true,false),
 ('L-OPE-REDEV','CLAIM','OPE_REDEV','P','D',true,false),
 ('L-OPE-VERS','CLAIM','OPE_VERS','P','D',true,false),
 ('L-PLT-REDEV','CLAIM','PLT_REDEV','T','C',false,false),
 ('L-PLT-TVA','CLAIM','PLT_TAX','T','C',false,false),
 ('L-PLT-VERS','CLAIM','PLT_VERS','T','D',true,false),
 ('L-VERS-ENCOURS','CLAIM','PAYOUT_PENDING','N','C',false,false),
 ('S-ATTENTE','SUSPENSE','SUSPENSE','N','D',true,false),
 ('L-LEGAL-CASSE','CLAIM','LEGAL_BREAKAGE','N','C',false,false),
 ('C-CONVERSION','SUSPENSE','CONVERSION','N','D',false,false);
-- Même plan, lu dans un grand livre : titulaire ramené à H/O/P/T/N selon le détenteur attendu.
CREATE FUNCTION pg_temp.plan(p_event text, p_holder text, p_bank text) RETURNS text
LANGUAGE sql AS $$
  SELECT coalesce(string_agg(a.code || ':' || a.family::text || ':' || a.purpose || ':' ||
           CASE WHEN a.owner_party_id IS NULL THEN 'N'
                WHEN a.owner_party_id = pg_temp.id(p_holder) AND a.code = 'A-TRANSIT' THEN 'H'
                WHEN a.code = 'A-BANQUE' AND a.owner_party_id = pg_temp.id(p_bank) THEN 'B'
                WHEN a.owner_party_id = pg_temp.id('106b01') THEN 'O'
                WHEN a.owner_party_id = pg_temp.id('106a01') THEN 'P'
                WHEN a.owner_party_id = pg_temp.id('106a00') THEN 'T' ELSE '?' END || ':' ||
           a.normal_side::text || ':' || a.allow_negative || ':' || a.hot, ',' ORDER BY a.code), '')
    FROM account a WHERE a.ledger_id = pg_temp.lg(p_event) AND a.code NOT LIKE 'A-PSP-%'
$$;
-- Plan attendu, mêmes jetons (A-BANQUE : B si le titulaire attendu est celui de la banque).
CREATE FUNCTION pg_temp.expected(p_conversion boolean) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(code || ':' || family || ':' || purpose || ':' ||
           CASE WHEN code = 'A-BANQUE' THEN 'B' ELSE owner END || ':' || side || ':' || neg || ':' || hot,
           ',' ORDER BY code)
    FROM expected_account WHERE p_conversion OR code <> 'C-CONVERSION'
$$;

-- ===== 1. Événement PLATFORM, détenteur organisateur =============================================
SELECT is((SELECT funds_model FROM ledger WHERE id = pg_temp.lg('106d01')), 'PLATFORM',
  'PLATFORM : le grand livre recopie le modèle de l''événement');
SELECT is((SELECT issuer_id FROM ledger WHERE id = pg_temp.lg('106d01')), pg_temp.id('106a00'),
  'PLATFORM : l''émetteur est la plateforme');
SELECT is((SELECT funds_holder_id FROM ledger WHERE id = pg_temp.lg('106d01')), pg_temp.id('106a00'),
  'PLATFORM : le détenteur de fonds du grand livre est la plateforme');
SELECT is(pg_temp.own('106d01', 'A-BANQUE'), pg_temp.id('106a00'),
  'PLATFORM : A-BANQUE au nom de la plateforme');
SELECT is(pg_temp.own('106d01', 'A-TRANSIT'), pg_temp.id('106b01'),
  'PLATFORM : A-TRANSIT au nom du détenteur du guichet (organisateur)');
SELECT is((SELECT row(family::text, purpose, owner_party_id, normal_side::text, allow_negative, hot)::text
             FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code = 'C-CONVERSION'),
  '(SUSPENSE,CONVERSION,,D,f,f)',
  'PLATFORM : C-CONVERSION (SUSPENSE, CONVERSION, sans titulaire, négatif interdit, non chaud)');
SELECT is(pg_temp.n_acc('106d01', 'C-CONVERSION'), 1, 'PLATFORM : un seul C-CONVERSION');
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('106d01')
              AND code <> 'C-CONVERSION'),
          (SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('106d04')),
  'PLATFORM : mêmes comptes qu''un grand livre LEGACY, plus C-CONVERSION');
-- Seuls A-BANQUE (titulaire) et C-CONVERSION (présence) diffèrent d'un grand livre LEGACY.
SELECT is((SELECT count(*)::int FROM (
    (SELECT code, family::text, purpose, owner_party_id, normal_side::text, allow_negative, hot
       FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code NOT IN ('C-CONVERSION','A-BANQUE')
     EXCEPT
     SELECT code, family::text, purpose, owner_party_id, normal_side::text, allow_negative, hot
       FROM account WHERE ledger_id = pg_temp.lg('106d04') AND code <> 'A-BANQUE')
    UNION ALL
    (SELECT code, family::text, purpose, owner_party_id, normal_side::text, allow_negative, hot
       FROM account WHERE ledger_id = pg_temp.lg('106d04') AND code <> 'A-BANQUE'
     EXCEPT
     SELECT code, family::text, purpose, owner_party_id, normal_side::text, allow_negative, hot
       FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code NOT IN ('C-CONVERSION','A-BANQUE'))
  ) x), 0,
  'PLATFORM : comptes L-*, A-TRANSIT, S-ATTENTE identiques à ceux d''un grand livre LEGACY');
SELECT is(pg_temp.plan('106d01', '106b01', '106a00'), pg_temp.expected(true),
  'PLATFORM : plan complet attendu (A-BANQUE plateforme, détenteur organisateur, C-CONVERSION)');

-- ===== 2. Détenteur prestataire, puis tiers ======================================================
SELECT is(pg_temp.own('106d02', 'A-BANQUE'), pg_temp.id('106a00'), 'PLATFORM/prestataire : A-BANQUE plateforme');
SELECT is(pg_temp.own('106d02', 'A-TRANSIT'), pg_temp.id('106a01'),
  'PLATFORM/prestataire : A-TRANSIT au nom du prestataire');
SELECT is(pg_temp.n_acc('106d02', 'C-CONVERSION'), 1, 'PLATFORM/prestataire : C-CONVERSION présent');
SELECT is(pg_temp.plan('106d02', '106a01', '106a00'), pg_temp.expected(true),
  'PLATFORM/prestataire : plan complet attendu');
SELECT is(pg_temp.own('106d03', 'A-BANQUE'), pg_temp.id('106a00'), 'PLATFORM/tiers : A-BANQUE plateforme');
SELECT is(pg_temp.own('106d03', 'A-TRANSIT'), pg_temp.id('106b02'),
  'PLATFORM/tiers : A-TRANSIT au nom du tiers');
SELECT is(pg_temp.n_acc('106d03', 'C-CONVERSION'), 1, 'PLATFORM/tiers : C-CONVERSION présent');
SELECT is(pg_temp.plan('106d03', '106b02', '106a00'), pg_temp.expected(true),
  'PLATFORM/tiers : plan complet attendu');

-- ===== 3. Événement LEGACY : comme avant ========================================================
SELECT is((SELECT funds_model FROM ledger WHERE id = pg_temp.lg('106d04')), 'LEGACY',
  'LEGACY : grand livre LEGACY');
SELECT is((SELECT issuer_id FROM ledger WHERE id = pg_temp.lg('106d04')), pg_temp.id('106b01'),
  'LEGACY : l''émetteur est lu dans event.issuer');
SELECT is((SELECT funds_holder_id FROM ledger WHERE id = pg_temp.lg('106d04')), pg_temp.id('106b01'),
  'LEGACY : détenteur de fonds = détenteur de l''événement');
SELECT is(pg_temp.n_acc('106d04', 'C-CONVERSION'), 0, 'LEGACY : pas de C-CONVERSION');
SELECT is(pg_temp.plan('106d04', '106b01', '106b01'), pg_temp.expected(false),
  'LEGACY : plan de comptes attendu, A-BANQUE au détenteur');
SELECT is(pg_temp.plan('106d05', '106b02', '106b02'), pg_temp.expected(false),
  'LEGACY/tiers : plan de comptes attendu, A-BANQUE au tiers');
SELECT is(pg_temp.plan('106d08', '106a01', '106a01'), pg_temp.expected(false),
  'LEGACY/prestataire : plan de comptes attendu, A-BANQUE au prestataire');
SELECT is((SELECT issuer_id FROM ledger WHERE id = pg_temp.lg('106d08')), pg_temp.id('106a01'),
  'LEGACY/prestataire : émetteur lu dans event.issuer');
SELECT is((SELECT funds_holder_id FROM ledger WHERE id = pg_temp.lg('106d05')), pg_temp.id('106b02'),
  'LEGACY/tiers : détenteur de fonds = tiers');

-- ===== 4. Caisse : open_cash_session ============================================================
INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
VALUES (pg_temp.id('106e01'), pg_temp.id('106a01'), 'https://idp.test', 's0106e01', 'e@test', 'Caissier');
INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
SELECT pg_temp.id('106e01'), 'CASHIER', 'EVENT', pg_temp.id(e), NULL
  FROM unnest(ARRAY['106d01','106d03','106d04','106d05']) e;
INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
SELECT pg_temp.id('106f0' || n), pg_temp.id('106a01'), 'TOPUP', 'TOPUP_DESK', pg_temp.id(e),
       'C0106-0' || n
  FROM (VALUES (1, '106d01'), (2, '106d03'), (3, '106d04'), (4, '106d05')) AS v(n, e);
SELECT pg_temp.op();
SELECT lives_ok(format('SELECT open_cash_session(%L, %L)', pg_temp.id('106f0' || n),
                       pg_temp.id('106e01')), 'ouverture de la caisse n° ' || n)
  FROM generate_series(1, 4) n;
SELECT is(pg_temp.own('106d01', 'A-CAISSE-C0106-01'), pg_temp.id('106b01'),
  'PLATFORM/organisateur : A-CAISSE au nom du détenteur du guichet');
SELECT is(pg_temp.own('106d03', 'A-CAISSE-C0106-02'), pg_temp.id('106b02'),
  'PLATFORM/tiers : A-CAISSE au nom du tiers, non de la plateforme');
SELECT is(pg_temp.own('106d04', 'A-CAISSE-C0106-03'), pg_temp.id('106b01'),
  'LEGACY : A-CAISSE au nom de funds_holder_id');
SELECT is(pg_temp.own('106d05', 'A-CAISSE-C0106-04'), pg_temp.id('106b02'),
  'LEGACY/tiers : A-CAISSE au nom de funds_holder_id (tiers)');
SELECT is(pg_temp.id('106d01') IN (SELECT event_id FROM cash_session), true,
  'la session de caisse PLATFORM est inscrite');
SELECT is(ledger_desk_holder(pg_temp.lg('106d01')), pg_temp.id('106b01'),
  'ledger_desk_holder : titulaire de A-TRANSIT');
SELECT is(ledger_desk_holder(pg_temp.id('106ffff')), NULL, 'ledger_desk_holder : NULL si inconnu');
SELECT is((SELECT p.prosecdef FROM pg_proc p WHERE p.proname = 'ledger_desk_holder'), false,
  'ledger_desk_holder : SECURITY INVOKER');
-- Grand livre PLATFORM sans A-TRANSIT : refus fermé.
DELETE FROM cash_session WHERE event_id = pg_temp.id('106d01');
DELETE FROM cash_desk WHERE ledger_id = pg_temp.lg('106d01');
DELETE FROM account_balance WHERE account_id IN
  (SELECT id FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code = 'A-CAISSE-C0106-01');
DELETE FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code = 'A-CAISSE-C0106-01';
DELETE FROM account_balance WHERE account_id IN
  (SELECT id FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code = 'A-TRANSIT');
DELETE FROM account WHERE ledger_id = pg_temp.lg('106d01') AND code = 'A-TRANSIT';
SELECT is(pg_temp.msg(format('SELECT open_cash_session(%L, %L)', pg_temp.id('106f01'),
                             pg_temp.id('106e01'))),
  'CL001 Caisse : détenteur du guichet introuvable',
  'PLATFORM sans détenteur du guichet : refus CL001');

-- ===== 5. open_psp_accounts =====================================================================
SELECT pg_temp.op();
SELECT open_psp_accounts(pg_temp.lg('106d03'));
SELECT open_psp_accounts(pg_temp.lg('106d05'));
SELECT is((SELECT array_agg(DISTINCT owner_party_id::text) FROM account
            WHERE ledger_id = pg_temp.lg('106d03') AND code LIKE 'A-PSP-%'),
  ARRAY[pg_temp.id('106a00')::text], 'PLATFORM : A-PSP-* au nom de la plateforme');
SELECT is((SELECT count(*)::int FROM account WHERE ledger_id = pg_temp.lg('106d03')
              AND code LIKE 'A-PSP-%'), 3, 'PLATFORM : trois comptes A-PSP-*');
SELECT is((SELECT array_agg(DISTINCT owner_party_id::text) FROM account
            WHERE ledger_id = pg_temp.lg('106d05') AND code LIKE 'A-PSP-%'),
  ARRAY[pg_temp.id('106b02')::text], 'LEGACY : A-PSP-* au nom du détenteur des fonds (tiers)');

-- ===== 6. Immuabilité du modèle =================================================================
SELECT is(pg_temp.code(format('UPDATE event SET funds_model = %L WHERE id = %L', 'LEGACY',
                              pg_temp.id('106d01'))), 'CL001',
  'après l''ouverture du grand livre : changer le modèle est refusé (PLATFORM vers LEGACY)');
SELECT is(pg_temp.msg(format('UPDATE event SET funds_model = %L WHERE id = %L', 'PLATFORM',
                             pg_temp.id('106d04'))),
  'CL001 Modèle des fonds : immuable après l''ouverture du grand livre',
  'après l''ouverture du grand livre : LEGACY vers PLATFORM refusé, message exact');
SELECT is(pg_temp.code(format('UPDATE event SET funds_model = %L WHERE id = %L', 'PLATFORM',
                              pg_temp.id('106d06'))), NULL,
  'avant l''ouverture du grand livre : valeur identique acceptée');
SELECT is(pg_temp.code(format('UPDATE event SET funds_model = %L WHERE id = %L', 'LEGACY',
                              pg_temp.id('106d06'))), NULL, 'avant l''ouverture : PLATFORM vers LEGACY accepté');
SELECT is((SELECT funds_model FROM event WHERE id = pg_temp.id('106d06')), 'LEGACY',
  'avant l''ouverture : la valeur a bien changé');
SELECT is(pg_temp.code(format('UPDATE event SET funds_model = %L WHERE id = %L', 'PLATFORM',
                              pg_temp.id('106d06'))), NULL, 'avant l''ouverture : LEGACY vers PLATFORM accepté');
SELECT is(pg_temp.code(format('UPDATE event SET name = %L WHERE id = %L', 'Renommé',
                              pg_temp.id('106d01'))), NULL,
  'après l''ouverture : un autre champ de l''événement reste modifiable');
SELECT is(pg_temp.code(format('UPDATE event SET funds_model = %L WHERE id = %L', 'FAUX',
                              pg_temp.id('106d06'))), '23514', 'valeur hors liste : contrainte CHECK');
SELECT is(pg_temp.code(format('UPDATE ledger SET funds_model = %L WHERE id = %L', 'FAUX',
                              pg_temp.lg('106d01'))), '23514', 'ledger.funds_model : contrainte CHECK');

-- ===== 7. Défaut et lignes existantes ===========================================================
SELECT is((SELECT column_default FROM information_schema.columns
            WHERE table_name = 'event' AND column_name = 'funds_model'), '''LEGACY''::text',
  'event.funds_model : défaut LEGACY');
SELECT is((SELECT column_default FROM information_schema.columns
            WHERE table_name = 'ledger' AND column_name = 'funds_model'), '''LEGACY''::text',
  'ledger.funds_model : défaut LEGACY');
SELECT is((SELECT funds_model FROM event WHERE id = pg_temp.id('106d07')), 'LEGACY',
  'un événement inséré sans funds_model est LEGACY');
SELECT is((SELECT funds_model FROM ledger WHERE id = pg_temp.lg('106d07')), 'LEGACY',
  'son grand livre est LEGACY, sans C-CONVERSION');
SELECT is(pg_temp.n_acc('106d07', 'C-CONVERSION'), 0, 'événement sans modèle posé : pas de C-CONVERSION');
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
VALUES (pg_temp.id('106ab1'), pg_temp.id('106a01'), 'ORGANIZER', pg_temp.id('106b01'), 'XOF',
        pg_temp.id('106a01'), pg_temp.id('106a01'));
SELECT is((SELECT funds_model FROM ledger WHERE id = pg_temp.id('106ab1')), 'LEGACY',
  'un grand livre inséré à la main (sans funds_model) est LEGACY');

SELECT * FROM finish();
ROLLBACK;
