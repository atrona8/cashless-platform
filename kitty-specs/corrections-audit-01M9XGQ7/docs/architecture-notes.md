# Notes d'architecture — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **plan finalisé, non implémenté** (15/12/2026).

## Composant(s) introduit(s) ou modifié(s) par cette mission

- **Back-office (Next.js)** : environ 25 écrans complétés ou créés (PLT-12, OPE-19 et ORG-13b nouveaux) ; menu en
  7 thèmes ; coque (connexion perdue, session expirée) ; écrans en double fondus (BO-01, BO-06 à 08, BO-16).
- **API (NestJS)** : `x-roles` de `listVendors` et `getVendor` ; miroir du royaume des terminaux (recherche par
  identifiant) ; réactivation dans le royaume `cashless` avec la marque « à synchroniser » ; idempotence entre l'API et
  le processus `vendor-pin`.
- **Base (PostgreSQL)** : migrations `0132` et `0133`, reprises de la PR #68 et renumérotées ; migration `0134` :
  `user_reactivate` resserré et marque `kc_sync_pending`.
- **Keycloak `cashless-terminal`** : liste fermée du compte de service, `bruteForceStatus` remplacé par une recherche.
- **Outillage** : `tools/audit-ui/run-scenarios.sh` (pile locale, Playwright, axe-core).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| PR #68 reprise avant les lots, hors lane (DM-01M9XJWA2S38V5PNA840X7F95V) | 287 fichiers dans une lane rendent la consolidation fragile | Lot WP01 dans une lane |
| Scénarios et accessibilité en local, rapport commité (DM-01M9XJWHGRDQXH1Z08E03Y2MN1) | Dépôt privé, minutes de CI limitées | Job de CI GitHub |
| Recherche par identifiant à la place de `bruteForceStatus` (ADR-378, OP-N349) | Rattraper un miroir orphelin sans agrandir la liste fermée | Suppression du compte créé ; consigner seulement |
| Lecture des vendeurs par l'organisateur (ADR-377, OP-N348) | L'organisateur écrit les vendeurs sans pouvoir les relire | Consigner l'écart ; retirer l'écriture |
| Marque « à synchroniser » et travailleur existant (R-04) | Rétablir l'accès après une panne de Keycloak ; la sécurité reste en base | Rattrapage manuel |
| Idempotence sans secret dans `vendor-pin` (R-05) | Une coupure après validation ne doit pas désorienter le vendeur | Délai allongé |

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et « Détail par mission ».

## Nécessaire pour cette mission ? Oui : un changement de contrat, une migration, la liste fermée Keycloak et un outil de vérification.
## Complet ? Oui pour le plan.
## Validé par : le porteur le 15/12/2026 (proposition de l'Agent confirmée)
