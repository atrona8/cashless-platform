# Rapport de revue : `rattrapage-spec20-01MACG2E`

**Mission** : RS, rattrapage de la SPEC 2.0 (n° 29), 21 lots approuvés
**Date** : 2026-12-22
**Base** : `bec379a44` ; **squash** `c1b6b9efd` ; **dans `main`** : PR #83, `0ee742ed0`
**Relecteur** : agent distinct des implémenteurs. Ce n'est pas la relecture par une personne, qui reste à faire (voir plus bas).
**Verdict** : **PASS WITH NOTES**, après correction d'un défaut bloquant.

## Déroulé

La revue a porté sur la mission consolidée (`cee619ccd`), avant la fusion. Premier verdict : **FAIL**, un défaut bloquant.

- **B1, corrigé** : un achat « Autre » jamais reçu et non déclaré à la fermeture chargeait déjà le payeur ; la perte
  confirmée du même achat le chargeait une seconde fois. Corrigé par `5ce3668b7` et `ab089a646` (migration `0145`,
  ADR-426), relus et approuvés par un agent distinct ; mutations vérifiées en base.

Les commits suivants, jusqu'à la tête fusionnée `c0f357e8d`, ne touchent que des tests ; ils n'ont pas eu de relecture.

## Vérifications

- CI de la PR #83 sur `c0f357e8d` : verte, mesures de temps comprises (NFR hors ligne et instantanés inclus).
- Test `close-concurrency` aligné sur ADR-421 : une recharge passée avant la fermeture rend le comptage périmé (`409`).

## Écarts de sécurité ouverts (acceptés et consignés)

| Point | Sujet |
|---|---|
| OP-N324 | Clé des photos de reçus dans la configuration du processus public |
| OP-N325 | Photo d'un achat jamais rapproché gardée sans durée maximale |
| OP-N378 | Versement validé par une seule personne de la plateforme |
| OP-N382 | Le seuil d'essais peut révéler qu'un code d'enrôlement est ouvert |
| OP-N385 | Comptage au back-office sans les preuves du terminal, terminal révoqué seulement |

Aucun affaiblissement de sécurité non consigné n'a été trouvé.

## Autres points ouverts

- **OP-N386, tranché le 23/12/2026** : une perte confirmée avant le rapprochement des autres achats d'une caisse en manque
  peut encore charger le payeur en trop.
  Le porteur exige ce rapprochement d'abord (ADR-427, à coder par la mission PE).
- OP-N379 (contre-passation partielle d'un achat « Autre »), OP-N381 (droit changé après préparation d'un versement),
  OP-N384 (annulation d'une perte).

## Complément du 23/12/2026 : alignements non codés

Cette revue ne l'avait pas signalé : la partie A de RS s'est arrêtée à l'inventaire (WP01) et au découpage (WP21). Les corrections
validées par le porteur le 21/12/2026 (`alignment-plan.md`, lots `L0` à `L20`) n'ont pas été lancées, ni inscrites dans
`PROMPTS-A-ENVOYER.md` et `PRD.md`. Absence confirmée dans le code pour AL-002, 008, 009, 014, 047, 058, 062 et 064 (contrat) ; AL-011
est fait pour la recharge et la caution au guichet ; les autres lignes ne sont pas revérifiées. Elles sont portées par la mission AL.

## Notes non bloquantes

1. Les plafonds du prestataire sur les seuils « Autre » ne sont contrôlés que par l'API (`desk-topup.service.ts`).
2. `ops_prepare_due_payouts` prépare tous les versements dans une seule transaction : un grand livre en échec bloque les autres.
3. Une déclaration positive pour un moyen sans achat répond `422` : elle révèle quels moyens ont servi.
4. Aucune mesure de temps d'un achat avec photo (NFR-002).
5. Notes aux équipes des applications (FR-116) écrites, non envoyées : accord du porteur attendu.
6. `negative_invariants` vide dans la matrice d'acceptation.
7. `check-baseline-decision.mjs` (antérieur à la mission) : après une fusion en un seul commit sans mention de décision,
   il accepte une ancienne ligne « Décision du porteur » de `DECISIONS_ADR.md`.
8. Les semis de démonstration corrigés n'ont pas de test automatique.

## À faire relire par une personne

Migrations `0136` à `0145`, `post-roles.sql`, `receipt-vault.ts`, `s3-photo-store.ts`, `cash-sessions.service.ts`,
`terminal-or-person.guard.ts`, `other-payment-loss-action.ts`, `payouts.service.ts`, `payout-batches.controller.ts`,
`identity-tenant-context.ts`, `staff-token.guard.ts` et `counter-common.ts` (passerelle), `operations.ts` (back-office),
`contract-baseline.json`.
