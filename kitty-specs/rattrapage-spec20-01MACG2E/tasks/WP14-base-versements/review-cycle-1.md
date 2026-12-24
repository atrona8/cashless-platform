---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T11:07:27Z'
reviewer_agent: claude
wp_id: WP14
---

# WP14 : rejet (relecture du 22/12/2026, commit ba8571e56)

Batterie pgTAP : 118 suites, seuls les 3 échecs d'inventaire connus. Concurrence (vraies sessions psql) : conforme.

## À corriger (bloquant)

1. **Versement préparé et validé avant les étapes de clôture** (`ops_prepare_due_payouts`, `validate_payout`).
   Preuve : événement PLATFORM en SETTLING, 0 ligne `closing_step`, date due passée : versement de 300 préparé puis validé
   (INITIATED) ; la redevance de 118 écrite ensuite laisse un droit net hors plateforme de -118 : le prestataire est trop
   payé de la redevance, et `CLOSED` devient impossible sans recouvrement. En sens inverse, une casse passée après
   sous-paie. SPEC §12.1 (« Ordre de clôture, seul valable » : six étapes en SETTLING, PUIS les versements).
   Correction : dans les deux fonctions, exiger les six étapes (BREAKAGE, DEPOSIT_FORFEIT, PROMO_EXPIRY, PITCH_FEES,
   OPERATOR_FEE, PLATFORM_FEE) en `closing_step` (préparation : `CONTINUE` ; validation : CL098). Tests qui échouent
   d'abord (étapes manquantes) ; les fixtures existantes reçoivent leurs lignes `closing_step`.

2. **Deux contrôles de la redevance sans test** (`royalty_payout_link_guard`, FR-306). Mutations sur `cashless_rv14` :
   retirer `AND po.amount = NEW.amount_ttc` : 120/120 vert ; retirer `AND pt.kind = 'PLATFORM'` : 120/120 vert.
   Le commentaire « Montant différent » (section 7) n'est suivi d'aucun test de montant.
   Correction : un test CL101 pour un versement confirmé, même événement, montant différent ; un autre pour un versement
   confirmé au prestataire, même événement, même montant. Vérifier les deux mutations.

3. **`payout_id` libre sur une ligne LEGACY** (mineur, à corriger au passage). `cashless_app` paie une ligne LEGACY en liant
   le versement d'un AUTRE prestataire (sonde : `PAID`, lien posé ; la FK ignore la RLS), ce qui occupe son unicité.
   Correction : dans la garde, CL101 si `payout_id` non nul et événement non PLATFORM, avec test.

## À soumettre au porteur (ne pas coder sans réponse)

4. **Versement PREPARED périmé** : si le droit tombe à 0 ou moins après la préparation, la ligne reste PREPARED à son ancien
   montant (sonde : 90 pour un droit de 0), non validable (CL055), sans sortie, et alerte 48 h permanente. Le point 1
   en réduit la fréquence sans le supprimer (contestation, ajustement).
5. **Résultat mal saisi** : ni correction ni refus. Sonde : FAILED saisi par erreur par ADM2 ; ADM2 CL099, ADM1 (valideur du
   versement) CL041, toute nouvelle saisie CL098 : bloqué, ou un tiers valide le résultat faux. Proposition :
   `reject_payout_result` (un PLATFORM_ADMIN efface la saisie, journalisé), puis nouvelle saisie et validation par une
   autre personne ; les deux personnes restent. Demande une opération au contrat.
6. **SPEC §11.4** dit que `requestPayoutBatch` est refusé en PLATFORM ; le code ne refuse que la ligne OPERATOR (nécessaire :
   redevance et casse légale n'ont pas d'autre voie). Choix raisonnable, mais la SPEC et `interfaces.md` doivent le dire.
7. Après un CONFIRMED, un droit résiduel positif prépare un SECOND versement système (SPEC : « un seul par événement »).
