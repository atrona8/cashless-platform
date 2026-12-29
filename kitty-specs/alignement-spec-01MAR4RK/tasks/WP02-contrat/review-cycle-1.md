---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-26T16:09:16Z'
reviewer_agent: claude
wp_id: WP02
---

# Relecture WP02, cycle 1 : à corriger

## Bloquant

**1. Jest du back-office rouge (test nouveau en échec, non annoncé).**
`apps/back-office/src/generated/operation-roles.ts` n'a pas été régénéré après les changements de `x-roles` :
`apps/back-office/test/server/socle/operation-roles.test.ts:8` échoue (1 sur 3 831).
Correction : `npm run gen:roles -w @cashless/back-office`, puis traiter l'échec que la régénération fait apparaître (essayé puis
rétabli en relecture) : `test/ui/sms-account/sms-account.test.tsx:91` (« un autre rôle : rien à l'écran, aucun appel »), car
`src/features/sms-account/sms-account-section.tsx:35` ne filtre que sur `can('getOperatorSmsAccount')`, désormais vrai pour
`OPERATOR_ADMIN` que le serveur refuse jusqu'à WP13. Restreindre la section à la plateforme dans le composant ; ne pas changer
l'attente du test. Retouche hors carte à justifier en une ligne. Relancer tout le Jest du back-office.

## Mineur (à traiter dans le même passage)

**2. Note de lane inexacte** (« Rouges attendus : aucun »). La matrice x-roles, jouée par la CI
(`.github/workflows/ledger-tests.yml:445`, exclue sous `SKIP_LATENCY`), échoue 2 tests sur 6 :
5 opérations sans cas (`x-roles-matrix.spec.ts:204` ; levé par WP08, WP10, WP13, WP16) et 4 refus `403` d'`OPERATOR_ADMIN` sur le
compte SMS (`:325` ; levé par WP13). Les nommer dans la note, avec les retouches hors carte (`apps/api/test/**`).

**3. Valideur reconnecté absent du contrat.** La description de `requestAnomalyResolution` (`openapi.yaml`, vers la ligne 14455)
n'exige la reconnexion que de l'auteur ; SPEC §3.4 et ADR-433 l'exigent aussi du valideur. Ajouter la phrase (recalculer
l'empreinte du témoin), sinon WP08 risque de l'oublier.
