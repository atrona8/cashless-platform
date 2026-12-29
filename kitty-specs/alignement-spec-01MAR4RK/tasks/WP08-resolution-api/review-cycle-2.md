---
affected_files: []
cycle_number: 2
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T19:42:21Z'
reviewer_agent: claude
wp_id: WP08
---

# Retour WP08, deuxième reprise (27/12/2026)

Lecture de eb07402a7 : conforme à l'ADR-444. Reprise après deux décisions du porteur, avant relecture.

1. L'indemnisation (INDEMNITY) réglée après le versement suit la même compensation, dans les mêmes bornes. Le test qui figeait son
   blocage est remplacé par la preuve jusqu'à CLOSED.
2. Événement sans rien à verser : rien à coder, un test fige le refus CL019 et cite OP-N418.
3. Annulation d'une vente déjà réglée puis compensée (annulation hors ligne arrivée après, contre-passation au back-office) : prouver
   qu'elle est refusée, ou que les droits restent justes et l'événement clôturable.
4. post-roles.sql : la section 33 est à WP10, renuméroter en 34.
