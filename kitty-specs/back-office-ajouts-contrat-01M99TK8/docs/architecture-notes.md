# Notes d'architecture : mission back-office-ajouts-contrat-01M99TK8

> État : **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptation et consolidation à venir, non mergée**. ADR-326 et 327 et OP-N286 à N289 arrivent par la consolidation (lane i), cités sans être copiés.

- **Aucun conteneur ni migration** : les quatre lectures nouvelles sont servies par l'API existante avec les rôles de base
  existants (research R2 à R4) ; aucun droit de la base modifié, aucune table ni vue ajoutée.
- **Contrat** : 4 opérations ajoutées (`listMerchantEvents`, `listEventBlockedVendors`, `listAuditEvents`,
  `getPlatformIdentitySettings`), inscrites dans `admitted_additions` avec la décision du porteur du 08/12/2026 ; relais du
  back-office de 119 à 123 opérations (liste fermée).
- **Un seul élargissement de droit** : `SUPERVISOR` gagne `listDevices` et `getDevice`, en lecture, borné aux événements de
  son rattachement `EVENT` (`deviceScope`). Les écritures sur terminal gardent leurs rôles. ADR, point ouvert et test qui
  échoue si un autre `x-roles` s'élargit : réalisés (ADR-326, liste `MISSION_14H_OPERATIONS` à six opérations à côté de celle de la 11b, cas d'isolement ajouté pour `getPlatformIdentitySettings`).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Lecture dédiée des événements du commerçant | le porteur refuse d'ouvrir la liste générale des événements | `listEvents` filtré (refusé) |
| Superviseur en lecture seule sur les vendeurs bloqués | pas d'élargissement de droit d'écriture ; déblocage au commerçant ou au prestataire | bouton de déblocage pour le superviseur (écarté, DM specify) |
| Heure du blocage lue dans `audit_log` (`VENDOR_LOCKED`) | `vendor.locked_at` est retiré au rôle applicatif (0031) ; aucun droit élargi | relire `locked_at` (droit à élargir, refusé) |
| Plateforme limitée à ses lignes d'audit | politique `platform_read` existante (`operator_id IS NULL`), aucun droit de base élargi | lecture de tout `audit_log` (refusée, lecture croisée : mission P) |
| Réglages d'identité en liste fermée sans secret | aucune donnée stockée nouvelle, test « aucun secret » | exposer la configuration brute (refusé) |

## Réalisé : écarts entre le plan et l'implémentation (revue du 08/12/2026)

| # | Plan | Implémenté | Effet |
|---|---|---|---|
| 1 | Formes de réponse de `data-model.md` | `BlockedVendor.merchant_name` ajouté ; `approval_token_ttl_seconds` devenu `approval_token_max_seconds` ; `per_operator_sms_account` ajouté (toujours `false`) | contrat plus précis, rétrocompatible |
| 2 | Modules hôtes : `merchants/`, modules d'audit et de plateforme | `events/merchant-events/` ; audit-read et identity-settings déclarés dans `organization/platform/platform.module.ts` (`AuditModule` est global, importé par d'autres processus) | aucun effet sur les droits |
| 3 | Pagination par curseur | `listMerchantEvents` paginée par décalage derrière un curseur opaque ; curseur forgé : 422 | résultat stable pour un jeu de données qui change peu |
| 4 | Superviseur borné à son événement | lecture des terminaux bornée au rattachement EVENT ; superviseur de portée ORGANIZER : aucun terminal (plus strict que les ventes) ; écritures refusées (mode `write`) | **renforce la sécurité** |
| 5 | Heure du blocage lue dans l'audit | dernière ligne `VENDOR_LOCKED` (`object_type` « vendor »), `null` rendu « heure inconnue » | conforme |
| 6 | Audit de la plateforme | limité à `operator_id IS NULL` (ADR-327) ; filtres dans l'état local de l'écran, pas dans l'adresse ; CSV de 7 colonnes sans avant/après | conforme, plus strict pour le CSV |
| 7 | Réglages d'identité en liste fermée | lus de la configuration et de constantes (signataire et fournisseurs SMS non injectables) ; `sms_providers` vide en production | conforme |
| 8 | Mon compte avec liens vers la console | un seul lien `<issuer>/account` (ancres Keycloak non vérifiées) ; seul l'émetteur atteint le navigateur | moins de liens que prévu |
| 9 | Carte des écrans | nouvel écran BO-14 « Mes événements » (`/merchant`) ; SUP-03 servi par route partagée (`/devices`, SHARED_ROUTE) ; MCH-07 page propre (sorti de TAB_SERVED) ; MCH-02 sorti de la barre. Servis : MCH-01, MCH-02, SUP-03, SUP-07, COM-07 ; partiels : MCH-07, SUP-01, SUP-04, COM-06, PLT-09 | carte recalée |
| 10 | Tests de borne | `MISSION_14H_OPERATIONS` (6 opérations) à côté de la liste de la 11b ; cas d'isolement ajouté pour `getPlatformIdentitySettings`. Suites rouges étrangères et préexistantes : `rotation.spec` (401 au lieu de 400), `config.spec` et `heartbeat.spec` (p95 locaux) | à ne pas attribuer à la 14h |
| 11 | Analyse | C1 (temps d'écran < 2 s) non mesuré, reste ouvert | réserve |

Aucun de ces écarts n'affaiblit la sécurité : le 4 la renforce. ADR-326 (élargissement `SUPERVISOR`) et ADR-327 (audit de la plateforme) et OP-N286 à N289 sont dans la lane i.

## Sécurité et relecture humaine (règle 4)
Aucun fichier de clés, de droits de la base ni de cryptographie touché. À faire relire par une personne (l'agent qui a écrit
le code ne vaut pas relecture indépendante) : `apps/api/src/devices/admin/device-admin.service.ts` et
`device-admin.controller.ts` (garde de périmètre du superviseur), `apps/api/src/vendors/blocked-vendors.service.ts`,
`apps/api/src/audit/audit-read.service.ts` (rôle de base de la plateforme), `apps/api/src/organization/platform/identity-settings.service.ts`,
`apps/api/src/events/merchant-events/merchant-events.service.ts`, `apps/back-office/src/app/[locale]/(staff)/account/page.tsx`
et `tools/contract-stability/contract-baseline.json`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14h).

## Nécessaire pour cette mission ? Oui : trace l'unique élargissement de droit et les choix de rôle de base.
## Complet ? Oui, recalé sur l'implémentation (08/12/2026, après la revue) ; vue C4 non redessinée.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
