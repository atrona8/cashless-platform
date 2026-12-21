---
affected_files: []
cycle_number: 2
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-21T15:47:27Z'
reviewer_agent: claude
wp_id: WP12
---

# WP12, relecture 1 : une correction

Course reproduite (deux sessions) : A change la caution (garde passee, transaction ouverte), B passe l'evenement a LIVE et valide sans attendre, A valide. Resultat : caution changee apres la sortie de DRAFT (`0139_deposit_freeze.sql:19-24`).

1. La garde lit l'evenement avec `FOR SHARE` (evenement actuel et evenement vise, ordre fixe par id).
2. Preuve a deux sessions, dans les deux ordres : la sortie de DRAFT attend la fin de la caution ; la caution lancee apres la sortie de DRAFT est refusee CL097.
3. Test pgTAP : ajouter un statut posterieur a LIVE.
