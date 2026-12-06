# Data Model: Back-office, cycle de l'événement de l'organisateur

Aucune donnée persistée par le back-office. Entités vues à l'écran (types du contrat `@cashless/contracts`).

## Événement (`Event`, `EventCreate`, `EventUpdate`)

- Création : `organizer_id`, `name`, `currency`, `timezone`, `jurisdiction_id`, `funds_holder` obligatoires ; facultatifs
  `starts_at`, `ends_at`, `contract_id`, `funds_holder_party_id`, `identity_mode`, `activation_modes`,
  `lost_media_policy`, `cash_refund_single_max`, `reversal_window_minutes`.
- Mise à jour : seules les valeurs changées ; réponse `200` (appliquée) ou `202` (demande à deux en attente).
- Onglets : général (nom, dates, contrat, législation) ; identité et bracelets ; argent (détenteur des fonds, plafonds,
  délais) ; synchronisation et terminaux (délais, tentatives, rétention) ; app festivalier.

## Cycle de vie

```mermaid
stateDiagram-v2
  [*] --> DRAFT: createEvent
  DRAFT --> LIVE: transitionEventStatus (202, deux personnes)
  LIVE --> CLOSING: transitionEventStatus
  CLOSING --> RECONCILING: transitionEventStatus
  RECONCILING --> SETTLING: transitionEventStatus
  SETTLING --> CLOSED: étapes de clôture exécutées
```

Les 6 états sont ceux de `EventStatus` du contrat : `DRAFT`, `LIVE`, `CLOSING`, `RECONCILING`, `SETTLING`, `CLOSED`.
Le statut ne change que par `transitionEventStatus` (jamais par `updateEvent`). `DRAFT → LIVE` est une opération à deux
personnes (`202`) ; les autres passages sont immédiats (`200`). Passage non prévu : `409 EVENT_TRANSITION_INVALID` ;
condition non remplie : `409 CLOSING_CONDITION_NOT_MET` (condition nommée, `getEventStatusConditions`). Les **étapes de
clôture** (`ClosingStep`) ne s'exécutent qu'en `SETTLING` ; hors de cet état, la piste est affichée sans action et
l'exécution est refusée par l'API (`409`).

## Étape de clôture (`ClosingStep`)

Ordre et état rendus par `listEventClosingSteps` ; invariant d'interface : exécution proposée seulement après un
aperçu `200` de la même étape ; une étape faite n'a plus d'action.

## Politique hors ligne (`OfflinePolicyLevelUpdate`)

Niveau événement ou terminal ; un terminal hérite de l'événement tant qu'il n'a pas de surcharge.

## Libellé d'objet (interface seulement)

`{ type, id, name? }` ; affichage `name · id[0..8]`, sinon `id[0..8]` ; `title` = identifiant complet.
