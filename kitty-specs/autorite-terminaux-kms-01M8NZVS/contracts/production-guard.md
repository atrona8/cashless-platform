# Contrat — garde de production, essais et bornes

## Services

`EXTERNAL_SERVICES` reçoit deux services de plus : `device-ca` et `device-token-signer`. `PRODUCTION_ENABLED_SERVICES`
reste **vide**.

| Configuration | Résultat |
|---|---|
| production + `DEVICE_KEYS=fake` | refus de la configuration (« fake refusé en production ») |
| production + faux construit malgré tout | `FakeInProductionError` (inchangé), `assertProcessIsSafe` |
| production + réel, service non listé | `UntriedInProductionError('device-ca' \| 'device-token-signer')` |
| production + réel, service listé | démarrage, puis vérification KMS (R-05) |

Les deux services se lèvent séparément, après un compte rendu `docs/essais/<service>.json` réussi et une PR relue par
une personne (méthode D6 de la 12b-1).

## Commandes d'essai

`npm run essai -w @cashless/api -- device-ca` et `-- device-token-signer`. Elles sont refusées si
`NODE_ENV=production`. Le compte rendu ne contient aucun secret ni jeton complet : seulement l'empreinte du certificat
d'essai, le `kid`, les durées et le résultat.

## Tests de borne (règle 3 de `CLAUDE.md`)

| Borne | Test | Échoue si |
|---|---|---|
| C-006 : seul `device-keys/` donne accès à KMS au public | `test/unit/architecture.spec.ts` (b), réécrit | le public atteint `kms/kms.module.ts` ou `kms/aws/` autrement que par `device-keys/`, ou un autre processus que public et key-admin importe `device-keys/` |
| C-006 : aucune référence de clé arbitraire | `test/unit/device-keys/device-signing-keys.spec.ts` | `sign` accepte une référence, ou appelle KMS avec une référence autre que celle de l'usage actif |
| C-006 : `SIGN_PORT` absent du public | `test/unit/device-keys/public-process-ports.spec.ts` | `SIGN_PORT` ou `KMS_PROVIDER` se résout dans le module du processus public |
| OP-N73 : faux refusés en production | `device-latency.spec.ts`, `production-guard.spec.ts` (inchangés) | un faux démarre en production |
| Réel non levé refusé | `production-guard.spec.ts` (deux cas de plus) | le réel démarre en production hors de la liste |
