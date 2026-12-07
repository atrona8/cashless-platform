# Data Model: mission 14d

Aucune donnée persistante côté back-office ; schémas du contrat (`packages/contracts/openapi.yaml`) affichés tels quels.

| Entité (schéma) | Champs affichés | Écritures |
|---|---|---|
| Prestataire (`Operator`) | raison sociale, pays, identifiant fiscal, création | `createOperator` (201) |
| Organisateur (`Party`) | raison sociale, pays, identifiant fiscal | `createOrganizer` (201) |
| Contrat (`Contract`) | type, contrepartie, version, date d'effet, mode de redevance, porteurs, part des soldes, base des frais | `createPlatformContract`, `createOrganizerContract` (201) ; versions `202` |
| Profil de législation (`JurisdictionProfile`) | pays, version, date d'effet, destination des soldes, plafonds, seuils, `rules` (lecture) | `createJurisdictionProfile` (201), version (201 ou 202) |
| Clé des bracelets (`TagKey`) | index, état, portée, événement dédié, suffixe de référence, désactivation, création | `requestTagKey`, `requestDekRotation`, `requestTagKeyRetirement` (202) |
| Travail sur une clé (`TagKeyJob`) | type, état, attente, essais, dernière erreur, progression, demande, dates | — |
| Position de trésorerie (`PlatformCashPosition`) | devise, total, détail par événement | — |

**Invariants** : une version n'apparaît qu'une fois exécutée par l'API (jamais d'ajout local) ; `rules` n'est jamais
modifié ; aucune valeur secrète ; l'écran ne calcule ni total ni état.
