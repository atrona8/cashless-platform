---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T19:44:15Z'
reviewer_agent: claude
wp_id: WP03
---

# WP03 : changements demandés

## Défaut bloquant : 5 suites unitaires du contrat échouent (9 tests)

`cd apps/api && npx jest test/unit` dans la lane-b : 9 échecs sur 3199. Les mêmes 5 suites passent (44/44) sur le
contrat d'avant WP03 (dépôt principal). La CI serait rouge.

- `test/unit/contracts/contract-additions-9b.spec.ts` (11b et listes « exactement les ajouts » : opérations, chemins, schémas)
- `test/unit/contracts/contract-refund-removal.spec.ts` (« aucun ajout », et sa mutation)
- `test/unit/contracts/mission-e-contract.spec.ts` (bande d'avant la mission E)
- `test/unit/contracts/device-keys-503.spec.ts` (empreinte du contrat de main)
- `test/unit/contracts/receive-psp-webhook-12b1.spec.ts` (empreinte du contrat de main)

Correction attendue : une bande `withoutMissionRe` sur le modèle de `mission-al-strip.ts` (ajouts listés un à un, valeur
d'enum et description remises avec leur empreinte), appliquée en premier dans ces tests. Ne pas élargir les listes
attendues ni affaiblir les attentes. Retouche hors carte à justifier en une ligne.

## À corriger dans le même passage

- `packages/contracts/openapi.yaml`, réponses de `correctDeskTopup` : pas de `503`. Le jeton est toujours obligatoire et
  `verifyOnsiteApproval` (apps/api/src/approval/onsite/onsite-approval.ts) rend `503 SERVICE_UNAVAILABLE` si le serveur
  d'identité est indisponible. Déclarer `ServiceUnavailable` maintenant (un ajout plus tard touche une opération épinglée),
  puis recalculer l'empreinte, les types et le compte de `check.test.mjs`.
