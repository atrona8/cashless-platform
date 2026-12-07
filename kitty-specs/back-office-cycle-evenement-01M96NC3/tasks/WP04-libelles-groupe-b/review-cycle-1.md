---
affected_files: []
cycle_number: 1
mission_slug: back-office-cycle-evenement-01M96NC3
reproduction_command:
reviewed_at: '2026-12-07T09:43:46Z'
reviewer_agent: claude
wp_id: WP04
---

# Relecture WP04 : à corriger (1 constat bloquant, 1 remarque)

Verifie : jest ui 49 suites vertes (622 tests), eslint, prettier, typecheck propres. Aucun diff de logique dans finance,
platform, psp, tag-keys ; aucun `style` ; aucun appel d'API ajoute ; textes inchanges ; fichiers dans la repartition.
`PartyLabel` (payouts-tab) tire le type de `party_kind` (donnee de l'API), repli sur l'identifiant brut pour
PLATFORM/CUSTOMER/THIRD_PARTY : correct. `beneficiary_party_id` et `holder_party_id` sans type au contrat : bruts, justifie.

## Bloquant : identifiants de personnes (type `user`, FR-013 « personne ») restes bruts
Le prompt demande « aucun identifiant brut pour un objet des sept types ». Restent affiches tels quels :
- `apps/back-office/src/features/finance/cash-session-page.tsx` : `{s.opened_by}` (l.71) et `{s.closed_by ?? none}` (l.75)
  (contrat : `EdgeStaff.user_id`, uuid).
- `apps/back-office/src/features/psp/psp-detail.tsx` : `d.created_by` (l.138) et `d.approved_by ?? none` (l.140) (uuid).
Remplacer par `<ObjectLabel type="user" id={…} />` (en conservant `none` pour les valeurs nulles), comme WP03 le fait dans
`approvals-screen.tsx`/`approval-detail.tsx`. Adapter les tests si besoin (seulement l'attente d'identifiant) et ajouter
au test de libelle de `finance` et de `psp` le cas `user` (identifiant complet en `title`). Si l'inventaire de la note
avait ecarte ces champs, le justifier ; sinon les traiter.

## Remarque (non bloquante)
`psp-list.tsx` : `subtitle={organizerId}` retire de `PageHeader`, identifiant deplace dans un `<p>` : ecart de structure
annonce, acceptable (le prompt interdit toute modification de structure : a consigner dans la note).
