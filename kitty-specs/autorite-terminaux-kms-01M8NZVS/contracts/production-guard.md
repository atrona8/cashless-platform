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
`NODE_ENV=production`. Le compte rendu ne contient aucun secret ni jeton complet : seulement les 16 premiers caractères
de l'empreinte du certificat d'essai et du `kid` (jamais entiers : `SECRET_LOOKING` de `trial/report.ts`), les durées et
le résultat.

## Tests de borne (règle 3 de `CLAUDE.md`)

| Borne | Test | Échoue si |
|---|---|---|
| C-006 : seul `device-keys/` donne accès à KMS au public | `test/unit/architecture.spec.ts` (b), réécrit | un fichier atteint par le public, autre que `device-keys/device-keys.module.ts`, importe `kms/kms.module.ts` ; ou `kms/aws/` est importé par un autre fichier que `kms/kms.module.ts` ; ou un autre processus que public et key-admin atteint `device-keys/` (importeurs directs, `interfaces.md` §8) |
| C-006 : aucune référence de clé arbitraire | `test/unit/device-keys/device-signing-keys.spec.ts` | `sign` accepte une référence, ou appelle KMS avec une référence autre que celle de l'usage actif |
| C-006 : `SIGN_PORT` absent du public | `test/unit/device-keys/public-process-ports.spec.ts` | `SIGN_PORT` ou `KMS_PROVIDER` se résout dans le module du processus public |
| OP-N73 : faux refusés en production | `device-latency.spec.ts`, `production-guard.spec.ts` (inchangés) | un faux démarre en production |
| Réel non levé refusé | `production-guard.spec.ts` (deux cas de plus) | le réel démarre en production hors de la liste |
