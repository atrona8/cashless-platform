# Cas d'usage : mission back-office-ecrans-restants-01M9EW0F

> État : **plan finalisé le 10/12/2026, non implémentée** (mission 14m ; plan `10076679e`, artefacts et spec amendée `26fc3de97`). 8 Decision Moments au specify et 6 au plan. Aucun code n'existe encore : tout ce qui suit est **prévu**.

## Cas d'usage propres à cette mission

![Cas d'usage des écrans restants du back-office](diagrams/usecase-back-office-ecrans-restants.png)

Sources : [`usecase-back-office-ecrans-restants.excalidraw`](diagrams/usecase-back-office-ecrans-restants.excalidraw), [`.svg`](diagrams/usecase-back-office-ecrans-restants.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteurs | Règle prévue | Opérations (prévues) |
|---|---|---|---|
| Demander une annulation hors délai (US1, SUP-08) | vendeur d'un stand, sur son terminal | en ligne seulement, motif d'une liste fermée et note courte, une demande en attente par vente ; aucune demande hors ligne | `createSaleReversalRequest`, `listDeviceSaleReversalRequests` |
| Valider ou refuser la demande (US1, SUP-08) | superviseur de l'événement | file de son événement ; validation après réauthentification récente, par l'écriture d'annulation liée (inverse exacte, une par vente) ; refus avec motif ; **décision d'une seule personne : écart de sécurité accepté** | `listEventSaleReversalRequests`, `validateSaleReversalRequest`, `refuseSaleReversalRequest` |
| Débloquer un portefeuille de l'app (US2, OPE-14) | administrateur du prestataire | liste des portefeuilles bloqués par contestation (cause, date) ; demande puis approbation par deux `OPERATOR_ADMIN` distincts ; `ORGANIZER_ADMIN` perd le droit | `listBlockedAppWallets`, `requestWalletUnblock` (**droit modifié**, réauthentification ajoutée) |
| Recevoir rappels de clôture et escalades (US3, COM-08) | administrateurs de l'organisateur, puis du prestataire | 1 h après la fin prévue, puis toutes les 6 h, puis chaque jour ; escalade au prestataire après 3 rappels sans action ; cloche, e-mail, SMS | `listStaffNotifications`, `getStaffNotificationUnreadCount`, `markStaffNotificationRead` |
| Régler le compte SMS (US5, PLT-09) | administrateur de la plateforme | compte par prestataire, secret scellé jamais réaffiché, activation après un essai réussi | `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`, `testOperatorSmsAccount` |
| Lire l'audit d'un prestataire (US5, COM-06) | administrateur de la plateforme | motif obligatoire (en-tête), réauthentification récente ; chaque lecture inscrite dans le journal du prestataire (libellé « Plateforme ») | `listOperatorAuditEvents` |
| Voir contrôles en cours et redevance (US5, PLT-01) | administrateur de la plateforme | approbations en attente, anomalies ouvertes, événements en clôture, redevance par statut et devise ; plafond 200 prestataires | `getPlatformOverview` |
| Voir le solde du compte d'attente (US5, ORG-15) | administrateurs de l'organisateur et du prestataire | solde par événement sur l'écran des anomalies | `getEventSuspenseBalance` |
| Émettre le code d'activation du caissier (US6, ORG-12) | administrateur de l'organisateur | 8 chiffres, affichés une fois, 72 h, empreinte seule ; un nouveau code annule l'ancien ; **émission seule**, activation, PIN et session à la mission E | `resendCashierAccess` |
| Voir catalogue, administrateurs et versements (US4, MCH-06 à MCH-08) | administrateur du commerçant | catalogue modifiable seulement si délégué ; administrateurs en liste (nom, date) ; versements dont le commerce est bénéficiaire, sans IBAN ; autre commerçant 404 | `listMerchantAdmins`, `listMerchantPayouts` ; catalogue : opérations existantes |
| Restes de la revue de la 14k (US7) | personnes du back-office | test de dérive des règles recopiées, pagination complète, inventaire des champs étendu, piège de focus imposé | sans opération |

Soit 19 opérations ajoutées et 1 droit modifié. **Restent partiels** : OPE-12 (attend le grand livre de l'app, mission H) et ORG-12 (activation, PIN, envois, session du personnel : mission E).

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation », « Argent et clôture » et « Notifications » (complément de détail, aucun domaine nouveau au niveau global sauf les rappels de clôture).

## Nécessaire pour cette mission ? Oui (proposition de l'Agent) : la mission introduit des cas d'usage nouveaux pour cinq profils (stand, superviseur, prestataire, plateforme, commerçant) et ferme les derniers écrans manquants de la carte.
## Complet ? Oui pour le plan (proposition de l'Agent), à recaler après la revue : un diagramme `/illustre` généré et relu en image ; les restes de la 14k (US7) sont en tableau, sans acteur nouveau.
## Validé par : porteur, le 10/12/2026 (nécessaire : oui, sans 03 ni 08 ; complet : oui pour le plan)
