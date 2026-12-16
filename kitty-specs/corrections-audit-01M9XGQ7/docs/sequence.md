# Séquences — mission corrections-audit-01M9XGQ7 (mission AU)

> État : **implémenté, revu (19 lots approuvés le 16/12/2026), non fusionné** (code dans les lanes `a` à `r`, mission ni acceptée ni consolidée). Deux diagrammes `/illustre` regénérés le 16/12/2026 (bandeau « Implémenté, revu, non fusionné »), police sans-serif, relus en image.

## Flux internes propres à cette mission

### Rattrapage des comptes du personnel (FR-023, FR-024)

![Rattrapage des comptes du personnel](diagrams/sequence-rattrapage-comptes.png)

Écart avec le plan : la marque « à synchroniser » est posée dans la transaction de la réactivation, **avant** l'appel à
Keycloak ; le travailleur rejoue `setEnabled(true)` puis efface la marque, ce qui écrit `USER_KC_SYNC_RECOVERED`
(ADR-379) ; la création du compte miroir et le 409 passent par le même travailleur. Le diagramme est redessiné dans ce sens.

### Changement de PIN coupé à 2 s (FR-025)

![Changement de PIN idempotent](diagrams/sequence-pin-idempotent.png)

Les écrans du back-office suivent tous le même flux, déjà décrit : navigateur, BFF, API. Il n'est pas redessiné.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Session du caissier au guichet » et « Jeton d'approbation » (mission E),
dont AU corrige les cas d'échec.

## Nécessaire pour cette mission ? Oui : deux interactions inter-composants modifiées (Keycloak, processus des PIN).
## Complet ? Oui, recalé sur le code livré (16/12/2026) ; proposition de l'Agent, en attente du porteur.
## Validé par : plan confirmé par le porteur le 15/12/2026 ; recalage post-revue proposé par l'Agent le 16/12/2026, en attente du porteur
