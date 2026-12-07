# Cas d'usage : mission back-office-cycle-evenement-01M96NC3

> État : **implémentée, revue terminée (WP01 à WP09 approuvés le 07/12/2026), acceptation et consolidation à venir (non mergée)** ; code dans la lane i (fusion des lanes c à h), pas encore sur `feat` (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan).
> Diagramme `/illustre` généré le 06/12/2026, regénéré le 07/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) (pastille et note recalées sur l'état implémenté) et relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage du cycle de l'événement de l'organisateur](diagrams/usecase-back-office-cycle-evenement.png)

Sources : [`usecase-back-office-cycle-evenement.excalidraw`](diagrams/usecase-back-office-cycle-evenement.excalidraw), [`usecase-back-office-cycle-evenement.svg`](diagrams/usecase-back-office-cycle-evenement.svg).

| Cas d'usage | Acteurs | Règle | Opérations (toutes au contrat, aucune route nouvelle de l'API) |
|---|---|---|---|
| Créer un événement (US1) | administrateur de l'organisateur | assistant en étapes (champs obligatoires puis facultatifs) ; refus de l'API sous le champ, saisies conservées ; clé d'idempotence stable ; fiche ouverte à la création ; action absente sans le droit | `createEvent` |
| Suivre la vue d'ensemble (US2) | administrateur de l'organisateur | état, conditions de clôture, soldes restants, risque hors ligne, anomalies ouvertes, terminaux **tels que l'API les rend, aucun total recalculé** (DM-01M96NDR5FTYP23ZBK87A73DNV) ; une erreur par carte | `getEventStatusConditions`, `getEventOfflineRisk`, lectures déjà relayées (ventes, anomalies, terminaux, soldes restants) |
| Régler l'événement (US3) | administrateur de l'organisateur | onglets (général, identité et bracelets, argent, synchronisation et terminaux, app festivalier) ; seules les valeurs changées sont envoyées ; `200` valeurs relues, `202` « en attente d'une seconde personne » avec lien vers la demande, `409` recharger | `updateEvent`, `getResolvedEventConfig` (déjà relayée) |
| Fixer la politique hors ligne (US4) | administrateur de l'organisateur | niveau événement et niveau terminal, héritage affiché ; `422` sous le champ | `getEventOfflinePolicy`, `setEventOfflinePolicy`, `getDeviceOfflinePolicy`, `setDeviceOfflinePolicy` |
| Clore l'événement (US5) | administrateur de l'organisateur | piste des étapes ; **aperçu obligatoire avant l'exécution**, puis confirmation explicite avec réauthentification récente (DM-01M96NDZHRDEHS153V58JFARH0) ; `409` nomme la condition manquante ; transition d'état, `202` affiché en attente | `listEventClosingSteps`, `previewEventClosingStep`, `executeEventClosingStep`, `transitionEventStatus` |
| Lire les noms avant les identifiants (US6) | tous les rôles du back-office | « Nom · 8 caractères de l'identifiant », identifiant complet au survol et copiable (DM-01M96ND9G5CGMK6XZ28AV1RT6D) ; nom lu seulement par une opération que le rôle peut déjà appeler, sinon identifiant seul ; personnes : nom d'affichage si le rôle peut lister le personnel (DM du plan 01M96P50HQR9Q4T99ACWB6HZTA) | `getMerchant`, `listUsers`, lectures de nom déjà relayées |
| Décider la demande dans les approbations | seconde personne (rôle de l'action) | écran des approbations de la mission 14b, sans écran nouveau | `approveApprovalRequest`, `rejectApprovalRequest` (inchangées) |

Écrans visés (maquettes PC v2) : ORG-01, ORG-02, ORG-03, ORG-04, ORG-05, ORG-17, ORG-20. Écrans d'événement réservés à l'administrateur de l'organisateur, même si le contrat permet aussi certaines opérations au prestataire (DM-01M96NDGTSN0PRMJ2F1W9R67RN).

## Réalisé, recalé sur le code de la lane i (07/12/2026)

Livré : 4 pages nouvelles (`events/new`, `events/[eventId]/settings`, `/offline`, `/closing`), la vue d'ensemble dans la fiche `events/[eventId]` existante, le libellé `ObjectLabel` ; ORG-02 à ORG-05 et ORG-17 `servi` dans la carte des écrans, **ORG-20 est un onglet de la page des réglages** (aucune route propre). Écarts avec le plan, par cas d'usage :

- **Réservation à l'organisateur (US1 à US5)** : elle ne vaut que pour les pages et actions **nouvelles** (`events/new`, réglages, hors ligne, clôture, bouton « Nouvel événement »), par `RequireOperation` et `OrganizerOnly`, plus un masquage par `useIsOrganizer()` dans la fiche. La liste `events` et la fiche existantes restent ouvertes aux rôles qui les ont (prestataire, plateforme, support, organisateur) ; chaque carte nouvelle de la fiche passe par `can(operation)`. Le plan disait « écrans réservés à l'administrateur » sans cette nuance.
- **Régler l'événement (US3)** : `updateEvent` est **réparti par rôle** : un envoi par rôle, avec les seules clés de ce rôle, `status` jamais envoyée. L'onglet « synchronisation et terminaux » est en lecture seule pour l'organisateur (clés du prestataire) ; l'onglet « app festivalier » regroupe ses clés modifiables, le reste de la configuration résolue en lecture seule.
- **Clé d'idempotence (US1, US3, US4, US5)** : au plan, « clé stable » ; à l'implémentation, **clé neuve après un refus 4xx définitif** (remontage du composant porteur de `useWrite`), jamais après `REAUTH_REQUIRED`, une 5xx ni une erreur réseau, parce que l'API rejoue le refus sous la même clé et répond `409`. Le défaut reste dans les formulaires de la 14b et antérieurs (OP-N267, citée de la lane i).
- **Clore l'événement (US5)** : aperçu obligatoire avant toute exécution, aperçu remis à zéro après exécution, **double envoi bloqué** (course aperçu / envoi corrigée à la relecture), étapes exécutables seulement en `SETTLING` ; le `202` de `executeEventClosingStep` est défensif (le contrat ne le déclare pas, ni de `422`). L'attente d'approbation n'est gardée qu'en mémoire de l'écran (OP-N270).
- **Politique hors ligne (US4)** : l'état « hérite / surcharge » est déduit de la réponse (`OfflinePolicyLevelView` n'a pas d'indicateur) ; la garde `event_id` du sélecteur de terminal n'est qu'un affichage (OP-N268).
- **Création et vue d'ensemble (US1, US2)** : ORG-02 en 2 étapes et ORG-03 sans graphique des ventes ni carte « À traiter », plus simples que les maquettes (OP-N269).
- **Lire les noms (US6)** : `ObjectLabel` repris dans **27 fichiers** de `apps/back-office/src` (composant compris ; le plan annonçait environ 43 fichiers d'écran). **Restes de FR-013** : identifiants d'utilisateur encore abrégés dans des textes interpolés (`who()` du talon d'approbation, `classified_by`, `actor_id`, `approved_by` de l'historique média) et `provided_by` des terminaux (OP-N266). Les personnes viennent de `listUsers`, limitée à 5 pages de 100.
- **Captures non produites** : le parcours `captures.spec.ts` (compte `orga.demo`) est écrit mais n'a pas été lancé ; `captures-14e/index.md` l'indique (OP-N263).

Consignation, dans la lane i et **non encore sur `feat`** (elle arrive par la consolidation) : ADR-320 dans `docs/DECISIONS_ADR.md`, OP-N263 à OP-N270 dans `docs/POINTS_OUVERTS.md`. Aucun écart qui affaiblit la sécurité.

Hors périmètre : opérations absentes du contrat (audit, Mon compte, redevance, jours ouvrés, identité et SMS, indicateurs, grand livre de l'application), élargissement des droits, écrans de la mission 14f, position de trésorerie.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (cycle de vie d'un événement : création, réglages, politique hors ligne, clôture) ; le libellé d'objet touche aussi tous les écrans des domaines déjà couverts par le back-office. Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : six cas d'usage de pilotage de l'événement nouveaux au back-office, dont l'irréversible clôture, et un libellé transversal, tous livrés ; confirmé à la revue (07/12/2026) ; proposition de l'Agent, à confirmer par le porteur.
## Complet ? Oui, recalé sur le code de la lane i (07/12/2026), avec réserves : restes de FR-013 (OP-N266), captures non produites (OP-N263), clé d'idempotence encore défaillante dans la 14b (OP-N267) ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
