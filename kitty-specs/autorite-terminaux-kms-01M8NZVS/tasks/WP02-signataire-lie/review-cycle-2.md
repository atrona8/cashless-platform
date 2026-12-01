---
affected_files: []
cycle_number: 2
mission_slug: autorite-terminaux-kms-01M8NZVS
reproduction_command:
reviewed_at: '2026-11-30T13:07:55Z'
reviewer_agent: claude
wp_id: WP02
---

# WP02, cycle 2 — réouverture par l'orchestrateur (30/11/2026)

La relecture a approuvé le code ; elle relève des lacunes de preuve sur la borne C-006 (FR-014 : un test échoue si le
droit s'élargit). Elles se traitent ici, dans les fichiers de WP02, avant WP03 et WP04. Aucun comportement à changer,
sauf le point 4 (renforcement).

1. `architecture.spec.ts` : `createDeviceKeysParts`, `createDeviceSigningKeys`, `buildDeviceKeysRuntime` et
   `createDeviceSigningKms` sont exportés ; un fichier de `src/` pourrait construire un second signataire lié à d'autres
   références sans que la borne le voie. Assertion : hors `device-keys/device-keys.module.ts` (et `kms/kms.module.ts`
   pour la définition de `createDeviceSigningKms`), aucun fichier de `src/` ne nomme ces fabriques ni
   `bindDeviceSigningKeys` (hors `device-keys/`). Mutation en dur. WP07 (`cli/device-keys.ts`) aura besoin d'un
   signataire lié à la clé qu'il crée : ne l'exempte pas d'avance, signale-le.
2. Exemption de `public-keys.ts` : prouver `reachable('device-keys/public-keys.ts')` réduit à lui-même (transitif) ;
   tuer les mutations A3 et A4.
3. Test commité du chemin « mode real, clés concordantes, démarrage réussi » sur le faux serveur KMS (READY,
   `sign` réussi, seules les deux références configurées vues par KMS) et de la reprise UNVERIFIED → READY ; tuer M20
   (mauvais état passé au contrôleur) et M21 (rappel d'alarme débranché).
4. Renforcement : `derToJose` refuse r ou s supérieur ou égal à l'ordre n de P-256, avec test et mutation.
