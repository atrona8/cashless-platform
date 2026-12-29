---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T19:45:05Z'
reviewer_agent: claude
wp_id: WP02
---

# WP02 : rejet (un défaut réel, correction courte)

## B1. Le plafond de solde se contourne dans la transaction d'une correction

`packages/ledger-sql/migrations/0165_cash_topup_correction.sql`, `cash_topup_pending_credit` (utilisée par
`check_wallet_limits` et `wallet_topup_headroom`).

La fonction compte la recharge erronée tant que `reversal_tx_id IS NULL`. Entre l'écriture d'annulation et `finish`, le solde
a déjà baissé et la recharge erronée est retirée une seconde fois. Une autre recharge (clé libre) passe alors, et le COMMIT
ne la revoit pas : le déclencheur différé n'interdit aucune écriture supplémentaire.

Preuve (rôle `cashless_app`, plafond de solde 10 000, portefeuille chargé à 10 000), une seule transaction :
jeton consommé ; `begin(t, NULL)` ; `REVERSAL` (clé `…:reversal`) ; `attach_cash_tx` ; `wallet_topup_headroom` rend 20 000
(attendu 10 000) ; `TOPUP_CASH` de 20 000 acceptée ; `finish(c, rev, NULL)` ; `COMMIT` réussi. Solde final validé : 20 000,
plafond 10 000. Avant 0165, aucun chemin ne passait ce plafond.

L'ordre de l'API (bonne recharge avant annulation) ne l'atteint pas, mais la base est le garde : elle ne doit pas dépendre de
l'ordre d'appel.

Correctif proposé (vérifié sur ma base : marge 10 000, recharge refusée en CL008), dans `cash_topup_pending_credit` :

    WHERE c.reversal_tx_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = c.wrong_tx_id)

À ajouter : un cas pgTAP dans `tests_re_wallet_limits.sql` (ordre annulation puis recharge en trop, avant `finish` : CL008 ;
marge lue à ce moment = marge nette), avec sa mutation. Régénérer `schema_consolide.sql`.

## Vérifié sans défaut (ne pas refaire)

Deux corrections simultanées (la seconde attend puis CL035), correction/vente dans les deux ordres, correction/comptage dans
les deux ordres, jeton d'une transaction validée antérieure refusé (CL091), `SET CONSTRAINTS ALL IMMEDIATE` et points de
reprise (aucune ligne en cours ne survit), fonctions reprises (seules les lignes annoncées), droits et inventaires.
