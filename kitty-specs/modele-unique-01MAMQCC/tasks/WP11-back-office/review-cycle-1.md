---
affected_files: []
cycle_number: 1
mission_slug: modele-unique-01MAMQCC
reproduction_command:
reviewed_at: '2026-12-25T19:46:51Z'
reviewer_agent: claude
wp_id: WP11
---

# WP11 : relecture, à corriger

Vert par ailleurs : Jest back-office 3806 passés (17 ignorés), tsc 0, eslint 0, i18n:status 0 ; operations.ts conforme ; openapi.yaml inchangé.

1. **Haute. Un virement part sans confirmation après une reconnexion.**
   `apps/back-office/src/features/psp-settlements/request-panel.tsx:54-71` et `:158-167`.
   Scénario prouvé par sonde : confirmer 100, réponse `401 REAUTH_REQUIRED`, cliquer « Modifier », saisir 9999, terminer la
   reconnexion : `useWrite` rejoue et envoie `amount: 9999` (même clé), sans « Vérifier » ni « Confirmer ».
   Attendu : tant que la reconnexion est attendue, pas de retour à la saisie (« Modifier » désactivé ; « Annuler » démonte et
   n'envoie rien), ou reprise abandonnée dès que la personne modifie. Test d'abord : après la reprise, seul le corps confirmé part.

2. **Moyenne. SPEC §3.4, ligne `PAYOUT` fausse** (`docs/SPECIFICATION.md:268`).
   « initiation et résultat (`confirmPayout`) » par `OPERATOR_ADMIN` : or `confirmPayout` et `validatePayoutResult` sont
   `PLATFORM_ADMIN` seuls (openapi.yaml 13242, 13414) et ne passent pas par `approval_request`. « Bénéficiaires : prestataire,
   plateforme, compte légal » : la demande d'un lot refuse le prestataire (`payout-action.ts`, `resolve`, 409 ; SPEC §11.4).
   Et la ligne 297 dit toujours que la ligne `PAYOUT` ne vaut que pour `LEGACY`.
   Attendu : ligne = demande d'un lot (`requestPayoutBatch`) pour la redevance et le compte légal, `OPERATOR_ADMIN`, deux
   personnes ; paragraphe l. 297 accordé (résultat : plateforme, `confirmPayout` puis `validatePayoutResult`). Même correction au
   commentaire de `features/approvals/action-roles.ts` (ligne `PAYOUT`).

3. **Moyenne. Trois protections retirées ne sont reprises par aucun test** (mutations, 251/251 verts à chaque fois).
   a. Bénéficiaire par son nom dans la liste des versements : rendre l'identifiant brut à la place de « Plateforme » ou du nom du
      prestataire (`features/payouts/platform-model.tsx:171-176`) passe. La ligne « repris par les tests existants » de
      `protection/WP11.md` est fausse.
   b. Montant du bandeau lu de la réponse, jamais de la saisie : `batch-request-dialog.tsx:118` avec les lignes saisies passe
      (le nouveau test répond 1200 pour 1200 saisis).
   c. Lien « Voir la demande » du bandeau : `pending-banner.tsx:57` avec `href="#"` passe.
   Attendu : assertions dans `platform-model.test.tsx` (nom sans UUID ; montant de réponse différent ; href), table corrigée.
   La ligne « Qui a préparé le lot ne déclare pas l'échec » doit aussi citer « échec saisi sur un versement que j'ai validé ».

4. **Basse. Message faux sur un 409 d'idempotence.** `request-panel.tsx:80-86` : tout 409 affiche « Cette référence est déjà
   enregistrée pour ce PSP », y compris `IDEMPOTENCY_KEY_IN_PROGRESS` et `IDEMPOTENCY_KEY_REUSED` (envoi coupé puis montant
   modifié). Attendu : ce texte pour `CONFLICT_STATE` seul, `messageForFailure` sinon, avec un test.

5. **Basse (à faire au passage).** Aucun test du filtre de statut du nouvel écran (`status: undefined` passe) ; le contrôle
   « aucun style en ligne » ne couvre plus la fenêtre de demande de lot.
