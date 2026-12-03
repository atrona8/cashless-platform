# Mission Specification: Passerelle locale reportée en V2 (mission A de la refonte SPEC 2.0)

**Mission Branch**: `feat/passerelle-v2`
**Created**: 2026-12-01
**Status**: Draft
**Input**: User description: "Passerelle locale reportée en V2 (SPEC 2.0 §9, ADR-304 P10) : code gardé et désactivé ; inscription d'une passerelle refusée par une garde en base ; autorité de débit toujours `CENTRAL` ; opérations de la passerelle marquées V2 dans `openapi.yaml` (gardées, pas retirées) ; `sync_protocol.md` aligné (recharge espèces hors ligne retirée : §5.4, §7.5, §8, §11 cas 22 et 39) ; job `gateway-e2e` sorti des tests V1 ; hors ligne des stands gardé dans ses limites."

La V1 devait pouvoir installer sur le site une **passerelle locale** : un mini-PC qui prend l'autorité de débit quand
Internet est coupé, sert les ventes, les recharges en espèces et le guichet, puis renvoie ses écritures au central
(mission 8). La SPEC 2.0 (ADR-304, décision P10 du 30/11/2026) la **reporte en V2** : en V1, pendant une coupure
d'Internet du site, les stands vendent hors ligne dans leurs limites, et le guichet, le QR et l'app s'arrêtent.

Cette mission est la mission A de la refonte (ADR-307). Elle désactive la passerelle sans supprimer son code, et retire
la recharge en espèces hors ligne des terminaux. Elle reporte dans `SPECIFICATION.md` les passages correspondants de la
SPEC 2.0 cible (`docs/SPECIFICATION-2.0-CIBLE.md`).

Décisions du porteur du 01/12/2026 (Decision Moments de cette mission) :
1. **Désactivation à tous les niveaux** : la base refuse l'inscription d'une passerelle ; les opérations de la
   passerelle sont refusées à l'exécution ; le processus de la passerelle refuse de démarrer en configuration de
   production. C'est un renforcement de sécurité (surface réduite).
2. **Recharge en espèces hors ligne retirée du code dès cette mission** : un lot de terminal qui en porte une est
   refusé, et le réglage qui l'autorisait disparaît.
3. **Le job de CI de bout en bout de la passerelle est retiré** ; ses tests restent dans le dépôt, lançables à la main.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Passerelle locale** | Mini-PC sur le site, sur le réseau des terminaux, qui peut détenir l'autorité de débit (V2) | « edge » en prose, « serveur local » |
| **Autorité de débit** | Système seul autorisé à débiter les portefeuilles d'un événement : le central ou la passerelle | « maître », « leader » |
| **Inscription d'une passerelle** | Enregistrement d'une passerelle pour un événement, préalable à toute bascule | « enrôlement » (réservé aux terminaux) |
| **Opérations de la passerelle** | Opérations du contrat qui servent la bascule d'autorité et la réplication avec une passerelle | — |
| **Hors ligne des stands** | Ventes et annulations autorisées par un terminal sans réseau, dans ses limites, puis transmises en lot | « mode dégradé » |
| **Recharge en espèces hors ligne** | Recharge `TOPUP_CASH` faite par un terminal sans réseau et transmise en lot | — |
| **V2** | Fonction gardée dans le dépôt, désactivée en V1 | « supprimé » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Aucune passerelle ne peut être inscrite en V1 (Priority: P1)

Un exploitant tente d'inscrire une passerelle pour un événement, par l'outil d'administration de la passerelle ou
directement en base. L'inscription est refusée, quel que soit son rôle, et l'autorité de débit de l'événement reste au
central.

**Why this priority**: c'est la règle centrale de la mission : sans passerelle inscrite, aucune bascule d'autorité n'est
possible.

**Independent Test**: appeler l'inscription avec des paramètres valides et constater le refus, puis vérifier que
l'autorité de l'événement est toujours le central.

**Acceptance Scenarios**:

1. **Given** un événement `LIVE` et un exploitant habilité, **When** il inscrit une passerelle avec des paramètres
   valides, **Then** l'inscription est refusée avec un motif qui nomme le report en V2, et rien n'est écrit.
2. **Given** un événement quelconque, **When** on lit son autorité de débit, **Then** elle est toujours le central.

---

### User Story 2 - Les opérations de la passerelle sont refusées (Priority: P1)

Un client appelle une opération de bascule d'autorité ou de réplication avec une passerelle. L'API refuse l'appel avec
une réponse stable qui indique que la fonction est réservée à la V2. Le contrat marque ces opérations V2.

**Why this priority**: ces opérations ne doivent plus être un point d'entrée en V1.

**Independent Test**: appeler chacune des opérations concernées avec une requête par ailleurs valide et constater le
refus documenté.

**Acceptance Scenarios**:

1. **Given** un client authentifié, **When** il demande une bascule d'autorité vers une passerelle, **Then** la demande
   est refusée et aucune demande d'approbation n'est créée.
2. **Given** une requête de réplication ou de remise de lot de passerelle, **When** elle arrive à l'API, **Then** elle
   est refusée avec la réponse documentée dans le contrat.

---

### User Story 3 - Le processus de la passerelle ne démarre pas en production (Priority: P1)

Un exploitant lance le processus de la passerelle avec une configuration de production. Le processus refuse de
démarrer et nomme la raison (passerelle reportée en V2).

**Why this priority**: règle « aucun faux en production » étendue à une fonction désactivée.

**Independent Test**: démarrer le processus avec une configuration de production et constater le refus ; le démarrer
hors production et constater qu'il démarre (tests manuels de la passerelle).

**Acceptance Scenarios**:

1. **Given** une configuration de production, **When** le processus de la passerelle démarre, **Then** il s'arrête
   avant d'ouvrir un port, avec un message qui nomme le report en V2.

---

### User Story 4 - La recharge en espèces hors ligne est refusée (Priority: P1)

Un terminal transmet un lot qui contient une recharge en espèces faite hors ligne. Le serveur refuse cette opération
du lot ; les ventes et annulations hors ligne du même lot sont traitées comme avant. Le réglage qui autorisait la
recharge hors ligne n'existe plus et n'apparaît plus dans la configuration servie aux terminaux.

**Why this priority**: la SPEC 2.0 retire la recharge en espèces hors ligne ; le guichet est toujours en ligne.

**Independent Test**: transmettre un lot mêlant une vente hors ligne et une recharge en espèces hors ligne ; constater
que la vente est acceptée et la recharge refusée, sans écriture.

**Acceptance Scenarios**:

1. **Given** un lot avec une vente et une recharge en espèces hors ligne, **When** le serveur le traite, **Then** la
   vente est acceptée et la recharge refusée avec un motif stable, sans écriture.
2. **Given** la politique hors ligne d'un organisateur, d'un événement ou d'un terminal, **When** on la lit ou la
   modifie, **Then** elle ne porte plus d'autorisation de recharge en espèces hors ligne.

---

### User Story 5 - La documentation normative dit la même chose que le code (Priority: P2)

Un développeur d'une équipe cliente lit `sync_protocol.md` et `SPECIFICATION.md`. Il y trouve la V1 sans passerelle :
autorité toujours au central, hors ligne des stands limité aux ventes et annulations, passerelle décrite comme V2.

**Why this priority**: l'ordre de priorité de `CLAUDE.md` exige que tests, contrat et protocole concordent avec la SPEC.

**Independent Test**: relire les sections alignées et vérifier qu'aucune ne décrit encore la passerelle ou la recharge
en espèces hors ligne comme une fonction de la V1.

**Acceptance Scenarios**:

1. **Given** `sync_protocol.md`, **When** on lit §5.4, §7.5, §8 et les cas 22 et 39, **Then** la recharge en espèces
   hors ligne n'y figure plus comme permise, et §9 est marqué V2.
2. **Given** `SPECIFICATION.md`, **When** on lit les sections de périmètre, d'architecture et du hors ligne, **Then**
   elles reprennent la SPEC 2.0 cible pour la passerelle.

### Edge Cases

- Une passerelle déjà inscrite dans une base de test ou de démonstration : elle ne peut plus obtenir l'autorité ; la
  mission ne supprime pas la ligne (pas de reprise de données, aucune production).
- Un lot de terminal qui ne contient **que** des recharges en espèces hors ligne : chaque opération est refusée, le lot
  est traité sans erreur globale.
- Un terminal à jour qui reçoit encore l'ancien réglage dans un snapshot antérieur : la recharge hors ligne qu'il
  tenterait est refusée au serveur.
- La lecture de l'autorité de débit d'un événement reste servie et répond toujours « central ».
- Les tests de la passerelle lancés à la main hors production continuent de démarrer le processus.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Inscription refusée en base | En tant que porteur, je veux que la base refuse toute inscription d'une passerelle et toute bascule de l'autorité vers une passerelle, quel que soit le rôle applicatif, avec un motif stable qui nomme le report en V2 ; hors production seulement, le propriétaire de la base peut ouvrir la garde pour les tests (décision D1 du plan, 01/12/2026, ADR-308). (US1) | High | Open | [build] | no |
| FR-002 | Autorité toujours au central | En tant que porteur, je veux qu'aucun événement ne puisse passer l'autorité de débit à une passerelle en V1 ; la lecture de l'autorité répond toujours « central ». (US1) | High | Open | [build] | no |
| FR-003 | Opérations de la passerelle refusées | En tant que porteur, je veux que la demande de bascule d'autorité et les cinq opérations de la passerelle (remise courante, accusé, rendu, flux de réplication, lot de la passerelle) soient refusées à l'exécution avec une réponse stable, sans effet. (US2) | High | Open | [build] | no |
| FR-004 | Contrat marqué V2 | En tant que développeur client, je veux que ces opérations soient marquées V2 dans le contrat, avec leur réponse de refus documentée, sans être retirées. (US2) | High | Open | [build] | no |
| FR-005 | Démarrage refusé en production | En tant que porteur, je veux que le processus de la passerelle refuse de démarrer en configuration de production, avant d'ouvrir un port, en nommant le report en V2. (US3) | High | Open | [build] | no |
| FR-006 | Recharge espèces hors ligne refusée | En tant que porteur, je veux que toute recharge en espèces hors ligne transmise dans un lot de terminal soit refusée avec un motif stable, sans écriture, sans affecter les autres opérations du lot. (US4) | High | Open | [build] | no |
| FR-007 | Réglage de recharge hors ligne retiré | En tant que porteur, je veux que l'autorisation de recharge en espèces hors ligne reste figée à faux dans la politique hors ligne et soit marquée obsolète au contrat (champ obligatoire gardé, décision D5 du plan, 01/12/2026). (US4) | High | Open | [build] | no |
| FR-008 | Protocole hors ligne aligné | En tant que développeur client, je veux que `sync_protocol.md` décrive la V1 sans passerelle et sans recharge en espèces hors ligne (§5.4, §7.5, §8, §9 marqué V2, cas 22 et 39). (US5) | Medium | Open | [build] | no |
| FR-009 | SPEC incorporée | En tant que porteur, je veux que les passages de la SPEC 2.0 cible sur la passerelle et le hors ligne soient reportés dans `SPECIFICATION.md` dans cette mission (ADR-307). (US5) | Medium | Open | [build] | no |
| FR-010 | CI sans la passerelle | En tant que porteur, je veux que la CI ne lance plus les preuves de bout en bout de la passerelle ; ces tests restent dans le dépôt, lançables à la main. (US3) | Medium | Open | [build] | no |
| FR-011 | Dette de la passerelle reclassée | En tant que porteur, je veux que les points ouverts hérités de la passerelle (OP-N100 à OP-N113) soient reclassés V2 dans `POINTS_OUVERTS.md`, sans être levés. (US5) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Hors ligne des stands inchangé | 100 % des scénarios existants de vente et d'annulation hors ligne restent verts, sans changement de leurs résultats attendus. | Non-régression | High | Open |
| NFR-002 | Aucune écriture sur un refus | 0 écriture comptable, 0 demande d'approbation et 0 changement d'autorité après un refus de FR-001, FR-003 ou FR-006, vérifié par test. | Intégrité | High | Open |
| NFR-003 | Durée de la CI | La durée totale de la CI d'une PR ne dépasse pas celle d'avant la mission (référence : environ 40 min pour le job le plus long). | Exploitation | Low | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Code de la passerelle gardé | Aucun fichier, objet de base ou test de la passerelle n'est supprimé ; la désactivation se fait par des gardes. | Périmètre | High | Open |
| C-002 | Migrations nouvelles seulement | Les changements de base passent par de nouvelles migrations au premier numéro libre ; aucune migration existante ni `.sql` généré n'est modifié (générateurs seulement). | Architecture | High | Open |
| C-003 | Contrat : retraits autorisés par ADR-307 | Le contrat change seulement pour les opérations de la passerelle (marquage V2, réponse de refus) et le retrait du réglage de recharge hors ligne ; `contract-baseline.json` cite ADR-307 ; les équipes clientes sont prévenues avant la fusion. | Contrat | High | Open |
| C-004 | Aucun faux ni fonction désactivée en production | Le refus de démarrer en production est prouvé par un test (règle 2 de `CLAUDE.md`). | Sécurité | High | Open |
| C-005 | Hors périmètre | Remboursements, espèces à rendre et casse (mission B), guichet et moyen « Autre » (mission C), droits du personnel (mission E) ne sont pas modifiés. | Périmètre | High | Open |
| C-006 | Écart de sécurité soumis avant d'être codé | Tout écart au plan qui affaiblirait la sécurité est soumis au porteur avant d'être codé (règle du 13/10/2026). | Sécurité | High | Open |

### Key Entities *(include if the mission involves data)*

- **Passerelle** : passerelle inscrite pour un événement (rôle, matériel, clés du site) ; gardée, plus jamais créée en V1.
- **Autorité de débit** : détenteur de l'autorité pour un grand livre d'événement ; toujours le central en V1.
- **Politique hors ligne** : autorisation et plafonds du hors ligne par organisateur, événement et terminal ; perd
  l'autorisation de recharge en espèces.
- **Lot de terminal** : opérations hors ligne transmises par un terminal ; les recharges en espèces y sont refusées.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des tentatives d'inscription d'une passerelle sont refusées, et l'autorité de 100 % des événements reste au central. — [build] · no-op passable: no
- **SC-002**: 100 % des appels aux six opérations refusées reçoivent la réponse documentée, sans aucun effet. — [build] · no-op passable: no
- **SC-003**: Le processus de la passerelle refuse de démarrer dans 100 % des démarrages en configuration de production. — [build] · no-op passable: no
- **SC-004**: 100 % des recharges en espèces hors ligne transmises sont refusées, et 100 % des ventes et annulations hors ligne des mêmes lots restent traitées comme avant. — [build] · no-op passable: no
- **SC-005**: 0 passage de `sync_protocol.md` ou de `SPECIFICATION.md` ne décrit encore la passerelle ou la recharge en espèces hors ligne comme une fonction de la V1. — [build] · no-op passable: no

## Assumptions

- Aucune passerelle n'existe en production : la désactivation se fait sans reprise de données.
- La lecture de l'autorité de débit (`getDebitAuthority`) reste servie et répond toujours « central » : elle n'est pas
  une opération de la passerelle au sens de FR-003. Le plan confirme ce choix au vu des appelants.
- Le code HTTP et le code d'erreur exacts du refus (FR-001, FR-003, FR-006) sont fixés au plan, en réutilisant si
  possible un code existant du contrat.
- Les effets argent de la recharge hors ligne (espèces à rendre, cas 22) partent avec la mission B ; cette mission ne
  modifie que le refus en amont.
- La recharge en espèces en ligne au guichet reste inchangée jusqu'à la mission C.
