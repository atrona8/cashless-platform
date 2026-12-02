---
affected_files: []
cycle_number: 1
mission_slug: passerelle-v2-01M8S54V
reproduction_command:
reviewed_at: '2026-12-02T09:34:13Z'
reviewer_agent: claude
wp_id: WP04
---

**Issue 1 (bloquant) : câblage du temps 2 de la passerelle plus prouvé par aucun test.**
Avant WP04, des démarrages réels en production prouvaient que `assertRuntimeSafe`
(`apps/gateway/src/processes/bootstrap.ts`) (a) passe `deltaPurgeProvided` venant de
`DrainService.hasDeltaPurge` et (b) appelle `evaluateServerRules(readServerSettings(...))`. Ces
démarrages sont devenus inatteignables (GATEWAY_V2 refuse avant) et ont été remplacés par des appels
directs à `evaluateProviderRules` / `evaluateServerRules`, qui prouvent la règle mais pas son câblage.
Mutations du relecteur, toutes deux restées VERTES (230 tests, `test/startup` + `test/replication`) :
- `deltaPurgeProvided: app.get(DrainService, ...).hasDeltaPurge` remplacé par `true` ;
- ligne `assertNoViolation(evaluateServerRules(config, await readServerSettings(...)))` supprimée.
Correction : appeler `assertRuntimeSafe(config, app)` avec une configuration de production, sans passer
par `startGateway` (donc sans la règle GATEWAY_V2 du temps 1), comme `test/replication/
production-guard.spec.ts` et `dev-key-file.spec.ts` l. ~247 le font déjà : (1) un contexte dont
`DrainService.hasDeltaPurge` est faux, qui doit lever `StartupRefusedError` nommant `DELTA_PURGE` ;
(2) un `databaseUrl` vers une base à `synchronous_commit=off` (ou rôle superutilisateur jetable), qui
doit lever en nommant le réglage. Rejouer les deux mutations ci-dessus : elles doivent devenir rouges.

**Issue 2 (à traiter avec 1) : mock de la garde V2 sans preuve de non-moquabilité.**
`edge-process-start.spec.ts` et `production-refusals.spec.ts` neutralisent
`assertEdgeProcessAllowed` par `jest.mock` + `mockImplementationOnce`. Acceptable (la cause visée reste
prouvée, vérifié : mutation « appel retiré de `serve` » rouge sur 2 cas), mais le prompt exige un test
qui prouve que le refus V2 réel ne se moque pas depuis `src/`. Ajouter un test qui échoue si `src/`
contient un contournement : par exemple recherche dans `apps/api/src/**` et `apps/gateway/src/**` de
`jest`, `mockImplementation` et de toute lecture d'environnement (`process.env`) dans
`gateway-v2-startup.ts` et dans la règle `GATEWAY_V2`. Durcir aussi le `Once` : une
`mockImplementationOnce` non consommée fuit sur le test suivant ; ajouter dans l'`afterEach`
`(gatewayV2.assertEdgeProcessAllowed as jest.Mock).mockReset()` suivi du rétablissement de
l'implémentation réelle (ou `mockImplementation(actual…)`), et vérifier qu'elle est consommée
(`toHaveBeenCalledTimes`).
