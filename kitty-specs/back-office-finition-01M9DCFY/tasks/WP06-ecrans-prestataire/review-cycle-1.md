---
affected_files: []
cycle_number: 1
mission_slug: back-office-finition-01M9DCFY
reproduction_command:
reviewed_at: '2026-12-09T15:09:15Z'
reviewer_agent: claude
wp_id: WP06
---

# Retour de relecture WP06, cycle 1 : rejet (un seul constat bloquant)

## Bloquant : `test/ui/field-inventory/wp06.json` ne passe pas le test de format de WP14
Le test `test/ui/field-inventory/field-inventory.test.ts` (lane n, WP14, version courante) échoue sur ce fragment : 12 erreurs.
Rejoué ici en copiant temporairement ce test dans la lane f (retiré ensuite).
Règles : `source` = id d'une opération du contrat (`listUsers`, `listFeeRules`, `createFeeRule`...) ou `local:<nom>`, ou `null` ;
`field` doit apparaître littéralement dans `file` ; `libre` sur un champ `enum` du contrat est refusé.

À corriger :
1. OPE-13 `filterRole` : le texte `filterRole` n'est pas dans operator-admins-screen.tsx. Nommer le champ comme dans le code
   (ex. `role` du filtre, `operator-admins-filter`, ou ajouter un nom présent) ; source `local:OPERATOR_LEVEL_ROLES`.
2. OPE-13 `role` : source `local:OPERATOR_LEVEL_ROLES` (ou `grantRole`), pas la liste « OPERATOR_ADMIN, PERSONALIZER ».
3. OPE-17 `filterScopeType`, `scope_type` : source `listFeeRules` / `createFeeRule` (pas `FeeRuleScopeType`) ; `filterScopeType` absent
   de fee-rules-screen.tsx : utiliser le nom réel présent dans le fichier.
4. OPE-17 `scopeObject` : une seule source par entrée (`listEvents`, etc., une entrée par opération) ; nom présent dans scope-picker.tsx.
5. OPE-17 `payer_purpose`, `beneficiary_purpose` : `createFeeRule` ou `local:FEE_PURPOSES` ; `basis`, `trigger` : `createFeeRule`
   ou `local:FEE_BASES` / `local:FEE_TRIGGERS` (pas `FeeRule.basis`).
6. Relancer le test de format de la lane n sur le fragment (copie temporaire) jusqu'à 0 erreur ; vérifier aussi qu'aucune
   source ne désigne une opération inexistante.

## Mineurs (à corriger dans le même passage, non bloquants seuls)
- operator-admins.test.tsx : le test « un rôle de superviseur ne voit aucun bouton d'écriture » affirme l'inverse (le bouton
  `Attribuer un rôle` est présent pour PLATFORM_ADMIN). Renommer, et ajouter un cas où `can('grantRole')`/`can('revokeRole')` est faux
  (bouton et colonne d'actions absents).
- `tax_code` en saisie libre : accepté (aucune lecture du contrat ne liste les taxes du profil de législation, l'API juge en 422), la
  justification de l'inventaire reste valable une fois le format corrigé.
- `src/lib/api/types.ts` (trois op ajoutées à `BffOperationId`) est hors `owned_files` : écart mineur justifié (sans lui le typecheck
  échoue), à mentionner dans le rapport ; vérifier qu'aucun autre lot ne l'ajoute en parallèle (conflit de fusion).

## Vérifié et conforme
Portée de `grantRole` : seulement `{role ∈ OPERATOR_ADMIN|PERSONALIZER, scope_type: 'OPERATOR', scope_id: operatorId}`, test dédié ;
aucun attribut `style` ; droits par `useStaff().can` ; cinq langues pour fee-rules et operator-admins ; jest ciblé (232 tests), eslint, typecheck : 0.
