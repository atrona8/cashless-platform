---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T22:56:29Z'
reviewer_agent: claude
wp_id: WP08
---

# WP08 : renvoi (relecture indépendante)

Code, pgTAP, correctif `balance_after`, OP-N458 à OP-N467 et borne de consignation : conformes. Quatre défauts dans les documents et
les preuves.

1. BLOQUANT, preuve annoncée sans test. `docs/passation-RE/preuves.md`, lignes FR-015 et NFR-005 : [13]
   `apps/api/test/unit/notifier/messages.spec.ts` ne teste que `buildMessage` (rappels de clôture du personnel) et n'importe pas
   `src/notifier/customer-messages.ts`. Les textes de correction en es, it et pt ne sont lus par aucun test (en : seulement
   « différent du français », notifications.spec.ts). À faire : test unitaire de `customer-messages.ts` sur les cinq langues
   (liste, SMS <= 160, variables WhatsApp, alerte ; jamais de solde, nom, lien), puis citer ce fichier.
2. SC-001 et parcours. `preuves.md` SC-001 dit « [3] : une requête du superviseur (jeton) ». Il n'y en a pas :
   `cash-correction-journey.spec.ts` (vers la ligne 212) fabrique le jeton par `issueApproval` (écriture en base), alors que son
   en-tête dit « Tout passe par l'API ». Aucun test de la mission n'appelle `POST /approval-tokens` avec `correctDeskTopup`.
   À faire : dans le parcours, obtenir le jeton par `createApprovalToken` (PIN du superviseur).
3. Note aux équipes, `note-equipes-applications.md` : « `422 TAP_UNUSABLE` » est faux, le serveur rend `409` (sqlstate-map.ts,
   CL022 ; desk-correction.spec.ts l'attend à 409). Et `Idempotency-Key`, obligatoire au contrat pour `markMyNotificationRead`,
   `registerMyPushToken` et `deleteMyPushToken`, n'est pas dit (un appel sans lui est refusé).
4. C-006, `relecture-humaine.md` : manque `apps/api/src/closing/calculators/operator-fee.ts` (change le montant facturé au
   partenaire). Ajouter aussi `operator-console.sql.ts` (totaux d'argent) et `debit-paths.ts`.

Remarques (non bloquantes) : PRD dit « Livrée » avant la fusion ; SPEC §13.5 décrit au présent la « fermeture du compte » qui
n'existe pas (OP-N466) ; NFR-002 mesuré par un script hors dépôt, non rejouable.
