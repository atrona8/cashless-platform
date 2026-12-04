---
affected_files: []
cycle_number: 1
mission_slug: conversion-uv-01M8VE70
reproduction_command:
reviewed_at: '2026-12-04T10:32:53Z'
reviewer_agent: claude
wp_id: WP10
---

# Relecture WP10 (documents) : retour 1

Contrôlé sur `acb67fe7` : 16 consignes de la fiche, ADR-313 à 315, OP-N236 à N244, numérotation sans
doublon, tests cités, affirmations techniques (CL007, retenue signée, LEGAL, 409, E5, issuer, cinq routes)
conformes au code des lanes f à i. Cinq points à reprendre.

1. **Bloquant : les retouches de `kitty-specs` ne survivent pas.** Le commit `e4f4ed47` (« align planning
   artifacts with feat/conversion-uv ») est postérieur à `acb67fe7` dans la lane j et remet `spec.md`,
   `data-model.md`, `contracts/database-changes.md` et `interfaces.md` dans leur état d'avant (HEAD de
   la lane : 19 ajouts, 54 retraits par rapport à `acb67fe7`). `feat/conversion-uv` porte aussi l'ancienne
   version. À la fusion, I1, I2, U1, I3, CL007 (garde 4), `LEGAL` et la retenue signée de `interfaces.md`
   sont perdus. Réappliquer les quatre retouches là où l'alignement les gardera (sur la branche de
   planification, ou selon le mécanisme de `align-lane.sh`), et vérifier avec `git diff` sur la lane après
   alignement qu'elles sont présentes.
2. **Règle 3, ADR-315 et OP-N237 : test manquant.** `operator-payout.spec.ts` est cité comme figeant le 403
   d'un `PLATFORM_ADMIN` sur `getOperatorPayoutJustification`. Il ne teste que `ORGANIZER_ADMIN` (403) ;
   aucun `PLATFORM_ADMIN` n'y figure. L'effet (2) de la limite n'est donc pas fixé. Ajouter un cas
   `PLATFORM_ADMIN` -> 403 (rouge si le droit s'élargit), ou retirer la citation et le dire. Les autres
   tests cités existent (`desk-debt.spec.ts:454`, `platform-reads.spec.ts` 92 et 113, SQL de 0109).
3. **OP-N244 périmé.** `plateforme.demo` (`PLATFORM_ADMIN`, sub `...7a0005`) est ajouté le 04/12 au
   royaume Keycloak et à `seed-staff.ts` sur décision du porteur. Réduire OP-N244 (et sa mention dans
   PRD, PROMPTS « Mission P » point 4, note aux équipes, README-plateforme) : reste à semer la personne sur
   l'API partagée, qui doit d'abord porter la mission J. Le point 4 de la Mission P (« une personne dans
   le royaume ») devient « semée sur l'API partagée ».
4. **PRD.md** : faute `/platform/ cash-position` (espace parasite) ; corriger.
5. **Format** : ligne de 405 caractères dans `spec.md` (SC-001) ; couper à 100.

Facultatif : la contradiction 2 (C retire `CASH_DEPOSIT`, J le garde) est posée dans PROMPTS (« À arbitrer
au plan de C ») ; ajouter « par le porteur » pour qu'elle lui soit adressée.
