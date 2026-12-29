# Mission Specification: Annulation et correction d'une recharge en espèces

**Mission Branch**: `feat/annulation-recharge-especes`
**Created**: 2026-12-29
**Status**: Draft
**Input**: Mission RE de `PROMPTS-A-ENVOYER.md` ; ADR-471 ; OP-N430 (première moitié, bloque la production), OP-N452 ; décisions du porteur du 29/12/2026.

Une recharge en espèces mal saisie n'a aujourd'hui aucune correction : la base refuse de l'annuler (ADR-447). Le guichet doit pouvoir la **corriger** ou l'**annuler**, toujours à deux personnes et devant le festivalier.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Recharge erronée** | Recharge en espèces dont le montant saisi n'est pas celui reçu | « remboursement » |
| **Correction** | Bonne recharge écrite et recharge erronée annulée, en une seule opération | « modification » (rien ne se modifie dans le grand livre) |
| **Annulation totale** | Recharge erronée annulée sans la remplacer | « remboursement » (aucun solde ne se rembourse, SPEC §8.5) |
| **Superviseur** | `SUPERVISOR` de l'événement, autre personne que le caissier | « valideur » seul |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Corriger un montant trop grand (Priority: P1)

Le caissier a tapé 100 000 au lieu de 10 000. Le festivalier est encore là. Le caissier relit le bracelet, choisit la recharge, saisit le bon montant ; un superviseur valide sur place.

**Why this priority**: c'est l'erreur la plus probable, et la première recharge d'un bracelet perd aussitôt frais d'activation et caution : une annulation simple y serait refusée.

**Independent Test**: première recharge de 100 000 avec 500 de frais et 1 000 de caution, corrigée à 10 000 : solde 8 500, caisse 10 000.

**Acceptance Scenarios**:

1. **Given** une recharge de 100 000 sur un bracelet dont 1 500 ont été pris (frais, caution), **When** elle est corrigée à 10 000 avec un superviseur, **Then** le solde payé est 8 500, la caisse théorique contient 10 000, frais et caution sont inchangés.
2. **Given** la même recharge et 6 000 déjà dépensés, **When** elle est corrigée à 10 000, **Then** la correction est acceptée et le solde payé est 2 500.
3. **Given** la même recharge et 20 000 déjà dépensés, **When** elle est corrigée à 10 000, **Then** elle est refusée et rien n'est écrit.
4. **Given** un montant corrigé égal ou supérieur à l'ancien, nul ou négatif, **When** la correction est demandée, **Then** elle est refusée ; s'il manque de l'argent, le caissier fait une seconde recharge.

---

### User Story 2 - Annuler entièrement une recharge (Priority: P1)

Le caissier a rechargé le mauvais bracelet, ou n'a finalement pas reçu l'argent.

**Why this priority**: la correction ne couvre pas une recharge qui n'aurait pas dû exister.

**Independent Test**: recharge de 5 000 sur un bracelet déjà actif, annulée : solde et caisse reviennent à leur valeur d'avant.

**Acceptance Scenarios**:

1. **Given** une recharge de 5 000 dont le portefeuille a encore au moins 5 000 payés, **When** elle est annulée avec un superviseur, **Then** le solde payé et la caisse baissent de 5 000.
2. **Given** un solde payé plus petit que la recharge, **When** l'annulation est demandée, **Then** elle est refusée, avec un message qui propose la correction.
3. **Given** une recharge déjà corrigée ou annulée, **When** une seconde annulation est demandée, **Then** elle est refusée.

---

### User Story 3 - Empêcher la fraude (Priority: P1)

Ni un caissier seul, ni un superviseur seul ne retire l'argent d'un portefeuille sous le nom d'une correction, et la base refuse toute annulation sans preuve enregistrée. Limite acceptée par le porteur (29/12/2026) : le PIN du superviseur est vérifié hors de la base, donc une API entièrement compromise pourrait fabriquer cette preuve, comme pour toutes les validations sur place.

**Why this priority**: un caissier seul pourrait garder l'argent sans écart de caisse.

**Independent Test**: chaque condition retirée une à une fait refuser l'opération, y compris par une écriture directe avec le rôle de l'application.

**Acceptance Scenarios**:

1. **Given** aucune validation d'un superviseur, ou une validation donnée par le caissier lui-même, déjà utilisée, expirée ou donnée pour un autre montant ou une autre recharge, **When** l'opération est demandée, **Then** elle est refusée.
2. **Given** une session de caisse fermée, celle d'un autre caissier, ou un autre terminal, **When** l'opération est demandée, **Then** elle est refusée.
3. **Given** un bracelet non lu, ou qui n'est pas celui de la recharge, **When** l'opération est demandée, **Then** elle est refusée.
4. **Given** le rôle applicatif de la base, **When** il annule directement une recharge en espèces sans ces preuves, **Then** la base refuse.

---

### User Story 4 - Prévenir le festivalier (Priority: P2)

Le festivalier qui a un compte reçoit un message WhatsApp ou SMS, et voit l'opération dans son historique.

**Why this priority**: il peut contester un retrait qu'il n'a pas demandé ; la protection principale reste sa présence.

**Independent Test**: correction sur un portefeuille rattaché : un seul message part ; sur un bracelet anonyme : aucun.

**Acceptance Scenarios**:

1. **Given** un compte au téléphone vérifié, **When** une recharge est corrigée ou annulée, **Then** un seul message part, avec l'événement, l'ancien montant et le nouveau (ou « annulée »), dans la langue du festivalier, à défaut en français.
2. **Given** un envoi impossible ou en échec, **When** la correction est faite, **Then** elle reste valable et l'échec est visible de l'exploitant.
3. **Given** un bracelet sans compte, **When** la correction est faite, **Then** aucun message ne part.

### Edge Cases

- **Même demande reçue deux fois** (réseau coupé) : une seule écriture, même réponse.
- **Vente concurrente** pendant la correction : l'une attend l'autre ; le solde n'est jamais négatif.
- **Plafonds** : la bonne recharge ne doit pas être refusée parce que la mauvaise, encore présente un instant, compte dans le plafond de solde ou le plafond mensuel.
- **Comptage déjà fait** : la correction rend le comptage périmé, un nouveau est demandé (ADR-421).
- **Fermeture en même temps que la correction** : l'une attend l'autre ; jamais de correction sur une session fermée.
- **Correction d'une correction** : permise, aux mêmes conditions et avec une nouvelle validation.
- **Bracelet bloqué, perdu ou remplacé** : refus.
- **Événement en clôture** (`CLOSING`) : annulation totale possible, correction refusée, car aucune recharge n'y est admise.
- **Terminal hors ligne, ou passerelle qui détient l'autorité de débit** : refus.
- **Contestation du festivalier après son départ** : hors mission ; l'erreur reste un écart de caisse.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-001 | Le caissier peut corriger une recharge en espèces en donnant le bon montant, entier, strictement positif et strictement plus petit que l'ancien. | Approved |
| FR-002 | Une correction écrit la bonne recharge et annule la recharge erronée en une seule opération : tout est écrit, ou rien. | Approved |
| FR-003 | Le caissier peut annuler en entier une recharge en espèces, sans la remplacer. | Approved |
| FR-004 | L'annulation est l'inverse exact de la recharge erronée ; frais d'activation, caution, achats et crédits offerts ne sont pas modifiés. | Approved |
| FR-005 | L'opération est refusée si elle rendait le solde payé négatif ; le refus indique si une correction reste possible, sans jamais donner le théorique de la caisse. | Approved |
| FR-006 | Un superviseur de l'événement, distinct du caissier, valide sur place chaque opération ; sa validation sert une seule fois et vaut pour cette recharge et ce montant seulement. | Approved |
| FR-007 | L'opération n'est possible que tant que la session de caisse de la recharge est ouverte, au même terminal, par le caissier de cette session. | Approved |
| FR-008 | Le bracelet est relu ; il doit être celui du portefeuille rechargé, et actif. | Approved |
| FR-009 | L'opération n'existe qu'en ligne, au central. | Approved |
| FR-010 | Une recharge ne s'annule qu'une fois ; la même demande rejouée rend la même réponse sans rien écrire. | Approved |
| FR-011 | La base refuse par elle-même toute annulation d'une recharge en espèces qui ne respecte pas FR-004, FR-006, FR-007 et FR-010, quelle que soit la voie d'écriture. | Approved |
| FR-012 | La recharge annulée ne compte plus dans le plafond mensuel du portefeuille, l'assiette des frais du partenaire, les totaux de recharges des écrans, ni les relevés de recharges nettes. | Approved |
| FR-013 | Un comptage antérieur à l'opération est périmé ; la caisse ne se ferme pas sans nouveau comptage. | Approved |
| FR-014 | Le festivalier dont le portefeuille a un compte au téléphone vérifié reçoit un seul message, par WhatsApp ou à défaut par SMS, renvoyé si l'issue de l'envoi est inconnue (doublon rare accepté) ; un échec d'envoi n'annule jamais l'opération. | Approved |
| FR-015 | Le message ne contient ni solde, ni nom, ni lien ; il porte l'événement, l'ancien montant et le nouveau, ou « annulée ». | Approved |
| FR-016 | L'historique du festivalier montre la recharge erronée, son annulation et la bonne recharge, liées entre elles. | Approved |
| FR-017 | Chaque opération est tracée au journal d'audit : caissier, superviseur, terminal, session, ancienne et nouvelle recharge, montants, motif ; chaque refus d'un superviseur aussi. | Approved |
| FR-018 | Un superviseur et l'administrateur de l'organisateur peuvent voir la liste des corrections d'un événement, par caissier et par superviseur. | Approved |
| FR-019 | Le caissier choisit un motif dans une liste fermée : montant mal saisi, mauvais bracelet, argent non reçu. | Approved |
| FR-020 | Dans tous les cas, le compte rattaché au portefeuille reçoit une notification dans l'application : liste, nombre de non lues, marquage comme lue (porteur, 29/12/2026). | Approved |
| FR-021 | Une alerte au texte général part aussi vers les téléphones enregistrés du compte ; elle est éteinte tant qu'aucune clé de fournisseur n'est posée (porteur, 29/12/2026). | Approved |

### Non-Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| NFR-001 | 95 % des corrections répondent en moins de 1 seconde, avec 50 terminaux actifs. | Approved |
| NFR-002 | La mission ajoute moins de 5 % au temps médian d'une vente et d'une recharge ordinaire. | Approved |
| NFR-003 | Sous 100 corrections et ventes concurrentes sur un même portefeuille : 0 solde négatif, 0 double annulation, 0 écart au grand livre. | Approved |
| NFR-004 | 95 % des messages sont remis au fournisseur d'envoi en moins de 2 minutes ; 5 essais au plus. | Approved |
| NFR-005 | Tout texte nouveau existe dans les cinq langues, sans clé manquante. | Approved |

### Constraints

| ID | Constraint | Status |
|---|---|---|
| C-001 | Espèces seulement : l'achat « Autre » reste sans voie de correction et est noté comme point ouvert. | Approved |
| C-002 | Aucun ajout au contrat d'API ne casse un terminal ou une application existants ; tout ajout est présenté au porteur avant d'être codé. | Approved |
| C-003 | La liste fermée des annulations (ADR-447) ne s'ouvre qu'à la recharge en espèces ; aucun autre type, aucune annulation d'annulation. | Approved |
| C-004 | La SPEC (§3.4, §5.3, §6.3, §11.2) est réécrite avant le code. | Approved |
| C-005 | Aucun faux canal d'envoi en production ; aucun envoi payant réel sans accord du porteur. | Approved |
| C-006 | Les fichiers touchant l'argent et les droits de la base sont relus par une personne avant la fusion. | Approved |
| C-007 | Une migration déjà livrée n'est jamais modifiée. | Approved |

### Key Entities

- **Recharge erronée** : montant, portefeuille, session de caisse, terminal, caissier.
- **Correction de recharge** : lie la recharge erronée, son annulation, la bonne recharge s'il y en a une, le caissier, le superviseur, le motif et la date.
- **Validation du superviseur** : personne, recharge visée, montant, usage unique.
- **Message au festivalier** : destinataire, canal, état d'envoi.

## Success Criteria *(mandatory)*

- **SC-001** : une erreur de montant découverte devant le festivalier se corrige en moins d'une minute, superviseur compris.
- **SC-002** : après une correction, la caisse se ferme sans écart dû à l'erreur, dans 100 % des cas testés.
- **SC-003** : 0 correction possible par une seule personne, dans tous les cas de refus de la User Story 3.
- **SC-004** : la première moitié d'OP-N430 est levée, et OP-N452 aussi.

## Assumptions

- Le pilote utilise le modèle où la plateforme tient les fonds ; la correction suit la même conversion que la recharge.
- Les autres motifs de refus existants d'une recharge (devise, mode du terminal, droits) s'appliquent.
- L'application du terminal et celle du festivalier sont développées par d'autres équipes : la mission livre le serveur, le contrat et une note à ces équipes.
- L'envoi WhatsApp réel dépend d'un modèle de message accepté par Meta ; ce délai ne bloque pas la livraison du reste.
- Le coût des messages suit le compte déjà utilisé pour chaque canal ; à confirmer au plan.

## Out of Scope

- Achat payé par un moyen « Autre » ; recharge en ligne ; remboursement d'un solde ; correction après la fermeture de la caisse ou le départ du festivalier.
- Seconde moitié d'OP-N430 : retrait d'un événement accepté.
- Bonus de recharge (mission BP) : elle devra annuler le bonus d'une recharge corrigée.
