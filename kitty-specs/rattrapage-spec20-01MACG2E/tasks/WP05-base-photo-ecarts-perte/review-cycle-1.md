---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T10:17:45Z'
reviewer_agent: claude
wp_id: WP05
---

# WP05 — relecture : renvoyé (2 constats bloquants, 1 mineur)

Migration `0138`, sur `cashless_rv05`. Droits, cloisonnement, RLS, immuabilité, reprise de `approval_request_action_check`
et retouches des suites : conformes. Batterie : 117 suites, seuls les 3 échecs connus (inventaire des rôles).

1. **Bloquant (sécurité, FR-114, SPEC §« Comptes Autre » : ligne « de même montant et de même sens »).** Rien ne
   l'impose : ni `match_statement_line` (0083), ni 0138, ni le prompt de WP10. Preuve : sous `cashless_app`, une ligne
   de **-1 XOF** (ou de +1 XOF) se rapproche d'un achat de 1 000 ; l'achat sort de `other_payment_gap`, `purge_after`
   est posé (+90 jours) et `record_other_payment_loss` répond `CL082`. Une personne seule efface ainsi un écart que la
   perte à deux devait porter. Correction : dans 0138, refuser (`CL047`, code existant) le rapprochement d'une
   transaction `TOPUP_OTHER` si `NEW.amount <> other_payment.amount` (donc signe positif) ; `BEFORE UPDATE OF
   matched_tx_id` sur `external_statement_line`. Tests : -1, +1, montant opposé refusés, montant exact admis.
   C'est un renforcement : à faire puis consigner (ou à signaler à l'orchestrateur s'il le confie à un autre lot).
2. **Bloquant (argent, C-001).** Perte et contre-passation du même achat coexistent.
   a. Concurrence : `REVERSAL` non validée, puis `record_other_payment_loss` : les deux passent (`loss_tx_id` posé et
      contre-passation présente). Le commentaire de la fonction annonce un verrou qui ne couvre pas ce cas :
      `post_transaction` ne verrouille jamais `other_payment`.
   b. Après la perte : la `REVERSAL` est acceptée ; `A-TRANSIT -1000` (perte) **et** `A-AUTRE-WAVE -1000`
      (contre-passation) : la dette du guichet baisse deux fois pour le même achat.
   Aujourd'hui aucune route de l'API ne contre-passe un `TOPUP_OTHER` (SQL sous `cashless_app` seulement).
   Correction : déclencheur `BEFORE INSERT ON journal_transaction WHEN (NEW.type = 'REVERSAL')`, DEFINER : verrouiller
   la ligne `other_payment` de `tx_id = NEW.reverses_id` (`FOR UPDATE`) et refuser (`CL082`) si `loss_tx_id` est posé.
   Ce seul verrou commun couvre les deux ordres. Mettre à jour l'inventaire de `tests_definer_trigger_writers`.
   Test séquentiel dans la suite ; preuve à deux sessions dans la note. La mutation « `FOR UPDATE` retiré » de la perte
   laisse aujourd'hui les 96 tests verts : le dire dans la note si aucun test ne peut la rougir.
3. **Mineur (même déclencheur ou contrôle différé).** Une contre-passation **partielle** (1 XOF sur 1 000) est acceptée,
   retire l'achat de `other_payment_gap` et interdit la perte ; `journal_transaction_reverses_once` empêche ensuite de
   contre-passer le reste. Correction : refuser la contre-passation partielle d'un `TOPUP_OTHER` (contrôle différé sur
   les lignes), ou la soumettre à l'orchestrateur.
