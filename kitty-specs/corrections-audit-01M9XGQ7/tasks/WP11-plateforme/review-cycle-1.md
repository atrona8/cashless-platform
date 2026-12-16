---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T10:35:34Z'
reviewer_agent: claude
wp_id: WP11
---

# WP11 relecture, cycle 1 : un constat bloquant

1. `features/platform-fee-rules/fee-rules-screen.tsx` (`contract = ... sort(version desc)[0]`) : le front prend la version
   la plus récente de `listPlatformContracts`. Or `createPlatformContractVersion` admet une date d'effet future (seul
   un `422` refuse une date antérieure à la version précédente) et le moteur
   (`apps/api/src/configuration/sql-config-resolver.ts`, l. 288-290) ne lit que le contrat de `version` la plus haute
   avec `valid_from <= date`. Avec une version future (v3), l'écran crée la redevance sur v3 : bandeau « créée », mais
   la règle ne s'applique pas avant la date d'effet, et le `409` ne se déclenche pas contre la règle de v2 en vigueur
   (portée différente), d'où deux redevances de même payeur, bénéficiaire et assiette. Correction : ne retenir que les
   versions dont `valid_from <= maintenant`, puis la plus haute `version` ; sans telle version, bandeau `contract.missing`
   et bouton désactivé. Test : une liste avec version future (rend la version courante), et une liste sans version
   effective (aucune création).
2. Mineur, sans blocage : en modification d'un modèle de téléphone, `trim()` sur un nom existant à espace de bord
   enverrait une autre clé ; non traité si inatteignable.

Vérifié sans reproche : justificatif absent pour `PLATFORM_ADMIN`, `canReplace = isPlatform && can(...)` (mutation
retirant `isPlatform` : test rouge), pas de `202` pour PLATFORM_CONTRACT, `409` conservant la saisie (seed), `isSafeName`
identique à `isSafeText` du relais, réexportation `devices/phone-models-screen.tsx` seule importée par `devices.test.tsx`.
