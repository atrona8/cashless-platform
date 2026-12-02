# Note aux équipes clientes : passerelle locale reportée en V2 (mission A)

Version du 2 décembre 2026. Ce document dit ce qui change pour les équipes clientes dans le contrat
(`packages/contracts/openapi.yaml`, qui fait foi). Décisions : ADR-304 (SPEC 2.0), ADR-307, ADR-308 ; points
ouverts : OP-N218 à OP-N221 (`docs/POINTS_OUVERTS.md` § 18). **À envoyer avant la fusion de la mission** (C-003).
Aucun retrait : tous les chemins, opérations, champs et valeurs d'énumération d'avant restent au contrat.

## 1. Ce qui change dans le contrat

- **Cinq opérations marquées V2** (`x-release: V2`, une phrase de tête ajoutée à leur description : « Réservée à la V2
  (SPEC 2.0, ADR-304) : le processus `edge` ne démarre pas en V1. ») : `getCurrentEdgeHandover`, `ackEdgeHandover`,
  `releaseEdgeHandover`, `getEdgeReplicationFeed`, `submitEdgeSyncBatch` (les routes `/edge/*`). Elles ne sont pas
  retirées et **ne sont pas à implémenter en V1** : aucune passerelle n'existe en V1, ces routes n'ont aucun appelant.
- **Nouveau code d'erreur `GATEWAY_V2_ONLY` (`422`).** `requestDebitAuthorityChange`
  (`POST /ledgers/{ledger_id}/debit-authority`) répond `422 GATEWAY_V2_ONLY` quand la cible est `EDGE` : la bascule de
  l'autorité de débit vers une passerelle est refusée, **sans demande d'approbation et sans aucune écriture**. La
  réponse `422` est documentée sur l'opération, avec un exemple ; la valeur est ajoutée à l'énumération `ProblemCode`
  (et aux types générés, `packages/contracts/generated/`, dont le client Dart). L'autorité de débit répond toujours
  `CENTRAL`. La **reprise forcée vers le central** (`target = CENTRAL`, `force = true`) et la lecture de l'autorité ne
  changent pas.
- **`cash_topup_offline` obsolète et toujours faux** (`OfflinePolicy` et `OfflinePolicyLevel`). Le champ est **gardé**
  (il reste obligatoire dans les réponses où il l'était), marqué `deprecated`, avec la description « Toujours faux.
  Recharge en espèces hors ligne retirée (SPEC 2.0, ADR-307). » Continuer de le lire et de l'envoyer ; le serveur refuse
  la valeur vraie (la recharge en espèces hors ligne est déjà refusée depuis la mission 7 : un `TOPUP_CASH` dans un lot
  est rejeté `OFFLINE_NOT_ALLOWED`, sans écriture, les autres opérations du lot étant traitées). **Ne rien afficher ni
  proposer** pour une recharge en espèces hors ligne.
- **Rien d'autre ne change** : mêmes chemins, mêmes corps, mêmes `x-roles`, mêmes autres codes d'erreur.

## 2. Par équipe

- **App terminal (déléguée)** : régénérer le client (le client Dart est régénéré avec `GATEWAY_V2_ONLY`). Le terminal
  ne parle jamais à une passerelle en V1 : ne pas appeler les routes `/edge/*`. Hors ligne, le terminal ne vend et
  n'annule que ; pas de recharge en espèces hors ligne.
- **Back-office et app festivalier** : traiter `422 GATEWAY_V2_ONLY` comme un refus définitif de la bascule vers `EDGE`
  (ne pas réessayer) ; ne pas proposer la bascule vers une passerelle dans l'interface en V1.
- **Équipes d'exploitation et de CI** : le job `gateway-e2e` est **retiré** de `.github/workflows/ledger-tests.yml` ; ses
  tests restent dans le dépôt et se lancent à la main (`kitty-specs/passerelle-v2-01M8S54V/quickstart.md`). Le **scan
  Trivy de l'image de la passerelle est retiré de la CI avec lui** (image non livrée en V1, décision du porteur du
  02/12/2026, OP-N220) : à rétablir avant toute livraison de la passerelle. Le processus `edge` de l'API et la passerelle
  **refusent de démarrer en production** (aucun réglage ne lève ce refus).

## 3. Ce qui reste à décider (porteur)

- **OP-N221** : `cashless_app` a le droit `INSERT` sur `ledger` (droit du kit). La mission ferme le seul risque de
  l'autorité de débit (déclencheur sur l'insertion), mais le droit reste : retrait à étudier hors mission. Bloque la
  production : à décider par le porteur.
- **À faire relire par une personne** (règle 4 de `CLAUDE.md`) : `packages/ledger-sql/migrations/0103_gateway_v2_guard.sql`,
  `packages/ledger-sql/post-roles.sql` (§ 17), `tools/contract-stability/contract-baseline.json`.
