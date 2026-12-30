-- Écrivains des tables dont un déclencheur s'exécute avec les droits du propriétaire (migration 0018) — pgTAP, écrit
-- à la main. Lot 20, cycle 6 (relecture du cycle 5, constat 1 et remarque 1 ; ADR-94, OP-N57, OP-N58).
-- Depuis 0018, log_media_status et log_batch_status sont SECURITY DEFINER : un rôle qui insère dans `media` ou change
-- un statut de `media` / `media_batch` fait écrire, par le déclencheur, dans des tables où il n'a aucun droit. Ce
-- fichier prouve que ce passage n'élargit les droits d'aucun rôle de l'application :
--   1. la personnalisation (cashless_perso) n'insère dans `media` que par register_personalized_media : le scénario
--      de la relecture (bracelet ACTIVE rattaché au portefeuille d'un festivalier, identité choisie) est refusé, et
--      aucun rattachement n'est créé ; register_personalized_media passe toujours. Depuis le cycle 7 (migration 0019),
--      ce rôle n'a plus aucun INSERT sur `media` : les refus ci-dessous sont des refus de droit, et
--      tests_personalization_definer.sql prouve les contrôles de lot et de clé de données de la fonction ;
--   2. la liste exacte des droits d'écriture des rôles cashless_* sur `media` et `media_batch` est figée, ainsi que la
--      liste des fonctions de déclencheur SECURITY DEFINER ;
--   3. OP-N57, OP-N58 (levées par la mission 7, WP08) : aucun rôle cashless_* n'écrit `offline_snapshot`,
--      `offline_policy` ni `offline_policy_history` ; la suite échoue si un droit d'écriture réapparaît ;
--   4. OP-N59, levée par la mission 5a (migration 0021) : aucune fonction SECURITY DEFINER sans pg_temp en dernier
--      dans son search_path ; OP-N60 (mission 11) : les droits de cashless_app sur media_batch sont figés, colonne par
--      colonne.
-- Lancer : pg_prove -d <base> tests/tests_definer_trigger_writers.sql (base créée par les migrations, roles.sql et
-- post-roles.sql rejoués).
\set ON_ERROR_STOP 1
\set QUIET 1
BEGIN;
\ir _grants_for_tests.sql
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT no_plan();

-- Prestataires A (a001) et B (a002), organisateurs, grands livres et portefeuilles de chacun ; clé, clé de données et
-- lot en préparation chez A.
INSERT INTO party (id, kind, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000018a001','OPERATOR','Prestataire A','SN'),
 ('00000000-0000-0000-0000-00000018a002','OPERATOR','Prestataire B','CI');
INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
 ('00000000-0000-0000-0000-00000018a011','ORGANIZER','00000000-0000-0000-0000-00000018a001','Organisateur A','SN'),
 ('00000000-0000-0000-0000-00000018a012','ORGANIZER','00000000-0000-0000-0000-00000018a002','Organisateur B','CI');
\ir _platform_party.sql
INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id) VALUES
 ('00000000-0000-0000-0000-00000018b001','00000000-0000-0000-0000-00000018a001','EVENT', gen_random_uuid(),'XOF',
  pg_temp.plt(),pg_temp.plt()),
 ('00000000-0000-0000-0000-00000018b002','00000000-0000-0000-0000-00000018a002','EVENT', gen_random_uuid(),'XOF',
  pg_temp.plt(),pg_temp.plt());
INSERT INTO wallet (id, operator_id, ledger_id) VALUES
 ('00000000-0000-0000-0000-00000018c001','00000000-0000-0000-0000-00000018a001','00000000-0000-0000-0000-00000018b001'),
 ('00000000-0000-0000-0000-00000018c002','00000000-0000-0000-0000-00000018a002','00000000-0000-0000-0000-00000018b002');
INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status) VALUES
 ('00000000-0000-0000-0000-00000018a001', 1, 'test:hmac-18', 'ACTIVE');
INSERT INTO tag_data_key (id, operator_id, key_index, version, wrapping_kms_key_ref, encrypted_dek) VALUES
 ('00000000-0000-0000-0000-00000018e001','00000000-0000-0000-0000-00000018a001', 1, 1, 'test:wrap', '\xdeadbeef');
INSERT INTO media_batch (id, operator_id, organizer_id, kind, quantity, key_index) VALUES
 ('00000000-0000-0000-0000-000000189001','00000000-0000-0000-0000-00000018a001','00000000-0000-0000-0000-00000018a011',
  'PUBLIC', 5, 1);

-- 1. Personnalisation : aucune insertion directe -------------------------------------------------------------------------
SET LOCAL ROLE cashless_perso;
SELECT set_config('app.operator_id', '00000000-0000-0000-0000-00000018a001', true);

-- Scénario de la relecture (scratchpad wp20c5r/perso.sql) : bracelet ACTIVE, identité choisie, rattaché au
-- portefeuille d'un autre prestataire.
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status) VALUES
  ('00000000-0000-0000-0000-00000018d0ff','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbeef'::bytea),
   '\x041800000000ff','00000000-0000-0000-0000-00000018c002','ACTIVE')$$,
  '42501', NULL, 'cashless_perso : bracelet ACTIVE rattaché au portefeuille d''un autre prestataire refusé (scénario de la relecture)');
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status) VALUES
  ('00000000-0000-0000-0000-00000018d0f1','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe01'::bytea),
   '\x041800000000f1','00000000-0000-0000-0000-00000018c001','ACTIVE')$$,
  '42501', NULL, 'cashless_perso : bracelet ACTIVE rattaché à un portefeuille du même prestataire refusé');
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status) VALUES
  ('00000000-0000-0000-0000-00000018d0f2','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe02'::bytea),
   '\x041800000000f2','00000000-0000-0000-0000-00000018c001','ISSUED')$$,
  '42501', NULL, 'cashless_perso : bracelet ISSUED rattaché à un portefeuille refusé');
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, wallet_id, status) VALUES
  ('00000000-0000-0000-0000-00000018d0f3','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe03'::bytea),
   '\x041800000000f3','00000000-0000-0000-0000-00000018c001','PERSONALIZED')$$,
  '42501', NULL, 'cashless_perso : bracelet en stock rattaché à un portefeuille refusé');
-- Mêmes colonnes que register_personalized_media, sauf le statut ou la signature : refusé (aucun INSERT, cycle 7).
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, key_index, signature_ok,
    originality_sig_sha256, batch_id, status, personalized_at, pwd_pack_enc, pwd_pack_dek_id) VALUES
  ('00000000-0000-0000-0000-00000018d0f4','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe04'::bytea),
   '\x041800000000f4', 1, true, sha256('sig'), '00000000-0000-0000-0000-000000189001', 'ISSUED', now(),
   decode(repeat('12', 34), 'hex'), '00000000-0000-0000-0000-00000018e001')$$,
  '42501', NULL, 'cashless_perso : bracelet ISSUED (sans portefeuille) refusé : seul PERSONALIZED naît par ce rôle');
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, key_index, signature_ok,
    originality_sig_sha256, batch_id, status, personalized_at, pwd_pack_enc, pwd_pack_dek_id) VALUES
  ('00000000-0000-0000-0000-00000018d0f5','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe05'::bytea),
   '\x041800000000f5', 1, false, sha256('sig'), '00000000-0000-0000-0000-000000189001', 'PERSONALIZED', now(),
   decode(repeat('12', 34), 'hex'), '00000000-0000-0000-0000-00000018e001')$$,
  '42501', NULL, 'cashless_perso : bracelet à signature d''originalité invalide refusé');
SELECT throws_ok($$INSERT INTO media (id, operator_id, kind, token_hash, nfc_uid, key_index, signature_ok,
    originality_sig_sha256, batch_id, status, personalized_at, pwd_pack_enc, pwd_pack_dek_id, deposit_status) VALUES
  ('00000000-0000-0000-0000-00000018d0f6','00000000-0000-0000-0000-00000018a001','NFC_TAG', sha256('\xbe06'::bytea),
   '\x041800000000f6', 1, true, sha256('sig'), '00000000-0000-0000-0000-000000189001', 'PERSONALIZED', now(),
   decode(repeat('12', 34), 'hex'), '00000000-0000-0000-0000-00000018e001', 'HELD')$$,
  '42501', NULL, 'cashless_perso : caution posée à l''insertion refusée');

-- Chemin légitime : inchangé.
SELECT lives_ok($$SELECT register_personalized_media('00000000-0000-0000-0000-000000189001',
  '00000000-0000-0000-0000-00000018d001', sha256('identité 0018'), '\x04180000000001', sha256('signature'), true,
  decode(repeat('34', 34), 'hex'), '00000000-0000-0000-0000-00000018e001', '00000000-0000-0000-0000-00000018f001')$$,
  'cashless_perso : register_personalized_media enregistre toujours un bracelet');
RESET ROLE;

SELECT is((SELECT count(*)::int FROM media WHERE id IN ('00000000-0000-0000-0000-00000018d0ff',
            '00000000-0000-0000-0000-00000018d0f1','00000000-0000-0000-0000-00000018d0f2','00000000-0000-0000-0000-00000018d0f3',
            '00000000-0000-0000-0000-00000018d0f4','00000000-0000-0000-0000-00000018d0f5','00000000-0000-0000-0000-00000018d0f6')),
  0, 'aucun des bracelets refusés n''existe');
SELECT is((SELECT count(*)::int FROM media_assignment WHERE wallet_id IN ('00000000-0000-0000-0000-00000018c001',
            '00000000-0000-0000-0000-00000018c002')),
  0, 'aucun rattachement ouvert sur les portefeuilles visés');
SELECT is((SELECT status || ' ' || coalesce(wallet_id::text, '-') || ' ' || deposit_status FROM media
            WHERE id = '00000000-0000-0000-0000-00000018d001'),
  'PERSONALIZED - NONE', 'bracelet enregistré : en stock, sans portefeuille, sans caution');
SELECT is((SELECT coalesce(from_status, '-') || '>' || to_status || ':' || actor_id::text FROM media_status_history
            WHERE media_id = '00000000-0000-0000-0000-00000018d001'),
  '->PERSONALIZED:00000000-0000-0000-0000-00000018f001', 'historique du bracelet enregistré écrit par le déclencheur');
SELECT is((SELECT count(*)::int FROM media_assignment WHERE media_id = '00000000-0000-0000-0000-00000018d001'), 0,
  'bracelet enregistré : aucun rattachement');

-- Droits : aucun INSERT, ni sur la table ni sur une colonne (cycle 7 ; la politique perso_media_insert du cycle 6 est
-- retirée, faute de droit à borner).
SELECT ok(NOT has_any_column_privilege('cashless_perso', 'media', 'INSERT'),
  'cashless_perso : aucun INSERT sur media, ni table ni colonne');
SELECT is((SELECT count(*)::int FROM pg_policies WHERE tablename = 'media' AND roles @> ARRAY['cashless_perso']::name[]), 0,
  'aucune politique nominative de cashless_perso sur media');

-- 2. Écrivains de media et media_batch (déclencheurs SECURITY DEFINER depuis 0018) ---------------------------------------
-- Mission 7, WP05 : close_offline_batch_retry (0046) clôt les traces RETRY au passage d'une ligne du registre ; seules
-- les fonctions DEFINER du registre y écrivent (cashless_app n'a aucun INSERT sur device_seq_registry, roles.sql).
SELECT is((SELECT string_agg(c.relname || ':' || p.proname, ' ' ORDER BY c.relname, p.proname)
             FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid JOIN pg_class c ON c.oid = t.tgrelid
            WHERE NOT t.tgisinternal AND p.prosecdef AND c.relnamespace = 'public'::regnamespace
              AND p.proname <> 'edge_ref_trigger'),
  'account:account_hot_switch account_mapping:account_mapping_scope_guard '
  -- Mission AL (WP07, 0154) : anomaly_resolution_context complète la ligne insérée (commerçant,
  -- point de vente, portefeuille lus en base) ; aucun écrivain de table
  'anomaly:anomaly_resolution_context '
  'app_user:app_user_guard audit_log:audit_log_chain '
  -- Mission RS (WP14, 0140) : lit payout et refuse le retrait ; n'écrit rien
  -- Mission RE (WP02, 0165, ADR-475) : au COMMIT, lit la correction, ses écritures et leur
  -- rattachement, et refuse ; n'écrit rien
  'cash_topup_correction:cash_topup_correction_commit '
  'closed_day:closed_day_remove_guard '
  'closing_step:closing_step_scope_guard config_version:config_version_assign config_version:first_credit_cap_guard '
  'contract:contract_version_assign '
  -- Mission RE (WP06, 0166) : fermeture du compte ; annule les messages en attente
  -- (customer_message seul, aucun rôle n'y écrit)
  'customer_identity:customer_message_on_identity_delete '
  'customer_profile:customer_profile_guard '
  'device_seq_registry:close_offline_batch_retry event:event_closed_end_staff_roles '
  -- Mission E (WP03, 0129) : révocation des staff_session à la clôture (EVENT_CLOSED) et au retrait
  -- d'un rôle CASHIER (ROLE_REVOKED) ; seul écrivain nouveau : staff_session (revoked_at,
  -- revoked_reason)
  'event:event_closed_revoke_staff_sessions '
  'event:event_closed_royalty_line event:event_jurisdiction_bounds '
  'event:event_references_guard '
  -- Mission AL (WP20, 0160) : first_credit_cap_guard n'écrit rien (verrou consultatif, FOR SHARE sur
  -- l'événement, lecture, refus). Deux déclencheurs sur event (création ; profil ou organisateur),
  -- un sur config_version, fee_rule, media_batch et psp_configuration.
  'event:first_credit_cap_guard event:first_credit_cap_guard '
  'event:sale_reversal_request_event_closed event_psp_selection:event_psp_selection_guard '
  'external_statement_line:external_statement_line_scope_guard '
  'external_statement_line:external_statement_line_update_guard '
  -- Mission RS (WP05, 0138) : au rapprochement, pose receipt_photo.purge_after (NULL -> +90 jours)
  -- et verrouille l'achat ; seul écrivain nouveau : receipt_photo (purge_after)
  -- other_payment_match_guard (WP05) ne fait que verrouiller l'achat et refuser
  'external_statement_line:other_payment_match_guard '
  'external_statement_line:receipt_photo_purge_on_match fee_rule:fee_rule_guard '
  -- Mission AL (WP20, 0160, ADR-441) : ne fait que lire fee_rule et refuser une seconde règle
  -- de frais d'activation en vigueur ; aucun nouvel écrivain.
  'fee_rule:fee_rule_single_activation '
  -- idem : ne fait que lire et refuser (plafond anonyme)
  'fee_rule:first_credit_cap_guard '
  -- Mission AL (WP07, 0154) : les deux gardes de l'écriture manuelle lisent et refusent
  -- (WP22, 0163 : reversal_commit juge désormais le miroir de toute annulation, sans écrire plus)
  'journal_transaction:manual_transaction_guard '
  'journal_transaction:manual_transaction_reversal_commit '
  -- la garde d'insertion crée les soldes des comptes de pertes avant de les verrouiller
  'journal_transaction:manual_transaction_reversal_guard '
  -- Mission RS (WP05, 0138) : ne fait que verrouiller l'achat contre-passé et refuser
  'journal_transaction:other_payment_reversal_guard '
  -- Mission AL (WP23, 0164, ADR-448) : au COMMIT, lit payout, posting et account et refuse une
  -- écriture de versement sans ordre ; n'écrit rien
  'journal_transaction:payout_entry_commit '
  -- Mission A (WP01, 0103, interfaces.md §1.4 bis) : garde d'insertion d'un grand livre sous autorité EDGE
  'ledger:ledger_insert_central_only '
  'media:log_media_status media_batch:first_credit_cap_guard media_batch:log_batch_status '
  'merchant_participation:participation_guard '
  -- Mission hors-ligne-snapshots-lots (WP08) : log_offline_policy passe en DEFINER (0043, OP-N58),
  -- offline_policy_scope_guard (0043, contrôle de portée) et log_wallet_status (0047, AFTER UPDATE et
  -- AFTER INSERT avec WHEN : deux déclencheurs, une fonction)
  'offline_policy:log_offline_policy offline_policy:offline_policy_scope_guard '
  -- Mission 14m (WP02, 0116, 0120) : demandes d'annulation (garde, contrainte différée, refus à la clôture) et limite d'essais SMS
  'operator_sms_account:operator_sms_account_rate_guard '
  -- Mission RS (WP03, 0136, ADR-351) : other_payment_guard ne fait que lire (seuils, session) ; seul
  -- record_other_payment écrit other_payment.
  -- WP05 (0138) : other_payment_photo_required ne fait que lire et refuser ;
  -- receipt_photo_purge_on_loss écrit receipt_photo.purge_after seulement
  'other_payment:other_payment_guard other_payment:other_payment_photo_required '
  'other_payment:receipt_photo_purge_on_loss '
  -- Mission PE (WP02, 0168, ADR-477) : contrôle différé de l'annulation d'une perte ; lit et refuse
  'other_payment_loss_cancellation:other_payment_loss_cancellation_commit '
  'payout:payout_scope_guard point_of_sale:point_of_sale_guard '
  -- Mission passerelle-locale (WP13, 0066, décision 38 du porteur) : check_balanced (déclencheur de contrainte
  -- différé posting_balanced) passe en DEFINER pour que le COMMIT d'une écriture sous cashless_edge lise `posting`
  -- sans droit de table. Sans paramètre, ne rend rien, ne lit que les lignes de la transaction et ne fait que
  -- refuser une écriture déséquilibrée : aucun nouvel écrivain (posting n'est écrit que par les fonctions du grand
  -- livre). Fonction à faire relire par une personne (0066).
  'posting:check_balanced posting:posting_cash_desk_guard '
  -- Mission K (WP02, 0126) : gardes du profil (date, prestataire) et de la photo
  'profile_photo:profile_photo_guard '
  'psp_chargeback:psp_chargeback_cap psp_chargeback:psp_chargeback_guard '
  'psp_configuration:first_credit_cap_guard psp_configuration:psp_configuration_immutable '
  'psp_event:psp_event_guard '
  'psp_topup:psp_topup_transition_guard '
  -- Mission B (WP02, 0105) : refund_request_scope_guard et anomaly_cash_due_guard supprimées avec
  -- leurs tables.
  'role_assignment:role_assignment_guard role_assignment:role_revoked_revoke_staff_sessions '
  'sale_reversal_request:sale_reversal_request_guard sale_reversal_request:sale_reversal_request_validated_has_tx '
  -- Mission 9b (WP06 ; 0083 à 0088) : les gardes de portée de account_mapping, closing_step,
  -- external_statement_line (insertion et mise à jour), payout et statement_import ne font que lire tenant_of_*()
  -- et refuser ; elles n'écrivent rien : aucun nouvel écrivain. Ajout exact de six entrées (une par table, deux
  -- pour external_statement_line), à leur place alphabétique dans la liste ci-dessus.
  'staff_profile:staff_profile_guard '
  -- Mission E (WP11, 0130) : déclencheur du journal de réplication des sessions du personnel ; écrivain
  -- unique edge_ref_emit_many, comme edge_ref_trigger (deux déclencheurs : INSERT et revoked_at).
  'staff_session:edge_ref_staff_session_trigger staff_session:edge_ref_staff_session_trigger '
  'statement_import:statement_import_scope_guard '
  -- Mission AL (WP21, 0161) : tag_key_reserve_ref écrit la seule table tag_key_ref_owner (référence
  -- et prestataire de la ligne écrite, sans rien modifier d'existant) ; seul écrivain de cette table.
  'tag_key:tag_key_reserve_ref '
  'wallet:log_wallet_status wallet:log_wallet_status',
  'fonctions de déclencheur SECURITY DEFINER : liste exacte (une nouvelle impose de revoir ses écrivains)');
-- Mission passerelle-locale (WP08, 0063) : edge_ref_trigger, déclencheur du journal de réplication (écrit au COMMIT).
-- Écrivain unique : edge_ref_emit_many (verrou `edge-reference`, numérotation) ; le journal est en ajout seul (immuable,
-- vidage interdit) et aucune de ces fonctions n'a de GRANT. Une entrée par déclencheur : liste exacte.
SELECT is((SELECT string_agg(c.relname || ':' || p.proname, ' ' ORDER BY c.relname, p.proname)
             FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid JOIN pg_class c ON c.oid = t.tgrelid
            WHERE NOT t.tgisinternal AND p.prosecdef AND c.relnamespace = 'public'::regnamespace
              AND p.proname = 'edge_ref_trigger'),
  'app_user:edge_ref_trigger cash_desk:edge_ref_trigger cash_session:edge_ref_trigger '
  'cash_session:edge_ref_trigger catalog_version:edge_ref_trigger device:edge_ref_trigger '
  'device:edge_ref_trigger device_config_served:edge_ref_trigger '
  'device_refresh_token:edge_ref_trigger edge_gateway:edge_ref_trigger '
  'edge_gateway:edge_ref_trigger event:edge_ref_trigger jurisdiction_profile:edge_ref_trigger '
  'kyc_verification:edge_ref_trigger kyc_verification:edge_ref_trigger ledger:edge_ref_trigger '
  'media:edge_ref_trigger media:edge_ref_trigger media_assignment:edge_ref_trigger '
  'media_assignment:edge_ref_trigger media_batch:edge_ref_trigger '
  'merchant_participation:edge_ref_trigger point_of_sale:edge_ref_trigger '
  'role_assignment:edge_ref_trigger role_assignment:edge_ref_trigger vendor:edge_ref_trigger '
  'vendor:edge_ref_trigger vendor_session:edge_ref_trigger vendor_session:edge_ref_trigger '
  'wallet:edge_ref_trigger wallet:edge_ref_trigger',
  'déclencheurs du journal de réplication (edge_ref_trigger) : liste exacte, écrivain unique edge_ref_emit_many');
-- Liste exacte des droits d'écriture des rôles de l'application sur les deux tables. Avant 0018 :
--   cashless_app (UPDATE status de media, INSERT et UPDATE de media_batch) avait INSERT sur les deux historiques :
--   le déclencheur n'écrit rien de plus qu'avant (et UPDATE ne crée aucun rattachement) ;
--   cashless_perso avait INSERT sur media_status_history, mais aucun droit sur media_assignment : d'où la borne du
--   cycle 6, remplacée au cycle 7 par l'absence de tout droit d'écriture sur media (migration 0019) ;
--   cashless_tagkeys (UPDATE pwd_pack_enc, pwd_pack_dek_id) ne déclenche rien (déclencheur UPDATE OF status) ;
--   l'empreinte du code (claim_code_hash) ne s'écrit plus que par associate_claim_code (0019).
SELECT is((SELECT string_agg(r || ':' || t || ':' || p || ':' ||
                    CASE WHEN has_table_privilege(r, t, p) THEN 'ALL'
                         ELSE (SELECT string_agg(a.attname, ',' ORDER BY a.attname) FROM pg_attribute a
                                WHERE a.attrelid = t::regclass AND a.attnum > 0 AND NOT a.attisdropped
                                  AND has_column_privilege(r, t, a.attname, p)) END,
                  ' ' ORDER BY r, t, p)
             FROM (SELECT rolname::text AS r FROM pg_roles WHERE rolname LIKE 'cashless\_%') roles,
                  unnest(ARRAY['media','media_batch']) t, unnest(ARRAY['INSERT','UPDATE']) p
            WHERE has_any_column_privilege(r, t, p)),
  -- mission 11a, WP03 (OP-N60 levée) : plus de statut sur media, plus d'INSERT ni d'UPDATE sur media_batch
  'cashless_app:media:UPDATE:claim_attempts,claim_code_used_at '
  'cashless_tagkeys:media:UPDATE:pwd_pack_dek_id,pwd_pack_enc',
  'écrivains de media et media_batch : liste exacte des droits des rôles cashless_*');
SELECT is((SELECT string_agg(r || ':' || t || ':' || p, ' ' ORDER BY r, t, p)
             FROM (SELECT rolname::text AS r FROM pg_roles WHERE rolname LIKE 'cashless\_%') roles,
                  unnest(ARRAY['media','media_batch']) t, unnest(ARRAY['DELETE','TRUNCATE']) p
            WHERE has_table_privilege(r, t, p)),
  NULL, 'aucun rôle cashless_* ne supprime de bracelet ni de lot');

-- 3. Tables hors ligne (OP-N57 offline_snapshot, OP-N58 offline_policy_history ; levées par la mission 7, WP08) --------
-- AVANT : seul cashless_app y écrivait (INSERT et UPDATE de offline_snapshot, offline_policy_history). APRÈS : aucun rôle
-- cashless_* n'a le moindre droit d'écriture, colonne comprise, sur les trois tables ; écrivains légitimes :
-- publish_offline_snapshot, set_offline_policy, clear_offline_policy et le déclencheur log_offline_policy (DEFINER).
SELECT is((SELECT string_agg(r || ':' || t || ':' || p, ' ' ORDER BY r, t, p)
             FROM (SELECT rolname::text AS r FROM pg_roles WHERE rolname LIKE 'cashless\_%') roles,
                  unnest(ARRAY['offline_snapshot','offline_policy_history','offline_policy']) t,
                  unnest(ARRAY['INSERT','UPDATE','DELETE','TRUNCATE']) p
            WHERE has_table_privilege(r, t, p) OR (p IN ('INSERT','UPDATE') AND has_any_column_privilege(r, t, p))),
  NULL, 'OP-N57, OP-N58 levées : aucun rôle cashless_* n''écrit offline_snapshot, offline_policy ni son historique');
SELECT is((SELECT string_agg(tgname, ' ' ORDER BY tgname) FROM pg_trigger
            WHERE tgrelid IN ('offline_snapshot'::regclass, 'offline_policy_history'::regclass) AND NOT tgisinternal),
  'offline_policy_history_immutable offline_snapshot_check offline_snapshot_immutable',
  'OP-N57, OP-N58 : contrôles en place (version croissante, lignes immuables)');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE proname = 'log_offline_policy'),
  'OP-N58 levée : log_offline_policy est SECURITY DEFINER (0043) ; avant : aux droits de l''appelant');

-- 4. OP-N59 (ADR-96, levée) ; limite acceptée par le porteur le 15/10/2026 : OP-N60 (ADR-97) ---------------------------
-- OP-N59 : levée par la mission 5a (identite-enrolement-terminaux, migration 0021). Toute fonction SECURITY DEFINER du
-- schéma public (hors extensions) fixe un search_path qui finit par pg_temp : une table temporaire de l'appelant ne
-- masque plus une table de la base. La borne est passée de « au plus 77 » à 0 : une fonction future qui oublie
-- `search_path = public, pg_temp` (ou un CREATE OR REPLACE qui efface le réglage) fait échouer la suite. Preuves
-- détaillées (tables temporaires sur chaque tenant_of_*, témoins) : tests_definer_search_path.sql.
SELECT is((SELECT count(*)::int FROM pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
              AND NOT EXISTS (SELECT 1 FROM pg_depend d
                               WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
              AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}'::text[])) c
                               WHERE c LIKE 'search_path=%pg\_temp')),
  0, 'OP-N59 : aucune fonction SECURITY DEFINER sans pg_temp en dernier dans son search_path (levée, migration 0021)');
-- OP-N60 LEVÉE (mission 11a, WP03, ADR-118) : cashless_app n'a plus aucun droit d'écriture sur media_batch, colonne
-- comprise (lots écrits par create_media_batch, update_media_batch et set_media_batch_status, DEFINER). Seule la lecture
-- subsiste ; un INSERT ou un UPDATE (même d'une seule colonne) qui réapparaît fait échouer le test. Aucune suppression.
SELECT is((SELECT string_agg(p, ' ' ORDER BY p)
             FROM unnest(ARRAY['INSERT','UPDATE']) p
            WHERE has_any_column_privilege('cashless_app', 'media_batch', p)),
  NULL, 'OP-N60 levée : cashless_app n''a aucun droit d''INSERT ni d''UPDATE sur media_batch (colonne comprise)');
SELECT is((SELECT string_agg(p || ':' || (SELECT string_agg(a.attname, ',' ORDER BY a.attname) FROM pg_attribute a
                                           WHERE a.attrelid = 'media_batch'::regclass AND a.attnum > 0 AND NOT a.attisdropped
                                             AND has_column_privilege('cashless_app', 'media_batch', a.attname, p)),
                             ' ' ORDER BY p)
             FROM unnest(ARRAY['REFERENCES','SELECT']) p
            WHERE has_any_column_privilege('cashless_app', 'media_batch', p)),
  'SELECT:claim_codes_issued_at,created_at,deposit_amount,deposit_mode,event_id,id,key_index,key_mode,kind,operator_id,'
  'organizer_id,preload_promo_amount,print_order_ref,quantity,reuse_policy,status',
  'OP-N60 levée : droits de cashless_app sur media_batch figés (SELECT seul)');
SELECT is((SELECT string_agg(p, ' ' ORDER BY p) FROM unnest(ARRAY['DELETE','TRUNCATE','TRIGGER']) p
            WHERE has_table_privilege('cashless_app', 'media_batch', p)),
  NULL, 'OP-N60 levée : cashless_app ne supprime ni ne vide media_batch');

SELECT * FROM finish();
ROLLBACK;
