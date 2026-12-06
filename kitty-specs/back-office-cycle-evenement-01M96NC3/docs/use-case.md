# Cas d'usage : mission back-office-cycle-evenement-01M96NC3

> État : **planifiée (plan finalisé le 06/12/2026, plan `5284e750`, artefacts `824fad71`), prévu, non implémenté** (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan).
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (un débordement de texte corrigé : deux libellés de cas d'usage raccourcis).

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

Hors périmètre : opérations absentes du contrat (audit, Mon compte, redevance, jours ouvrés, identité et SMS, indicateurs, grand livre de l'application), élargissement des droits, écrans de la mission 14f, position de trésorerie.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (cycle de vie d'un événement : création, réglages, politique hors ligne, clôture) ; le libellé d'objet touche aussi tous les écrans des domaines déjà couverts par le back-office. Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : six cas d'usage de pilotage de l'événement nouveaux au back-office, dont l'irréversible clôture, et un libellé transversal ; proposition de l'Agent le 06/12/2026.
## Complet ? Oui pour le plan (rien n'est codé ; à recaler après la revue sur les écrans réellement livrés) ; proposition de l'Agent le 06/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
