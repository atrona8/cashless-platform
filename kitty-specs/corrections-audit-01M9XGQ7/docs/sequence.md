# Séquences — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **plan finalisé, non implémenté** (15/12/2026). Deux diagrammes `/illustre`, police sans-serif, relus en image.

## Flux internes propres à cette mission

### Rattrapage des comptes du personnel (FR-023, FR-024)

![Rattrapage des comptes du personnel](diagrams/sequence-rattrapage-comptes.png)

### Changement de PIN coupé à 2 s (FR-025)

![Changement de PIN idempotent](diagrams/sequence-pin-idempotent.png)

Les écrans du back-office suivent tous le même flux, déjà décrit : navigateur, BFF, API. Il n'est pas redessiné.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Session du caissier au guichet » et « Jeton d'approbation » (mission E),
dont AU corrige les cas d'échec.

## Nécessaire pour cette mission ? Oui : deux interactions inter-composants modifiées (Keycloak, processus des PIN).
## Complet ? Oui pour le plan.
## Validé par : le porteur le 15/12/2026 (proposition de l'Agent confirmée)
