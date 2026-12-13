-- Borne de l'écart accepté ADR-358 / OP-N331 (mission E, lot WP02) — pgTAP, écrit à la main.
-- La portée EVENT de SUPERVISOR et CASHIER est tenue par l'API seule : le CHECK
-- role_assignment_role_scope reste
-- LARGE en base (portées ORGANIZER et EVENT). Ce test fige sa définition : si la base durcit (ou
-- élargit) la portée,
-- il échoue et doit être réécrit AVEC un ADR. Le dernier OPERATOR_ADMIN reste protégé en base
-- (CL086).
-- Lancer : pg_prove -d <base> tests/tests_role_scope_bound.sql
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

SELECT is((SELECT pg_get_constraintdef(oid) FROM pg_constraint
            WHERE conrelid = 'role_assignment'::regclass AND conname =
              'role_assignment_role_scope'),
  'CHECK ((((role = ''PLATFORM_ADMIN''::text) AND (scope_type = ''PLATFORM''::text)) '
  'OR ((role = ''OPERATOR_ADMIN''::text) AND (scope_type = ''OPERATOR''::text)) '
  'OR ((role = ''ORGANIZER_ADMIN''::text) AND (scope_type = ''ORGANIZER''::text)) '
  'OR ((role = ANY (ARRAY[''SUPERVISOR''::text, ''CASHIER''::text])) '
  'AND (scope_type = ANY (ARRAY[''ORGANIZER''::text, ''EVENT''::text]))) '
  'OR ((role = ANY (ARRAY[''MERCHANT_ADMIN''::text, ''VENDOR''::text])) AND (scope_type '
    '= ''MERCHANT''::text)) '
  'OR ((role = ANY (ARRAY[''CUSTOMER''::text, ''PERSONALIZER''::text])) AND (scope_type '
    '= ''OPERATOR''::text))))',
  'role_assignment_role_scope : définition figée (ADR-358, OP-N331 : portée tenue par l''API '
    'seule)');
SELECT is((SELECT count(*)::int FROM pg_constraint
            WHERE conrelid = 'role_assignment'::regclass AND contype = 'c'), 6,
  'role_assignment : six CHECK, aucun contrôle de portée de plus en base');

SELECT * FROM finish();
ROLLBACK;
