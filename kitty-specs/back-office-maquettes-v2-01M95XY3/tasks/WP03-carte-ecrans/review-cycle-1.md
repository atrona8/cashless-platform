---
affected_files: []
cycle_number: 1
mission_slug: back-office-maquettes-v2-01M95XY3
reproduction_command:
reviewed_at: '2026-12-06T16:06:26Z'
reviewer_agent: claude
wp_id: WP03
---

# Retour de relecture WP03 : à corriger (classement de COM-04 et COM-05, manques de MCH-02)

Vérifié et conforme : 75 entrées (62 + 13 BO), aucun OperationId inventé, 9 entrées de l'ancien nav + tableau de bord présentes avec nav non nul, `gen:screen-map` reproductible (git diff vide), jest test/ui/nav 96/96, typecheck 0, opérations citées bien appelées par les pages (grep features), une route par entrée.

## Constats bloquants (classement / manques inexacts face au PNG)

1. **COM-04 classé `servi` avec `manques: []`, or le PNG COM-04 montre** : trois onglets (À valider par moi / Mes demandes / Décidées), champ de recherche, filtres « Toutes les actions » et « Tous les événements », colonnes Montant et Demandée par, sous-ligne de contexte par demande. La page (`apps/back-office/src/features/approvals/approvals-screen.tsx`) n'a qu'un filtre de statut et les colonnes action, auteur, date, échéance, statut (pas de montant). Reclasser en `partiel` et lister ces manques.
2. **COM-05 classé `servi` avec `manques: []`, or le PNG COM-05 montre** : talon à deux signatures (demandé par / votre validation), bloc « Conditions au moment de la demande », bloc « Ce qui se passera, dans cet ordre », titre humain de la cible. `approval-detail.tsx` affiche une grille de champs bruts et le payload. Reclasser en `partiel` avec ces manques (c'est cohérent avec ORG-16, déjà `partiel` pour « sans talon à deux signatures »).
3. **MCH-02 : manque inexact par omission.** `/sales` sans `?eventId` affiche l'état « aucun événement » (`sales-list.tsx`, `NoEvent`). Un MCH_ADMIN n'a pas `listEvents` (x-roles) et aucune route de la carte ne lui donne un `eventId` : l'entrée de barre MCH mène à une impasse. Ajouter ce manque à MCH-02 (« exige ?eventId ; le commerçant ne peut pas lister les événements »). Pas de changement de classement obligatoire.

Après correction : régénérer carte-ecrans.md (`npm run gen:screen-map -w @cashless/back-office`), adapter si besoin le test de synthèse (compteurs servis/partiels), relancer jest test/ui/nav et typecheck.
