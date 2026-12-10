-- Droits et bornes de la mission W, migration 0122 (canal WhatsApp, registre des statuts ; ADR-343) — pgTAP.
-- A FAIRE RELIRE PAR UNE PERSONNE : les listes attendues ci-dessous sont la source de vérité des droits de la mission.
-- Lancer : pg_prove -d <base> tests/tests_w_whatsapp.sql (migrations, roles.sql et post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

CREATE FUNCTION pg_temp.code(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE p; RETURN NULL; EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE; END $$;

SELECT ok((SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid = 'whatsapp_webhook_receipt'::regclass),
  'whatsapp_webhook_receipt : RLS activée et forcée');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE tablename = 'whatsapp_webhook_receipt'), 0,
  'whatsapp_webhook_receipt : aucune politique (aucun rôle ordinaire n''y accède)');
SELECT is((SELECT count(*)::int FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a
            WHERE c.oid = 'whatsapp_webhook_receipt'::regclass AND a.grantee <> c.relowner), 0,
  'whatsapp_webhook_receipt : aucun droit de table pour personne, PUBLIC compris');
SELECT is((SELECT p.prosecdef AND p.proconfig @> ARRAY['search_path=public, pg_temp'] FROM pg_proc p
            WHERE p.proname = 'record_whatsapp_webhook'), true, 'record_whatsapp_webhook : DEFINER, chemin figé');
SELECT is(has_function_privilege('cashless_app', 'record_whatsapp_webhook(bytea)', 'EXECUTE'), true, 'cashless_app : EXECUTE accordé');
SELECT is((SELECT coalesce(string_agg(g.rolname, ' ' ORDER BY g.rolname), '') FROM pg_proc p
            CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
            JOIN pg_roles g ON g.oid = a.grantee WHERE p.proname = 'record_whatsapp_webhook' AND a.grantee <> p.proowner),
  'cashless_app', 'record_whatsapp_webhook : seul cashless_app (ni PUBLIC, ni notifier)');
SELECT is(has_function_privilege('cashless_notifier', 'ops_claim_deliveries(text,int)', 'EXECUTE')
          AND has_function_privilege('cashless_notifier', 'ops_finish_delivery(uuid,text,text)', 'EXECUTE'), true,
  'cashless_notifier : ses deux fonctions, inchangées');
SELECT is(has_function_privilege('cashless_notifier', 'record_whatsapp_webhook(bytea)', 'EXECUTE'), false,
  'cashless_notifier : aucun droit sur le registre des statuts');

SELECT is(pg_temp.code('SELECT record_whatsapp_webhook(''\x'')'), 'CL001', 'corps vide refusé (CL001)');
SELECT is(record_whatsapp_webhook('\x7b7d'), true, 'corps nouveau : vrai');
SELECT is(record_whatsapp_webhook('\x7b7d'), false, 'même corps : faux (doublon ignoré)');
UPDATE whatsapp_webhook_receipt SET received_at = now() - interval '31 days';
SELECT record_whatsapp_webhook('\x7b317d');
SELECT is((SELECT count(*)::int FROM whatsapp_webhook_receipt), 1, 'rétention : le corps de plus de 30 jours est purgé');

SELECT is(pg_temp.code($$INSERT INTO notification_delivery (operator_id, notification_id, channel) VALUES (gen_random_uuid(), gen_random_uuid(), 'TELEGRAM')$$),
  '23514', 'canal inconnu refusé (CHECK) avant toute clé étrangère');
SELECT is((SELECT pg_get_constraintdef(oid) LIKE '%WHATSAPP%' FROM pg_constraint WHERE conname = 'notification_delivery_channel_check'),
  true, 'canal WHATSAPP admis');
SELECT is((SELECT pg_get_constraintdef(oid) LIKE '%WHATSAPP_ERROR%' FROM pg_constraint WHERE conname = 'notification_delivery_failure_code_check'),
  true, 'code d''échec WHATSAPP_ERROR admis');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery(gen_random_uuid(), 'FAILED', 'WHATSAPP_ERROR')$$), 'P0002',
  'ops_finish_delivery accepte WHATSAPP_ERROR (livraison inconnue : introuvable, pas CL001)');
SELECT is(pg_temp.code($$SELECT ops_finish_delivery(gen_random_uuid(), 'FAILED', 'TELEGRAM_ERROR')$$), 'CL001',
  'ops_finish_delivery refuse un code inconnu');

SELECT * FROM finish();
ROLLBACK;
