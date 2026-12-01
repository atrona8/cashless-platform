---
affected_files: []
cycle_number: 2
mission_slug: autorite-terminaux-kms-01M8NZVS
reproduction_command:
reviewed_at: '2026-11-30T15:59:57Z'
reviewer_agent: claude
wp_id: WP06
---

# WP06, cycle 2 — réouverture par l'orchestrateur (30/11/2026)

Défaut trouvé à la fusion des lanes dans la lane h, déjà présent dans la lane f :
`test/unit/device-tokens/verification-keys.spec.ts` (borne de WP04) est **rouge**, 2 cas :
« device-token-signing.module n'est importé que par processes/public.module.ts » et son contrôle de mutation.
Cause : `src/external-services/trial/device-keys-trial.ts` importe `device-token-signing.module`.

Correction attendue, dans le cadre de la **décision A du porteur** (exemption nommée des commandes hors processus) :
1. Retouche hors carte nommée de `verification-keys.spec.ts` : la liste des importeurs admis devient **exactement**
   `processes/public.module.ts` et `external-services/trial/device-keys-trial.ts` (liste fermée, comparaison exacte).
   Le contrôle de mutation (`tag-keys.module.ts`) reste et doit toujours rougir.
2. Ajoute la preuve que `device-keys-trial.ts` n'est atteint par **aucune racine de processus** (`ROOTS`), et que la
   commande d'essai refuse `NODE_ENV=production` avant de monter le module (si ces preuves existent déjà, cite-les).
3. Aucun autre changement. Relance **toutes** les suites unitaires de `test/unit/device-tokens/`, `test/unit/device-keys/`,
   `architecture`, `production-guard`, `external-services/`, `processes`, et `tsc`.
