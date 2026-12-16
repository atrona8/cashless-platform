---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T10:17:55Z'
reviewer_agent: claude
wp_id: WP08
---

# WP08 — relecture, cycle 1 : changements demandés

Constat : tests du lot verts (34 suites, 654 tests), tsc code 0, i18n 5 langues complètes, aucune URL tapée, pas de
redirection ouverte (UUID validé, `encodeURIComponent`, la langue est un segment de chemin).

## Bloquants
1. **Redirection `config/organizer[/id]` vers un lien mort.** `replacementOf` renvoie `/events?level=organizer&organizerId=…`
   mais aucun écran ne lit `level` ni `organizerId` (`grep` vide dans `src/`). Le test `fusion-reglages.test.tsx` (l.75, 83)
   fige la chaîne sans prouver qu'un écran la consomme. Conséquence : `OrganizerPicker` (config-level.tsx l.93) n'est plus
   atteint par aucune route (code mort), et l'OPERATOR_ADMIN (seul droit d'écriture `createOrganizerConfigVersion`) ne peut
   plus publier la configuration d'un organisateur qui n'a aucun événement (avant : sélecteur de BO-07). À corriger :
   soit rediriger vers un écran qui lit le paramètre (ex. ORG-04 de l'événement de l'organisateur, ou une liste
   d'événements filtrée), soit retirer les paramètres inutiles et supprimer `OrganizerPicker` ; dans tous les cas dire
   dans la note quel droit est perdu (organisateur sans événement) et le soumettre au porteur si la perte est assumée.
2. **Garde non testée : lien de sortie de liste noire (SUP-01).** Mutation : `can('requestMediaReinstatement')` remplacé par
   `true` dans `supervision-screen.tsx` : les 20 tests de `test/ui/supervision` restent verts. Seul le rôle SUPERVISOR est
   testé. Ajouter un test avec un rôle qui a `searchMedia` sans `requestMediaReinstatement` : le lien « liste noire »
   est absent, le lien de recherche reste.

## Notes (non bloquantes)
- `APP_USE_NOT_ALLOWED` : absent de `ProblemCode`, d'openapi et de l'API (seulement des commentaires « mission H » dans
  `apps/api/src/configuration/*`). Message prêt pour la mission H : acceptable ; la retouche de `i18n-keys.test.ts`
  (ensemble `own`) est une exception nommée et commentée, légitime, mais à retirer à la mission H.
- `psp.test.tsx` : seule la regex du titre change (renommage voulu) : pas d'affaiblissement. `config.test.tsx` : les tests
  d'`ConfigHome` et des pages supprimés sont repris par `fusion-reglages.test.tsx`.
