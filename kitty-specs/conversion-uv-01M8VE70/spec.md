# Mission Specification: Conversion de la monnaie en UV sur un compte de la plateforme (mission J de la refonte SPEC 2.0)

**Mission Branch**: `feat/conversion-uv`
**Created**: 2026-12-02
**Status**: Draft
**Input**: User description: "Conversion de la monnaie en UV sur un compte de la plateforme (besoin du porteur du 02/12/2026 ; SPEC 2.0 §5, §6.5, §8.5, §11 ; ADR-48, ADR-70, ADR-275, ADR-294, ADR-302) : tout achat d'UV (guichet CASH et OTHER, app, PSP) crédite un compte de la plateforme qui reçoit l'argent du festivalier ; une écriture de conversion explicite, dans la même transaction, échange cet argent contre des UV au taux fixe 1 UV = 1 FCFA (la base reste en XOF) ; la plateforme est l'émetteur des UV et le détenteur des fonds ; organisateurs et commerçants payés par versements depuis ce compte ; aucune règle du réseau limité affaiblie."

Dans la SPEC 2.0 cible, l'argent d'un achat d'UV va chez le prestataire (achats par PSP, comptes marchands au
détenteur des fonds, ADR-70) ou chez le détenteur du guichet (espèces et « Autre »), et deux détenteurs se compensent
(ADR-294). Le porteur a décidé le 02/12/2026 que **tout l'argent des festivaliers arrive sur un compte de la
plateforme**, qui l'**échange contre des UV** par une écriture explicite : la plateforme devient le seul émetteur des
UV et le seul détenteur des fonds. Objectif du porteur : rester hors du régime de la monnaie électronique ; la
qualification dépend toutefois des règles du réseau limité (§6.5) et non du nom de l'unité, et l'avis écrit du juriste
reste exigé avant la production (OP-B3).

Cette mission est la mission J de la refonte. Elle passe après B et avant C, qui en hérite (puis F et H).

Décisions du porteur du 02/12/2026 (Decision Moments de cette mission) :
1. **« Nous » = la plateforme** : un compte de la plateforme pour tous les prestataires (`01M8VE7SJ812B95DM00RBAKBB1`).
2. **Guichet encaisseur pour la plateforme** : chaque achat d'UV au guichet crée une dette du détenteur du guichet
   envers la plateforme, qu'il lui verse (`01M8VEEAQA2A1JX8ABNM757KDT`).
3. **La plateforme paie le prestataire**, un versement par événement ; le prestataire paie ses organisateurs et
   commerçants hors du système (`01M8VEJSA8NZ72TY0566EGPCWD`). Question pour le juriste : le prestataire redevient un
   intermédiaire qui détient des fonds de tiers.
4. **Résumé d'intention confirmé** (`01M8VEP31BVH5C62E9Q6WYYYF6`).

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Plateforme** | Exploitant du système, au-dessus de tous les prestataires ; seul émetteur des UV et seul détenteur des fonds | « opérateur » (désigne le prestataire) |
| **Prestataire** | Société cashless cliente de la plateforme, qui sert des organisateurs | « plateforme » |
| **Compte de la plateforme** | Compte réel (banque, Wave, PSP) au nom de la plateforme, par devise, qui reçoit l'argent des festivaliers | « compte marchand du prestataire » |
| **Achat d'UV** | Échange par un festivalier d'argent contre des UV, au guichet ou dans l'app | « recharge » en prose client, « dépôt » |
| **Écriture de conversion** | Écriture qui transforme l'argent reçu par la plateforme en UV, au taux fixe 1 UV = 1 FCFA | « change », « taux de change » |
| **Dette du guichet** | Somme que le détenteur du guichet doit à la plateforme pour les achats d'UV qu'il a encaissés | « espèces dues » (retiré par B) |
| **Versement au prestataire** | Paiement de la plateforme au prestataire pour un événement | « remboursement » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Achat d'UV dans l'app sur le compte de la plateforme (Priority: P1)

Un festivalier achète 10 000 UV dans l'app avec Wave. Le paiement arrive sur le compte Wave de la plateforme. Dès la
confirmation du paiement, le système enregistre dans la même transaction l'argent reçu par la plateforme puis sa
conversion en 10 000 UV sur le portefeuille du festivalier.

**Why this priority**: c'est le flux principal de l'argent et la raison d'être de la mission.

**Independent Test**: confirmer un paiement par PSP : le grand livre montre l'argent reçu sur le compte de la
plateforme, l'écriture de conversion, et le portefeuille crédité du même montant en UV.

**Acceptance Scenarios**:

1. **Given** un paiement Wave de 10 000 FCFA confirmé, **When** le système l'enregistre, **Then** le compte de la
   plateforme est crédité de 10 000 FCFA, une écriture de conversion émet 10 000 UV, et le portefeuille affiche
   10 000 UV, dans une seule transaction.
2. **Given** un paiement non confirmé ou refusé, **When** le système le traite, **Then** aucune UV n'est émise.

---

### User Story 2 - Achat d'UV au guichet, encaissé pour la plateforme (Priority: P1)

Un festivalier paie 5 000 FCFA en espèces au caissier. Le système émet 5 000 UV sur son bracelet par une écriture de
conversion, et inscrit une dette de 5 000 FCFA du détenteur du guichet envers la plateforme. À la fermeture de caisse,
la dette de la session est arrêtée par moyen de paiement.

**Why this priority**: le guichet reste le premier lieu d'achat d'UV en festival.

**Independent Test**: enregistrer des achats en espèces, fermer la caisse : la dette du détenteur envers la
plateforme égale la somme des achats.

**Acceptance Scenarios**:

1. **Given** une session de caisse ouverte, **When** le caissier enregistre un achat de 5 000 FCFA en espèces,
   **Then** 5 000 UV sont émises et la dette du détenteur envers la plateforme augmente de 5 000 FCFA.
2. **Given** une session avec 50 000 FCFA d'espèces, **When** la caisse est fermée, **Then** la dette de la session
   est arrêtée à 50 000 FCFA (le moyen « Autre » et sa dette par moyen viennent avec la mission C, amendement du plan
   du 03/12/2026).

---

### User Story 3 - Le détenteur du guichet verse sa dette à la plateforme (Priority: P1)

Après l'événement, le détenteur du guichet verse à la plateforme ce qu'il lui doit. La plateforme enregistre la
réception ; la dette diminue d'autant. Tant qu'une dette reste ouverte, elle est visible et l'événement ne peut pas
être réglé.

**Why this priority**: sans réception, l'argent encaissé au guichet n'arrive jamais à l'émetteur.

**Independent Test**: enregistrer la réception d'un versement partiel puis du solde : la dette passe à zéro ; un
règlement tenté avec une dette ouverte est refusé.

**Acceptance Scenarios**:

1. **Given** une dette de 70 000 FCFA, **When** la plateforme enregistre une réception de 70 000 FCFA, **Then** la
   dette est soldée.
2. **Given** une dette encore ouverte, **When** l'organisateur tente de régler l'événement, **Then** c'est refusé avec
   un motif qui nomme la dette.

---

### User Story 4 - La plateforme verse sa part au prestataire (Priority: P2)

Quand l'événement est réglé, la plateforme verse au prestataire, en un versement, l'argent qui revient à ses
organisateurs, commerçants et à lui-même ; le prestataire les paie ensuite hors du système.

**Why this priority**: ferme la boucle de l'argent ; le calendrier et la validation détaillée viennent avec F.

**Independent Test**: régler un événement : un seul versement de la plateforme vers le prestataire,
égal à la somme des droits nets des commerçants, de l'organisateur et du prestataire (créance
restante comprise, retenue), à la précision de 3 décimales des taux ; la redevance de la plateforme
reste à part. *(Amendé le 04/12/2026, analyse I1 : l'ancienne formule « argent converti moins la
casse et les frais » n'était pas celle du code.)*

**Acceptance Scenarios**:

1. **Given** un événement réglé, **When** la plateforme prépare ses versements, **Then** un seul versement est dû au
   prestataire pour cet événement, et son montant est justifié écriture par écriture.

---

### User Story 5 - L'émission d'UV reste couverte (Priority: P1)

À tout instant, les UV en circulation égalent l'argent converti, moins les UV dépensées et la casse ; aucune UV n'est
émise sans argent reçu ou dû à la plateforme.

**Why this priority**: invariant financier central de l'émetteur ; c'est ce que le juriste et un auditeur vérifieront.

**Independent Test**: contrôle de cohérence exécuté sur le scénario de référence et après chaque parcours : écart nul.

**Acceptance Scenarios**:

1. **Given** n'importe quel état du grand livre, **When** le contrôle de couverture s'exécute, **Then** l'écart est nul.
2. **Given** une tentative d'émettre des UV sans écriture d'argent dans la même transaction, **When** elle est
   soumise, **Then** elle est refusée.

---

### User Story 6 - Documents et contrat alignés (Priority: P2)

`SPECIFICATION.md`, la SPEC 2.0 cible, les ADR et le contrat décrivent la plateforme comme émetteur et détenteur, la
conversion et la dette du guichet ; les équipes clientes sont prévenues des changements avant la fusion.

**Why this priority**: C, F et H partent de ce modèle.

**Independent Test**: un ADR remplace ADR-294 et modifie ADR-70 ; la note aux équipes liste chaque changement visible.

**Acceptance Scenarios**:

1. **Given** la PR de la mission, **When** on lit les documents, **Then** aucun ne décrit plus deux détenteurs ni des
   comptes marchands au nom du prestataire.

---

### Edge Cases

- Paiement PSP confirmé deux fois (webhook rejoué) : une seule conversion.
- Achat au guichet annulé dans la fenêtre d'annulation : la conversion et la dette s'annulent ensemble.
- Écart de caisse à la fermeture : imputé selon la règle existante, et la dette suit le compté.
- Événement sans aucun achat au guichet : aucune dette, règlement possible.
- Devise d'un événement différente de celle d'un autre événement : aucun refus ; la plateforme tient
  une position par devise (un compte et un grand livre par événement et par devise). *(Amendé le
  04/12/2026, analyse U1.)* Limite réalisée : `/platform/cash-position` renvoie 409 s'il y a
  plusieurs devises (OP-N238, décision du porteur à demander).
- Versement du détenteur supérieur à sa dette : refusé, ou l'excédent signalé, jamais converti en UV.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Compte de la plateforme par devise | En tant que plateforme, je veux un compte par devise qui reçoit l'argent de tous les achats d'UV, de tous les prestataires. (US1, US2) | High | Open | [build] | no |
| FR-002 | Écriture de conversion explicite | En tant qu'émetteur, je veux que chaque achat d'UV écrive, dans une seule transaction, l'argent reçu ou dû à la plateforme puis sa conversion en UV au taux fixe 1 UV = 1 FCFA. (US1, US2) | High | Open | [build] | no |
| FR-003 | Achats par PSP sur le compte de la plateforme | En tant que plateforme, je veux que les paiements par PSP arrivent sur les comptes marchands de la plateforme et soient convertis à la confirmation, une seule fois par paiement. (US1) | High | Open | [build] | no |
| FR-004 | Dette du guichet | En tant que plateforme, je veux que chaque achat d'UV au guichet en espèces inscrive une dette du détenteur du guichet envers la plateforme, arrêtée à la fermeture de caisse ; le moyen « Autre » suit le même modèle avec la mission C (amendement du 03/12/2026). (US2) | High | Open | [build] | no |
| FR-005 | Réception des versements du guichet | En tant que plateforme, je veux enregistrer la réception des versements du détenteur du guichet, qui diminuent sa dette sans jamais émettre d'UV. (US3) | High | Open | [build] | no |
| FR-006 | Règlement bloqué par une dette ouverte | En tant que plateforme, je veux que le règlement d'un événement soit refusé tant qu'une dette du guichet y reste ouverte. (US3) | High | Open | [build] | no |
| FR-007 | Versement unique au prestataire | En tant que plateforme, je veux préparer, à la fin de l'événement, un versement unique au prestataire, justifié écriture par écriture. (US4) | Medium | Open | [build] | no |
| FR-008 | Couverture de l'émission | En tant qu'émetteur, je veux un contrôle qui prouve à tout instant que les UV en circulation égalent l'argent converti moins les UV dépensées et la casse, et qu'aucune UV n'est émise sans argent dans la même transaction. (US5) | High | Open | [build] | no |
| FR-009 | Séparation par événement | En tant que plateforme, je veux que l'argent reçu soit suivi par événement dans le grand livre, pour qu'un événement ne finance jamais un autre. (US5) | High | Open | [build] | no |
| FR-010 | Détenteurs remplacés | En tant que porteur, je veux que la plateforme remplace les deux détenteurs d'ADR-294 et le prestataire comme titulaire des comptes marchands (ADR-70), par un nouvel ADR. (US6) | High | Open | [build] | no |
| FR-011 | Contrat et documents alignés | En tant qu'équipe cliente, je veux que le contrat, la baseline de stabilité, `SPECIFICATION.md`, la SPEC 2.0 cible et une note aux équipes décrivent le nouveau modèle. (US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Couverture exacte | Écart de couverture de l'émission égal à 0 FCFA sur 100 % du scénario de référence et des parcours d'achat. | Intégrité | High | Open |
| NFR-002 | Paiement inchangé | Le paiement au bracelet et par QR garde ses objectifs de latence actuels (serveur seul p95 ≤ 200 ms) et 100 % de ses scénarios verts. | Performance | High | Open |
| NFR-003 | Idempotence | 0 double conversion sur 100 rejeux d'un même paiement confirmé. | Fiabilité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Réseau limité intact | Aucune règle du §6.5 n'est affaiblie : ni retrait, ni remboursement, ni transfert entre festivaliers. | Réglementaire | High | Open |
| C-002 | Production fermée | Aucun achat d'UV n'est servi en production sans l'avis écrit du juriste (OP-B3) ; la mission ne lève pas ce blocage. | Réglementaire | High | Open |
| C-003 | Base en XOF | Le taux est fixe (1 UV = 1 FCFA) ; aucune unité de compte distincte ni taux paramétrable. | Périmètre | High | Open |
| C-004 | Écarts de sécurité soumis | Toute faiblesse nouvelle (concentration des fonds, dette du guichet non versée) est soumise au porteur au plan, avant d'être codée. | Sécurité | High | Open |
| C-005 | Périmètre des autres missions | Calendrier et validation des versements (F), portefeuille de l'app (H), détail du moyen « Autre » (C) restent à leurs missions, qui reprennent ce modèle. | Périmètre | High | Open |
| C-006 | Méthode commune | Migrations au premier numéro libre sans reprise de données ; `.sql` générés intouchés ; SQLSTATE libres hors `CL065` à `CL070` (OP-N219). | Méthode | High | Open |

### Key Entities *(include if the mission involves data)*

- **Compte de la plateforme** : un par devise ; reçoit l'argent des achats d'UV.
- **Écriture de conversion** : argent de la plateforme → UV du portefeuille, même transaction que la réception.
- **Dette du guichet** : par détenteur, session et moyen ; soldée par les réceptions.
- **Réception d'un versement du guichet** : diminue la dette.
- **Versement au prestataire** : un par événement réglé.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des achats d'UV des événements du modèle plateforme (`funds_model = PLATFORM`), quel que soit le lieu, passent par le compte de la plateforme et une écriture de conversion visible dans les lignes du grand livre ; le relevé CSV du festivalier n'en montre qu'une ligne (OP-N240) ; les événements `LEGACY` ne changent pas (amendé le 04/12/2026, analyse I3). — [build] · no-op passable: no
- **SC-002**: L'écart de couverture de l'émission est nul à tout instant sur l'ensemble des parcours. — [build] · no-op passable: no
- **SC-003**: 100 % des événements avec une dette de guichet ouverte sont refusés au règlement. — [build] · no-op passable: no
- **SC-004**: Chaque événement réglé donne exactement un versement au prestataire, justifié écriture par écriture. — [build] · no-op passable: no
- **SC-005**: Les parcours de paiement existants restent verts sans changement de résultat. — [ratchet] · no-op passable: yes (contrôle positif : SC-001 à SC-004 sur les mêmes fixtures)

## Assumptions

- B (retrait des remboursements) est faite avant : aucune sortie d'argent vers le festivalier hors caution.
- La casse acquise suit sa règle actuelle (compte légal de casse) ; sa destination entre plateforme et prestataire est
  précisée au plan d'après les règles de frais existantes.
- Les règles de frais existantes (commissions, frais PSP, redevance de la plateforme) s'appliquent sans changement de
  taux ; seul le titulaire de l'argent change.
- Un seul compte par devise suffit en V1 (XOF).
- Le juriste sera consulté sur : le montage plateforme émettrice, la dette du guichet, et le rôle du prestataire qui
  reçoit l'argent de ses commerçants (décision 3).
