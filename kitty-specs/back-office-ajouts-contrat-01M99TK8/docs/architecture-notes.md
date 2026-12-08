# Notes d'architecture : mission back-office-ajouts-contrat-01M99TK8

> État : **plan finalisé (08/12/2026)**, non implémentée.

- **Aucun conteneur ni migration** : les quatre lectures nouvelles sont servies par l'API existante avec les rôles de base
  existants (research R2 à R4) ; aucun droit de la base modifié, aucune table ni vue ajoutée.
- **Contrat** : 4 opérations ajoutées (`listMerchantEvents`, `listEventBlockedVendors`, `listAuditEvents`,
  `getPlatformIdentitySettings`), inscrites dans `admitted_additions` avec la décision du porteur du 08/12/2026 ; relais du
  back-office de 119 à 123 opérations (liste fermée).
- **Un seul élargissement de droit** : `SUPERVISOR` gagne `listDevices` et `getDevice`, en lecture, borné aux événements de
  son rattachement `EVENT` (`deviceScope`). Les écritures sur terminal gardent leurs rôles. ADR, point ouvert et test qui
  échoue si un autre `x-roles` s'élargit : prévus par le plan (IC-09).

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Lecture dédiée des événements du commerçant | le porteur refuse d'ouvrir la liste générale des événements | `listEvents` filtré (refusé) |
| Superviseur en lecture seule sur les vendeurs bloqués | pas d'élargissement de droit d'écriture ; déblocage au commerçant ou au prestataire | bouton de déblocage pour le superviseur (écarté, DM specify) |
| Heure du blocage lue dans `audit_log` (`VENDOR_LOCKED`) | `vendor.locked_at` est retiré au rôle applicatif (0031) ; aucun droit élargi | relire `locked_at` (droit à élargir, refusé) |
| Plateforme limitée à ses lignes d'audit | politique `platform_read` existante (`operator_id IS NULL`), aucun droit de base élargi | lecture de tout `audit_log` (refusée, lecture croisée : mission P) |
| Réglages d'identité en liste fermée sans secret | aucune donnée stockée nouvelle, test « aucun secret » | exposer la configuration brute (refusé) |

## Sécurité et relecture humaine (règle 4)
Aucun fichier de clés, de droits de la base ni de cryptographie touché. À faire relire par une personne : la garde de
périmètre du superviseur (`deviceScope` et la lecture des vendeurs bloqués) et le choix du rôle de base pour l'audit de la
plateforme.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14h).

## Nécessaire pour cette mission ? Oui : trace l'unique élargissement de droit et les choix de rôle de base.
## Complet ? Oui pour le plan ; à recaler après la revue.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
