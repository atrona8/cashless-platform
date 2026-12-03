# Mission Specification: Retrait des remboursements de solde (mission B de la refonte SPEC 2.0)

**Mission Branch**: `feat/retrait-remboursements`
**Created**: 2026-12-02
**Status**: Draft
**Input**: User description: "Retrait des remboursements de solde (SPEC 2.0 §2, ADR-302, ADR-307 point 5) : demandes et approbations de remboursement, `WALLET_REFUND`, `LATE_CLAIM`, `refund_request`, réclamations tardives, `REFUND_WINDOW`, `late_claims_until`, `check_late_claim`, `LATE_CHARGEBACK`, espèces à rendre (`refund_cash_due`, `L-ESP-A-RENDRE`), `settle_balance` de `releaseMedia`, rendu partiel en espèces de la mission 9c (ADR-233, ADR-234) ; casse définitive à la fin de l'événement ; dépassement de plafond du guichet refusé."

Aujourd'hui, un festivalier peut récupérer de l'argent de son solde par plusieurs chemins : demande de remboursement
après l'événement (avec approbation, fenêtre `REFUND_WINDOW`, réclamations tardives jusqu'à `late_claims_until`),
remboursement du solde à la restitution du bracelet, rendu partiel en espèces au guichet (mission 9c), espèces « à
rendre » quand une recharge au guichet dépasse le plafond. La SPEC 2.0 (ADR-302, décision du porteur du 30/11/2026)
**supprime tout remboursement de solde** pour que les UV restent un instrument à usage limité (SPEC 2.0 §6.5, règle
3) : seule la caution rendue sort de l'argent vers le festivalier. Les UV non consommées d'un bracelet deviennent une
**casse définitive** au début du règlement de l'événement.

Cette mission est la mission B de la refonte (ADR-307). Elle retire ces chemins de la base, du serveur et du contrat,
rend la casse définitive, et reporte dans `SPECIFICATION.md` les passages correspondants de la SPEC 2.0 cible
(`docs/SPECIFICATION-2.0-CIBLE.md`, §2, §6.5, §12.1, §14.4).

Décisions du porteur (02/12/2026) :
1. **Résumé d'intention confirmé** (Decision Moment `01M8VDS3PPY7EZD4NA2CZS5ZPP`).
2. **Le passage des bracelets en `RETIRED` au moment de la casse (ADR-305) va à la mission D**, qui porte le cycle de
   vie du bracelet ; B reste centrée sur l'argent.
3. **Mode accéléré** : les tests sont rassemblés en fin de mission (une batterie complète avant la PR).

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Remboursement de solde** | Toute sortie d'argent vers le festivalier prise sur le solde de son portefeuille (demande, restitution, rendu partiel, espèces dues) : retiré | « retrait », « cash-out » |
| **Caution rendue** | Restitution au festivalier de la caution versée pour un bracelet (`deposit_policy = REFUNDABLE`) : seule sortie d'argent gardée | « remboursement » |
| **Casse** | UV non consommées d'un bracelet, acquises à la fin de l'événement au compte légal de casse | « perte », « solde abandonné » |
| **Casse définitive** | Casse écrite au début du règlement, jamais annulée, sans réclamation tardive | « casse réversible » |
| **Plafond du bracelet** | Solde maximal d'un portefeuille selon le profil de législation (§6.3) | — |
| **UV** | Unité affichée des soldes et paiements (1 UV = 1 FCFA, ADR-275) | « crédits » en prose client |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Aucune demande de remboursement de solde n'est possible (Priority: P1)

Un festivalier, un caissier ou un organisateur ne peut plus créer, approuver, confirmer ni payer une demande de
remboursement de solde, ni pendant l'événement ni après. Les routes correspondantes n'existent plus et la base ne
connaît plus ces objets.

**Why this priority**: c'est la règle 3 du réseau limité (§6.5) ; tant qu'un chemin reste, la qualification de
l'instrument tombe.

**Independent Test**: appeler chacune des anciennes routes de demande de remboursement : aucune n'est servie ; tenter
d'écrire une écriture de remboursement de solde directement par la base : refusée.

**Acceptance Scenarios**:

1. **Given** un événement `LIVE` avec un bracelet crédité, **When** le festivalier demande le remboursement de son
   solde depuis l'app, **Then** la route n'existe pas et rien n'est écrit.
2. **Given** un événement en règlement, **When** un organisateur tente de créer ou d'approuver un remboursement au
   back-office, **Then** la route n'existe pas.
3. **Given** un rôle applicatif de la base, **When** il tente d'écrire une transaction de remboursement de solde,
   **Then** le type d'écriture n'existe plus et l'écriture est refusée.

---

### User Story 2 - La restitution du bracelet ne rend que la caution (Priority: P1)

Au guichet, un festivalier rend son bracelet. Le caissier lui rend la caution si elle est remboursable ; le solde
payé restant n'est pas remboursé : il passe en casse au guichet, après que le terminal a affiché les UV perdues, puis
le bracelet est restitué à solde nul (SPEC 2.0 §7.9 ; amendé au plan, Decision Moment `01M8VGHAPJ29KN0ND5YT6RFCWA`).
Le rendu partiel en espèces sans restitution du bracelet (mission 9c) n'existe plus.

**Why this priority**: c'est le geste le plus fréquent du guichet en fin d'événement.

**Independent Test**: restituer un bracelet crédité avec une caution remboursable : seule la caution sort ; le solde
payé passe en casse et le portefeuille est à zéro.

**Acceptance Scenarios**:

1. **Given** un bracelet avec 3 000 UV et une caution remboursable de 1 000 FCFA, **When** le caissier enregistre la
   restitution, **Then** 1 000 FCFA de caution sont rendus, 3 000 UV passent en casse et le portefeuille est à zéro.
2. **Given** un bracelet crédité, **When** le caissier tente un rendu partiel en espèces, **Then** l'opération
   n'existe plus.

---

### User Story 3 - La casse est définitive (Priority: P1)

Au début du règlement de l'événement, les UV non consommées de chaque bracelet passent au compte légal de casse. Cette
écriture ne s'annule jamais : plus de fenêtre de remboursement, plus de réclamation tardive, plus d'annulation de
casse. Les comptes de casse ne passent jamais en négatif.

**Why this priority**: sans casse définitive, les soldes restent dus au festivalier et l'événement ne se clôt pas.

**Independent Test**: faire passer un événement en règlement avec des soldes restants : la casse est écrite une fois,
le statut `REFUND_WINDOW` n'existe plus, et toute tentative d'annuler la casse est refusée.

**Acceptance Scenarios**:

1. **Given** un événement avec des portefeuilles non vides, **When** il entre en règlement, **Then** la casse de
   chaque portefeuille est écrite dans la même étape et les portefeuilles sont à zéro.
2. **Given** une casse écrite, **When** quelqu'un tente une réclamation tardive ou une annulation de casse, **Then**
   l'opération n'existe plus.
3. **Given** un événement en règlement, **When** l'organisateur poursuit la clôture, **Then** il passe vers la
   clôture sans étape de fenêtre de remboursement.

---

### User Story 4 - Une recharge au guichet au-delà du plafond est refusée (Priority: P1)

Au guichet, si une recharge ferait dépasser au bracelet son plafond de solde, elle est refusée avant tout encaissement,
avec un motif clair. Il n'y a plus d'« espèces à rendre » ni de compte qui les porte.

**Why this priority**: les espèces dues étaient un remboursement différé ; elles disparaissent avec les autres.

**Independent Test**: recharger un bracelet au-delà de son plafond : refus, aucune écriture, aucune anomalie
d'espèces dues.

**Acceptance Scenarios**:

1. **Given** un bracelet à 95 000 UV avec un plafond de 100 000, **When** le caissier enregistre une recharge de
   10 000 FCFA, **Then** la recharge est refusée avec le motif du plafond et rien n'est écrit.
2. **Given** une recharge qui reste sous le plafond, **When** le caissier l'enregistre, **Then** elle est acceptée
   comme aujourd'hui.

---

### User Story 5 - Les contestations tardives et les approbations disparues (Priority: P2)

La contestation carte tardive (`LATE_CHARGEBACK`) et les actions d'approbation liées aux remboursements
(`WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK`) disparaissent des listes fermées, ainsi que les anomalies
d'espèces dues (`CASH_TOPUP_OVER_LIMIT` et suivantes).

**Why this priority**: listes fermées cohérentes avec les retraits ; pas de demande d'approbation orpheline.

**Independent Test**: lister les actions d'approbation et les types d'anomalie acceptés : les valeurs retirées en
sont absentes.

**Acceptance Scenarios**:

1. **Given** le back-office, **When** il lit les actions d'approbation possibles, **Then** `WALLET_REFUND`,
   `LATE_CLAIM` et `LATE_CHARGEBACK` n'y sont plus.

---

### User Story 6 - La documentation normative dit la même chose que le code (Priority: P2)

`SPECIFICATION.md`, le contrat et les documents de passation décrivent l'absence de remboursement de solde et la casse
définitive ; les équipes clientes sont prévenues des routes retirées avant la fusion.

**Why this priority**: les apps clientes (festivalier, back-office, terminal) appellent aujourd'hui ces routes.

**Independent Test**: comparer la liste des opérations retirées du contrat à celle de la note aux équipes.

**Acceptance Scenarios**:

1. **Given** la PR de la mission, **When** on lit la note aux équipes, **Then** chaque opération retirée y figure
   avec son remplacement (ou « aucun »).

---

### Edge Cases

- Un événement déjà en `REFUND_WINDOW` en base de test au moment de la migration : la migration se fait sans reprise
  de données (méthode commune) ; le statut disparaît et un tel événement n'est pas pris en charge.
- Une demande de remboursement en cours au moment de la migration : idem, aucune reprise.
- Une recharge au guichet pile au plafond : acceptée (le refus porte sur le dépassement strict).
- Un bracelet restitué sans caution : rien ne sort ; son solde payé passe en casse au guichet (la restriction du
  guichet de retour aux cautions rendues relève de la mission D).
- Une casse sur un portefeuille déjà à zéro : aucune écriture.
- Un lot hors ligne qui porterait une opération retirée : refusé comme un type inconnu.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Demandes de remboursement retirées | En tant que porteur, je veux que les demandes de remboursement de solde, leurs canaux, leur approbation, leur confirmation et leur liaison aux versements disparaissent de la base, du serveur et du contrat (SPEC 2.0 §14.4, ADR-302). (US1) | High | Open | [build] | no |
| FR-002 | Écriture de remboursement de solde retirée | En tant que porteur, je veux que le type d'écriture de remboursement de solde n'existe plus, pour qu'aucun rôle ne puisse en écrire, même directement en base (amendé au plan : la valeur reste dans la base pour l'historique, toute nouvelle écriture est refusée ; elle disparaît du contrat et du serveur). (US1) | High | Open | [build] | no |
| FR-003 | Restitution limitée à la caution | En tant que caissier, je veux que la restitution d'un bracelet rende seulement la caution remboursable et passe le solde payé restant en casse avant la restitution à solde nul (amendé au plan, SPEC 2.0 §7.9). (US2) | High | Open | [build] | no |
| FR-004 | Rendu partiel en espèces retiré | En tant que porteur, je veux que le rendu partiel en espèces sans restitution du bracelet (mission 9c, ADR-233, ADR-234) disparaisse. (US2) | High | Open | [build] | no |
| FR-005 | Casse définitive au début du règlement | En tant qu'organisateur, je veux que la casse soit écrite au début du règlement, une seule fois, et jamais annulée (SPEC 2.0 §12.1, ADR-302 qui remplace ADR-67 et ADR-75). (US3) | High | Open | [build] | no |
| FR-006 | Réclamations tardives et annulation de casse retirées | En tant que porteur, je veux que les réclamations tardives, leur date limite, leur contrôle et l'annulation de casse disparaissent. (US3) | High | Open | [build] | no |
| FR-007 | Fenêtre de remboursement retirée du cycle de l'événement | En tant qu'organisateur, je veux que l'événement passe du règlement à la clôture sans statut de fenêtre de remboursement. (US3) | High | Open | [build] | no |
| FR-008 | Casse sans négatif | En tant que porteur, je veux que les comptes de casse ne puissent plus passer en négatif (SPEC 2.0 §14.4). (US3) | Medium | Open | [build] | no |
| FR-009 | Recharge au guichet au-delà du plafond refusée | En tant que caissier, je veux qu'une recharge qui ferait dépasser le plafond du bracelet soit refusée avant toute écriture, avec un motif stable, au lieu de créer des espèces à rendre. (US4) | High | Open | [build] | no |
| FR-010 | Espèces à rendre retirées | En tant que porteur, je veux que les espèces à rendre, leur compte, leur remboursement, leurs gardes et leurs anomalies disparaissent (SPEC 2.0 §14.4, migration 0082 comprise). (US4) | High | Open | [build] | no |
| FR-011 | Listes fermées alignées | En tant que back-office, je veux que les actions d'approbation `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` et les anomalies `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` et d'espèces dues disparaissent des listes fermées (S34 ; amendé au plan : en base, valeurs gardées pour l'historique et refusées aux nouvelles lignes). (US5) | Medium | Open | [build] | no |
| FR-012 | Contestation tardive retirée | En tant que porteur, je veux que la demande de contestation carte tardive disparaisse ; une contestation reçue après le verrouillage est refusée et reste dans le webhook brut (écart accepté au plan, OP-N222, ADR-309). (US5) | Medium | Open | [build] | no |
| FR-013 | Contrat aligné | En tant qu'équipe cliente, je veux que chaque opération, champ, statut et valeur d'énumération retirés le soient du contrat, inscrits dans la baseline de stabilité avec la décision (ADR-307), et que les types générés suivent. (US6) | High | Open | [build] | no |
| FR-014 | Documents normatifs alignés | En tant que porteur, je veux que `SPECIFICATION.md` reprenne les passages 2.0 de la mission, que les points ouverts liés soient reclassés ou levés, et qu'une note aux équipes liste les opérations retirées. (US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Paiements inchangés | 100 % des scénarios existants de paiement, de recharge sous le plafond et de vente hors ligne restent verts, sans changement de leurs résultats attendus. | Non-régression | High | Open |
| NFR-002 | Aucun chemin de sortie résiduel | 0 route du contrat et 0 fonction de la base exécutable par un rôle applicatif ne permet de sortir de l'argent vers un festivalier, hormis la caution rendue ; vérifié par un inventaire figé dans un test. | Sécurité | High | Open |
| NFR-003 | Garanties du grand livre | Les invariants de la base (équilibre, positions, contrôles de dérive) restent verts sur 100 % du scénario de référence régénéré. | Intégrité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Sans reprise de données | Les migrations retirent tables, colonnes et valeurs sans reprendre les données existantes (méthode commune, `CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.2). | Méthode | High | Open |
| C-002 | Fichiers SQL générés intouchés | Les `.sql` générés de `packages/ledger-sql/` ne sont jamais modifiés à la main : générateurs et `scenario_reference.json` seulement. | Méthode | High | Open |
| C-003 | Numéros de SQLSTATE | Tout nouveau SQLSTATE prend un numéro libre de `sqlstate-map.ts`, jamais `CL065` à `CL070` (OP-N219, ADR-308), et la cible est mise à jour. | Dette héritée | High | Open |
| C-004 | Périmètre de la caution, du guichet et du bracelet | La caution (`deposit_policy`), le passage des bracelets en `RETIRED` (décision du porteur du 02/12/2026), le moyen « Autre » et `CASH_DEPOSIT` restent aux missions C et D. | Périmètre | High | Open |
| C-005 | Retraits du contrat autorisés | Les retraits du contrat sont autorisés par ADR-307 (exception du 01/12/2026 à la consigne de stabilité du 05/11) ; aucun ajout hors de ce que la mission exige. | Contrat | High | Open |
| C-006 | Tests d'un domaine retiré | Les tests d'un domaine retiré partent avec son code ; un test qui prouve l'absence du domaine les remplace. | Méthode | Medium | Open |

### Key Entities *(include if the mission involves data)*

- **Demande de remboursement** (`refund_request`, S16) : retirée avec ses canaux et sa liaison aux versements.
- **Écritures retirées** : remboursement de solde (`WALLET_REFUND`), annulation de casse (`BREAKAGE_REVERSAL`),
  remboursement des espèces dues.
- **Statut d'événement** `REFUND_WINDOW` et date `late_claims_until` : retirés.
- **Compte des espèces à rendre** (`L-ESP-A-RENDRE`) : retiré.
- **Écriture de casse** (`BREAKAGE`) : gardée, devenue définitive.
- **Caution** : gardée, seule sortie d'argent vers le festivalier.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des anciennes opérations de remboursement de solde, de réclamation tardive, de rendu partiel et
  d'espèces dues sont absentes du contrat servi, et chacune figure dans la note aux équipes. — [build] · no-op passable: no
- **SC-002**: Une restitution de bracelet rend exactement la caution remboursable et 0 UV du solde. — [build] · no-op passable: no
- **SC-003**: À l'entrée en règlement, 100 % des soldes restants des bracelets passent en casse, en une seule écriture
  par portefeuille, et aucune ne peut être annulée. — [build] · no-op passable: no
- **SC-004**: 100 % des recharges au guichet qui dépasseraient le plafond sont refusées sans écriture. — [build] · no-op passable: no
- **SC-005**: Les parcours de paiement et de recharge sous le plafond existants passent sans changement de leurs
  résultats attendus. — [ratchet] · no-op passable: yes (contrôle positif : la même batterie prouve les refus de SC-001 à SC-004)

## Assumptions

- Aucun événement réel n'a encore eu lieu : la suppression sans reprise de données ne fait perdre aucune donnée de
  production.
- La régularisation tardive (`postLateAdjustment`) dépend de la fenêtre des réclamations tardives : elle part avec
  elle, sauf si le plan trouve dans la SPEC 2.0 une règle qui la garde (dans ce cas, signalée au porteur).
- Le refus au plafond réutilise le motif existant de dépassement de plafond du portefeuille si le contrat en a un ;
  sinon, un nouveau code suit C-003.
- La perte des UV non consommées est à faire valider par le juriste (droit de la consommation, `CHANGEMENTS-PRODUIT-SPEC-2.0.md`
  §7.5) ; cela ne bloque pas le code, seulement la production (OP-B3).
- La mission 11c (en pause) n'est pas reprise en l'état ; le plan reprend ce qui sert B.
