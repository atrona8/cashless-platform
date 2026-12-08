# Mission Specification: Back-office, ajouts au contrat pour les écrans manquants (14h)

**Mission** : `back-office-ajouts-contrat-01M99TK8` · **Branche** : `feat/back-office-ajouts-contrat` (PR vers `main`)
· **Créée** : 08/12/2026
**Origine** : décisions du porteur du 08/12/2026 sur les écrans non servables après la 14g (consignées dans
`PROMPTS-A-ENVOYER.md` « Mission 14h », `PRD.md`, commits `e427b0958` et `7fec90b6b`), puis découpage décidé au
specify (DM `01M99TMFEVV5M666QKJ1Z3FVH2`) : la 14h garde les **lectures et droits** ; les domaines neufs avec
écritures (appels des stands, redevance à valider ou bloquer, jours fermés) partent dans la **mission 14i**.

## Intent Summary

Confirmé par le porteur le 08/12/2026.

- **Acteurs** : administrateur du commerçant (`MERCHANT_ADMIN`), superviseur (`SUPERVISOR`), administrateurs de la
  plateforme (`PLATFORM_ADMIN`) et du prestataire (`OPERATOR_ADMIN`), toute personne connectée (Mon compte).
- **Déclencheur** : ces personnes arrivent sur des écrans du back-office classés « manquants » ou « partiels » parce
  que le contrat n'a pas l'opération ou que leur rôle n'a pas le droit.
- **Résultat attendu** : le commerçant voit ses événements, son tableau de bord, ses ventes et ses relevés ; le
  superviseur voit les terminaux et les vendeurs bloqués de son événement ; les administrateurs lisent le journal
  d'audit de leur périmètre ; chacun a une page Mon compte ; la plateforme lit ses réglages d'identité.
- **Règle qui tient toujours** : chaque lecture nouvelle ou élargie est bornée au périmètre du rôle (le commerçant à
  ses participations, le superviseur à l'événement de son rôle, le prestataire à ses données) ; hors périmètre, la
  réponse est la même que pour un objet inexistant ; aucune lecture n'expose de secret (PIN, mot de passe, clé).
- **Décisions** : lecture dédiée des événements du commerçant, pas d'ouverture de la liste générale des événements ;
  superviseur en lecture seule sur les vendeurs bloqués (DM `01M99TMY0JPDWMWF10WSQF15CJ`, le déblocage reste au
  commerçant ou au prestataire) ; valeurs avant et après de l'audit affichées telles quelles ; mot de passe, double
  authentification et sessions par la console de compte du serveur d'identité.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Le commerçant retrouve ses événements (Priority: P1)

L'administrateur d'un commerçant se connecte et voit la liste des événements où son commerçant participe ; il en
choisit un et accède à son tableau de bord, à ses ventes et à ses relevés.

**Why this priority** : aujourd'hui le commerçant arrive sur une impasse (MCH-02 grisé, MCH-01 et MCH-07 absents).

**Independent Test** : avec deux commerçants de démonstration sur des événements différents, chacun ne voit que les
événements où il participe et ouvre ses ventes.

**Acceptance Scenarios**:

1. **Given** un commerçant qui participe à deux événements sur trois, **When** il ouvre « Mes événements », **Then**
   il voit exactement ces deux événements, avec nom, dates et statut.
2. **Given** un événement où il ne participe pas, **When** il en demande les ventes ou le relevé par l'adresse,
   **Then** la réponse est celle d'un objet inexistant.
3. **Given** un événement choisi, **When** il ouvre le tableau de bord, **Then** il voit le montant et le nombre de
   ses ventes, ses ventes annulées et ses ventes par point de vente, tirés de ses ventes (plafond affiché au-delà).

### User Story 2 - Le superviseur voit son événement (Priority: P1)

Le superviseur d'un événement ouvre son poste de supervision : terminaux de l'événement (état, dernier contact),
détail d'un terminal, vendeurs bloqués.

**Why this priority** : le superviseur n'a aujourd'hui aucun écran de terrain servable.

**Independent Test** : un superviseur de l'événement A lit les terminaux de A ; ceux de B lui sont refusés comme
inexistants.

**Acceptance Scenarios**:

1. **Given** un superviseur rattaché à l'événement A, **When** il ouvre les terminaux, **Then** il ne voit que ceux de
   A, sans action d'écriture.
2. **Given** un terminal de l'événement B, **When** il en demande le détail, **Then** la réponse est celle d'un objet
   inexistant.
3. **Given** un vendeur bloqué après 5 PIN faux sur un stand de A, **When** le superviseur ouvre « Personnel
   bloqué », **Then** il voit le vendeur, son commerçant et l'heure du blocage, sans bouton de déblocage, avec la
   consigne d'appeler le commerçant.

### User Story 3 - Les administrateurs lisent le journal d'audit (Priority: P2)

Un administrateur de la plateforme ou du prestataire consulte le journal d'audit, le filtre et l'exporte.

**Independent Test** : une action faite par le prestataire A apparaît dans son journal et jamais dans celui de B.

**Acceptance Scenarios**:

1. **Given** des lignes d'audit de deux prestataires, **When** l'administrateur de A ouvre le journal, **Then** il ne
   voit que celles de A ; l'administrateur de la plateforme voit les deux et les lignes de la plateforme.
2. **Given** des filtres (période, acteur, action, type d'objet, identifiant d'objet), **When** il les applique,
   **Then** le filtrage est fait par l'API et la liste se lit par pages.
3. **Given** une liste filtrée, **When** il exporte, **Then** le fichier contient les lignes chargées et les mêmes
   colonnes que l'écran.

### User Story 4 - Mon compte et réglages d'identité (Priority: P3)

Toute personne connectée ouvre Mon compte (nom, rôles, périmètres, liens vers la console de compte pour le mot de
passe, la double authentification et les sessions). L'administrateur de la plateforme lit les réglages d'identité.

**Independent Test** : la page Mon compte s'affiche pour chaque rôle de démonstration ; les réglages d'identité ne
contiennent aucun secret.

**Acceptance Scenarios**:

1. **Given** une personne connectée, **When** elle ouvre Mon compte, **Then** elle voit son nom, ses rôles et leurs
   périmètres, et des liens vers la console de compte.
2. **Given** l'administrateur de la plateforme, **When** il ouvre « Identité et SMS », **Then** il voit l'émetteur, le
   nombre d'essais avant blocage du PIN, la durée et l'usage unique des jetons d'approbation, l'état de la clé de
   signature et le fournisseur SMS de la plateforme, et la mention que le compte SMS par prestataire n'existe pas.
3. **Given** un autre rôle, **When** il demande les réglages d'identité, **Then** l'accès est refusé.

### Edge Cases

- Commerçant sans aucune participation : liste vide explicite, aucune impasse.
- Superviseur rattaché à plusieurs événements : il choisit l'événement ; chaque lecture reste bornée à l'événement
  choisi et rattaché.
- Superviseur dont le rôle est retiré pendant la session : la lecture suivante est refusée.
- Journal d'audit volumineux : pagination par curseur, export limité aux lignes chargées et signalé.
- Ligne d'audit d'une commande d'exploitation (sans acteur) : affichée « exploitation ».
- Langue autre que fr/en : repli sur le français.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Lecture des événements du commerçant | En tant qu'administrateur d'un commerçant, je liste les événements où mon commerçant participe (nom, dates, statut), par pages ; aucun autre événement n'apparaît. (US1) | High | Open | [build] | no |
| FR-002 | Accès du commerçant aux ventes et relevés de ses événements | Le commerçant ouvre les ventes (MCH-02) et le relevé (MCH-07) d'un événement de sa liste ; un événement hors de sa liste répond comme inexistant. (US1) | High | Open | [build] | no |
| FR-003 | Tableau de bord du commerçant | Le commerçant voit pour un événement : montant et nombre de ventes valides, ventes annulées, ventes par point de vente, tirés de ses ventes, avec plafond affiché. (US1) | Medium | Open | [build] | no |
| FR-004 | Terminaux en lecture pour le superviseur | Le superviseur liste les terminaux et lit le détail d'un terminal de l'événement de son rôle ; hors de cet événement, réponse d'objet inexistant ; aucune écriture sur un terminal ne lui est ouverte. (US2) | High | Open | [build] | no |
| FR-005 | Vendeurs bloqués de l'événement | Le superviseur liste les vendeurs bloqués (5 PIN faux) des commerçants participant à son événement : nom, commerçant, heure du blocage ; aucune action de déblocage. (US2) | High | Open | [build] | no |
| FR-006 | Poste de supervision | Le superviseur a un écran d'accueil qui rassemble terminaux, vendeurs bloqués et accès aux bracelets de son événement (sans appels des stands, mission 14i). (US2) | Medium | Open | [build] | no |
| FR-007 | Journal d'audit en lecture | Les administrateurs de la plateforme (tout) et du prestataire (son périmètre) lisent le journal d'audit par pages, avec filtres période, acteur, action, type et identifiant d'objet appliqués par l'API ; valeurs avant et après affichées. (US3) | High | Open | [build] | no |
| FR-008 | Export du journal d'audit | J'exporte en CSV les lignes chargées, colonnes de l'écran ; l'export est plafonné et le dit. (US3) | Medium | Open | [build] | no |
| FR-009 | Mon compte | Toute personne connectée voit son nom, ses rôles et leurs périmètres, et des liens vers la console de compte pour le mot de passe, la double authentification et les sessions. (US4) | Medium | Open | [build] | no |
| FR-010 | Réglages d'identité de la plateforme | L'administrateur de la plateforme lit les réglages d'identité (émetteur, essais avant blocage du PIN, durée et usage unique des jetons d'approbation, état de la clé de signature, fournisseur SMS de la plateforme), sans aucun secret ; les autres rôles sont refusés. (US4) | Low | Open | [build] | no |
| FR-011 | Carte des écrans | MCH-01, MCH-02, MCH-07, SUP-01, SUP-03, SUP-04, SUP-07, COM-06, COM-07, PLT-09 sont reclassés (servi ou manque restant nommé) et la carte publiée est régénérée. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Isolement | 0 lecture réussie hors périmètre dans les tests d'isolement (commerçant, superviseur, prestataire) ; chaque cas refusé répond comme un objet inexistant. | Security | High | Open |
| NFR-002 | Aucun secret | 0 PIN, empreinte, mot de passe, clé ou jeton dans les réponses nouvelles, vérifié par test. | Security | High | Open |
| NFR-003 | Temps de réponse | Lectures nouvelles à moins de 300 ms au p95 sur les données de démonstration en local ; écrans à moins de 2 s au p95. | Performance | Medium | Open |
| NFR-004 | Langues | 100 % des textes nouveaux en français et en anglais ; repli français pour es, it, pt. | Usability | Medium | Open |
| NFR-005 | Pagination | Toute liste nouvelle est paginée par curseur, 50 par page par défaut, 200 au plus. | Performance | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Contrat rétrocompatible | Ajouts seulement à `openapi.yaml` ; chaque ajout inscrit dans la base de stabilité avec la décision du porteur du 08/12/2026. | Technical | High | Open |
| C-002 | Un seul élargissement de droit | Seul `SUPERVISOR` gagne `listDevices` et `getDevice`, en lecture et borné à son événement ; aucun autre `x-roles` existant n'est élargi. | Security | High | Open |
| C-003 | Aucune écriture nouvelle | La mission n'ajoute aucune opération d'écriture ; le déblocage des vendeurs reste au commerçant et au prestataire. | Security | High | Open |
| C-004 | Relecture humaine | Les droits de la base (politiques, vues, accès des rôles) ajoutés ou modifiés sont listés pour une relecture par une personne (règle 4). | Security | High | Open |
| C-005 | Hors périmètre | Appels des stands, redevance, jours fermés (mission 14i) ; MCH-06, MCH-08, SUP-08 (à reposer au porteur) ; compte SMS par prestataire (absent de la base). | Business | High | Open |

### Key Entities

- **Participation** : lien entre un commerçant et un événement ; source de la liste des événements du commerçant.
- **Rattachement de rôle** : rôle, type et identifiant de périmètre (dont l'événement d'un superviseur).
- **Terminal** : état, dernier contact, événement.
- **Vendeur** : commerçant, état bloqué et heure du blocage (jamais le PIN ni le nombre d'essais).
- **Ligne d'audit** : date, acteur et rôle, action, objet, avant, après, valideur, origine, prestataire.
- **Réglages d'identité** : valeurs de configuration sans secret.

## Assumptions

- Le rôle `SUPERVISOR` est rattaché à un événement (type de périmètre événement) ; un superviseur sans rattachement
  d'événement ne lit rien.
- Les lignes d'audit ne contiennent ni PIN ni secret (garanti par les missions précédentes) ; les valeurs avant et
  après sont donc affichées telles quelles aux administrateurs de leur périmètre.
- La console de compte du serveur d'identité est accessible aux personnes du back-office.
- Le tableau de bord du commerçant reste indicatif (lectures plafonnées), les totaux exacts restent ceux du relevé.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un commerçant de démonstration atteint ses ventes en 2 gestes depuis la connexion (liste de ses
  événements, puis ventes). — [build] · no-op passable: no
- **SC-002**: Les 10 écrans visés n'ont plus de manque servable sans décision du porteur. — [build] · no-op passable: no
- **SC-003**: 100 % des cas d'isolement prévus refusent la lecture hors périmètre. — [build] · no-op passable: no
- **SC-004**: Un seul `x-roles` existant élargi (superviseur, terminaux en lecture), aucun autre. — [ratchet] ·
  no-op passable: yes
