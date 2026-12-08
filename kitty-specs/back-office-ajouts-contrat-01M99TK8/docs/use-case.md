# Cas d'usage : mission back-office-ajouts-contrat-01M99TK8

> État : **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptation et consolidation à venir, non mergée** (plan finalisé le 08/12/2026), mission 14h, autonomie accordée par le porteur. Deux décisions du porteur :
> superviseur en lecture seule sur les vendeurs bloqués (DM `01M99TMY0JPDWMWF10WSQF15CJ`) ; plateforme limitée à ses
> propres lignes d'audit (DM `01M99W4RCQD91JYKEYFFJ2E096`). Appels des stands, redevance et jours fermés : mission 14i.
> Diagrammes `/illustre` régénérés après la revue (08/12/2026) par [`diagrams/generate.py`](diagrams/generate.py) et relus en image (pastille « Implémenté », notes recalées). ADR-326 et 327 et OP-N286 à N289 arrivent par la consolidation (dans la lane i), cités sans être copiés.

## Cas d'usage propres à cette mission

![Cas d'usage des lectures et droits du back-office](diagrams/usecase-back-office-ajouts-contrat.png)

Sources : [`usecase-back-office-ajouts-contrat.excalidraw`](diagrams/usecase-back-office-ajouts-contrat.excalidraw), [`.svg`](diagrams/usecase-back-office-ajouts-contrat.svg).

| Cas d'usage | Acteurs | Règle | Opérations |
|---|---|---|---|
| Lire mes événements, ventes et relevés (MCH-01, MCH-02, MCH-07) | administrateur du commerçant | seulement les événements où le commerçant participe ; liste paginée par décalage derrière un curseur opaque (curseur forgé : 422) ; hors liste, réponse d'objet inexistant ; tableau de bord tiré de ses ventes, plafond affiché. Réalisé : nouvel écran BO-14 « Mes événements » (`/merchant`) ; MCH-01 et MCH-02 servis, MCH-07 partiel (page propre) | `listMerchantEvents` (nouvelle), `listEventSales`, `getPartyStatement` |
| Voir les terminaux de son événement (SUP-01, SUP-03, SUP-04) | superviseur | lecture seule, bornée aux rattachements EVENT ; superviseur de portée ORGANIZER : aucun terminal (plus strict que les ventes) ; écritures refusées ; terminal d'un autre événement : 404. Réalisé : SUP-03 servi par la route partagée `/devices` ; SUP-01 et SUP-04 partiels | `listDevices`, `getDevice` (`x-roles` élargis) |
| Voir les vendeurs bloqués (SUP-07) | superviseur, prestataire | lecture seule, sans bouton de déblocage ; heure du blocage lue dans la dernière ligne d'audit `VENDOR_LOCKED` (`object_type` « vendor »), « heure inconnue » si absente ; `merchant_name` rendu avec chaque vendeur. Réalisé : SUP-07 servi | `listEventBlockedVendors` (nouvelle) |
| Lire et exporter le journal d'audit (COM-06) | administrateur du prestataire, de la plateforme | prestataire : son périmètre ; plateforme : ses propres lignes seulement (`operator_id IS NULL`, ADR-327) ; filtres appliqués par l'API, gardés dans l'état local de l'écran (pas dans l'adresse) ; export CSV des lignes chargées, plafonné, 7 colonnes sans avant/après. Réalisé : COM-06 partiel | `listAuditEvents` (nouvelle) |
| Ouvrir Mon compte (COM-07) | toute personne connectée | nom, rôles, périmètres, un seul lien `<issuer>/account` vers la console du serveur d'identité (ancres Keycloak non vérifiées ; seul l'émetteur atteint le navigateur). Réalisé : COM-07 servi | `getStaffProfile` (existante) |
| Lire les réglages d'identité (PLT-09) | administrateur de la plateforme | liste fermée de champs, aucun secret (`approval_token_max_seconds`, `per_operator_sms_account` toujours `false`), lus de la configuration et de constantes ; `sms_providers` vide en production ; autres rôles refusés. Réalisé : PLT-09 partiel | `getPlatformIdentitySettings` (nouvelle) |

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (complément de détail, aucun
cas d'usage nouveau au niveau global).

## Nécessaire pour cette mission ? Oui : la mission ouvre aux commerçants, aux superviseurs et aux administrateurs des cas d'usage qui n'étaient pas servables.
## Complet ? Oui, recalé sur l'implémentation (08/12/2026, après la revue) : 6 cas d'usage livrés, écarts listés dans `architecture-notes.md` ; C1 (temps d'écran < 2 s) non mesuré, reste ouvert.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
