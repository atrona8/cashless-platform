# Mission Specification: Pertes « Autre » : jamais trop, jamais bloquées, toujours réversibles

**Mission Branch**: `feat/pertes-autre`
**Created**: 2026-12-30
**Status**: Draft
**Input**: Mission PE de `PROMPTS-A-ENVOYER.md` ; ADR-420, ADR-426, ADR-427 ; OP-N384, OP-N386 ; décisions du porteur du 23/12/2026 et du 29/12/2026.

Un achat « Autre » (Wave, Orange Money, carte, virement…) dont l'argent n'arrive jamais passe en perte, à deux personnes. Deux défauts restent : une perte confirmée trop tôt peut faire payer deux fois le même manque, et une perte ne s'annule pas quand l'argent arrive enfin.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Achat « Autre »** | Recharge au guichet payée par un moyen hors espèces et hors PSP | « recharge en ligne » |
| **Achat restant** | Achat « Autre » ni rapproché, ni annulé, ni passé en perte | « impayé » |
| **Manque à la fermeture** | Total attendu moins total déclaré d'un moyen, quand il est positif ; déjà mis à la charge du payeur | « perte » |
| **Reste imputable** | Plus petit du déclaré et de l'attendu, moins les achats rapprochés et les pertes (plafond d'ADR-426) | « dette » |
| **Perte simple** | Perte sur un seul achat | |
| **Perte groupée** | Une seule perte, égale au reste imputable, qui couvre tous les achats restants d'une session et d'un moyen | « suite de pertes » |
| **Annulation de perte** | Inverse exact d'une perte, simple ou groupée | « remboursement » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ne jamais payer deux fois le même manque (Priority: P1)

Une caisse a fermé avec un manque sur Wave. L'administrateur veut passer un achat en perte alors que d'autres achats Wave de cette caisse attendent encore leur argent. Le système refuse et dit quoi faire.

**Why this priority**: sans ce refus, le payeur peut être chargé au-delà de l'argent réellement perdu (OP-N386).

**Independent Test**: achats de 100 et 100, déclaré 100, donc manque de 100 déjà payé. Perte de 100 sur le premier : refusée tant que le second n'est pas soldé.

**Acceptance Scenarios**:

1. **Given** une session fermée avec un manque sur un moyen et un autre achat restant du même moyen, **When** une perte simple est demandée, **Then** elle est refusée, avec un message qui propose le rapprochement ou la demande groupée.
2. **Given** la même session, les autres achats étant rapprochés, **When** la perte simple est demandée dans la limite du reste imputable, **Then** elle est acceptée comme aujourd'hui.
3. **Given** une session fermée sans manque sur ce moyen, **When** une perte simple est demandée, **Then** rien ne change par rapport à aujourd'hui.
4. **Given** le rôle applicatif de la base, **When** il écrit directement une perte simple que la règle 1 refuse, **Then** la base refuse.

---

### User Story 2 - Passer en perte plusieurs achats jamais reçus (Priority: P1)

Deux achats Wave de la même caisse ne sont jamais arrivés. Aucun ne peut attendre l'autre. L'administrateur fait une seule demande pour tous les achats restants ; une autre personne la valide.

**Why this priority**: sans cette issue, la règle de la User Story 1 bloquerait ces achats sans fin.

**Independent Test**: achats de 100 et 100, déclaré 100 : la demande groupée écrit une perte de 100, pas de 200 ; le payeur a supporté 200 en tout.

**Acceptance Scenarios**:

1. **Given** au moins deux achats restants d'une session fermée avec un manque, **When** une perte groupée est demandée puis validée par une autre personne, **Then** une seule écriture porte le reste imputable et chaque achat restant y est lié.
2. **Given** une demande en attente, **When** un des achats est rapproché ou annulé avant la validation, **Then** la validation échoue, rien n'est écrit et la demande dit pourquoi.
3. **Given** un reste imputable nul, **When** la demande est faite, **Then** elle est refusée : le payeur a déjà tout supporté à la fermeture.
4. **Given** la personne qui a demandé, **When** elle valide elle-même, **Then** elle est refusée.

---

### User Story 3 - Annuler une perte quand l'argent arrive (Priority: P1)

L'argent d'un achat passé en perte arrive enfin sur le relevé. Deux personnes annulent la perte, puis la ligne du relevé se rapproche normalement.

**Why this priority**: sans cela, le payeur garde une perte qui n'existe plus (OP-N384).

**Independent Test**: perte confirmée, ligne du relevé de même montant importée : rapprochement refusé ; perte annulée à deux ; rapprochement accepté ; compte de pertes revenu à sa valeur.

**Acceptance Scenarios**:

1. **Given** une perte simple confirmée, **When** son annulation est demandée avec un motif et validée par une autre personne, **Then** l'inverse exact est écrit et l'achat redevient un achat restant.
2. **Given** une perte groupée, **When** l'argent d'un seul de ses achats arrive, **Then** la perte entière s'annule, l'achat payé se rapproche, et une nouvelle perte est possible sur le reste.
3. **Given** une perte déjà annulée, **When** une seconde annulation est demandée, **Then** elle est refusée.
4. **Given** le rôle applicatif de la base, **When** il annule une perte sans la preuve enregistrée des deux personnes, **Then** la base refuse.
5. **Given** un événement en clôture, en règlement ou clos, **When** l'annulation est demandée ou validée, **Then** elle est refusée, sans rien écrire.

### Edge Cases

- **Deux demandes en même temps** sur la même session et le même moyen : l'une attend l'autre ; jamais deux pertes au-delà du reste imputable.
- **Rapprochement pendant une perte** : l'un attend l'autre ; un achat n'est jamais à la fois rapproché et en perte.
- **Un seul achat restant** : la demande groupée est refusée, la perte simple suffit.
- **Perte ancienne, écrite avant cette mission** : elle s'annule comme les autres.
- **Photo du reçu** : son effacement est programmé par la perte ; l'annulation retire l'échéance si la photo existe encore, sans recréer une photo effacée.
- **Annulation qui ferait dépasser** : après une annulation, le plafond est recalculé avec les pertes encore en vigueur seulement.
- **Autre partenaire, autre événement, autre organisateur** : refus neutre, rien ne se devine.
- **Même demande reçue deux fois** : une seule écriture, même réponse.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-001 | Dans une session fermée avec un manque sur un moyen, une perte simple est refusée tant qu'un autre achat de cette session et de ce moyen est restant. | Approved |
| FR-002 | Le refus de FR-001 dit combien d'achats restent et propose le rapprochement ou la perte groupée. | Approved |
| FR-003 | Une personne habilitée peut demander une perte groupée pour tous les achats restants d'une session fermée avec un manque et d'un moyen ; il en faut au moins deux. | Approved |
| FR-004 | Le montant d'une perte groupée est le reste imputable, sans dépasser la somme des achats couverts ; le serveur le calcule, personne ne le saisit. | Approved |
| FR-005 | La liste des achats et le montant sont figés à la demande et revérifiés à la validation ; tout changement fait échouer la demande sans rien écrire. | Approved |
| FR-006 | Une perte groupée est une seule écriture liée à chaque achat qu'elle couvre ; aucun d'eux ne se rapproche tant qu'elle tient. | Approved |
| FR-007 | Une perte simple ou groupée peut être annulée en entier, une seule fois, avec un motif ; l'annulation est son inverse exact. | Approved |
| FR-008 | Après une annulation, chaque achat couvert redevient restant : il peut être rapproché ou passé de nouveau en perte. | Approved |
| FR-009 | La perte groupée et l'annulation exigent deux personnes distinctes, avec les rôles déjà admis pour une perte (`ORGANIZER_ADMIN`, `OPERATOR_ADMIN` de l'événement). | Approved |
| FR-010 | La base refuse par elle-même ce que FR-001, FR-004, FR-006, FR-007 et FR-009 interdisent, quelle que soit la voie d'écriture. | Approved |
| FR-011 | Pertes et rapprochements d'une même session s'attendent ; aucun ordre d'arrivée ne permet de dépasser le reste imputable. | Approved |
| FR-012 | L'annulation retire l'échéance d'effacement d'une photo de reçu encore présente. | Approved |
| FR-013 | Chaque demande, refus, validation et annulation est tracée au journal d'audit, sans donnée du payeur. | Approved |
| FR-014 | L'écran des écarts montre les pertes en vigueur, permet la demande groupée et la demande d'annulation, et explique chaque refus. | Approved |

### Non-Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| NFR-001 | Sous 50 demandes simultanées de perte, d'annulation et de rapprochement sur une session : 0 perte au-delà du reste imputable, 0 achat à la fois rapproché et en perte, 0 écart au grand livre. | Approved |
| NFR-002 | Une demande ou une validation répond en moins de 1 seconde pour une session de 500 achats, dans 95 % des cas. | Approved |
| NFR-003 | Tout texte nouveau existe dans les cinq langues, sans clé manquante. | Approved |

### Constraints

| ID | Constraint | Status |
|---|---|---|
| C-001 | Le plafond d'ADR-426 est conservé, jamais relevé. | Approved |
| C-002 | Les ajouts au contrat sont ignorables par les applications actuelles et strictement nécessaires ; aucun retrait, aucun droit élargi ; la liste exacte est présentée au porteur avant toute fusion. | Approved |
| C-003 | La liste fermée des annulations (ADR-447) ne s'ouvre qu'à une perte « Autre », sous une preuve écrite par la base dans la même transaction ; aucun autre `ADJUSTMENT`, aucune annulation d'annulation. | Approved |
| C-004 | La SPEC (§3.4, §5.3, §11.3) est réécrite avant le code. | Approved |
| C-005 | Une migration déjà livrée n'est jamais modifiée ; les fichiers SQL générés passent par leur générateur. | Approved |
| C-006 | Les fichiers touchant l'argent et les droits de la base sont relus par une personne avant la fusion. | Approved |

### Key Entities

- **Perte** : écriture, montant, session, moyen, achats couverts, demandeur, valideur, motif.
- **Annulation de perte** : perte annulée, écriture inverse, demandeur, valideur, motif.
- **Reste imputable** : calculé à chaque demande et à chaque validation, jamais saisi.

## Success Criteria *(mandatory)*

- **SC-001** : dans 100 % des ordres d'événements testés (rapprochement, perte, annulation), le payeur supporte exactement l'argent jamais arrivé, ni plus, ni moins, une fois tous les achats soldés.
- **SC-002** : aucun achat jamais reçu ne reste sans issue possible.
- **SC-003** : une perte dont l'argent arrive se corrige en deux gestes (annuler à deux, rapprocher), sans intervention technique.
- **SC-004** : OP-N384 et OP-N386 sont levés.

## Assumptions

- Les rôles, la reconnexion et la durée d'une demande sont ceux de la perte actuelle.
- Une perte peut encore être plus petite que l'achat, comme aujourd'hui, dans une perte simple.
- Une perte ou son annulation se fait pendant l'événement ou son rapprochement (`LIVE`, `RECONCILING`). Au règlement, l'argent en transit doit être à zéro et plus aucun dépôt n'est admis : une annulation y rouvrirait une dette que rien ne solderait.

## Out of Scope

- Achat « Autre » saisi par erreur au guichet (seule la recharge en espèces se corrige, mission RE).
- Relevés des comptes de réception et leur import.
- Frais du partenaire sur un achat « Autre » annulé (OP-N460).
