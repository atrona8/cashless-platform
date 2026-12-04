# Recherche — mission J (conversion en UV sur un compte de la plateforme)

Brouillon du 03/12/2026, préparé avant les décisions de plan du porteur. Les sections « Décision » restent vides tant
que le porteur n'a pas tranché.

## 1. Ce que `main` code aujourd'hui (inventaire du 03/12/2026, après la mission B)

| Sujet | État sur `main` | Source |
|---|---|---|
| Grand livre | **Un grand livre par événement** (`ledger.scope_type = 'EVENT'`), ouvert par `open_event_ledger` | `packages/ledger-sql/migrations/0008_event_ledger.sql` |
| Émetteur | `ledger.issuer_id` = prestataire ou organisateur (`event.issuer`) | idem, l. 26 |
| Détenteur des fonds | **Un seul** par événement : `ledger.funds_holder_id` = organisateur, prestataire ou tiers (`event.funds_holder`) ; titulaire de tous les comptes `A-*` (`A-BANQUE`, `A-TRANSIT`, `A-PSP-*`, `A-CAISSE-<série>`) | `0008`, `0036_cash_sessions.sql` l. 270, `0037_psp_configurations.sql` l. 591-601 |
| Les deux détenteurs d'ADR-294, `TOPUP_OTHER`, `HOLDER_COMPENSATION` (ADR-298) | **Non codés** (SPEC 2.0 cible, missions C et F) | `docs/SPECIFICATION-2.0-CIBLE.md` |
| Partie plateforme | Existe (`party.kind = 'PLATFORM'`, unique), titulaire de `L-PLT-REDEV`, `L-PLT-TVA`, `L-PLT-VERS` | `0008` l. 28 |
| Configurations PSP | Rattachées à l'organisateur, titulaire = `ledger.funds_holder_id` exigé (ADR-72) | `0037_psp_configurations.sql` l. 175, 493 |
| Achats d'UV | `TOPUP` (PSP), `TOPUP_CASH` (guichet) : débit d'un compte `A-*`, crédit `L-WAL-P`, **sans écriture de conversion** | `schema_grand_livre_cashless.sql` l. 437 |
| Dépôt des espèces | `CASH_DEPOSIT` (`A-CAISSE` → `A-BANQUE`) | `0038_psp_topups.sql` |
| Versements | Un droit par bénéficiaire (`L-ORG-VERS`, `L-OPE-VERS`, `L-PLT-VERS`, commerçants), préparés et validés (ADR-204) | `apps/api/src/payouts/` |
| Contrat | `funds_holder` obligatoire à la création d'un événement (`ORGANIZER`, `OPERATOR`, `THIRD_PARTY`) | `packages/contracts/openapi.yaml` l. 8322, 17788 |
| Numéros libres | Migration **0106** ; ADR **313** ; point ouvert **OP-N236** ; SQLSTATE libre hors `CL065` à `CL070` (OP-N219) | |

Conséquence utile : comme le grand livre est déjà **par événement**, la séparation par événement (FR-009) est acquise
si l'argent de la plateforme reste dans les comptes `A-*` de chaque grand livre d'événement.

## 2. Questions du plan, dans l'ordre

| # | Question | Pourquoi | Piste recommandée |
|---|---|---|---|
| Q1 | Où vit le « compte de la plateforme » dans le grand livre ? | Décide de tout le reste (migration, constructeurs, clôture) | Comptes `A-*` de chaque grand livre d'événement au nom de la plateforme + vue consolidée par devise |
| Q2 | Forme de l'écriture de conversion | FR-002, lisibilité des relevés | Deux lignes par un compte de passage `C-CONVERSION` dans la même transaction, solde nul à tout instant |
| Q3 | Dette du guichet | FR-004, FR-005 | `A-CAISSE-<série>` puis `A-TRANSIT` (et plus tard `A-AUTRE-*`) au nom du détenteur du guichet = la dette ; sa réception = `CASH_DEPOSIT` (`A-TRANSIT` → `A-BANQUE` de la plateforme) |
| Q4 (sécurité) | Concentration des fonds de tous les événements chez la plateforme | Règle du 13/10, C-004 | Séparation par grand livre d'événement + contrôle de couverture par événement ; avis du juriste (OP-B3) |
| Q5 (sécurité) | Dette du guichet jamais versée | Règle du 13/10, C-004 | Règlement refusé (FR-006) ; au-delà d'un délai, passage en perte de la partie qui tient le guichet, à deux |
| Q6 | Versement unique au prestataire vs droits actuels par bénéficiaire | FR-007, frontière avec F | J calcule le droit unique du prestataire et garde le détail ; F refait le calendrier et la validation |
| Q7 | Données existantes (événements avec un autre détenteur) | Bases de développement, API partagée | Les grands livres déjà ouverts gardent leur détenteur ; le nouveau modèle vaut pour les grands livres ouverts après la migration |

## 3. Brouillon d'ADR-313 (modifie ADR-294 et ADR-70)

- **Statut** : brouillon, à compléter après Q1 à Q7.
- **Décision (déjà tranchée par le porteur le 02/12/2026)** : la plateforme est le seul émetteur des UV et le seul
  détenteur des fonds de tous les événements, pour tous les prestataires ; le guichet encaisse pour elle et lui doit
  chaque achat ; elle fait un versement par événement au prestataire, qui paie hors du système ses organisateurs et
  commerçants. Remplace les deux détenteurs d'ADR-294 (point 1) et le titulaire des comptes marchands d'ADR-70.
- **Écriture** : à compléter (Q1 à Q3).
- **Risques** : concentration (Q4), non-versement (Q5), prestataire redevenu intermédiaire de fonds (question au juriste).
- **Ce que ça change pour C, F et H** : C ouvre `TOPUP_OTHER` sur le même modèle de dette ; F reprend le versement unique
  au prestataire et abandonne la compensation entre détenteurs ; H tient le portefeuille de l'app sur ce même émetteur.

## 4. Décisions

Décisions du porteur du 03/12/2026 (Decision Moments du plan) :

| # | Décision | Decision Moment |
|---|---|---|
| Q1 | A : comptes `A-*` de chaque grand livre d'événement au nom de la plateforme (détenteur et émetteur), vue consolidée par devise ; `A-CAISSE-<série>` au nom du détenteur du guichet = sa dette (Q3 tranchée avec Q1) | `01M8Y68BPW4BGRX05X3095YY5E` |
| Q2 | A : une transaction, deux paires de lignes par un compte de passage `C-CONVERSION`, solde nul gardé en fin de transaction | `01M8Y6A83WR2D9DNQMC8CXDGZG` |
| Q5 | A : après un délai fixé par la plateforme (15 jours après la fin de l'événement, valeur provisoire), deux personnes de la plateforme passent la dette en créance sur le prestataire, retenue sur son versement ; le reste éventuel reste une créance ouverte | `01M8Y6E76C8JV0E72J3ZP47DM4` |
| Q4 | A : séparation par grand livre d'événement, contrôle de couverture par événement et par devise avec alerte ; écart consigné (point ouvert, ADR-313, test) jusqu'à l'avis du juriste ; compte cantonné ajouté aux questions du juriste (OP-B3) | `01M8Y6FK81X1X9KW61Z515TVR9` |
| Q6 | A : droit unique du prestataire par événement (commerçants, organisateur, prestataire), redevance de la plateforme à part, détail par bénéficiaire gardé en justificatif ; F garde calendrier, validation, blocage | `01M8Y6JT1MXT774VAXRM4TE159` |
| Q7 | A : nouveau modèle pour les grands livres ouverts après la migration ; les anciens gardent leur détenteur ; pas de remise à zéro | `01M8Y6NV839JYTJ8BNDJM424BG` |
