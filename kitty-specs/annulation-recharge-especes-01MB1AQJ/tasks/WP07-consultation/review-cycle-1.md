---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T20:34:58Z'
reviewer_agent: claude
wp_id: WP07
---

# Relecture WP07 : un défaut à corriger (petit), le reste est conforme

## D1. `from` / `to` extrêmes : 500 au lieu de 422
`apps/api/src/topups/cash-corrections-list/cash-corrections-list.service.ts:130-141` (`instant`).
Preuve (requêtes réelles, administrateur de l'organisateur) : `500 INTERNAL_ERROR` pour
- `?from=0000-01-01T00:00:00Z` (année 0 refusée par la base) ;
- `?from=0001-01-01T00:00:00%2B14:00` (passe en année 0 une fois en UTC) ;
- `?from=9999-12-31T23:59:59-14:00` (`toISOString` rend `+010000-…`).
Contrat : filtre invalide = `422 VALIDATION_FAILED` ; `isCursorTime` existe pour éviter ce même cas sur le curseur.
Attendu : refuser (422) tout instant dont l'année UTC sort de 1 à 9999, avec ces trois cas dans la liste `bad` de
`corrections-list.spec.ts` (le test doit échouer avant la correction). L'écran ne peut pas produire ce 500.

## Facultatif, dans le même passage
Ajouter au cas « hors portée » : superviseur rattaché à l'organisateur (200), ORGANIZER_ADMIN d'un autre organisateur
du même partenaire (404), rôle retiré (403). Vérifiés corrects par sonde temporaire, mais aucun test ne les tient.
