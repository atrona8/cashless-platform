---
affected_files: []
cycle_number: 1
mission_slug: profil-utilisateur-01M9MNK0
reproduction_command:
reviewed_at: '2026-12-12T09:26:27Z'
reviewer_agent: claude
wp_id: WP01
---

# Retour de relecture WP01 (rejet, 1 point à corriger)

Le reste est conforme : 13 DM reflétés sans élargissement, ADR-353 (renforcement E2), ADR-355 (OPERATOR_ADMIN aux
statistiques), OP-N327 et OP-N328 bloquent la production, numéros uniques, 5 fichiers seulement (commit 80ac36b03).

## À corriger dans `docs/POINTS_OUVERTS.md`, section OP-N326 (ligne ~4852)

1. **Contradiction.** La ligne d'index d'OP-N326 (colonnes « Bloque le code | Bloque la production ») dit
   `Non | **Oui** (écart de sécurité accepté…)`, comme OP-N324. La section détaillée dit « Bloque la production : non
   (comme OP-N324) ». Les deux doivent dire la même chose. Aligner la section sur l'index : **Bloque la production :
   oui** (comme l'index d'OP-N324), jusqu'à la levée par le KMS. Écart de sécurité : une dette qui se lit « non » à un
   endroit et « oui » à l'autre est un faux signal pour la revue post-fusion (règle 3 / 4 de CLAUDE.md).
2. **Raison de l'écart absente d'OP-N326** (règle 3 : risque, raison, mission qui le lève, condition de levée). Le
   risque, la mission et la condition y sont ; la raison n'est que dans ADR-354. Ajouter une phrase : aucun KMS réel
   avant la mission d'hébergement, un stockage externe ajouterait un service que la production fermée ne peut pas
   essayer.

Ne toucher à aucun autre fichier.
