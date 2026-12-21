# Mission Specification: Rattrapage de la SPEC 2.0 (mission RS)

**Mission Branch**: `feat/rattrapage-spec20`  
**Created**: 2026-12-21  
**Status**: Draft  
**Input**: User description: "Rattrapage de la SPEC 2.0 (mission RS) : guichet « Autre », caution, versements, rappels de clôture, et alignement des tests et du code sur la SPEC (ADR-408, ADR-411, ADR-412)."

## Contexte

Le tri du 18/12/2026 (ADR-408) a gardé des restes des missions C, D, F et G de la SPEC 2.0. Le 21/12/2026, le porteur les
regroupe en une seule mission, code compris, avant le modèle d'argent unique (MU), et adopte la règle R1 : la SPEC prime
sur les tests, le schéma et le contrat, qui s'alignent sur elle (ADR-411, ADR-412). La spécification, le plan et le
découpage de la mission C (`guichet-deux-detenteurs-01M9K9KD`, aucun code écrit) sont repris ici ; cette mission est close
comme « regroupée dans RS ».

## User Scenarios & Testing *(mandatory)*

### User Story 1 - La SPEC et le dépôt disent la même chose (Priority: P1)

Le porteur reçoit la liste de toutes les contradictions entre la SPEC en vigueur et les tests, le schéma réel et le contrat
d'API. Pour chacune, il voit la règle de la SPEC, ce que dit le dépôt, la correction proposée et si elle touche la sécurité.
Il valide la liste ; l'agent aligne les tests, le schéma et le code sur ce qu'il a validé.

**Why this priority**: La règle R1 n'a de sens que si le dépôt suit la SPEC. Les autres parties s'appuient sur une SPEC
qui fait foi.

**Independent Test**: L'inventaire existe, chaque ligne a une décision du porteur, et chaque ligne validée a un test qui
suit la SPEC.

**Acceptance Scenarios**:

1. **Given** une règle de la SPEC contredite par un test, **When** le porteur valide son alignement, **Then** le test est réécrit selon la SPEC, cite l'ADR de la règle et ADR-411, et passe.
2. **Given** une règle marquée « à coder » avec une autre mission, **When** l'inventaire est dressé, **Then** elle est listée comme écart connu et n'est pas alignée par RS.
3. **Given** un alignement qui élargirait un droit ou retirerait un contrôle, **When** il est proposé, **Then** il est marqué « sécurité » et n'est codé qu'après la décision du porteur.

---

### User Story 2 - Acheter des UV au guichet en espèces ou en « Autre » (Priority: P1)

Un caissier vend des UV contre des espèces ou contre un paiement fait hors du système (Wave, Orange Money, carte sur TPE,
virement, divers), avec une seule opération. Au-delà de 10 000, il joint une preuve ; au-delà de 50 000, un superviseur
approuve. À la fermeture, il déclare le total reçu par moyen ; la dette du guichet et les écarts suivent.

**Why this priority**: Le guichet ne sait aujourd'hui vendre qu'en espèces ; c'est le cas le plus fréquent sur le terrain.

**Independent Test**: Un achat « Autre » de 60 000 avec preuve et approbation crédite le bracelet, et la fermeture par
moyen solde la dette.

**Acceptance Scenarios**:

1. **Given** une session de caisse ouverte, **When** le caissier vend 5 000 UV en « Autre / Wave », **Then** le bracelet est crédité et le compte « Autre / Wave » de l'événement porte la dette du guichet.
2. **Given** un achat « Autre » de 20 000 sans preuve, **When** il est envoyé, **Then** il est refusé.
3. **Given** un achat de 60 000 sans jeton de superviseur, **When** il est envoyé, **Then** il est refusé.
4. **Given** l'ancienne opération des espèces, **When** un client l'appelle, **Then** elle n'existe plus au contrat.

---

### User Story 3 - Rendre la caution et confirmer la casse (Priority: P1)

Au guichet de retour, le caissier rend la caution en espèces et le festivalier confirme les UV perdues. Le terminal renvoie
le montant de casse affiché ; le serveur refuse si le solde a changé entre-temps.

**Why this priority**: OP-N225 bloque la production : aujourd'hui, le serveur passe le solde en casse sans vérification.

**Independent Test**: Une restitution avec un montant de casse faux est refusée sans rien écrire ; avec le bon montant,
elle passe.

**Acceptance Scenarios**:

1. **Given** un bracelet de 3 000 UV, **When** le terminal envoie une casse confirmée de 3 000, **Then** la restitution passe.
2. **Given** un bracelet dont le solde est passé à 2 500 après l'affichage, **When** le terminal envoie 3 000, **Then** elle est refusée et rien n'est écrit.
3. **Given** une caution de mode C, **When** le bracelet est rendu, **Then** la caution n'est pas rendue.
4. **Given** un événement publié, **When** l'organisateur change sa politique de caution, **Then** le changement est refusé.

---

### User Story 4 - Être payé à une date connue (Priority: P2)

Le prestataire sait quand il sera payé : le système prépare seul le versement unique de la plateforme à la fin de
l'événement plus le délai du contrat, en jours ouvrés du pays, jamais avant le règlement. La plateforme valide, bloque ou
débloque avec un motif ; le résultat (payé ou échec) est saisi par une personne et validé par une autre.

**Why this priority**: Les versements sont aujourd'hui préparés à la main, sans date connue.

**Independent Test**: Un événement fini le vendredi avec un délai de 3 jours ouvrés a son versement préparé le mercredi
suivant, et pas avant son passage en règlement.

**Acceptance Scenarios**:

1. **Given** un événement réglé, **When** la date de versement arrive, **Then** le versement est préparé avec le montant du justificatif.
2. **Given** un jour fermé du prestataire dans le délai, **When** la date est calculée, **Then** ce jour ne compte pas.
3. **Given** un versement payé saisi par une personne, **When** la même personne veut le valider, **Then** c'est refusé.
4. **Given** un jour fermé qui a servi à dater un versement préparé, **When** on veut le retirer, **Then** c'est refusé.

---

### User Story 5 - Ne pas oublier de clôturer (Priority: P3)

Un organisateur qui ne fait pas avancer la clôture reçoit des rappels ; après trois, son prestataire est prévenu et voit le
retard sur son tableau de bord. Le changement des plafonds hors ligne demande deux personnes.

**Why this priority**: La clôture à deux est livrée ; il manque ce qui la fait aboutir.

**Independent Test**: Un événement resté en `CLOSING` reçoit un rappel à 1 h et à 6 h, puis chaque jour ; au troisième,
le prestataire est alerté.

**Acceptance Scenarios**:

1. **Given** un événement en `CLOSING` depuis 1 h, **When** le travail planifié passe, **Then** l'organisateur reçoit un rappel par e-mail et dans le back-office.
2. **Given** trois rappels sans action, **When** le suivant tombe, **Then** le prestataire est alerté et voit le retard sur son tableau de bord.
3. **Given** un plafond hors ligne, **When** une personne le change, **Then** le changement attend l'accord d'une seconde personne.

### Edge Cases

- Un achat « Autre » rejoué hors ligne ou par la passerelle est refusé.
- Un achat qui dépasse un plafond du portefeuille est refusé en entier.
- Un événement réglé plus tard que sa date de versement : le versement est préparé au règlement.
- Un versement nul ou négatif n'est pas préparé (`CL055`).
- Un versement bloqué repart au passage suivant après déblocage.
- Un événement passé en `CLOSED` arrête les rappels.
- Une règle de la SPEC introuvable dans le code est un écart, listé comme les contradictions.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Inventaire des contradictions | En tant que porteur, je veux la liste de toutes les contradictions entre la SPEC et les tests, le schéma réel et le contrat, avec pour chacune la règle, l'état du dépôt, la correction proposée et l'effet sur la sécurité. (US1) | High | Open | [build] | no |
| FR-002 | Décision avant alignement | En tant que porteur, je veux valider chaque ligne de l'inventaire avant qu'elle soit alignée. (US1) | High | Open | [build] | no |
| FR-003 | Alignement sur la SPEC | En tant que porteur, je veux que chaque ligne validée soit alignée sur la SPEC par un test qui échoue d'abord, citant l'ADR de la règle et ADR-411. (US1) | High | Open | [build] | no |
| FR-004 | Écarts connus gardés | En tant que porteur, je veux que les règles « à coder » d'une autre mission restent listées comme écarts connus, sans alignement. (US1) | Medium | Open | [ratchet] | no |
| FR-101 | Opération unique du guichet | En tant que caissier, je veux une seule opération d'achat d'UV au guichet, avec le moyen espèces ou « Autre », qui remplace l'opération des espèces. (US2) | High | Open | [build] | no |
| FR-102 | Achat « Autre » | En tant que caissier, je veux créditer un bracelet d'un achat payé hors du système, en choisissant le détail du moyen (Wave, Orange Money, carte sur TPE, virement, divers), dans ma session de caisse ouverte. (US2) | High | Open | [build] | no |
| FR-103 | Compte « Autre » par moyen et par événement | En tant que plateforme, je veux un compte « Autre » par détail de moyen dans chaque événement, au nom du détenteur du guichet, créé à la demande. (US2) | High | Open | [build] | no |
| FR-104 | Conversion de l'achat « Autre » | En tant qu'émetteur, je veux que l'achat « Autre » passe par la conversion de la mission J dans une seule écriture : aucune UV sans argent reçu. (US2) | High | Open | [build] | no |
| FR-105 | En ligne seulement | En tant que plateforme, je veux qu'un achat « Autre » soit refusé hors ligne et au rejeu de la passerelle. (US2) | High | Open | [build] | no |
| FR-106 | Plafonds sans découpage | En tant que régulateur, je veux qu'un achat « Autre » qui dépasse un plafond du portefeuille soit refusé en entier, comme un achat en espèces. (US2) | High | Open | [build] | no |
| FR-107 | Preuve au-delà du seuil | En tant que plateforme, je veux qu'au-delà du seuil de preuve (10 000 par défaut, réglable) un achat « Autre » exige une photo du reçu ou les quatre derniers caractères de la référence. (US2) | High | Open | [build] | no |
| FR-108 | Superviseur au-delà du seuil | En tant que plateforme, je veux qu'au-delà du seuil du superviseur (50 000 par défaut, réglable) un achat « Autre » exige un jeton d'approbation d'un superviseur de l'événement, à usage unique, lié au montant, au terminal et à l'opération, d'une autre personne que le caissier. (US2) | High | Open | [build] | no |
| FR-109 | Photo protégée et effacée | En tant que festivalier, je veux que la photo de mon reçu soit stockée chiffrée, lisible seulement par les rôles qui rapprochent, et effacée 90 jours après le rapprochement de l'achat. (US2) | High | Open | [build] | no |
| FR-110 | Déclaration par moyen à la fermeture | En tant que superviseur, je veux qu'une session ne ferme que si le caissier a déclaré le total reçu pour chaque moyen « Autre » utilisé. (US2) | High | Open | [build] | no |
| FR-111 | Arrêt de chaque moyen | En tant que plateforme, je veux qu'à la fermeture le total déclaré de chaque moyen rejoigne la dette du guichet avec les espèces comptées, et qu'un écart soit imputé au payeur des écarts de caisse du contrat. (US2) | High | Open | [build] | no |
| FR-112 | Dépôt de tout moyen | En tant que détenteur du guichet, je veux solder ma dette par un dépôt validé à deux, quel que soit le moyen d'origine de l'argent ; un dépôt supérieur à la dette est refusé. (US2) | High | Open | [build] | no |
| FR-113 | Relevé d'un compte de réception | En tant que personne qui rapproche, je veux importer le relevé d'un compte de réception « Autre » fourni par le détenteur, chaque ligne unique par compte, source et référence. (US2) | Medium | Open | [build] | no |
| FR-114 | Rapprochement achat par achat | En tant que personne qui rapproche, je veux rapprocher une ligne du relevé avec un achat « Autre » de même montant et de même sens, même après la fermeture de la session, et voir les achats sans ligne. (US2) | Medium | Open | [build] | no |
| FR-115 | Perte confirmée à deux | En tant qu'organisation, je veux qu'une perte confirmée sur un achat « Autre » s'écrive à deux, au débit du payeur des écarts de caisse et en réduction de la dette du guichet. (US2) | Medium | Open | [build] | no |
| FR-116 | Retrait de l'ancienne opération | En tant qu'équipe cliente, je veux que l'opération des espèces soit retirée du contrat, avec son retrait déclaré (ADR-307) et une note aux équipes avant la fusion. (US2) | Medium | Open | [build] | no |
| FR-117 | Espèces inchangées | En tant que caissier, je veux que l'achat en espèces garde ses règles actuelles (session, plafonds, refus hors ligne, conversion) sous l'opération unique. (US2) | High | Open | [ratchet] | no |
| FR-118 | SPEC alignée | En tant que lecteur de la SPEC, je veux que la SPEC 2.0 cible et la SPEC courante décrivent le guichet du modèle plateforme sans `A-DETENTEUR`, G9 ni compensation pour `PLATFORM`. (US2) | Medium | Open | [build] | no |
| FR-201 | Caution en espèces seulement | En tant qu'organisateur, je veux qu'une caution soit rendue en espèces seulement, et jamais pour le mode C. (US3) | High | Open | [build] | no |
| FR-202 | Caution figée | En tant que festivalier, je veux que la politique de caution d'un événement ne change plus après sa publication. (US3) | High | Open | [build] | no |
| FR-203 | Casse confirmée par le serveur | En tant que festivalier, je veux que le serveur refuse une restitution dont le montant de casse confirmé diffère du solde réel, sans rien écrire. (US3) | High | Open | [build] | no |
| FR-204 | Guichet de retour restreint | En tant qu'organisateur, je veux que le guichet de retour ne serve qu'aux cautions rendues et à la remise en stock des bracelets `POOL`. (US3) | Medium | Open | [build] | no |
| FR-301 | Versement préparé par le système | En tant que prestataire, je veux que mon versement unique soit préparé par le système à la fin de l'événement plus le délai du contrat, jamais avant le règlement. (US4) | High | Open | [build] | no |
| FR-302 | Jours ouvrés | En tant que prestataire, je veux que le délai compte les jours ouvrés du calendrier du pays de l'événement, moins mes jours fermés. (US4) | High | Open | [build] | no |
| FR-303 | Validation, blocage, déblocage | En tant que plateforme, je veux valider un versement préparé, le bloquer avec un motif visible du prestataire, et le débloquer. (US4) | High | Open | [build] | no |
| FR-304 | Résultat à deux personnes | En tant que plateforme, je veux que le résultat d'un versement (payé ou échec) soit saisi par une personne et validé par une autre (ADR-397). (US4) | High | Open | [build] | no |
| FR-305 | Justificatif pour la plateforme | En tant que `PLATFORM_ADMIN`, je veux lire le justificatif du versement (OP-N237). (US4) | Medium | Open | [build] | no |
| FR-306 | Retrait d'un jour fermé borné | En tant que plateforme, je veux qu'un jour fermé passé, ou qui a servi à dater un versement préparé, ne puisse être retiré. (US4) | Medium | Open | [build] | no |
| FR-307 | Alerte de versement en attente | En tant que plateforme, je veux une alerte pour tout versement préparé depuis plus de 48 h sans résultat. (US4) | Medium | Open | [build] | no |
| FR-401 | Rappels de clôture | En tant qu'organisateur, je veux un rappel par e-mail et dans le back-office à 1 h, 6 h, puis chaque jour, tant qu'une étape de clôture n'est pas faite. (US5) | Medium | Open | [build] | no |
| FR-402 | Escalade au prestataire | En tant que prestataire, je veux être alerté après trois rappels sans action, et voir les retards sur mon tableau de bord (OP-N276). (US5) | Medium | Open | [build] | no |
| FR-403 | Plafonds hors ligne à deux | En tant que prestataire, je veux qu'un changement de plafond ou de politique hors ligne attende l'accord d'une seconde personne (`OFFLINE_LIMITS_CHANGE`). (US5) | Medium | Open | [build] | no |
| FR-404 | Limites d'essais d'enrôlement | En tant que prestataire, je veux régler le nombre d'échecs d'enrôlement par heure avant refus et avant alerte. (US5) | Low | Open | [build] | no |
| FR-501 | SPEC à jour | En tant que lecteur, je veux que chaque règle de RS soit écrite dans la SPEC avant d'être codée. (US1 à US5) | High | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Couverture exacte | Écart de couverture de l'émission égal à 0, et invariants du grand livre (équilibre, soldes en cache, comptes chauds) à 0 après 100 % des parcours testés. | Intégrité | High | Open |
| NFR-002 | Rapidité au guichet | Un achat au guichet sans photo répond en moins de 500 ms au 95e centile sur le poste de test. | Performance | Medium | Open |
| NFR-003 | Photo bornée | Photo refusée au-delà de 2 Mio ou hors JPEG et PNG ; 0 occurrence en clair sur disque ou dans les journaux des tests. | Sécurité | High | Open |
| NFR-004 | Effacement à l'heure | 100 % des photos dont le rapprochement a plus de 90 jours sont effacées au plus 24 h après l'échéance. | Confidentialité | High | Open |
| NFR-005 | Versement à l'heure | 100 % des versements dus sont préparés au plus 1 h après leur date, ou au règlement s'il est plus tardif. | Fiabilité | High | Open |
| NFR-006 | Rappels à l'heure | Chaque rappel part au plus 15 min après son échéance ; 0 rappel après le passage en `CLOSED`. | Fiabilité | Medium | Open |
| NFR-007 | Langues | Tout nouveau motif de refus a un message fr et en ; tout nouveau texte du back-office existe en fr, en, es, it et pt (0 clé manquante). | Accessibilité | Medium | Open |
| NFR-008 | Inventaire complet | 100 % des sections normatives de la SPEC sont passées en revue dans l'inventaire, chacune avec un résultat (conforme, contradiction, écart connu). | Qualité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Grand livre immuable | Aucune écriture n'est modifiée ni effacée ; toute correction passe par une contre-passation ou une écriture à deux. | Intégrité | High | Open |
| C-002 | Modèle plateforme seul | Rien n'est écrit pour `LEGACY`, que la mission MU retire (ADR-313, ADR-412). | Périmètre | High | Open |
| C-003 | Sécurité soumise | Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé (règle du 13/10/2026), même si la SPEC le demande (ADR-411). | Gouvernance | High | Open |
| C-004 | Aucun faux en production | Un stockage, un chiffrement ou un envoi factice fait refuser le démarrage en production, et un test le prouve. | Sécurité | High | Open |
| C-005 | Fichiers générés | Les `.sql` générés de `packages/ledger-sql/` ne sont jamais modifiés à la main ; le code généré du contrat est régénéré. | Méthode | High | Open |
| C-006 | Numéros libres | Migrations après `0135` et codes d'erreur de la base au premier numéro libre. | Méthode | Medium | Open |
| C-007 | Contrat déclaré | Tout ajout ou retrait du contrat est listé au plan, soumis au porteur, et inscrit dans `contract-baseline.json` avec « Décision du porteur ». | Gouvernance | High | Open |
| C-008 | Hors périmètre | H (grand livre de l'app), I, les applications mobiles et les nouveaux changements du collaborateur ne sont pas dans RS. | Périmètre | High | Open |
| C-009 | Production fermée | RS ne lève pas OP-B3 : la production reste fermée par le régime réglementaire de l'argent. | Réglementaire | High | Open |
| C-010 | Abandonnés non repris | Deux détenteurs, compensation, versements par bénéficiaire, « un bracelet = un événement » strict et borne ne sont pas repris. | Périmètre | High | Open |

## Domain Language

- **Achat « Autre »** : achat d'UV payé hors du système au guichet (`TOPUP_OTHER`). À ne pas appeler « recharge PSP ».
- **Versement unique** : le versement de la plateforme au prestataire pour un événement (ADR-313). À ne pas confondre avec la redevance de la plateforme, à part.
- **Contradiction** : règle de la SPEC que le dépôt contredit. **Écart connu** : règle « à coder » portée par une autre mission.

## Key Entities

- **Compte « Autre »** : par événement et par détail de moyen, au nom du détenteur du guichet.
- **Photo de reçu** : chiffrée, liée à un achat, effacée 90 jours après son rapprochement.
- **Versement** : préparé, bloqué, validé, payé ou en échec ; date calculée ; motif de blocage.
- **Jour fermé** : du pays (plateforme) ou du prestataire.
- **Rappel de clôture** : étape, échéance, rang, destinataire.
- **Ligne d'inventaire** : section de la SPEC, état du dépôt, correction, sécurité, décision.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des lignes validées de l'inventaire sont alignées, chacune avec un test qui passe. — [build] · no-op passable: no
- **SC-002**: Un caissier vend des UV en « Autre » en une seule action, et 100 % des fermetures de session ont un total par moyen. — [build] · no-op passable: no
- **SC-003**: 0 restitution passe avec un montant de casse différent du solde réel (OP-N225 levé). — [build] · no-op passable: no
- **SC-004**: 100 % des versements d'événements réglés sont préparés à leur date, sans action humaine pour la préparation. — [build] · no-op passable: no
- **SC-005**: 0 résultat de versement validé par la personne qui l'a saisi. — [build] · no-op passable: no
- **SC-006**: 100 % des événements en retard de clôture reçoivent leurs rappels, et le prestataire voit chaque retard après trois. — [build] · no-op passable: no

## Assumptions

- La validation des versements revient à la plateforme, qui paie (modèle `PLATFORM`) ; le prestataire paie ses organisateurs et commerçants hors du système (SPEC §11.4).
- La contestation de la redevance par le prestataire est déjà livrée (`royalty_line`, ADR-328) ; RS fait le rapprochement de la ligne payée avec le versement.
- ADR-397 (deux personnes pour payé et échec) est avancé de RV à RS : c'est un renforcement.
- Les canaux des rappels sont l'e-mail du prestataire et la notification du back-office ; aucun SMS.
- Les règles détaillées de C, D, F et G sont prises dans `docs/archive/SPECIFICATION-2.0-CIBLE.md`, puis écrites dans la SPEC en vigueur avant d'être codées.
