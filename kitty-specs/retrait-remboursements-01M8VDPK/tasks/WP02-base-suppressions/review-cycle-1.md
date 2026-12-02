---
affected_files: []
cycle_number: 1
mission_slug: retrait-remboursements-01M8VDPK
reproduction_command:
reviewed_at: '2026-12-02T16:43:12Z'
reviewer_agent: claude
wp_id: WP02
---

# Relecture WP02 : refusé (1 constat bloquant)

## Constat bloquant : perte de couverture hors du domaine retiré
`tests/tests_iban_sealed.sql` (supprimé en bloc) testait aussi `payout_iban_sealed` (versements, hors domaine retiré) :
IBAN en clair refusé en 23514 sur `payout`, `enc:v2:`, `ENC:V1:`, espace avant l'enveloppe refusés, `enc:v1:k1:AAAA` et NULL
acceptés, plus la mutation (sans la contrainte, le clair passe). Aucune autre suite ne le couvre (grep sur `packages/ledger-sql/tests`
et `apps/api/test` : rien ; `tests_payouts.sql` n'utilise que des valeurs `enc:`). Preuve par mutation sur `cashless_rv02` :
`ALTER TABLE payout DROP CONSTRAINT payout_iban_sealed` laisse `tests_payouts.sql` et `tests_ops_functions.sql` verts.

## À faire
Rétablir dans une suite pgTAP (nouvelle suite courte `tests_payout_iban_sealed.sql`, ou section de `tests_refund_drops.sql`,
ou retouche de `tests_payouts.sql`) les cas `payout` de l'ancienne suite : métadonnée `convalidated = false`, clair refusé 23514
(message `payout_iban_sealed`), `enc:v2:`, `ENC:V1:`, espace avant l'enveloppe, `enc:v1:k1:AAAA` accepté, NULL (WAVE) accepté,
mutation. Seuls les cas `refund_request` partent. Ajouter le fichier aux `owned_files` ou le consigner comme retouche hors carte.

## Constatés conformes (rien à changer)
- `anomaly_cash_due_guard` : ne gardait que `kind = 'CASH_TOPUP_OVER_LIMIT'` (UPDATE OF status). Aucun rôle cashless_* n'a UPDATE
  sur `anomaly` (post-roles.sql ; has_column_privilege faux pour les 13 rôles) et les fonctions DEFINER qui la modifient filtrent
  d'autres types (SEQ_GAP, LATE_CHARGEBACK, PSP, classify_anomaly : `anomaly_classifiable`, qui exclut CASH_TOPUP_OVER_LIMIT).
  Fermé par défaut, pas d'élargissement. `release_media` refuse tant qu'une telle anomalie est ouverte (testé).
- `edge_counter_op` : refus propre (ACCOUNT_MISSING, aucune écriture, anomalie EDGE_REPLAY_FAILED) ; seule fonction nommant encore un objet supprimé.
- Corps redéfinis : `diff` avec 0083, 0008, 0082, schéma de référence : seules les lignes annoncées changent (+ `pg_temp` sur `release_media`, renforcement).
- Mutations NFR-002 (refund_cash_due revenue ; fonction au corps `WALLET_REFUND` exécutable) : `tests_refund_drops` rougit.
- Aucune migration ne nomme un rôle ; aucun `.sql` généré modifié ; post-roles.sql : retraits seulement.
- Rouges attendus seulement : `tests_grand_livre_cashless.sql`, `scenario_reference_test.sql`.
