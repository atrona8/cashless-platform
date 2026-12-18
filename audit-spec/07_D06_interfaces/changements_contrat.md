# Changements du contrat d'API décidés pendant l'audit

À livrer en une seule version, dans la mission de la revue v3 (D-030). Liste à compléter à chaque domaine.

| Source | Opération ou schéma | Changement | Casse un client |
|---|---|---|---|
| D-009 | `confirmPayout` | Deux personnes : `202` et demande d'approbation | Oui |
| D-010 | `createDeviceEnrollmentCode` | `ORGANIZER_ADMIN` seul | Oui (prestataire) |
| C-D01-004 | `closeCashSession`, `createApprovalToken` | Jeton d'approbation sur le terminal | Oui |
| D-014 | `createEvent`, `Event.ledger_id` | Pas de grand livre avant l'acceptation ; `ledger_id` facultatif | Oui |
| D-017 | résultats de lots hors ligne | Deux raisons de rejet de plus | Non |
| D-018 | `Anomaly.kind` | Un type de plus | Non |
| D-019 | `createSaleReversalRequest`, `reversePayment` | Statuts permis : `LIVE` et `CLOSING` | À vérifier |
| D-022 | événement | Annulation et liste des soldes à rembourser | Non |
| D-023 | événement | Changement de dates proposé et accepté | Non |
| D-025, ADR-393 | politique hors ligne | Réglage par événement ; routes de l'organisateur retirées | Oui |
| D-027 | contrat d'un événement | Statut « retiré » | Non |
| D-029 | `DeviceConfig`, ouverture de session | Version minimale de l'application | Non |
| C-D03-007 | `createFeeRule`, `replaceFeeRule` | `OPERATOR_CONTRACT` refusé dès `LIVE` | Oui (prestataire) |
| C-D03-010 | deux demandes d'annulation | `REVERSAL_NOT_ALLOWED` en 422 (ADR-123) | Oui |
| ADR-383 à 391 | événement, contrat, profil, modèles | Publication, négociation, modèles de contrat, profil par pays (texte au commit `c45dce665`) | Oui |
