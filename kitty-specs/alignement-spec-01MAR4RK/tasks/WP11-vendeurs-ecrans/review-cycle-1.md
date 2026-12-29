---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-28T00:07:45Z'
reviewer_agent: claude
wp_id: WP11
---

# WP11, relecture : rejet étroit (un test manquant ; aucun défaut de comportement trouvé)

## À corriger (bloquant)

`apps/back-office/src/features/vendors/pos-access.tsx` : la condition `!ready` de
`blocked={!ready || empty || tooMany}` n'est couverte par aucun test. Mutation
`blocked={empty || tooMany}` : `npx jest test/ui/vendors` reste vert (46/46).

Effet si la garde disparaît : `getVendor` en échec à l'ouverture, `shown` reste `null`, `mode` vaut `ALL` ;
« Enregistrer » envoie alors `{access:'ALL'}` sans comparaison (droits du vendeur élargis en silence).
C'est le contrôle principal du lot (fiche : chaque contrôle ajouté a une mutation vérifiée).

À ajouter dans `apps/back-office/test/ui/vendors/vendors-pos-access.test.tsx` :

1. vendeur `SELECTED`, `getVendor` en échec à l'ouverture (puis de nouveau en succès) : « Enregistrer » est
   désactivé, `post` non appelé ;
2. `listPointsOfSale` en échec : message « n'ont pas pu être lus », « Enregistrer » désactivé ;
3. seconde page (`has_more`) en échec : même résultat.

Noter la mutation : avec `blocked={empty || tooMany}`, le test 1 doit échouer.

## Rien d'autre à changer

Ne pas toucher au code de l'écran pour ce retour.
