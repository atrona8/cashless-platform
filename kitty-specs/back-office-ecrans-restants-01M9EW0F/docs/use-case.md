# Cas d'usage : mission back-office-ecrans-restants-01M9EW0F

> État : **acceptée le 10/12/2026 (`d52147088`), consolidée sur `feat/back-office-ecrans-restants` (squash `edfeeff8e`, retouches de WP17 reprises `d2a5fbd5e`), revue post-fusion faite (PASS WITH NOTES), non mergée dans `main`** (mission 14m ; plan `10076679e`, artefacts et spec amendée `26fc3de97` ; code réuni dans la lane `lane-planning`, tête `051b8a7fd`). 8 Decision Moments au specify et 6 au plan. Recalé sur le code réel : les cas d'usage ci-dessous sont **réalisés**, les écarts au plan sont en fin de fichier.

## Cas d'usage propres à cette mission

![Cas d'usage des écrans restants du back-office](diagrams/usecase-back-office-ecrans-restants.png)

Sources : [`usecase-back-office-ecrans-restants.excalidraw`](diagrams/usecase-back-office-ecrans-restants.excalidraw), [`.svg`](diagrams/usecase-back-office-ecrans-restants.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteurs | Règle réalisée | Opérations (au contrat) |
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
| Voir catalogue, administrateurs et versements (US4, MCH-06 à MCH-08) | administrateur du commerçant | catalogue modifiable seulement si délégué ; administrateurs en liste (nom, date) ; versements dont le commerce est bénéficiaire (montant, statut, date, événement), sans IBAN ni référence saisie à la main (`external_reference` retiré le 10/12/2026) ; autre commerçant 404 | `listMerchantAdmins`, `listMerchantPayouts` ; catalogue : opérations existantes |
| Restes de la revue de la 14k (US7) | personnes du back-office | test de dérive des règles recopiées, pagination complète, inventaire des champs étendu, piège de focus imposé | sans opération |

Soit 19 opérations ajoutées (262 à 281 au contrat) et 1 droit modifié, toutes vérifiées par le contrat, la matrice `x-roles` et un balayage d'isolement par opération. **Restent partiels** : OPE-12 (attend le grand livre de l'app, mission H) et ORG-12 (activation, PIN, envois, session du personnel : mission E). La carte des écrans compte 84 « servi », 7 « partiel » (dont COM-01 à COM-03, portés par Keycloak ou la coque) et 0 « manquant ».

## Écarts plan / implémentation (jalon post-review du 10/12/2026)
- Les 11 cas d'usage sont réalisés tels que prévus ; aucun cas d'usage n'a été retiré ni ajouté.
- **Escalade** : le plan disait « après 3 rappels sans action » ; la fonction `ops_issue_closing_reminders` (migration `0118`, corrigée par `0121`) escalade une seule fois par (événement, étape) au prestataire quand le 4e rappel serait dû, soit après trois rappels : même comportement, formulation à retenir « escalade au troisième rappel sans action ».
- **Code du caissier** : l'empreinte est liée à la personne (`HMAC(clé, <user_id>:<code>)`) ; un code ne sert qu'à la personne visée.
- **Compte SMS** : l'essai est limité à 5 par 10 minutes **en base** (déclencheur) et non seulement dans l'API ; l'activation exige un essai réussi sur la version courante du compte.
- **SC-001** : « 0 écran manquant » est tenu ; « seuls OPE-12 et ORG-12 restent partiels » était trop étroit : 7 écrans sont « partiel » sur la carte, sans qu'un seul écran prévu par la mission soit retiré.
- Écran des notifications : lien des messages vers cet écran (pas vers la clôture), langue `fr` seule (OP-N315).
- Preuves : `docs/passation-bo14m/recette-14m.md` (lane) ; axe : 0 violation critique ou sérieuse sur SUP-08, OPE-14, OPE-13, ORG-09, ORG-15, ORG-11, COM-08, PLT-01, PLT-09, COM-06 ; latence p95 de 376 à 456 ms (NFR-005 : sous 1 s). Les parcours interactifs chronométrés (SC-002 à l'écran, création de compte) n'ont pas été rejoués ; leur preuve est celle des tests d'API.

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation », « Argent et clôture » et « Notifications » (complément de détail, aucun domaine nouveau au niveau global sauf les rappels de clôture).

## Nécessaire pour cette mission ? Oui (jugement motivé de l'Agent, non soumis au porteur) : la mission introduit des cas d'usage nouveaux pour cinq profils (stand, superviseur, prestataire, plateforme, commerçant) et ferme les derniers écrans manquants de la carte ; le diagramme reste la seule vue d'ensemble qui rattache chaque écran (SUP-08, OPE-14, COM-08…) à son acteur.
## Complet ? Oui (jugement motivé de l'Agent) : recalé sur l'implémentation ; le diagramme `/illustre` du plan reste exact (aucun cas d'usage ajouté ou retiré ; les restes de la 14k, US7, sont en tableau, sans acteur nouveau). Manque assumé : pas de capture d'écran des parcours interactifs.
## Validé par : plan, porteur le 10/12/2026 ; post-review, Agent documentaliste le 10/12/2026 (jugement motivé, confirmation du porteur non demandée)
