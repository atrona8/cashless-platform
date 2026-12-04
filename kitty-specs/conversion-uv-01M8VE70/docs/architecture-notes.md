# Notes d'architecture : mission conversion-uv-01M8VE70

> État : **implémentée, review terminée le 04/12/2026 (WP01 à WP10 approuvés), acceptée (`0c8408c6`), fusionnée sur `feat/conversion-uv` (`ad10ed58`) le 04/12/2026, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026.** Code dans les lanes `a` à `j` ; ADR-313 complété, ADR-314 et ADR-315, OP-N236 à OP-N244 consignés par WP10 dans la lane `j`. Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls).

## Composant(s) introduit(s) ou modifié(s) par cette mission (réalisés)

- **Base** (PostgreSQL 17) : **quatre** migrations, et non une : `0106_platform_ledger.sql` (`funds_model` sur `event` et `ledger`, déclencheur `event_funds_model_frozen`, `open_event_ledger` branche `PLATFORM`, `C-CONVERSION`, titulaires, `open_cash_session`), `0107_conversion_guard.sql` (garde de fin de transaction dans `post_transaction`, type `DESK_DEBT_TO_OPERATOR`, action `DESK_DEBT_WRITEOFF`, condition `DESK_DEBT_OPEN` sous `CL019`, réglage `desk_debt_writeoff_delay_days`), `0108_platform_views_payout.sql` (vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification`, `check_issuance_coverage`, `create_payout_batch`), `0109_desk_debt_open_at_definer.sql` (ADR-314). Les droits sont dans `post-roles.sql`, jamais dans une migration. Aucun SQLSTATE nouveau, aucun `.sql` généré modifié.
- **API centrale** (NestJS) : constructeurs `TOPUP` et `TOPUP_CASH` en deux temps par `C-CONVERSION` (`ledger/builders/festival/topup.ts`) ; `cash-sessions/desk-debt.*` (dette, passage en créance) ; versement unique (`payouts/`, `operator-payout-justification.controller.ts`) ; création d'événement sans `issuer` (`events/`) ; condition `DESK_DEBT_OPEN` (`events/status/`) ; `organization/platform/platform-ledger.*` (lectures de la plateforme) ; configurations PSP (`psp-configurations/`).
- **Contrat** : `issuer` retiré (ADR-307), cinq routes, `funds_model`, `DESK_DEBT_TO_OPERATOR`, `DESK_DEBT_WRITEOFF`, `ISSUANCE_COVERAGE_GAP` ; `contract-baseline.json` et `x-roles/roles.json` à jour.
- **Données de démo** : `tools/demo-data/seed-platform-demo.ts` (événement « Démo B — plateforme », achats Wave et espèces, dette, dépôts, versement unique) ; compte `plateforme.demo` (`PLATFORM_ADMIN`) ajouté au royaume Keycloak et à `seed-staff.ts` (décision du porteur du 04/12/2026).
- **Dépendances** : aucune.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| P1 : comptes `A-*` de chaque grand livre d'événement au nom de la plateforme, vue consolidée par devise ; `A-CAISSE` au nom du détenteur du guichet = sa dette | La séparation par événement est déjà acquise (un grand livre par événement) | Grand livre propre à la plateforme avec écritures entre grands livres |
| P2 : une transaction, deux paires de lignes par `C-CONVERSION`, solde nul gardé | Relevés lisibles ; aucune UV sans argent | Deux transactions liées |
| P3 : dette non versée passée en créance après 15 jours, à deux personnes, retenue sur le versement | Aucune dette n'est effacée ; pas de perte pour la plateforme | Règlement bloqué sans limite ; perte pour la plateforme |
| P4 : séparation par grand livre, couverture par événement et devise, **écart de sécurité accepté** (OP-N236, ADR-313) | Le porteur veut un seul émetteur ; production fermée par OP-B3 | Compte cantonné exigé dès la mission |
| P5 : droit unique du prestataire par événement, redevance à part, détail en justificatif | Le prestataire paie hors système ; F garde calendrier et validation | Paiement direct de chaque bénéficiaire |
| P6 : nouveau modèle pour les grands livres ouverts après la migration | Pas de remise à zéro des bases | Remise à zéro des bases |
| Condition `DESK_DEBT_OPEN` sous `CL019` plutôt qu'un SQLSTATE nouveau (écart à la synthèse, sans effet sur la sécurité) | Les conditions de passage refusent déjà avec `CL019` et un motif nommé | Nouveau SQLSTATE |
| Choix de l'agent : `funds_holder` = détenteur du guichet, `issuer` retiré du contrat | Retrait permis par ADR-307, équipes prévenues | Garder `issuer` sans effet |

## Écarts plan / implémentation (relevés à la review du 04/12/2026)

| # | Plan | Réalisé | Effet sur la sécurité |
|---|---|---|---|
| 1 | Une migration `0106_platform_conversion.sql` | Quatre : `0106` à `0109` ; `0109` ajoutée au lot WP06 : `desk_debt_writeoff_open_at` en `SECURITY DEFINER` étroit (`assert_tenant`), car la version `INVOKER` lisait une table fermée au rôle applicatif (42501 en production) ; ADR-314, décision du porteur du 04/12/2026 | Droit d'exécution élargi à une fonction étroite, consigné ; corrige un échec fermé |
| 2 | Retenue : « droits nets positifs » (`interfaces.md` §1.6) | Somme **signée** des droits nets, créance comprise ; `CL055` si ≤ 0 ; lignes de crédit dans `PAYOUT_INITIATED` construites en SQL (`create_payout_batch`), le constructeur de registre refuse les négatifs | Aucune dette perdue, la plateforme ne verse jamais les droits en laissant la créance |
| 3 | Bénéficiaires `OPERATOR` et `PLATFORM` | `LEGAL` (casse) admis aussi en base ; non exprimable côté serveur | Neutre (comportement antérieur) |
| 4 | `C-CONVERSION` non soldé : `CL001` | `CL007` (contrôle de solde non négatif, antérieur à la garde) | Refus plus tôt, même effet |
| 5 | Garde de conversion à trois contrôles | **Garde 4** : en `PLATFORM`, un achat d'UV doit débiter un compte `ASSET` de la même transaction (`CL001`) | **Renforcement** |
| 6 | Accès HTTP du `PLATFORM_ADMIN` supposé | **Reporté** (ADR-315, OP-N237) : 403 sur `/ledgers/{id}/…` et sur les décisions d'`/approval-requests` ; passage en créance prouvé par les services seulement | **Écart accepté le 04/12/2026** (droit prévu, non servi : plus strict que le contrat) |
| 7 | « Une position par devise, aucun refus » | `/platform/cash-position` renvoie 409 s'il y a plusieurs devises (OP-N238) | Fermé ; décision du porteur à demander |
| 8 | Configuration PSP plateforme créable | Aucune route ne la crée (`OPERATOR_ADMIN` seul, 403 pour ce titulaire) ; la démo la pose par le propriétaire de la base, hors production | Plus strict ; dérogation de démo, développement seulement |
| 9 | Démo : sans objet | `plateforme.demo` ajouté à Keycloak ; `seed-platform-demo.ts` | Faux de démo : production refusée par `seed-guard.ts` |
| 10 | Lectures de plateforme à droits propres | Lecture des vues dans la transaction cloisonnée de chaque prestataire, agrégation côté serveur ; aucun droit nouveau | Aucune RLS contournée |
| 11 | — | Limites consignées : relevé CSV à une ligne par recharge (OP-N240), `CONVERSION` non mappé (OP-N241), export comptable 404 (OP-N239), `credited_other` (OP-N242, levé par la ligne 12), `edge_ref_event` sans `funds_model` (OP-N243), démo à semer sur l'API partagée (OP-N244) | Sans effet sur la sécurité |
| 12 | Couverture : « converti − dépensé − casse » ; aucune UV émise sans argent (FR-008, US5) | Revue post-fusion (I1, I2) : la vue ne calculait que `converti − émis` et la garde 2 ne couvrait que les achats d'UV. **Migration `0110`** (ADR-316) : garde 5 (aucun crédit net de portefeuille payé hors achat d'UV ; contre-passation bornée par l'original), écart selon la formule de la spec, colonnes `spent`, `breakage`, `other_out` | **Renforcement** ; `0110` à faire relire par une personne |

Écarts de sécurité ouverts après J : **OP-N236** (concentration des fonds, accepté au plan, bloque la production avec OP-B3) et **OP-N237** (ADR-315, accepté le 04/12/2026). Renforcements : garde 4, configurations PSP plateforme, refus fermé de `desk_debt_writeoff_open_at`. **Fichiers à faire relire par une personne** : `0106` à `0109`, `post-roles.sql` (droits des vues et fonctions), `0108` (`create_payout_batch`), `apps/api/src/ledger/builders/festival/topup.ts`, `apps/api/src/payouts/`, `tools/demo-data/seed-platform-demo.ts`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : le modèle de détention de l'argent change (ADR-313 remplace ADR-294), avec deux écarts de sécurité acceptés et quatre migrations (proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé à la review (04/12/2026) : composants réalisés, onze écarts plan/implémentation, écarts de sécurité ouverts et fichiers à relire listés (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
