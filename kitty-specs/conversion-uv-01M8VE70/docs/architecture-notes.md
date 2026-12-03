# Notes d'architecture : mission conversion-uv-01M8VE70

> État : **plan finalisé, rien n'est codé** (plan `08414a0c`, artefacts `081dfce4`, ADR-313 et OP-N236 `3b4f07b0`). Aucun conteneur nouveau ; aucun diagramme dans ce fichier (routage : prose et tableau seuls). Le diagramme de flux du plan (`plan.md`, Mermaid) reste dans le plan.

## Composant(s) introduit(s) ou modifié(s) par cette mission (prévus)

- **Base** (PostgreSQL 17) : une migration `0106_platform_conversion.sql` ; le kit `schema_grand_livre_cashless.sql` n'est pas modifié. `ledger.funds_model` (`LEGACY` / `PLATFORM`) ; `open_event_ledger` : branche `PLATFORM` (plateforme émettrice et titulaire de `A-BANQUE`, `A-PSP-*`, compte de passage `C-CONVERSION` de `purpose` `CONVERSION`) ; `A-CAISSE-*` et `A-TRANSIT` au nom du détenteur du guichet ; garde de fin de transaction (`C-CONVERSION` soldé, et en `PLATFORM` tout crédit `L-WAL-P` d'un achat porte sa conversion) ; type `DESK_DEBT_TO_OPERATOR` ; condition `DESK_DEBT_OPEN` sous `CL019` ; action d'approbation `DESK_DEBT_WRITEOFF` ; réglage `desk_debt_writeoff_delay_days` (15, provisoire) ; vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification`. Aucun SQLSTATE nouveau (OP-N219 sans objet), aucun `.sql` généré modifié.
- **API centrale** (NestJS) : constructeurs `TOPUP` et `TOPUP_CASH` (`ledger/builders/festival/topup.ts`) en deux paires de lignes ; constructeur `DESK_DEBT_TO_OPERATOR` et versement unique au prestataire (`ledger/builders/closing/`, `payouts/`) ; création d'événement (`events/`) ; condition et délai (`closing/`) ; action à deux (`approval/`) ; relevés (`statements/`) ; moteur de référence Python et 19 cas normatifs étendus.
- **Contrat** (`openapi.yaml`, `contract-baseline.json`) : `issuer` retiré à la création d'un événement (ADR-307) ; trois lectures et une action de demande ajoutées ; champ `funds_model` ajouté.
- **Données de démo** : un événement `PLATFORM` créé après la migration.
- **Dépendances** : aucune (DIRECTIVE_051 sans objet).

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

Écart de sécurité : P4 (soumis et accepté avant d'être codé ; OP-N236, ADR-313, tests de borne « une transaction = un grand livre » et couverture nulle ; **bloque la production** avec OP-B3). P3 ne laisse pas de dette perdue (consigné dans ADR-313). **Fichiers à faire relire par une personne** : `packages/ledger-sql/migrations/0106_platform_conversion.sql`, `apps/api/src/ledger/builders/festival/topup.ts`, le constructeur `DESK_DEBT_TO_OPERATOR`, `apps/api/src/payouts/`.

## Lien avec la synthèse globale

Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » et ligne de détail de la mission.

## Nécessaire pour cette mission ? Oui : le modèle de détention de l'argent change (ADR-313 remplace ADR-294), avec un écart de sécurité accepté et une migration de grande portée (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (03/12/2026) : composants, sept décisions, écart P4 et fichiers à relire listés ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.
