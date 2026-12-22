---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T15:17:54Z'
reviewer_agent: claude
wp_id: WP18
---

# WP18 — relecture 1 (commit 16d421f31)

## Bloquant

**1. T096 : « depuis quand » absent de `CLOSING_LATE`, et la raison donnée est fausse.**
`apps/back-office/src/features/operator-dashboard/alerts.tsx:68-75`. T096 exige « nom de l'événement, état, depuis quand ».
La note de passage dit qu'aucune opération du contrat ne le donne. Deux la donnent :
- `getEvent`, déjà appelée ici, rend `ends_at` (requis) : fin de l'événement, sans appel de plus ;
- `listStaffNotifications` (OPERATOR_ADMIN, déjà au relais `server/bff/operations.ts:651`) rend `CLOSING_ESCALATION` avec
  `event_id`, `expected_step` et `created_at` : l'instant exact où le retard a été signalé (c'est la source même de
  l'alerte côté API, `operator-console.sql.ts`, `CLOSING_LATE`). Limite : chaque personne ne voit que ses notifications,
  première page.
À faire : afficher une date (fuseau et format de l'écran), en disant ce qu'elle est. Le plus simple : « terminé le
{ends_at} ». Plus précis : « en retard signalé le {created_at} », avec repli sur `ends_at`. Cinq langues, et un test
qui tombe si la date disparaît. Mettre à jour `screen-map.json` si une opération s'ajoute.

## À corriger dans le même passage (non bloquant)

**2.** `alerts.tsx:76,89` : `listPayouts` rend 50 lignes au plus. Avec 120 versements bloqués, 50 paragraphes « Motif »
s'affichent (souvent identiques), sans dire qu'il en manque. Afficher les premiers motifs distincts et « d'autres motifs
dans les versements », ou équivalent.

**3.** `features/config/messages.{fr,en,es,it,pt}.json`, aide de `enrollment_max_failures_per_hour` : « pendant le reste de
l'heure » est inexact. La fenêtre est glissante (`0141`, `enrollment_attempts_exceeded` : 60 dernières minutes).
Dire « tant que les échecs de la dernière heure atteignent ce nombre ».
