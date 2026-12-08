# Cas d'usage : mission back-office-ajouts-contrat-01M99TK8

> État : **plan finalisé (08/12/2026)**, mission 14h, autonomie accordée par le porteur. Deux décisions du porteur :
> superviseur en lecture seule sur les vendeurs bloqués (DM `01M99TMY0JPDWMWF10WSQF15CJ`) ; plateforme limitée à ses
> propres lignes d'audit (DM `01M99W4RCQD91JYKEYFFJ2E096`). Appels des stands, redevance et jours fermés : mission 14i.
> Diagramme `/illustre` généré le 08/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Cas d'usage propres à cette mission

![Cas d'usage des lectures et droits du back-office](diagrams/usecase-back-office-ajouts-contrat.png)

Sources : [`usecase-back-office-ajouts-contrat.excalidraw`](diagrams/usecase-back-office-ajouts-contrat.excalidraw), [`.svg`](diagrams/usecase-back-office-ajouts-contrat.svg).

| Cas d'usage | Acteurs | Règle | Opérations |
|---|---|---|---|
| Lire mes événements, ventes et relevés (MCH-01, MCH-02, MCH-07) | administrateur du commerçant | seulement les événements où le commerçant participe ; hors liste, réponse d'objet inexistant ; tableau de bord tiré de ses ventes, plafond affiché | `listMerchantEvents` (nouvelle), `listEventSales`, `getPartyStatement` |
| Voir les terminaux de son événement (SUP-01, SUP-03, SUP-04) | superviseur | lecture seule, bornée aux événements de ses rattachements ; terminal d'un autre événement : 404 | `listDevices`, `getDevice` (`x-roles` élargis) |
| Voir les vendeurs bloqués (SUP-07) | superviseur, prestataire | lecture seule, sans bouton de déblocage ; heure du blocage lue dans l'audit, « inconnue » si absente | `listEventBlockedVendors` (nouvelle) |
| Lire et exporter le journal d'audit (COM-06) | administrateur du prestataire, de la plateforme | prestataire : son périmètre ; plateforme : ses propres lignes seulement ; filtres appliqués par l'API ; export CSV des lignes chargées, plafonné | `listAuditEvents` (nouvelle) |
| Ouvrir Mon compte (COM-07) | toute personne connectée | nom, rôles, périmètres, liens vers la console de compte du serveur d'identité | `getStaffProfile` (existante) |
| Lire les réglages d'identité (PLT-09) | administrateur de la plateforme | liste fermée de champs, aucun secret ; autres rôles refusés | `getPlatformIdentitySettings` (nouvelle) |

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (complément de détail, aucun
cas d'usage nouveau au niveau global).

## Nécessaire pour cette mission ? Oui : la mission ouvre aux commerçants, aux superviseurs et aux administrateurs des cas d'usage qui n'étaient pas servables.
## Complet ? Oui pour le plan ; à recaler sur l'implémentation après la revue.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
