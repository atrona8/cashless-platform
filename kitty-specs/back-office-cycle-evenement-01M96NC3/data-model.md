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
  [*] --> Brouillon: createEvent
  Brouillon --> Ouvert: transitionEventStatus
  Ouvert --> EnClôture: transitionEventStatus
  EnClôture --> Clos: étapes de clôture exécutées
```

Les états exacts sont ceux de `EventStatus` du contrat ; une transition refusée renvoie `409` avec la condition non
remplie (`getEventStatusConditions`).

## Étape de clôture (`ClosingStep`)

Ordre et état rendus par `listEventClosingSteps` ; invariant d'interface : exécution proposée seulement après un
aperçu `200` de la même étape ; une étape faite n'a plus d'action.

## Politique hors ligne (`OfflinePolicyLevelUpdate`)

Niveau événement ou terminal ; un terminal hérite de l'événement tant qu'il n'a pas de surcharge.

## Libellé d'objet (interface seulement)

`{ type, id, name? }` ; affichage `name · id[0..8]`, sinon `id[0..8]` ; `title` = identifiant complet.
