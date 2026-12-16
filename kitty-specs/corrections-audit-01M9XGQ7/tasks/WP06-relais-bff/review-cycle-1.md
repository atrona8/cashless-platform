---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-15T21:59:25Z'
reviewer_agent: claude
wp_id: WP06
---

# WP06 : relecture, un constat bloquant

## B1 (bloquant) : `manufacturer` ou `model` valant `.` produit un autre chemin amont
`apps/back-office/src/server/bff/validate.ts`, `isSafeText` : `.` (un seul point) passe (pas de `..`, ni de caractère
interdit), et `encodeURIComponent('.')` vaut `.`. Vérifié : `new URL('http://a/phone-models/' + '.' + '/m').pathname`
donne `/phone-models/m` et `new URL('http://a/phone-models/x/.').pathname` donne `/phone-models/x/`. Le segment point est
supprimé par `fetch` : `DELETE /phone-models/./m` atteint `/phone-models/m`, un autre chemin que celui du contrat.
Aucun test de `text-params.test.ts` ne couvre `.`.

À faire : refuser `.` (valeur entière égale à `.`) en 404 dans `isSafeText` ; ajouter un test de refus (`manufacturer=.`
et `model=.`, sans appel amont) ; vérifier par mutation que le test échoue sans le refus. Option plus stricte, au choix :
refuser toute valeur composée uniquement de points.

## Points signalés, jugés
1. `route.ts` : sans risque. `notFound` n'est posé que dans la branche `textParams` ; UUID, entiers et énumérations
   gardent 400.
2. `MISSION_AU_OPERATIONS` : exacte (getParticipation, getPointOfSale, listPlatformFeeRules ; 67 au total) ; le balayage passe.
3. `api-client.ts` : `encodeURIComponent` sur chaque valeur de chemin, rien d'autre ne le contourne. Le seul écart est B1.

## Vérifié sans écart
25 opérations = liste du §1 ; chemin, méthode amont, paramètres de requête, `write` et `idempotent` comparés au contrat par
script (aucun écart) ; PUT/DELETE de phone-models sans clé ; issueClaimCodeOrder no-store et non journalisée (test
ajouté). Jest bff 925 verts, tsc sans erreur hors test/, isolement 6/6 verts sur cashless_aurv06.
