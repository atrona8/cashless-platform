-- EXECUTE rôle par rôle (OP-N44, ADR-101 ; mission 5a, identite-enrolement-terminaux, lot WP07 ;
-- research R-11, contracts/database-debts.md) — pgTAP, écrit à la main.
-- Lancer : pg_prove -d <base> tests/tests_execute_grants.sql (base créée par les migrations,
-- roles.sql et post-roles.sql rejoués).
-- La suite rejoue elle-même roles.sql puis post-roles.sql (ordre de migrate.ts et de reset-db) :
-- roles.sql rend EXECUTE sur toutes les fonctions à cashless_app, post-roles.sql doit le reprendre.
-- Listes figées : une fonction ajoutée à un rôle, ou rendue à PUBLIC, fait échouer la suite. Les
-- fonctions des extensions (pgcrypto ; pgtap, créée par la suite) sont hors du compte.
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
SET LOCAL client_min_messages = warning;
\ir ../roles.sql
\ir ../post-roles.sql
-- post-roles.sql vient de fermer le défaut des fonctions futures (OP-N68) : pgtap, créée ensuite, n'aurait plus
-- d'EXECUTE pour PUBLIC et les assertions sous SET ROLE échoueraient. On rouvre le défaut le temps de créer
-- l'extension ; le §4 rejoue post-roles.sql (défaut refermé) AVANT de créer sa fonction de preuve, et
-- n'inclut jamais ce fichier.
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

-- Fonctions de public (hors extensions) qu'un rôle peut exécuter, triées.
CREATE FUNCTION pg_temp.fns(p_role text) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT coalesce(array_agg(p.oid::regprocedure::text
                            ORDER BY p.oid::regprocedure::text COLLATE "C"), '{}')
    FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND NOT EXISTS (SELECT 1 FROM pg_depend e WHERE e.classid = 'pg_proc'::regclass
                        AND e.objid = p.oid AND e.deptype = 'e')
     AND has_function_privilege(p_role, p.oid, 'EXECUTE')
$$;
-- Liste attendue, écrite en signatures courtes (normalisées par regprocedure), triée.
CREATE FUNCTION pg_temp.sigs(p regprocedure[]) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(array_agg(x ORDER BY x COLLATE "C"), '{}') FROM unnest(p::text[]) x
$$;

-- 1. PUBLIC n'exécute aucune fonction de public ---------------------------------------------------
SELECT is(pg_temp.fns('public'), '{}'::text[],
  'PUBLIC : aucune fonction de public exécutable (OP-N44)');
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace
              AND NOT EXISTS (SELECT 1 FROM pg_depend e WHERE e.classid = 'pg_proc'::regclass
                                 AND e.objid = p.oid AND e.deptype = 'e')
              AND EXISTS (SELECT 1
                            FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                           WHERE a.grantee = 0)), 0,
  'PUBLIC : aucune entrée dans les droits d''une fonction de public (droit par défaut compris)');
SELECT is((SELECT count(*)::int FROM pg_proc p
            JOIN pg_depend e ON e.classid = 'pg_proc'::regclass AND e.objid = p.oid
                            AND e.deptype = 'e'
            JOIN pg_extension x ON x.oid = e.refobjid AND x.extname = 'pgcrypto'
           WHERE has_function_privilege('public', p.oid, 'EXECUTE')), 0,
  'pgcrypto : aucune fonction exécutable par PUBLIC (ni le schéma ni l''API ne l''appellent)');
SELECT is((SELECT count(*)::int FROM pg_proc p
            JOIN pg_depend e ON e.classid = 'pg_proc'::regclass AND e.objid = p.oid
                            AND e.deptype = 'e'
            JOIN pg_extension x ON x.oid = e.refobjid AND x.extname = 'pgcrypto'
           CROSS JOIN unnest(ARRAY['cashless_app', 'cashless_platform', 'cashless_tagkeys',
                                   'cashless_perso', 'cashless_tagcheck', 'cashless_keyadmin',
                                   'cashless_edge', 'cashless_edgeadmin', 'cashless_pin', 'cashless_claimadmin', 'cashless_notifier']) r
           WHERE has_function_privilege(r, p.oid, 'EXECUTE')), 0,
  'pgcrypto : aucun rôle applicatif ne l''exécute');

-- 2. Chaque rôle n'exécute que sa liste ----------------------------------------------------------
-- API publique : appels réels de apps/api/src, fonctions appelées par ses fonctions et
-- déclencheurs SECURITY INVOKER, fonctions des terminaux (0022, 0023) des lots WP12 à WP16,
-- record_config_served (configuration servie, lot WP17) ; encaissement en ligne (mission 5b,
-- lot WP07 : vendeurs, catalogue, paiement, demandes QR ; contracts/database-rights.md).
SELECT is(pg_temp.fns('cashless_app'), pg_temp.sigs(ARRAY[
  'activate_media(uuid,uuid,text,uuid)', 'assert_device_active(uuid)',
  -- mission 10a, WP04 : signatures versionnées (0097, WP02) à la place des anciennes
  'associate_claim_code(bytea,uuid,text,smallint)', 'blacklist_media(uuid,text,uuid)',
  'check_device_enrollment_code(bytea,text)', 'claim_attempts_exceeded(uuid,uuid,text)',
  'claim_media(bytea,uuid,text,uuid,bytea,smallint)', 'claim_session_operator()', 'close_batch(uuid)',
  'confirm_media_claim(uuid,uuid,bytea,uuid,uuid,smallint)',
  'consume_device_nonce(uuid,bytea,timestamptz,integer)', 'consume_tap(bigint,uuid)',
  'consume_tap_for_claim(bigint,uuid)',
  'create_device_enrollment_code(bytea,uuid,uuid,text,boolean,integer,uuid)',
  'create_platform_admin(uuid,text,text,text,text,text,text,uuid)',
  'decide_approval_request(uuid,uuid,boolean,text)', 'device_token_family_active(uuid,uuid)',
  'enqueue_tag_key_job(uuid)',
  -- mission 11a, WP03 : enroll_device à 15 arguments (0095 ; l'ancienne à 13 est retirée), même droit
  'enroll_device(bytea,text,text,text,bytea,bytea,bytea,timestamptz,text,text,bytea,timestamptz,'
    || 'uuid,bytea,bytea)',
  'enrollment_attempts_exceeded(bytea,inet)', 'event_transition_conditions(uuid,event_status)',
  'expire_media_claims(uuid)', 'forfeit_batch_deposits(uuid,integer)', 'forfeit_deposit(uuid)',
  'identify_person(text,text)', 'invalidate_unassociated_codes(uuid)',
  'issue_claim_codes(uuid,bytea[],smallint)', 'mark_claim_code_used(uuid)', 'media_event(uuid)',
  'media_owner_session()', 'media_reinstatement_approved(uuid,uuid,uuid)',
  'media_session_operator()', 'media_set_actor(uuid,text)',
  'media_set_status(uuid,text,text,uuid)', 'media_status_log(uuid)', 'media_summary(uuid)',
  'open_event_ledger(uuid)', 'open_event_wallet(uuid,uuid)', 'open_participation_account(uuid)',
  'post_transaction(uuid,text,text,timestamptz,text,jsonb,uuid,uuid,uuid,uuid,uuid,uuid,uuid,'
    || 'jsonb)',
  'preload_batch(uuid,integer)', 'preload_media(uuid)', 'public_balance_lookup(bytea,text,smallint)',
  'reassign_pool_media(uuid,bytea)', 'record_config_served(uuid,uuid)',
  'record_device_heartbeat(uuid,text,timestamptz)',
  'record_enrollment_attempt(bytea,inet,text)',
  'record_enrollment_refusal(bytea,inet,text,text,text,text,text,uuid)', 'recover_media(uuid)',
  'register_tap(uuid,bytea,bytea,bigint,timestamptz,uuid,text,uuid,bigint,bytea)',
  'reinstate_media(uuid,uuid,uuid,text)', 'release_media(uuid,text)',
  'replace_media(uuid,uuid)', 'retry_tag_key_job(uuid)',
  'revoke_device_token_family(uuid,uuid,text)',
  'rotate_device_refresh_token(bytea,bytea,bytea,timestamptz)',
  'set_device_status(uuid,text,text,uuid)', 'set_event_status(uuid,event_status,uuid)',
  'set_media_batch_status(uuid,text,text,uuid)', 'suspend_media(uuid,text,uuid)',
  'wallet_spendable(uuid)', 'wallet_topup_headroom(uuid,timestamptz)',
  -- Mission 5b, lot WP07 : vendeurs (0031)
  -- mission 11a, WP03 (OP-N76 levée) : begin_vendor_pin_check et open_vendor_session retirées (cashless_pin seul)
  'assert_vendor_session(uuid,uuid)',
  -- mission AL (WP10, 0155) : habilitation par point de vente
  'vendor_allowed_at_pos(uuid,uuid,timestamptz)',
  'set_vendor_pos_access(uuid,text,uuid[],uuid)',
  'close_vendor_session(uuid)', 'create_vendor(uuid,text,text,uuid)',
  'set_vendor_pin(uuid,text,uuid)',
  'set_vendor_status(uuid,text,uuid)',
  -- catalogue (0032)
  'check_sale_lines(uuid,jsonb,bigint)', 'create_catalog_category(uuid,text,text,integer,uuid)',
  'create_catalog_item(uuid,text,text,bigint,integer,uuid)', 'record_device_catalog_served(uuid)',
  'record_sale_lines(uuid,uuid,jsonb)', 'set_catalog_policy(uuid,boolean,uuid)',
  'update_catalog_category(uuid,text,text,integer,boolean,uuid)',
  'update_catalog_item(uuid,uuid,text,text,bigint,integer,boolean,uuid)',
  -- paiement et annulation (0033 ; record_device_seq du schéma de référence)
  'assert_reversible(uuid,text,uuid,uuid,text,uuid,uuid)', 'assert_tap_payable(bigint,uuid)',
  'assert_wallet_payable(uuid)', 'record_device_seq(uuid,bigint,bytea,text,text,uuid,text,uuid)',
  'record_sale_attribution(uuid,uuid,text,uuid)',
  -- demandes de paiement QR (0034)
  'cancel_payment_request(uuid,uuid,bytea)', 'confirm_payment_request(uuid,uuid,bytea)',
  'create_customer_qr_token(uuid,uuid,bytea)',
  'create_merchant_payment_request(uuid,uuid,bigint,character,integer,bytea,text,jsonb,integer)',
  'lock_customer_qr_token(bytea,uuid)', 'lock_payment_request_for_pay(uuid,bytea,uuid,uuid)',
  'payment_request_for_token(uuid,bytea)',
  -- Authentification des festivaliers (0080, post-roles.sql §10)
  'operator_by_public_code(text)', 'otp_challenge_operator(uuid)', 'customer_refresh_operator(bytea)',
  -- Mission 6, lot WP05 : sessions de caisse (0036)
  'open_cash_session(uuid,uuid)', 'count_cash_session(uuid,bigint,uuid,uuid,text)',
  'begin_cash_close(uuid,uuid)', 'finish_cash_close(uuid,uuid,uuid)', 'attach_cash_tx(uuid,uuid)',
  'take_deposit_for_session(uuid,uuid)',
  -- refund_deposit_for_session(uuid,uuid) : retirée par 0092 (mission 11a, WP03)
  -- cautions sans compte désigné (0041), à la place de take_deposit et refund_deposit
  'take_deposit_from_balance(uuid)', 'refund_deposit_from_balance(uuid)',
  -- configurations PSP (0037)
  'create_psp_configuration(uuid,text,text,uuid,text,boolean,timestamptz,timestamptz,uuid,uuid)',
  'activate_psp_configuration(uuid,uuid)', 'set_event_psp_selection(uuid,text,uuid,uuid,uuid)',
  'resolve_psp_configuration(uuid,text)', 'psp_configuration_secret_ref(uuid)',
  'psp_webhook_context(uuid)',
  -- recharges (0038)
  'create_psp_topup(uuid,uuid,text,bigint,text,uuid,uuid,uuid,timestamptz)',
  'mark_psp_topup_initiated(uuid,text,timestamptz)', 'cancel_psp_topup(uuid)',
  'expire_psp_topups(uuid[])', 'psp_poll_candidates(integer)',
  'record_psp_event(uuid,text,text,bytea,jsonb)', 'mark_psp_event(uuid,text,text,uuid)',
  'psp_events_to_retry(integer)', 'purge_psp_event_bodies(integer)',
  'read_psp_event_body(uuid,uuid)', 'complete_psp_topup(uuid,uuid,bigint,text)',
  'complete_card_topup(uuid,uuid,bigint,text,text,text)',
  'fail_psp_topup(uuid,text,boolean,text,text,text)', 'record_webhook_rejection(uuid,text)', 'record_whatsapp_webhook(bytea)',
  -- mission AL, WP14 (§36) : écriture seule du contenu refusé, jamais de lecture
  'keep_rejected_webhook_body(uuid,text,bytea)', 'record_rejected_body_drops(uuid,integer)',
  -- mission K, WP03 (§24) : profil du personnel, défis du numéro, statistiques d'audience
  'staff_profile_get(uuid,uuid)', 'staff_profile_put(uuid,uuid,date,text,text,text)',
  'staff_photo_put(uuid,uuid,text,bytea,text)', 'staff_photo_get(uuid,uuid)',
  'staff_photo_delete(uuid,uuid)', 'staff_phone_challenge_create(uuid,uuid,text,text,bytea,integer)',
  'staff_phone_challenge_check(uuid,uuid,uuid,bytea)', 'event_audience_stats(uuid)',
  'customer_phone_apply(uuid,uuid,text)',
  -- mission E, WP02 (§26) : portée d'une personne et réactivation, rien d'autre
  'user_scope_check(uuid,uuid)', 'user_reactivate(uuid,uuid)',
  -- mission E, WP03 (§27) : connexion du personnel (colonne « A » de interfaces.md §3)
  'cashier_code_attempt(uuid)', 'cashier_code_consume(uuid,uuid,uuid)',
  'vendor_code_issue(uuid,text,uuid)', 'vendor_code_attempt(uuid)', 'vendor_unlock(uuid,uuid)',
  'begin_staff_pin_check(uuid,uuid)', 'staff_pin_check_ok(uuid)', 'staff_unlock(uuid,uuid)',
  'staff_mirror_upsert(uuid,text,boolean,boolean)', 'identify_staff_mirror(text,text)',
  'staff_mirror_subject(uuid)', -- ADR-365
  'staff_login_state(uuid[])', -- ADR-369 : état de connexion (cashiers, audit du blocage)
  'app_user_mark_kc_sync_pending(uuid)', -- mission AU, WP02 (0134) : marque Keycloak
  'staff_session_open(text,uuid,uuid,timestamp with time zone)',
  'staff_session_check(text,uuid)', 'staff_session_revoke_user(uuid,text)',
  'approval_token_grant_create(text,uuid,uuid,uuid,text,text,timestamp with time zone)',
  'approval_token_grant_check(text,text,text,uuid)',
  'card_topups_today(uuid,text,timestamptz)', 'wallet_card_count(uuid,text)',
  -- contestations (0038)
  'record_chargeback(uuid,text,bigint,boolean)', 'attach_chargeback_tx(uuid,uuid)',
  'block_wallet_after_chargeback(uuid,uuid)', 'unblock_wallet(uuid,uuid)',
  -- Mission hors-ligne-snapshots-lots, lot WP08 (post-roles.sql §8d ; ADR-140) : politique (0043),
  -- snapshot lu par le terminal (0045), lots, registre, import (0046), anomalies (0047), terminal,
  -- vendeur et configuration datés (0048) ; effective_offline_policy, policy_in_force,
  -- device_missing_seqs et waive_seq_gap sont pré-existantes (database-rights.md)
  'set_offline_policy(text,uuid,jsonb,integer,uuid)', 'clear_offline_policy(text,uuid,integer,uuid)',
  'offline_policy_level(text,uuid)', 'offline_max_exposure(uuid)',
  'effective_offline_policy(uuid)', 'policy_in_force(uuid,bigint)',
  'offline_snapshot_for_device(uuid,bigint)', 'snapshot_public_keys(uuid)',
  'open_offline_batch(uuid,uuid,uuid,bigint,bytea,bytea[],bytea,bytea,text,integer)',
  'complete_offline_batch(uuid,jsonb)', 'offline_batch_state(uuid)',
  'record_offline_retry(uuid,bigint,text)', 'record_offline_op_result(uuid,bigint,jsonb)',
  'offline_op_results(uuid)', 'offline_batch_retries_open(uuid)',
  'check_seq_gap_waivable(uuid,bigint)', 'device_missing_seqs(uuid,integer)',
  'waive_seq_gap(uuid,bigint,uuid,uuid,text)',
  'create_device_journal_import(uuid,jsonb,bytea,jsonb,text,uuid)',
  'begin_device_journal_import(uuid,bytea,uuid)',
  'open_imported_batch(uuid,uuid,bigint,bytea,bytea[],bytea,bytea)',
  'finish_device_journal_import(uuid,text,jsonb)', 'device_journal_import_view(uuid,boolean)',
  'device_journal_imports_processing()', 'cancel_device_journal_import(uuid,uuid,text)',
  'open_offline_anomaly(uuid,text,uuid,uuid,bigint,uuid,bigint,text,jsonb,uuid)',
  'reduce_offline_shortfall(uuid,bigint,uuid)', 'offline_block_time(uuid,uuid,timestamptz)',
  'ack_offline_snapshot(uuid,bigint,bytea)', 'offline_snapshot_ack_floor(uuid,timestamptz)',
  'offline_snapshot_meta(uuid,bigint,uuid)', 'offline_media_state_at(uuid,bytea,bigint)',
  'offline_config_in_force(uuid,bigint,timestamptz,interval)',
  'device_status_at(uuid,timestamptz)', 'device_revoked_at(uuid)',
  'assert_vendor_session_at(uuid,uuid,timestamptz)',
  'record_sale_attribution_at(uuid,uuid,text,uuid,timestamptz)',
  'set_device_station_name(uuid,text,uuid)',
  -- mission 11b, WP01 (0101, post-roles.sql §15) : classement d'anomalie, modèle du terminal, prédicats purs
  'classify_anomaly(uuid,text,uuid)', 'anomaly_classifiable(text)', 'normalize_phone_model(text)',
  'set_device_model(uuid,text,text)',
  'offline_device_exposure(uuid,uuid,bigint,timestamptz,interval)', 'lock_device(uuid,text)',
  -- 0051 (WP21 partie D) : enveloppe étroite de la remontée des terminaux ; les deux fonctions qu'elle appelle
  -- (event_device_sync_status, event_sync_deadline) restent refusées à cashless_app
  'event_device_sync_status_api(uuid)',
  -- Mission passerelle-locale, lot WP09 (post-roles.sql §9c) : enveloppes humaines de la bascule d'autorité (0059),
  -- fonctions du kit sans enveloppe (assert_tenant) et exposition des jetons d'appareil (0064, décision 23)
  'edge_grant_authority(uuid,uuid,uuid)', 'get_debit_authority(uuid)', 'fail_edge_release(uuid,uuid)',
  'force_central_authority_approved(uuid,uuid,text)', 'request_edge_release(uuid,uuid)',
  'fail_edge_grant(uuid,uuid,text)', 'edge_expose_device_token_families(uuid)',
  -- Mission 9b, lot WP06 (post-roles.sql §12a ; 0083 à 0088) : versements, rapprochements, clôture, remboursement de
  -- caution (quatre arguments) et correspondance de comptes ; set_event_status et event_transition_conditions
  -- existaient déjà (redéfinies par 0084, droit conservé). refund_deposit à quatre arguments : à personne.
  'record_closing_step(uuid,text,text,uuid[],jsonb,uuid)', 'create_payout_batch(uuid,uuid,jsonb,uuid,uuid)',
  'settle_payout(uuid,text,text,text,uuid)', 'import_statement_lines(jsonb,jsonb)',
  'match_statement_line(bigint,uuid,uuid,uuid)', 'account_reconciliation(uuid)',
  'refund_deposit_for_session(uuid,uuid,uuid,uuid)',
  'create_account_mapping_version(uuid,uuid,timestamptz,jsonb,uuid)',
  -- mission 11a, WP03 (post-roles.sql §13c) : exactement trois EXECUTE ajoutés (lots de bracelets OP-N60 levée,
  -- compteur App Attest) ; rien d'autre
  'create_media_batch(uuid,uuid,text,integer,integer,text,bigint,bigint,text,text,text,uuid)',
  'update_media_batch(uuid,jsonb,uuid)', 'advance_app_attest_counter(uuid,bytea,bigint)',
  -- mission 10a, WP04 (post-roles.sql §14c) : exactement quatre EXECUTE ajoutés (identification, avis d'attente hors
  -- ligne, version du secret des codes) ; jamais reissue_claim_codes, reissuable_media ni claim_media_reissuable
  'create_kyc_verification(uuid,uuid,text,text,text,date,uuid)',
  'revoke_kyc_verification(uuid,uuid)', 'wallet_pending_offline_notice(uuid)',
  'claim_key_version_max()',
  -- 0103 : mission A, WP01 (lecture de l'interrupteur de la passerelle, ADR-308)
  'gateway_v2_enabled(uuid)',
  -- 0108 : mission J, WP03 (post-roles.sql §18) : couverture de l'émission et date d'ouverture du passage en créance
  'check_issuance_coverage(uuid)', 'desk_debt_writeoff_open_at(uuid)',
  -- 0112 et 0113 : mission 14i, WP02 (post-roles.sql §20, ADR-328) : appels des stands et transition de la redevance
  'stand_call_create(uuid,text,text)', 'stand_call_cancel(uuid)', 'stand_call_take(uuid,uuid)',
  'stand_call_close(uuid,uuid,text)', 'royalty_line_transition(uuid,text,uuid,text,date,text)',
  -- 0116, 0118 et 0120 : mission 14m, WP02 (post-roles.sql §22, ADR-333 à ADR-336) : demandes d'annulation, notifications, code du caissier
  'sale_reversal_request_create(uuid,uuid,uuid,text,text)', 'sale_reversal_request_decide(uuid,uuid,boolean,text)',
  'record_reversal_request_attribution(uuid,uuid)', 'staff_notification_mark_read(uuid,uuid)',
  'cashier_activation_code_issue(uuid,text,uuid)',
  -- 0136 à 0138 : mission RS (C), WP05 (post-roles.sql §28, ADR-351, ADR-352) : achat « Autre »,
  -- totaux déclarés par moyen, photo du reçu (envoi, rattachement, lecture), perte confirmée
  'ensure_other_payment_account(uuid,text)', 'lock_own_cash_session(uuid,uuid)',
  'record_other_payment(uuid,uuid,uuid,text,bigint,text,text,uuid,text,uuid)',
  'cash_session_other_totals(uuid)', 'record_other_counts(uuid,integer,uuid,jsonb)',
  'begin_receipt_upload(text)', 'store_receipt_photo(uuid,text,text,text,text,integer,text)',
  'read_receipt_photo(uuid)',
  'record_other_payment_loss(uuid,uuid)',
  -- 0145 : plafond d'une perte après la fermeture de la session (ADR-426)
  'other_payment_loss_room(uuid)',
  -- 0168 : mission PE, WP02 (post-roles.sql §44, ADR-477) : verrou et état d'une session, perte
  -- groupée et annulation d'une perte sous demande approuvée relue par la base
  'other_payment_session_lock(uuid)', 'other_payment_loss_state(uuid,text)',
  'record_other_payment_group_loss(uuid,uuid)', 'begin_other_payment_loss_cancellation(uuid)',
  'finish_other_payment_loss_cancellation(uuid,uuid)',
  -- 0140 : mission RS (F), WP14 (post-roles.sql §29, ADR-413) : validation, blocage, résultat à
  -- deux personnes, redevance liée à son versement
  'validate_payout(uuid,uuid)', 'block_payout(uuid,text,uuid)', 'unblock_payout(uuid,uuid)',
  'enter_payout_result(uuid,text,text,text,uuid)', 'validate_payout_result(uuid,integer,uuid)',
  'reject_payout_result(uuid,text,integer,uuid,text,uuid)',
  'royalty_line_transition(uuid,text,uuid,text,date,text,uuid)',
  -- 0148 : mission MU, WP08 (post-roles.sql §31, ADR-429) : virement d'un PSP vers la banque
  'record_psp_settlement(uuid,text,bigint,text,uuid,uuid)',
  -- 0154 : mission AL, WP07 (post-roles.sql §32, ADR-433) : résolution d'une anomalie
  'anomaly_resolution_plan(uuid,boolean,boolean)',
  'record_anomaly_resolution(uuid,uuid,uuid)',
  'record_offline_operation_fact(uuid,bigint,bigint,bytea,bytea,bigint,timestamptz,bytea)',
  -- 0156 : mission AL, WP13 (post-roles.sql §35, ADR-434) : autorisation des comptes SMS des prestataires
  'operator_sms_choice_open()', 'operator_sms_choice_lock()', 'operator_sms_secret_for_test()',
  -- 0160 : mission AL, WP20 (post-roles.sql §38, ADR-441) : frais d'activation
  'lock_activation(uuid)', 'activation_pending(uuid)', 'settle_activation(uuid,uuid[])',
  -- 0165 : mission RE, WP02 (post-roles.sql §41, ADR-475) : correction d'une recharge en espèces
  'begin_cash_topup_correction(uuid,bigint,text,uuid,uuid,uuid,uuid,text,text)',
  'finish_cash_topup_correction(uuid,uuid,uuid)',
  -- 0166 : mission RE, WP06 (post-roles.sql §42, ADR-475) : mise en file du message au festivalier
  'enqueue_cash_correction_message(uuid)',
  -- 0167 : mission RE, WP06 (§43, ADR-476) : liste et jetons du festivalier
  'customer_notification_mark_read(uuid,uuid)', 'register_customer_push_token(uuid,text,text,text)',
  'delete_customer_push_token(uuid,text)'
]::text[]::regprocedure[]),
  'cashless_app : liste exacte des fonctions exécutables');
SELECT ok(NOT has_function_privilege('cashless_app', f, 'EXECUTE'),
  'cashless_app : ' || f || ' non exécutable')
  FROM unnest(ARRAY['device_admin_allowed(uuid,uuid,uuid)', 'retire_dedicated_key(uuid,integer)',
                    'retire_dedicated_key_for_job(uuid)', 'register_personalized_media(uuid,uuid,'
                      || 'bytea,bytea,bytea,boolean,bytea,uuid,uuid)',
                    -- mission 10a, WP04 : réémission par la commande d'exploitation seule (cashless_claimadmin) ;
                    -- claim_media_reissuable (prédicat partagé, WP02) : aucun rôle
                    'reissue_claim_codes(uuid,uuid,uuid[],bytea[],smallint)',
                    'reissuable_media(uuid,uuid,smallint)',
                    'claim_media_reissuable(uuid,uuid,uuid,smallint)',
                    'set_debit_authority(uuid,text,uuid)', 'seal_audit(uuid,interval)',
                    -- internes de la mission 5b (lot WP07) : appelées seulement par les
                    -- fonctions SECURITY DEFINER de 0031 et 0032
                    'vendor_admin_allowed(uuid,uuid,uuid)',
                    'catalog_admin_allowed(uuid,uuid,uuid)',
                    'catalog_lock_pos(uuid,uuid,uuid,boolean)',
                    'catalog_bump_version(uuid,uuid,uuid)', 'catalog_label(text,text)',
                    -- internes de la mission 6 (lot WP05) : helpers, noyaux et fonctions de
                    -- déclencheur ; open_psp_accounts (0037) n'est appelée que par d'autres
                    -- fonctions de la base (décision du porteur du 27/10/2026, option b)
                    'cash_actor_allowed(uuid,uuid,uuid,text[])', 'cash_session_usable(uuid,uuid)',
                    'cash_session_attach_own(cash_session,text)', 'posting_cash_desk_guard()',
                    'account_purpose_guard()', 'psp_configuration_immutable()',
                    'event_psp_selection_guard()', 'psp_operator_admin(uuid,uuid)',
                    'psp_organizer_admin(uuid,uuid,uuid)', 'psp_account_code(text)',
                    'open_psp_accounts(uuid)', 'fee_rule_guard()',
                    'assert_no_legacy_psp_fee_rules()', 'psp_topup_transition_guard()',
                    'psp_event_guard()', 'psp_session_operator()', 'psp_key_prefix(text)',
                    'psp_topup_net_credited(uuid)',
                    'psp_topup_replay_row(uuid,uuid,text,bigint,text)',
                    'psp_complete_core(uuid,uuid,bigint,text,boolean,text,text)',
                    'psp_chargeback_cap()', 'psp_chargeback_guard()',
                    -- OP-N75 levée (WP08) : les deux purges vont à cashless_maint
                    'purge_device_request_nonces(integer)', 'purge_device_enrollment_attempts()',
                    -- mission hors-ligne-snapshots-lots : jamais accordées à l'API publique
                    -- (R-30.12 ; internes de 0043 à 0046 ; processus de snapshot et d'alerte)
                    'open_offline_batch_core(uuid,uuid,uuid,bigint,bytea,bytea[],bytea,bytea,text,'
                      || 'integer,boolean,uuid)',
                    'mark_seq_gap_alerted(uuid)', 'event_sync_deadline(uuid)',
                    'mark_offline_retry_alerted(uuid,bigint)',
                    'offline_seq_gaps_to_alert(interval)', 'offline_retries_to_alert(interval)',
                    'offline_policy_scope_operator(text,uuid)', 'offline_policy_actor_check(uuid,uuid)',
                    'offline_snapshot_add_entries(bigint,jsonb)',
                    'offline_snapshot_draft_locked(bigint,boolean)',
                    'offline_snapshot_source_rows(uuid,timestamptz)',
                    'offline_snapshot_item_ok(jsonb)', 'offline_snapshot_header_ok(jsonb)',
                    'offline_snapshot_envelope_ok(jsonb)', 'offline_snapshot_keys_to_wrap(integer)',
                    'wrap_offline_snapshot_key(uuid,bigint,uuid,bytea,jsonb)',
                    'rotate_snapshot_signing_key(text,bytea,text,uuid)',
                    'publish_offline_snapshot(bigint,text,bytea)',
                    'save_offline_snapshot_draft(uuid,text,jsonb,bytea,jsonb)',
                    'discard_offline_snapshot_draft(bigint,text)',
                    -- passerelle locale (WP09) : fonctions S12 brutes du kit (sans filigrane de référence, sans
                    -- refus d'une caisse CLOSING : les ouvrir contournerait A03) et internes de 0058 à 0064
                    'grant_edge_authority(uuid,uuid,uuid)', 'ack_edge_handover(uuid,integer,bigint)',
                    'complete_edge_release(uuid,integer,bigint,bytea)',
                    'record_edge_seq(uuid,bigint,text,bytea,text,uuid,text)',
                    'edge_ack_handover(uuid,uuid,bigint,bigint)',
                    'edge_complete_release(uuid,uuid,bigint,bigint,bytea,bigint)',
                    'edge_record_seq(uuid,bigint,text,bytea,text,uuid,text)',
                    'edge_post_transaction(uuid,bigint,bigint,text,bytea,jsonb,jsonb)',
                    'set_edge_setting(text,bigint,text)', 'set_edge_gateway_role(uuid,text,text)',
                    'edge_replication_page(uuid,bigint,bigint,integer)',
                    'deposit_edge_pwd_pack(uuid,uuid,bytea,bytea,bigint)',
                    'edge_counter_op(text,uuid,bigint,bigint,text,bytea,jsonb)',
                    'edge_ref_emit_many(uuid,text,uuid[])', 'edge_bind_gateway(uuid,boolean)',
                    'edge_lock_handover(uuid,uuid)', 'edge_event_lock(uuid)',
                    -- mission 11a, WP03 : refund_deposit(uuid,uuid) gardée, à personne
                    'refund_deposit(uuid,uuid)',
                    -- mission 14m, WP02 : rappels de clôture (cashless_maint), livraisons (cashless_notifier), internes
                    'ops_issue_closing_reminders(timestamptz)', 'ops_claim_deliveries(text,integer)',
                    'ops_finish_delivery(uuid,text,text)', 'ops_closing_conditions_met(uuid,event_status)',
                    -- mission RS (G), WP17 (0141, post-roles.sql §30) : alerte d'enrôlement
                    -- (cashless_maint) et internes
                    'ops_enrollment_failure_alerts(timestamptz)', 'reminder_anchor(event)',
                    'reminder_next_slot(timestamptz,boolean,timestamptz)',
                        'ops_reminder_realign(timestamptz)',
                    'operator_enrollment_setting(uuid,text,integer)',
                        'enrollment_code_limit(bytea)',
                    'sale_reversal_event_supervisor(uuid,uuid,uuid)',
                    -- mission 9b, lot WP06 (0083 à 0088) : internes, gardes et fonctions de déclencheur ; les
                    -- quatorze ops_* vont à cashless_maint seul (post-roles.sql §12)
                    'refund_deposit(uuid,uuid,uuid,uuid)', 'closing_new_conditions(uuid,event_status)',
                    'statement_import_scope_guard()', 'external_statement_line_scope_guard()',
                    'external_statement_line_update_guard()', 'closing_step_scope_guard()',
                    'payout_scope_guard()', 'payout_transition_guard()', 'payout_no_delete()',
                    'account_mapping_scope_guard()',
                    'account_mapping_append_only()', 'ops_seal_ledger(uuid)', 'ops_seal_audit(uuid)',
                    'ops_ledgers_to_seal()', 'ops_audit_chains_to_seal()',
                    'ops_record_seal_copy(text,uuid,integer,text)', 'ops_seals_since(interval)',
                    'ops_verify_ledger_seals(uuid,integer)', 'ops_verify_audit_chain(uuid,timestamptz)',
                    -- 0106 : détenteur du guichet, lu par open_cash_session (DEFINER) seulement
                    'ledger_desk_holder(uuid)',
                    -- mission RS (C), WP05 : effacement (cashless_maint) et déclencheurs
                    'claim_receipt_deletions(integer)', 'confirm_receipt_deletion(text)',
                    'other_payment_immutable()',
                    'other_payment_guard()', 'cash_session_other_count_immutable()',
                    'receipt_photo_immutable()', 'other_payment_photo_required()',
                    'receipt_photo_purge_on_match()', 'receipt_photo_purge_on_loss()',
                    'other_payment_match_guard()', 'other_payment_reversal_guard()',
                    -- 0168 : mission PE, internes et déclencheurs
                    'other_payment_two_admins(uuid,uuid,uuid)',
                    'other_payment_loss_cancellation_append_only()',
                    'other_payment_loss_cancellation_commit()',
                    -- mission RS (F), WP14 : préparation, noyaux, calculs et gardes
                    'ops_prepare_due_payouts(timestamptz)',
                    'settle_payout_core(uuid,text,text,text,uuid)',
                    'create_payout_batch_core(uuid,uuid,jsonb,uuid,uuid)',
                    'payout_schedule(uuid)', 'payout_due_date(uuid)',
                    'payout_operator_entitlement(uuid)', 'payout_require_platform_admin(uuid)',
                    'closed_day_remove_guard()', 'royalty_payout_link_guard()',
                    'payout_closing_done(uuid)',
                    'ops_ledger_controls(text)', 'ops_overdue_payouts(interval)',
                    'ops_unmatched_statements(interval)', 'ops_new_open_anomalies(timestamptz)',
                    'ops_raise_alert(integer,jsonb)', 'ops_long_transactions(interval)',
                    -- mission AL, WP15 (§37) : coupure (cashless_maint) et ses fonctions internes
                    'ops_terminate_long_transactions()', 'long_transaction_cut_roles()',
                    'long_transaction_candidates()',
                    'cut_long_transaction(integer,timestamptz,timestamptz)',
                    -- mission RE, WP02 (0165) : internes et fonctions de déclencheur
                    'cash_topup_shape(uuid,uuid)', 'cash_topup_correction_append_only()',
                    'cash_topup_correction_commit()', 'cash_topup_pending_credit(uuid)',
                    'wallet_month_cancelled_topups(uuid,timestamptz)',
                    'row_of_current_transaction(xid)',
                    -- mission RE, WP06 (0166) : prise, fin d'envoi et déclencheur
                    'ops_claim_customer_messages(text,integer)',
                    'ops_finish_customer_message(uuid,text,text,text)',
                    'customer_message_on_identity_delete()',
                    'ops_claim_customer_pushes(text,integer)',
                    'ops_finish_customer_push(uuid,text,text,text)']) f;
SELECT is(pg_temp.fns('cashless_platform'), pg_temp.sigs(ARRAY[
  'decide_approval_request(uuid,uuid,boolean,text)', 'platform_session()',
  -- mission 11b, WP01 (0101, post-roles.sql §15) : écriture des modèles de téléphone, rôle de plateforme seul
  'upsert_phone_model(text,text,text,date,uuid)', 'delete_phone_model(text,text,uuid)',
  'normalize_phone_model(text)',
  -- mission 14i, WP02 (post-roles.sql §2.2 et §20, ADR-328) : transition des lignes de redevance par la plateforme
  'royalty_line_transition(uuid,text,uuid,text,date,text)',
  -- mission 14k, WP03 (post-roles.sql § 21, ADR-330) : retrait d'un administrateur de la plateforme
  'revoke_platform_admin(uuid,uuid,text,uuid)',
  -- mission RS (F), WP14 (§29, ADR-413) : lecture étroite du justificatif
  'operator_payout_justification_for_platform(uuid,uuid)',
  -- mission AL, WP13 (§35, ADR-434) : la plateforme tient le réglage avant d'écrire un compte SMS
  'operator_sms_choice_open()', 'operator_sms_choice_lock()'
]::text[]::regprocedure[]),
  'cashless_platform : liste exacte des fonctions exécutables');
SELECT is(pg_temp.fns('cashless_tagkeys'), pg_temp.sigs(ARRAY[
  'assert_device_active(uuid)', 'claim_tag_key_job(text[],integer)',
  'claim_tag_key_job_for(uuid[],text[],integer)',
  'consume_device_nonce(uuid,bytea,timestamptz,integer)', 'device_token_family_active(uuid,uuid)',
  'finish_tag_key_job(uuid,text,text,jsonb,integer)', 'tag_key_job_refusal(uuid)',
  -- passerelle locale (WP09, post-roles.sql §9f) : dépôt du colis de mots de passe et de sa clé enveloppée (0063)
  'deposit_edge_pwd_pack(uuid,uuid,bytea,bytea,bigint)', 'deposit_edge_pwd_pack_key(uuid,bytea,jsonb)',
  'edge_gateways_awaiting_pack(integer)', 'edge_media_to_pack(uuid,integer)'
]::text[]::regprocedure[]),
  'cashless_tagkeys : liste exacte (file des rechiffrements, garde des terminaux, dépôt des colis)');
SELECT is(pg_temp.fns('cashless_perso'), pg_temp.sigs(ARRAY[
  -- mission 10a, WP04 : signature versionnée (0097)
  'associate_claim_code(bytea,uuid,text,smallint)', 'claim_tag_key_job(text[],integer)',
  'claim_tag_key_job_for(uuid[],text[],integer)', 'enqueue_tag_key_child_job(uuid,uuid)',
  'finish_tag_key_job(uuid,text,text,jsonb,integer)', 'identify_person(text,text)',
  'register_personalized_media(uuid,uuid,bytea,bytea,bytea,boolean,bytea,uuid,uuid)',
  'retire_dedicated_key_for_job(uuid)', 'tag_key_job_refusal(uuid)'
]::text[]::regprocedure[]),
  'cashless_perso : liste exacte (sans retire_dedicated_key, OP-N62)');
SELECT is(pg_temp.fns('cashless_tagcheck'), '{}'::text[],
  'cashless_tagcheck : aucune fonction');
SELECT is(pg_temp.fns('cashless_keyadmin'), pg_temp.sigs(ARRAY[
  'claim_tag_key_job(text[],integer)', 'claim_tag_key_job_for(uuid[],text[],integer)',
  'finish_tag_key_job(uuid,text,text,jsonb,integer)', 'tag_key_job_refusal(uuid)',
  'rotate_snapshot_signing_key(text,bytea,text,uuid)'
]::text[]::regprocedure[]),
  'cashless_keyadmin : liste exacte (rotation de la clé de signature des snapshots, WP08)');
-- Rôles de processus de la mission hors-ligne-snapshots-lots (post-roles.sql §8e à §8g). Listes figées.
SELECT is(pg_temp.fns('cashless_snapcontent'), pg_temp.sigs(ARRAY[
  'offline_snapshot_targets()', 'offline_snapshot_source(uuid)',
  'offline_snapshot_source_delta(uuid,timestamptz)',
  'save_offline_snapshot_draft(uuid,text,jsonb,bytea,jsonb)',
  'wrap_offline_snapshot_key(uuid,bigint,uuid,bytea,jsonb)',
  'offline_snapshot_keys_to_wrap(integer)', 'purge_offline_snapshot_content(uuid)',
  'append_offline_snapshot_draft_entries(bigint,jsonb)', 'seal_offline_snapshot_draft(bigint)',
  'discard_offline_snapshot_draft(bigint,text)', 'offline_snapshot_state_hashes(uuid)',
  'offline_snapshot_entry_sha256(jsonb)', 'discard_open_offline_snapshot_drafts(uuid)'
]::text[]::regprocedure[]),
  'cashless_snapcontent : liste exacte');
SELECT is(pg_temp.fns('cashless_snapsign'), pg_temp.sigs(ARRAY[
  'offline_snapshot_drafts_ready()', 'offline_snapshot_draft_content(bigint)',
  'publish_offline_snapshot(bigint,text,bytea)', 'discard_offline_snapshot_draft(bigint,text)',
  'offline_seq_gaps_to_alert(interval)', 'mark_seq_gap_alerted(uuid)',
  'offline_retries_to_alert(interval)', 'mark_offline_retry_alerted(uuid,bigint)',
  'snapshot_public_keys(uuid)'
]::text[]::regprocedure[]),
  'cashless_snapsign : liste exacte (ADR-140)');
SELECT is(pg_temp.fns('cashless_maint'), pg_temp.sigs(ARRAY[
  'purge_device_request_nonces(integer)', 'purge_device_enrollment_attempts()',
  -- passerelle locale (WP09, §9f) : passerelles silencieuses, rendus bloqués
  'mark_edge_gateways_silent(interval)', 'edge_stuck_handovers(interval)',
  'edge_log_release_stuck(uuid)',
  -- mission 9b, lot WP06 (§12c) : les quatorze fonctions d'exploitation de 0087, rien d'autre de la mission
  'ops_ledgers_to_seal()', 'ops_seal_ledger(uuid)', 'ops_audit_chains_to_seal()', 'ops_seal_audit(uuid)',
  'ops_record_seal_copy(text,uuid,integer,text)', 'ops_seals_since(interval)',
  'ops_verify_ledger_seals(uuid,integer)', 'ops_verify_audit_chain(uuid,timestamptz)',
  'ops_ledger_controls(text)', 'ops_overdue_payouts(interval)', 'ops_unmatched_statements(interval)',
  'ops_new_open_anomalies(timestamptz)', 'ops_raise_alert(integer,jsonb)', 'ops_long_transactions(interval)',
  -- mission AL, WP15 (§37) : la coupure des transactions de plus de 60 s
  'ops_terminate_long_transactions()',
  -- mission 14m, WP02 (§22) : la tâche des rappels de clôture, rien d'autre
  'ops_issue_closing_reminders(timestamptz)',
  -- mission K, WP03 (§24) : la purge des profils échus, rien d'autre
  'purge_expired_profiles(integer)',
  -- mission E, WP03 (§27) : rapprochement des comptes miroirs, rien d'autre
  'staff_mirror_reconcile()', 'staff_mirror_mark_synced(uuid,boolean)',
  -- mission AU, WP02 (0134) : rattrapage Keycloak et comptes miroirs, rien d'autre
  'app_user_clear_kc_sync(uuid)', 'app_user_kc_sync_pending(integer)',
  'staff_mirror_missing(integer)', 'staff_mirror_register_missing(uuid,text)',
  -- mission RS (C), WP05 (§28, ADR-417) : réservation et confirmation de l'effacement des photos de
  -- reçus, rien d'autre
  'claim_receipt_deletions(integer)', 'confirm_receipt_deletion(text)',
  -- mission RS (F), WP14 (§29) : préparation des versements dus, rien d'autre
  'ops_prepare_due_payouts(timestamp with time zone)',
  -- mission RS (G), WP17 (§30) : alerte d'enrôlement (identifiants et compteurs), rien d'autre
  'ops_enrollment_failure_alerts(timestamp with time zone)',
  -- mission AL, WP14 (§36) : purge à 30 jours du contenu des notifications refusées
  'purge_rejected_webhook_bodies(integer)'
]::text[]::regprocedure[]),
  'cashless_maint : les deux purges (OP-N75), les trois fonctions de la passerelle, la promotion des demandes de '
  'remboursement, les quatorze ops_* (mission 9b), les rappels de clôture (mission 14m) et '
  || 'l''effacement des photos de reçus, la préparation des versements et l''alerte d''enrôlement (mission RS), rien '
  || 'd''autre');
-- Mission 14m, WP02 (post-roles.sql §22, ADR-335) : processus notifier. Liste figée : exactement deux fonctions.
SELECT is(pg_temp.fns('cashless_notifier'), pg_temp.sigs(ARRAY[
  'ops_claim_deliveries(text,integer)', 'ops_finish_delivery(uuid,text,text)',
  -- 0166 : mission RE, WP06 (§42) : messages aux festivaliers
  'ops_claim_customer_messages(text,integer)', 'ops_finish_customer_message(uuid,text,text,text)',
  -- 0167 : alertes des téléphones
  'ops_claim_customer_pushes(text,integer)', 'ops_finish_customer_push(uuid,text,text,text)'
]::text[]::regprocedure[]),
  'cashless_notifier : liste exacte (livraisons du personnel et messages aux festivaliers)');
-- Passerelle locale (WP09, post-roles.sql §9d et §9e). Listes figées, nommées, jamais ALL.
SELECT is(pg_temp.fns('cashless_edge'), pg_temp.sigs(ARRAY[
  'identify_edge_gateway(bytea)', 'touch_edge_gateway(uuid)', 'get_current_edge_handover(uuid)',
  'get_debit_authority(uuid)', 'begin_edge_release(uuid,uuid,bigint,bigint,bytea,bigint)',
  'edge_ack_handover(uuid,uuid,bigint,bigint)', 'edge_complete_release(uuid,uuid,bigint,bigint,bytea,bigint)',
  'edge_record_seq(uuid,bigint,text,bytea,text,uuid,text)',
  'edge_sync_batch_begin(uuid,uuid,bigint,bigint,bigint,bytea,integer)',
  'edge_sync_batch_result(uuid,bigint,text,text,text,uuid,boolean)', 'edge_sync_batch_finish(uuid,text)',
  'edge_record_staff_token_audit(uuid,uuid,jsonb)',
  'edge_post_transaction(uuid,bigint,bigint,text,bytea,jsonb,jsonb)',
  'edge_activate_media(uuid,bigint,bigint,text,bytea,jsonb)',
  'edge_take_deposit(uuid,bigint,bigint,text,bytea,jsonb)',
  'edge_topup_cash(uuid,bigint,bigint,text,bytea,jsonb)', 'edge_replication_page(uuid,bigint,bigint,integer)',
  -- 0066 (décision 39) : accès étroits de la réception des lots
  'edge_sync_cursor(uuid)', 'edge_sync_device_key(uuid,text)', 'edge_sync_results(uuid,uuid)',
  'edge_fee_config(uuid,text,timestamptz)', 'edge_sync_audit(uuid,text,uuid,jsonb)',
  'edge_tap_proof(uuid,bytea,bytea,bytea)',
  -- 0103 : mission A, WP01 (garde de démarrage du processus edge, ADR-308)
  'gateway_v2_any_enabled()'
]::text[]::regprocedure[]),
  'cashless_edge : liste exacte (24 fonctions, ni post_transaction ni fonction S12 brute)');
-- Mission 11a, WP03 (post-roles.sql §13c) : processus vendor-pin. Liste figée : exactement deux fonctions.
SELECT is(pg_temp.fns('cashless_pin'), pg_temp.sigs(ARRAY[
  'begin_vendor_pin_check(uuid,uuid)', 'open_vendor_session(uuid,uuid)',
  -- mission E, WP03 (§27) : activation et changement de PIN du vendeur (colonne « P »)
  'vendor_activate(uuid,uuid,text)', 'vendor_change_pin(uuid,text)'
]::text[]::regprocedure[]),
  'cashless_pin : liste exacte (begin_vendor_pin_check et open_vendor_session, mission 11a WP03)');
-- Mission 10a, WP04 (post-roles.sql §14d) : commande d'exploitation reissue-claim-codes. Liste figée : exactement trois.
SELECT is(pg_temp.fns('cashless_claimadmin'), pg_temp.sigs(ARRAY[
  'reissue_claim_codes(uuid,uuid,uuid[],bytea[],smallint)', 'reissuable_media(uuid,uuid,smallint)',
  'claim_key_version_max()'
]::text[]::regprocedure[]),
  'cashless_claimadmin : liste exacte (reissue_claim_codes, reissuable_media, claim_key_version_max, mission 10a WP04)');
SELECT is(pg_temp.fns('cashless_edgeadmin'), pg_temp.sigs(ARRAY[
  'register_edge_gateway(uuid,uuid,text,text,bytea,bytea,bytea,text,text)',
  'revoke_edge_gateway(uuid,text,text)', 'rotate_edge_gateway_cert(uuid,bytea,text)',
  'swap_edge_gateway_roles(uuid,uuid,text)', 'edge_register_snapshot_key(uuid,text,bytea,text)',
  'set_edge_setting(text,bigint,text)'
]::text[]::regprocedure[]),
  'cashless_edgeadmin : liste exacte (six fonctions ; set_edge_gateway_role à personne)');
-- Jamais accordées à un rôle quelconque (S12 brutes, internes de 0058 à 0064 : exécutées par d'autres fonctions DEFINER).
SELECT is((SELECT coalesce(string_agg(r || ':' || p.oid::regprocedure::text, ' '
                                      ORDER BY r, p.oid::regprocedure::text), '')
             FROM pg_proc p CROSS JOIN unnest(ARRAY['public', 'cashless_app', 'cashless_platform', 'cashless_tagkeys',
                'cashless_perso', 'cashless_tagcheck', 'cashless_keyadmin', 'cashless_snapcontent', 'cashless_snapsign',
                'cashless_maint', 'cashless_edge', 'cashless_edgeadmin', 'cashless_pin', 'cashless_claimadmin', 'cashless_notifier']) r
            WHERE p.pronamespace = 'public'::regnamespace
              AND p.proname IN ('set_debit_authority', 'force_central_authority',
                                'grant_edge_authority', 'ack_edge_handover', 'complete_edge_release',
                                'set_edge_gateway_role', 'edge_event_lock', 'edge_event_handover_open',
                                'edge_admin_audit', 'edge_bind_gateway', 'edge_lock_handover',
                                'edge_assert_session_gateway', 'edge_ledger_of_gateway', 'edge_counter_op',
                                'edge_open_replay_failed', 'edge_record_rejection', 'edge_setting_value',
                                'edge_spend_promo_first', 'edge_ref_emit_many', 'edge_ref_emit_media_set',
                                'edge_ref_backfill', 'edge_ref_trigger', 'edge_ref_event_ledger',
                                'edge_ref_scope_ledgers', 'edge_ref_staff_ledgers', 'edge_ref_ctx_enter',
                                'edge_ref_ctx_leave', 'edge_owner_only_guard', 'edge_forbid_truncate', 'edge_ts',
                                'edge_b64', 'edge_platform_setting_owner_only', 'edge_sync_batch_guard',
                                'edge_chain_genesis', 'edge_gateway_revoked_terminal', 'edge_handover_notify')
              AND has_function_privilege(r, p.oid, 'EXECUTE')), '',
  'passerelle : fonctions S12 brutes et internes de 0058 à 0064 exécutables par aucun rôle (même set_debit_authority)');
-- Jamais accordées à un rôle quelconque (internes DEFINER sans garde propre, gardes, fonctions de déclencheur).
SELECT is((SELECT count(*)::int FROM pg_proc p CROSS JOIN unnest(ARRAY['public', 'cashless_app',
            'cashless_platform', 'cashless_tagkeys', 'cashless_perso', 'cashless_tagcheck',
            'cashless_keyadmin', 'cashless_snapcontent', 'cashless_snapsign', 'cashless_maint',
            'cashless_edge', 'cashless_edgeadmin', 'cashless_pin', 'cashless_claimadmin', 'cashless_notifier']) r
           WHERE p.pronamespace = 'public'::regnamespace
             AND p.proname IN ('refund_deposit',
                               'offline_snapshot_add_entries', 'offline_snapshot_draft_locked',
                               'offline_snapshot_source_rows', 'offline_snapshot_item_ok',
                               'offline_snapshot_header_ok', 'offline_snapshot_envelope_ok',
                               'snapshot_signing_key_cap', 'open_offline_batch_core',
                               'offline_policy_scope_operator', 'offline_policy_actor_check',
                               'offline_policy_scope_guard', 'log_offline_policy', 'log_wallet_status',
                               'close_offline_batch_retry', 'device_journal_import_guard',
                               'offline_batch_retry_guard', 'event_sync_deadline',
                               -- mission 14m, WP02 : internes, gardes et fonction de déclencheur
                               'ops_closing_conditions_met', 'ops_notify_recipients', 'sale_reversal_event_supervisor',
                               -- mission RS (G), WP17 (0141) : calculs, reprise et lecture des
                               -- réglages
                               'reminder_anchor', 'reminder_next_slot', 'ops_reminder_realign',
                               'operator_enrollment_setting', 'enrollment_code_limit',
                               'sale_reversal_request_guard', 'sale_reversal_request_validated_has_tx',
                               'sale_reversal_request_event_closed', 'operator_sms_account_rate_guard')
             AND has_function_privilege(r, p.oid, 'EXECUTE')), 0,
  'fonctions internes et de déclencheur de 0043 à 0048 : exécutables par aucun rôle (ADR-140)');
-- Toute fonction de public créée par 0043 à 0049 est nommée par une des listes ci-dessus : tests_offline_rights.sql.

-- 3. Refus à l'appel (et non seulement au catalogue) ---------------------------------------------
SET LOCAL ROLE cashless_tagcheck;
SELECT throws_ok($$SELECT claim_tag_key_job(ARRAY['REENCRYPT'])$$, '42501', NULL,
  'contrôle quotidien : ne prend aucun travail de clé');
SET LOCAL ROLE cashless_platform;
SELECT throws_ok($$SELECT open_event_ledger('00000000-0000-0000-0000-000000000000')$$,
  '42501', NULL,
  'plateforme : n''exécute plus les fonctions d''API des prestataires');
SET LOCAL ROLE cashless_app;
-- Purges : accordées à cashless_maint seul (OP-N75 levée, WP08) ; refusées à l'API publique et aux
-- processus des clés, dont celui qui consomme aussi des nonces (POST /media/auth-keys).
SELECT throws_ok($$SELECT purge_device_request_nonces(1)$$, '42501', NULL,
  'API publique : purge des nonces refusée (cashless_maint seul, OP-N75)');
SELECT throws_ok($$SELECT purge_device_enrollment_attempts()$$, '42501', NULL,
  'API publique : purge des essais d''enrôlement refusée (OP-N75)');
SELECT throws_ok($$SELECT mark_seq_gap_alerted('00000000-0000-0000-0000-000000000000')$$, '42501', NULL,
  'API publique : mark_seq_gap_alerted refusée (R-30.12)');
SELECT throws_ok($$SELECT seal_ledger('00000000-0000-0000-0000-000000000000', interval '1 hour')$$,
  '42501', NULL, 'API publique : fonction du schéma qu''elle n''appelle pas refusée (scellement)');
SET LOCAL ROLE cashless_tagkeys;
SELECT throws_ok($$SELECT purge_device_request_nonces(1)$$, '42501', NULL,
  'clés de bracelet : purge des nonces refusée (planifiée par l''API publique seule)');
RESET ROLE;

-- 4. Fonction créée à la main, hors de migrate.ts, par le propriétaire --------------------------
-- OP-N68 LEVÉE (WP08) : post-roles.sql §8a pose ALTER DEFAULT PRIVILEGES … REVOKE EXECUTE ON FUNCTIONS
-- FROM PUBLIC pour le propriétaire. Ce paragraphe ne rouvre JAMAIS le défaut (pas d'inclusion de
-- _grants_for_tests.sql) : il rejoue roles.sql puis post-roles.sql (défaut refermé après l'ouverture du
-- haut de fichier), crée la fonction, et prouve qu'elle n'est exécutable ni par PUBLIC ni par aucun rôle.
CREATE TEMP TABLE wp07_before AS
  SELECT r, pg_temp.fns(r) AS f
    FROM unnest(ARRAY['public', 'cashless_app', 'cashless_platform', 'cashless_tagkeys',
                      'cashless_perso', 'cashless_tagcheck', 'cashless_keyadmin',
                      'cashless_snapcontent', 'cashless_snapsign', 'cashless_maint', 'cashless_edge',
                      'cashless_edgeadmin', 'cashless_pin', 'cashless_claimadmin', 'cashless_notifier']) r;
\ir ../roles.sql
\ir ../post-roles.sql
CREATE FUNCTION public.wp07_future_probe() RETURNS int LANGUAGE sql AS 'SELECT 1';
SELECT ok(NOT has_function_privilege('public', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_app', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_snapcontent', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_snapsign', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_edge', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_edgeadmin', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_pin', 'public.wp07_future_probe()', 'EXECUTE')
      AND NOT has_function_privilege('cashless_claimadmin', 'public.wp07_future_probe()', 'EXECUTE'),
  'OP-N68 levée : fonction créée à la main par le propriétaire, exécutable ni par PUBLIC ni par un rôle');
SELECT is((SELECT count(*)::int FROM pg_default_acl d WHERE d.defaclobjtype = 'f'
             AND d.defaclnamespace = 0 AND d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = current_user)
             AND NOT EXISTS (SELECT 1 FROM aclexplode(d.defaclacl) a WHERE a.grantee = 0)), 1,
  'défaut global (sans IN SCHEMA) posé pour le propriétaire courant, PUBLIC retiré');
\ir ../roles.sql
\ir ../post-roles.sql
SELECT is((SELECT array_agg(r ORDER BY r) FROM wp07_before
             WHERE f IS DISTINCT FROM pg_temp.fns(r)), NULL::text[],
  'rejeu : liste de chaque rôle inchangée (idempotent)');

SELECT * FROM finish();
ROLLBACK;
