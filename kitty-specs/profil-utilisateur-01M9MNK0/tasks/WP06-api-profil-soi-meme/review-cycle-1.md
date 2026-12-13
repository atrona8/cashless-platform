---
affected_files: []
cycle_number: 1
mission_slug: profil-utilisateur-01M9MNK0
reproduction_command:
reviewed_at: '2026-12-12T10:25:24Z'
reviewer_agent: claude
wp_id: WP06
---

# WP06 — retour de l'orchestrateur (cycle 1)

Deux renforcements tirés de ton propre compte rendu (`interfaces.md` §0 **E11**, **E12**, sur `feat/profil-utilisateur`).

1. **E11 — rien de personnel dans le registre d'idempotence.** `api_idempotency` n'a aucune purge (voir le commentaire
   d'`idempotency.repository.ts`) : la réponse du PUT y resterait sans fin, hors de la suppression et de la purge du
   profil. `putMyProfile` et `putMyStaffUserProfile` répondent donc **204 sans corps**, comme les dépôts de photo.
   - Contrat (retouche hors carte, à citer dans la note) : `packages/contracts/openapi.yaml`, réponses de ces deux
     opérations en `204` ; `npm run generate` ; `tools/contract-stability/contract-baseline.json` mis à jour pour que
     `node tools/contract-stability/check.mjs` et `node --test tools/contract-stability/*.test.mjs` restent verts ;
     `apps/api/test/unit/contracts/mission-k-strip.ts` si besoin. **WP07 modifie aussi `openapi.yaml`** (ses deux
     confirmations en 204) : ne touche qu'à tes deux opérations, pour limiter le conflit à la fusion.
   - Tests : la réponse du PUT n'a pas de corps ; une lecture GET rend les valeurs ; aucune ligne d'`api_idempotency`
     de ces deux opérations ne contient la date de naissance, le sexe, la ville ou le quartier (requête sur la table).
2. **E12 — `updated_at`.** Dans `packages/ledger-sql/migrations/0126_user_profile.sql` (retouche hors carte : migration
   de la mission, non publiée), la garde ne repose `updated_at` que si un champ du profil change (`birth_date`, `sex`,
   `city`, `district`, `anonymized_at`), pas pour `last_activity_at` seul, pour `customer_profile` et `staff_profile`.
   Test d'intégration : lire son profil (pose `last_activity_at`) ne change pas `updated_at`. Relance
   `pgtap.sh tests/tests_user_profile.sql` et `tests/tests_user_profile_functions.sql` sur ta base après `reset-db`.

Points non bloquants, notés : DELETE + INSERT de la photo (droits au plus juste) : bien ; 500 sur un corps > 100 ko des
autres routes : préexistant, hors mission.
