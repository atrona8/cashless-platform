---
affected_files: []
cycle_number: 1
mission_slug: personnel-droits-01M9R1ES
reproduction_command:
reviewed_at: '2026-12-15T12:50:20Z'
reviewer_agent: claude
wp_id: WP13
---

# Relecture WP13, refus 1 : deux gardes `can(...)` sans test (mutations survivantes)

Le code est correct et les secrets sont bien traités ; seul manque le test qui prouve les deux gardes « aucun bouton
pour une action que l'API refuse » (fiche : chaque contrôle ajouté a une mutation vérifiée).

1. `features/vendors/vendors-screen.tsx` : retirer `can('unlockVendor') &&` du bouton « Débloquer » laisse les 25 tests
   verts. Le test « rôle sans droit de déblocage » utilise `CASHIER`, qui n'atteint pas l'écran. `listVendors` est
   ouvert à `OPERATOR_ADMIN` (lecture seule) qui n'a pas `unlockVendor` : ajouter un test avec `OPERATOR_ADMIN`,
   vendeur `LOCKED`, liste affichée, aucun bouton « Débloquer ». Constater l'échec sous la mutation.
2. `features/staff/new-member-dialog.tsx` : retirer `&& can('resendCashierAccess')` laisse 85 tests verts. Ajouter un
   test : rôle qui peut `createUser` et `grantRole` mais pas `resendCashierAccess`, après le rôle `CASHIER` le dialogue
   se ferme sans ouvrir `CashierAccessDialog` et `resendCashierAccess` n'est pas appelé. Constater l'échec sous mutation.

Fichiers de test déjà dans les `owned_files` (`vendors-pin-mode.test.tsx`, `org12-flow.test.tsx`). Aucun code de
production à changer.
