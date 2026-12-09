# Mission Specification: Back-office, finition (14k)

**Mission Branch**: `feat/back-office-finition`
**Created**: 2026-12-09
**Status**: Draft
**Input**: User description: "Back-office, finition (mission 14k, qui absorbe la 14l) : pages des écrans v2.1 dont les opérations existent (PLT-10, PLT-11, OPE-13, OPE-15, OPE-16, OPE-17, ORG-21, ORG-22, ORG-23, SUP-10), actions du détail d'un terminal (SUP-04) et choix de la configuration PSP de l'événement ; distinguer les configurations PSP d'un même moyen ; cinq langues complètes ; journal d'audit : détail en panneau lisible et filtres en listes ; formulaire des configurations guidé par le catalogue des réglages ; tout champ à valeur connue en liste de choix (inventaire complet), front seul." — *amendé au plan le
09/12/2026 : quatre lectures ajoutées au contrat (voir « Intention confirmée » et C-001).*

Sources : `PROMPTS-A-ENVOYER.md` (« Mission 14k — Back-office, finition »), `PRD.md` (puce « Back-office, finition »),
`docs/maquettes-backoffice-v2/carte-ecrans.md` (inventaire des écrans), décisions du porteur des 08 et 09/12/2026.

## Intention confirmée (09/12/2026)

Les personnes du back-office (administrateurs de la plateforme, du prestataire et de l'organisateur, superviseur,
commerçant), chacune avec les droits que le contrat lui donne déjà, trouvent un écran pour chaque opération que l'API
sert, utilisent tout le back-office dans cinq langues, et ne saisissent plus à la main une valeur que le système
connaît. **Amendé au plan (décision du porteur du 09/12/2026, DM `01M9DD8DCXEVPTDNM68BQWG8GN`)** : quatre lectures
sont ajoutées au contrat pour les écrans qui n'en avaient pas (administrateurs de la plateforme et leur retrait,
identifications des clients, dépôts d'espèces), avec les droits confirmés par le porteur (`plan.md`) ; aucun autre
droit n'est élargi.

Décisions du specify (Decision Moments) :

| Décision | Réponse du porteur |
|---|---|
| Source des listes « action » et « type d'objet » du journal d'audit | Liste générée depuis le code, tenue par un test (front seul) |
| Source du catalogue des réglages pour le formulaire des configurations | Copie dans le back-office, comparée au catalogue de l'API par un test |
| Traductions es, it, pt | Agents, relus par un agent distinct avec un glossaire commun ; relecture native consignée en point ouvert avant production |
| Distinguer deux configurations PSP d'un même moyen | Champs existants seulement, aucun libellé ajouté au contrat |

```mermaid
flowchart LR
  P[Personne du back-office] -->|rôle et portée| E[Écran]
  E -->|lecture du contrat, dont 4 lectures ajoutées au plan| L[Listes de choix bornées au rôle]
  E -->|écriture du contrat| W{Réauthentification / deux personnes\nsi le contrat l'exige}
  W --> API[(API : 4 opérations ajoutées au plan)]
  E --> T[Textes fr, en, es, it, pt]
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Écrans des opérations déjà servies (Priority: P1)

Une personne du back-office ouvre l'écran prévu par les maquettes v2.1 pour une opération que l'API sert déjà, au lieu
de n'avoir aucun moyen de la faire depuis le back-office : administrateurs de la plateforme (PLT-10), dette du guichet
(PLT-11), administrateurs et postes de personnalisation du prestataire (OPE-13), identifications des clients (OPE-15 et
ORG-21), rapprochement (OPE-16 et ORG-22), règles de frais (OPE-17), dépôts d'espèces en banque (ORG-23), portefeuille
d'un festivalier (SUP-10), levée d'un numéro manquant et import du journal au détail d'un terminal (SUP-04).

**Why this priority**: ce sont des opérations du métier (argent, droits, identité) qu'on ne peut aujourd'hui faire
qu'en appelant l'API à la main ; c'est le manque le plus visible pour une démonstration.

**Independent Test**: chaque écran se teste seul avec le compte de démonstration du rôle concerné : il lit, et le cas
échéant écrit, par l'opération du contrat, et refuse ou masque ce que le rôle n'a pas le droit de faire.

**Acceptance Scenarios**:

1. **Given** un administrateur de la plateforme, **When** il ouvre « Administrateurs de la plateforme », **Then** il
   voit les personnes qui ont ce rôle, en attribue un à une personne choisie dans une liste et le retire, chaque écriture
   après réauthentification, et ne peut pas se retirer à lui-même le dernier rôle restant si le contrat le refuse
   (message clair du refus de l'API).
2. **Given** un superviseur d'un événement, **When** il cherche un festivalier par son téléphone, **Then** il voit son
   portefeuille et ses bracelets, et peut déclarer un bracelet perdu, le bloquer ou le récupérer selon ce que le contrat
   lui permet ; un festivalier d'un autre événement ou d'un autre prestataire n'apparaît pas.
3. **Given** un administrateur de l'organisateur, **When** il demande un dépôt d'espèces en banque, **Then** la demande
   part en approbation à deux personnes et l'écran l'indique, sans rien écrire tant qu'une autre personne ne l'a pas
   approuvée.
4. **Given** le détail d'un terminal avec un numéro manquant, **When** le superviseur demande la levée du numéro ou
   importe le journal de l'appareil, **Then** l'écran passe par l'opération du contrat, avec ses confirmations, et
   montre le résultat ou le refus.
5. **Given** un rôle sans droit sur un écran, **When** il navigue, **Then** l'entrée de menu n'apparaît pas et l'adresse
   directe de l'écran répond comme les autres écrans interdits du back-office.

---

### User Story 2 - Choisir et reconnaître les configurations de paiement (Priority: P1)

L'administrateur de l'organisateur choisit, pour chaque événement et chaque moyen de paiement (Wave, Orange Money,
carte), la configuration de paiement utilisée, au lieu de la seule configuration par défaut. Dans toutes les listes de
configurations, deux configurations d'un même moyen se distinguent sans ambiguïté.

**Why this priority**: aujourd'hui une seule configuration peut servir par moyen, et deux configurations « Wave »
actives sont impossibles à distinguer à l'écran (constat du porteur du 09/12/2026).

**Independent Test**: avec deux configurations Wave actives du même organisateur et de titulaires différents, choisir
l'une pour un événement, vérifier le choix relu, puis vérifier que la liste montre ce qui les distingue.

**Acceptance Scenarios**:

1. **Given** un événement hors exploitation, **When** l'organisateur choisit une configuration pour un moyen, **Then** le
   choix est enregistré et affiché ; **Given** un événement en cours, **Then** le choix part en approbation à deux
   personnes et l'écran le dit.
2. **Given** les configurations proposées au choix, **Then** seules celles qui sont actives, du même organisateur, du
   même moyen et dont le titulaire est le détenteur des fonds de l'événement apparaissent ; l'option « configuration par
   défaut » reste possible.
3. **Given** deux configurations Wave actives, **When** une personne les liste, **Then** chacune montre son titulaire
   par son nom, son auteur et son approbateur, sa date de création, sa fin de validité, un identifiant court, et, pour
   l'administrateur du prestataire seulement, le nom de sa référence de secret.
4. **Given** une configuration à changer, **Then** l'écran explique le parcours (nouvelle configuration, activation à
   deux, suspension de l'ancienne) et ne propose jamais de la modifier en place.

---

### User Story 3 - Tout le back-office dans les cinq langues (Priority: P2)

Une personne qui a choisi l'espagnol, l'italien ou le portugais voit tout le back-office dans sa langue : textes des
écrans, menu, valeurs d'énumération, pages de connexion et serveur, messages d'erreur, avec un message propre à chaque
code d'erreur du contrat au lieu de « Erreur CODE ».

**Why this priority**: 14 % seulement des textes existent dans ces trois langues (dette figée le 09/12/2026) ; une
personne hispanophone voit aujourd'hui un mélange de français et de sa langue.

**Independent Test**: parcourir chaque écran en es, it et pt : aucun texte français ne s'affiche à la place ; le
contrôle des traductions passe avec les cinq langues obligatoires.

**Acceptance Scenarios**:

1. **Given** la langue « it », **When** une personne ouvre n'importe quel écran ou entrée du menu, **Then** aucun texte
   n'est en français ou en anglais par repli.
2. **Given** une erreur renvoyée par l'API avec un code du contrat, **Then** le message affiché est propre à ce code et
   dans la langue choisie ; un champ refusé montre son message traduit par son code et son pointeur.
3. **Given** la fin de la mission, **Then** la dette de traduction est vide et un texte ajouté sans ses cinq langues
   fait échouer le contrôle.

---

### User Story 4 - Journal d'audit lisible et filtrable (Priority: P2)

La personne qui consulte le journal d'audit ouvre le détail d'une ligne dans un panneau lisible et filtre par des listes
au lieu de saisir des codes.

**Why this priority**: le détail se déplie aujourd'hui dans une cellule étroite, en texte brut ; les filtres exigent de
connaître les codes (constat du porteur du 09/12/2026).

**Independent Test**: ouvrir une ligne qui modifie un objet et lire, dans le panneau, chaque champ modifié avec son
avant et son après ; filtrer par une action choisie dans la liste.

**Acceptance Scenarios**:

1. **Given** une ligne d'audit avec un avant et un après, **When** la personne clique « Voir », **Then** un panneau
   montre, champ par champ, l'avant et l'après, les champs modifiés mis en évidence, et l'approbateur, la demande et
   l'identifiant de la ligne ; le texte est affiché tel quel, jamais interprété comme du HTML.
2. **Given** les filtres, **Then** l'acteur se choisit parmi les personnes, l'action et le type d'objet dans des listes
   aux libellés traduits, l'objet par une recherche par nom selon le type choisi, les dates par un sélecteur.
3. **Given** un code d'action écrit par l'API ou la base et absent de la liste, **Then** le contrôle de la liste échoue.

---

### User Story 5 - Formulaire des configurations guidé (Priority: P2)

L'administrateur de la plateforme, du prestataire ou de l'organisateur prépare une version de configuration en
choisissant un réglage dans la liste de ceux qui existent à son niveau, avec son explication, et en saisissant sa
valeur selon sa nature, au lieu de taper une clé, un type et une valeur que l'API refuse si la clé n'existe pas.

**Why this priority**: le porteur n'a pas pu deviner les clés admises sur l'écran des configurations de l'organisateur
(09/12/2026) ; seules trois clés y sont valables.

**Independent Test**: au niveau organisateur, la liste propose exactement les réglages de ce niveau ; une valeur
d'énumération se choisit ; le défaut et la valeur héritée sont affichés ; la publication réussit.

**Acceptance Scenarios**:

1. **Given** le niveau organisateur, **When** l'administrateur ajoute un réglage, **Then** la liste propose seulement
   les réglages de ce niveau, chacun avec un libellé et une aide dans sa langue, et aucun choix de type n'est demandé.
2. **Given** un réglage à valeurs fixes, **Then** la valeur se choisit dans une liste ; un montant se saisit dans la
   devise avec ses décimales ; un nombre est borné ; un oui/non est un interrupteur.
3. **Given** un réglage, **Then** son défaut, la valeur héritée du niveau supérieur et son plafond éventuel sont
   affichés ; une valeur interdite en production est signalée avant la publication.
4. **Given** un réglage ajouté au catalogue de l'API sans être ajouté au back-office, **Then** le contrôle de la copie
   échoue.

---

### User Story 6 - Plus aucune valeur connue saisie à la main (Priority: P3)

Partout dans le back-office, un champ dont la valeur appartient à un ensemble connu (valeur d'énumération du contrat,
pays, devise, fuseau horaire, identifiant d'un objet que le rôle peut lire, filtre) se choisit dans une liste.

**Why this priority**: les saisies libres provoquent des refus de l'API et des erreurs de frappe ; demande du porteur
du 09/12/2026 (« sur tous les autres champs »).

**Independent Test**: l'inventaire des champs couvre chaque écran ; pour chaque champ, la saisie est une liste ou le
champ est justifié comme libre ; le contrôle automatique refuse un champ libre sur une valeur énumérée par le contrat.

**Acceptance Scenarios**:

1. **Given** un champ « pays », **Then** la personne choisit un pays par son nom dans sa langue.
2. **Given** un champ qui attend l'identifiant d'un événement, d'un organisateur, d'un commerçant, d'un lot, d'un point
   de vente, d'un profil, d'un contrat ou d'une personne, **Then** il se choisit par son nom dans une liste tirée de la
   lecture que le rôle a déjà.
3. **Given** une liste vide (rien de lisible pour ce rôle ou aucune donnée), **Then** l'écran l'explique ; il ne
   retombe jamais sur une saisie libre.

### Edge Cases

- Une lecture qui alimente une liste échoue : l'écran affiche l'erreur et empêche l'envoi, sans proposer une saisie libre.
- Une liste très longue (personnes, événements) : recherche dans la liste ; les résultats restent bornés au rôle.
- Un code d'erreur du contrat sans message propre : le contrôle de complétude échoue (jamais « Erreur CODE » à l'écran).
- Une ligne d'audit ancienne dont l'action n'existe plus : elle reste visible sans filtre ; son code brut s'affiche
  avec la mention « code inconnu ».
- Un choix de configuration de paiement devenu invalide (configuration suspendue) : l'écran le signale et propose de
  choisir à nouveau ; la recharge retombe sur la règle de la base, sans contournement par l'écran.
- Une écriture qui exige une réauthentification : le parcours de réauthentification existant s'applique, puis l'action
  reprend.
- Le dernier administrateur de la plateforme : l'écran n'empêche pas l'API de juger ; il affiche son refus.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Administrateurs de la plateforme (PLT-10) | En tant qu'administrateur de la plateforme, je liste les personnes qui ont le rôle plateforme (lecture ajoutée au plan), en crée une, et retire le rôle après réauthentification, jamais à moi-même ni au dernier administrateur. (US1) | High | Open | [build] | no |
| FR-002 | Dette du guichet (PLT-11) | En tant qu'administrateur de la plateforme, je consulte la dette d'un guichet et demande son abandon par l'opération du contrat (approbation à deux si le contrat l'exige). (US1) | High | Open | [build] | no |
| FR-003 | Administrateurs et postes de personnalisation (OPE-13) | En tant qu'administrateur du prestataire, je liste, attribue et retire les rôles d'administrateur du prestataire et de personnalisation, personne choisie dans une liste. (US1) | High | Open | [build] | no |
| FR-004 | Identifications des clients (OPE-15, ORG-21) | En tant qu'administrateur du prestataire (son prestataire) ou de l'organisateur (un événement de son organisateur), je liste les identifications des clients (lecture ajoutée au plan, 4 derniers caractères de la pièce seulement) et en révoque une, à deux personnes, avec motif. (US1) | High | Open | [build] | no |
| FR-005 | Rapprochement (OPE-16, ORG-22) | En tant qu'administrateur du prestataire ou de l'organisateur, j'importe un relevé, liste ses lignes, rapproche une ligne d'une écriture et consulte l'état du rapprochement et les soldes restants de l'événement. (US1) | High | Open | [build] | no |
| FR-006 | Règles de frais (OPE-17) | En tant qu'administrateur du prestataire, je liste, crée et remplace les règles de frais ; une règle ne se modifie jamais en place. (US1) | High | Open | [build] | no |
| FR-007 | Dépôts d'espèces en banque (ORG-23) | En tant qu'administrateur de l'organisateur, je demande un dépôt d'espèces en banque (approbation à deux) et je suis la liste des dépôts du grand livre (lecture ajoutée au plan). (US1) | High | Open | [build] | no |
| FR-008 | Portefeuille d'un festivalier (SUP-10) | En tant que superviseur, je cherche un festivalier par téléphone, vois son portefeuille et ses bracelets, et déclare un bracelet perdu, le bloque ou le récupère, dans ma portée seulement. (US1) | High | Open | [build] | no |
| FR-009 | Actions du détail d'un terminal (SUP-04) | Au détail d'un terminal, je demande la levée d'un numéro manquant et importe le journal de l'appareil par les opérations du contrat. (US1) | High | Open | [build] | no |
| FR-010 | Choix de la configuration de paiement de l'événement | En tant qu'administrateur de l'organisateur, je lis et choisis, par moyen, la configuration de paiement d'un événement ; deux personnes pendant l'exploitation ; seules les configurations admissibles sont proposées. (US2) | High | Open | [build] | no |
| FR-011 | Distinguer les configurations de paiement | Les listes et le détail des configurations de paiement montrent le titulaire par son nom, l'auteur, l'approbateur, la date de création, la fin de validité, un identifiant court et, pour l'administrateur du prestataire seulement, le nom de la référence du secret ; le parcours de remplacement est expliqué, jamais de modification en place. (US2) | High | Open | [build] | no |
| FR-012 | Textes des écrans dans les cinq langues | Tous les textes des écrans existent en fr, en, es, it, pt ; la dette de traduction est vide et les cinq langues deviennent obligatoires pour le contrôle. (US3) | High | Open | [build] | no |
| FR-013 | Menu, énumérations, pages serveur | Les libellés du menu, les valeurs d'énumération affichées et les pages de connexion et du serveur existent dans les cinq langues. (US3) | High | Open | [build] | no |
| FR-014 | Message par code d'erreur | Chaque code d'erreur du contrat a un message propre dans les cinq langues ; un champ refusé montre son message traduit par code et pointeur. (US3) | High | Open | [build] | no |
| FR-015 | Glossaire des traductions | Un glossaire commun fixe la traduction des termes métier dans les trois nouvelles langues ; la relecture de chaque langue le suit. (US3) | Medium | Open | [build] | no |
| FR-016 | Détail d'audit en panneau | Le détail d'une ligne d'audit s'ouvre dans un panneau : avant et après champ par champ, champs modifiés mis en évidence, approbateur, demande et identifiant lisibles ; texte jamais interprété. (US4) | High | Open | [build] | no |
| FR-017 | Filtres d'audit en listes | Acteur, action, type d'objet, objet et dates se choisissent dans des listes ou un sélecteur ; la liste des actions et des types d'objet est générée depuis le code et un contrôle échoue si un code écrit par l'API ou la base y manque. (US4) | High | Open | [build] | no |
| FR-018 | Formulaire des configurations guidé | Le réglage se choisit dans la liste des réglages du niveau, avec libellé et aide traduits ; pas de choix de type ; saisie selon la nature ; défaut, valeur héritée et plafond affichés ; valeur interdite en production signalée. (US5) | High | Open | [build] | no |
| FR-019 | Copie du catalogue contrôlée | La copie du catalogue des réglages dans le back-office est comparée à celle de l'API (clés, niveaux, natures, valeurs, défauts, plafonds) ; tout écart fait échouer le contrôle. (US5) | High | Open | [build] | no |
| FR-020 | Inventaire des champs | Un inventaire couvre chaque champ de saisie de chaque écran : liste de choix, ou champ libre justifié. (US6) | Medium | Open | [build] | no |
| FR-021 | Listes partout où la valeur est connue | Pays, devise, fuseau horaire, clé de réglage, valeurs d'énumération et identifiants d'objets lisibles par le rôle se choisissent dans des listes ; un contrôle refuse un champ libre sur une valeur énumérée par le contrat. (US6) | High | Open | [build] | no |
| FR-022 | Listes vides et erreurs de lecture | Une liste vide ou une lecture en échec est expliquée et bloque l'envoi ; jamais de repli sur une saisie libre. (US6) | Medium | Open | [build] | no |
| FR-023 | Menu et carte des écrans à jour | Les nouveaux écrans ont leur entrée de menu selon le rôle et la carte des écrans les marque servis. (US1) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Couverture des traductions | 100 % des clés de texte présentes dans les cinq langues à la fin de la mission (0 clé dans la dette) ; aucune variable différente entre langues ; aucune valeur vide. | Qualité | High | Open |
| NFR-002 | Rapidité des listes | Une liste de choix alimentée par une lecture s'ouvre en moins de 1 s au 95e centile sur la démonstration locale compilée (mesure sur 20 ouvertures). | Performance | Medium | Open |
| NFR-003 | Accessibilité des nouveaux contrôles | Les listes, le panneau d'audit et les dialogues se manient au clavier (ouverture, navigation, Échap pour fermer) et portent un libellé lisible par un lecteur d'écran ; 0 violation critique au contrôle automatique d'accessibilité des nouveaux écrans. | Accessibilité | Medium | Open |
| NFR-004 | Isolement | 0 donnée d'un autre prestataire, organisateur ou événement dans une liste ou un écran, vérifié par les balayages d'isolement existants étendus aux nouveaux écrans. | Sécurité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Contrat borné | Seuls les quatre ajouts décidés au plan (`listPlatformAdmins`, `revokePlatformAdmin`, `listKycVerifications`, `listCashDeposits`), avec les droits confirmés par le porteur ; aucun retrait, aucun autre élargissement des rôles ; tout autre besoin de contrat est soumis au porteur avant d'être codé. | Sécurité | High | Open |
| C-002 | Droits de l'API | Une liste ne montre que ce que la lecture rend au rôle ; l'écran ne contourne jamais un refus de l'API ; réauthentification et approbation à deux là où le contrat les exige. | Sécurité | High | Open |
| C-003 | Configurations de paiement immuables | Aucun écran ne modifie une configuration de paiement en place ; le nom de la référence du secret n'est montré qu'à l'administrateur du prestataire, jamais un secret. | Sécurité | High | Open |
| C-004 | Traductions sans balisage | Aucune traduction ne contient de HTML ; le texte d'audit est affiché tel quel. | Sécurité | High | Open |
| C-005 | Aucun faux en production | Tout faux ou bouchon ajouté pour les tests ou la démonstration refuse le démarrage en configuration de production, preuve par un test. | Sécurité | High | Open |
| C-006 | Hors périmètre | OPE-14 (contradiction contrat / SPEC 2.0 §3.4, au porteur), COM-08 (aucune opération), MCH-06, MCH-08, SUP-08 (OP-N288) et le libellé libre des configurations de paiement ne sont pas livrés. | Périmètre | High | Open |
| C-007 | Relecture native | La relecture des traductions es, it, pt par un locuteur natif est consignée en point ouvert, à faire avant la mise en production dans les pays concernés. | Qualité | Medium | Open |

### Key Entities

- **Écran** : page du back-office identifiée dans la carte des écrans (ex. PLT-10), avec ses rôles et ses opérations.
- **Liste de choix** : contrôle de saisie qui propose des valeurs connues (énumération, référentiel, objets lus par le rôle).
- **Catalogue des réglages** : clés de configuration admises par niveau, avec nature, valeurs, défaut et plafond.
- **Configuration de paiement** : moyen, fournisseur, titulaire, statut, défaut, validité ; immuable une fois créée.
- **Choix de l'événement** : configuration de paiement retenue par un événement pour un moyen.
- **Ligne d'audit** : action, objet, acteur, avant, après, approbateur, demande.
- **Dette de traduction** : clés encore absentes d'une langue ; vide à la fin de la mission.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les 10 écrans manquants et les 2 actions du détail d'un terminal sont servis : 0 écran « manquant » parmi PLT-10, PLT-11, OPE-13, OPE-15, OPE-16, OPE-17, ORG-21, ORG-22, ORG-23, SUP-10 dans la carte des écrans. — [build] · no-op passable: no
- **SC-002**: Une personne en espagnol, italien ou portugais parcourt chaque écran sans voir un seul texte dans une autre langue (0 clé dans la dette). — [build] · no-op passable: no
- **SC-003**: Au niveau organisateur, une personne qui n'a jamais vu l'écran publie une configuration valide du premier coup, sans connaître aucune clé (essai mené sur la démonstration). — [build] · no-op passable: no
- **SC-004**: Une personne retrouve, en moins de 30 s, ce qui a changé dans une ligne d'audit donnée (essai sur la démonstration). — [build] · no-op passable: no
- **SC-005**: 100 % des champs de saisie du back-office figurent dans l'inventaire, chacun en liste ou justifié ; 0 champ libre sur une valeur énumérée par le contrat. — [build] · no-op passable: no
- **SC-006**: Deux configurations de paiement d'un même moyen sont toujours distinguables à l'écran (au moins un attribut affiché différent). — [build] · no-op passable: no

## Assumptions

- Les maquettes v2.1 existent pour PLT-11, OPE-16, OPE-17, ORG-22, ORG-23 et SUP-10 ; PLT-10, OPE-13, OPE-15 et ORG-21 n'en ont pas : leur écran suit les écrans voisins du même rôle.
- Les comptes de démonstration couvrent chaque rôle concerné ; les données de démonstration manquantes sont ajoutées par un semis de développement gardé contre la production.
- Les règles de réauthentification et d'approbation à deux sont celles que le contrat porte déjà ; l'écran les suit sans les redéfinir.
- La valeur interdite en production d'un réglage (mode de l'app cliente) se lit dans le catalogue de l'API copié.
- Les dates et montants sont déjà affichés selon la langue ; la mission n'y touche pas.
