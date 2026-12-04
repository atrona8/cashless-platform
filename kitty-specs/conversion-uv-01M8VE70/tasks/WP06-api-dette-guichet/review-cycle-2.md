---
affected_files: []
cycle_number: 2
mission_slug: conversion-uv-01M8VE70
reproduction_command:
reviewed_at: '2026-12-04T10:01:30Z'
reviewer_agent: claude
wp_id: WP06
---

# Relecture WP06 : renvoi en planned (décision du porteur du 04/12/2026)

Le reste du lot est bon (desk-debt.spec 8/8, mutations guardDecision et CommittedProblem détectées, LEGACY inchangé,
getDeskDebt cloisonné). Un seul travail à faire.

1. DEFINER étroit pour la date d'ouverture du passage en créance (décision du porteur).
   - Ajouter la migration `0109_desk_debt_open_at_definer.sql` : redéfinit `desk_debt_writeoff_open_at` en SECURITY
     DEFINER avec `SET search_path = public, pg_temp` ; ne lit que le réglage `desk_debt_writeoff_delay_days` et la
     date de fin du grand livre ; applique `assert_tenant` sur le prestataire du grand livre. Signature et retour
     inchangés ; refus fermé (`infinity`) conservé. Aucun rôle `cashless_*` nommé dans la migration.
   - Le droit EXECUTE à `cashless_app` va dans `post-roles.sql` (retouche hors carte, à justifier dans la note).
   - Supprimer le contournement de la base de test (`ALTER FUNCTION ... SECURITY DEFINER` et sa restauration dans
     `desk-debt.spec.ts`).
   - Le test prouve : `cashless_app` lit la date de son propre prestataire ; refusé sur celui d'un autre ; ne peut
     toujours pas lire `edge_platform_setting` directement (42501).
   - Gardes à garder vertes : `tests_definer_search_path.sql`, `tests_execute_grants.sql`, `tests_default_acl.sql`.
     Mettre à jour le md5/attendus de ces gardes seulement si elles le demandent, sans changer d'attente.
   - Mutation vérifiée : retirer `assert_tenant` doit faire échouer le test de l'autre prestataire.
   - Fichier à faire relire par une personne : la migration 0109 et `post-roles.sql` (droits, DEFINER).

2. Accès HTTP d'un PLATFORM_ADMIN : reporté et consigné par le porteur. Le 403 figé par le test est la bonne attente,
   non bloquant.

Autres constats (non bloquants) : `request()` lit le grand livre avant le contrôle de rôle (404 avant 403), sans fuite
car filtré par RLS. Fichiers à faire relire : `desk-debt-writeoff-action.ts`, `status.service.ts`.
