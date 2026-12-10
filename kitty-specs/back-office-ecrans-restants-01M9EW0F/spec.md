# Mission Specification: Back-office, écrans restants (14m)

**Mission Branch**: `feat/back-office-ecrans-restants`
**Created**: 2026-12-10
**Status**: Draft
**Input**: User description: "Back-office, écrans manquants et partiels restants (mission 14m) : COM-08 notifications,
OPE-14 portefeuilles de l'app bloqués, SUP-08 annulation hors délai, MCH-06 catalogue, MCH-08 administrateurs du
commerçant, MCH-07 versements du commerçant, partiels PLT-09, PLT-01, ORG-15" — *élargi par le porteur le 10/12/2026 :
« rassemble-y tout pour que le back-office soit complètement fini » (COM-06, OPE-12, ORG-12, restes de la revue de la
14k).*

Sources : `PROMPTS-A-ENVOYER.md` (« Mission 14m »), `PRD.md` (puce 14m, points 1 à 9), `docs/SPECIFICATION-2.0-CIBLE.md`
(§3.4, S38), `docs/maquettes-backoffice-v2/carte-ecrans.md` et `screens.json`, décisions du porteur des 09 et 10/12/2026,
revue post-fusion de la 14k (`kitty-specs/back-office-finition-01M9DCFY/mission-review-report.md`).

## Intention confirmée (10/12/2026)

Acteurs : le personnel du back-office (plateforme, prestataire, organisateur, superviseur, commerçant) et le stand sur
son terminal. À la fin de la mission, chaque écran de la carte est servi, sauf OPE-12, qui attend le grand livre de
l'app (mission H) faute de données, et ORG-12, dont l'activation attend la session du personnel (mission E).

Décisions du porteur (09/12/2026, reprises sans les reposer) : COM-08 limité aux rappels de clôture et aux escalades,
par la cloche, l'e-mail et le SMS ; OPE-14 débloqué par deux `OPERATOR_ADMIN` distincts, `ORGANIZER_ADMIN` perd ce droit ;
SUP-08 demandé par le stand et décidé par le superviseur ; MCH-06 sur les opérations existantes ; MCH-08 en liste seule ;
MCH-07 en lecture des seuls versements dont le commerçant est bénéficiaire ; PLT-09, PLT-01 et ORG-15 complétés.

Décisions du porteur du 10/12/2026 (Decision Moments) :

| Sujet | Décision |
|---|---|
| Périmètre | Back-office complet : COM-06, OPE-12, ORG-12 avec la seule partie serveur nécessaire à l'écran ; restes de la revue de la 14k (OP-N302, pagination des configurations de paiement, inventaire des champs étendu, piège de focus imposé) |
| OPE-12 | Reste partiel jusqu'à la mission H (aucune donnée de liaison ni de remboursement de l'app avant H) |
| ORG-12 | Émission du code d'activation seule, en personne (amendé au plan le 10/12/2026, DM `01M9EX9WSGANQ39G838PMAC0CB` : le PIN ne sert qu'avec la session du personnel de la mission E ; activation, PIN, envois, session et déblocage restent à la mission E) |
| COM-06 | Lecture de l'audit d'un prestataire par la plateforme, avec motif obligatoire, réauthentification récente, et trace de chaque lecture visible du prestataire |
| SUP-08 | Le stand demande depuis le terminal, en ligne ; le superviseur voit la file et valide ou refuse |
| COM-08 | Règle de la SPEC 2.0 (1 h après la fin prévue, puis toutes les 6 h, puis chaque jour ; escalade au prestataire après 3 rappels), sans préférence par personne |
| PLT-09 | Secret du compte SMS scellé comme le mot de passe SMTP (même dette, déjà consignée) |
| MCH-07 | Lecture dédiée par commerçant, sans IBAN |
| MCH-08 | Nom affiché et date d'attribution seulement |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Annulation hors délai demandée par le stand (Priority: P1)

Le vendeur d'un stand doit annuler une vente dont le délai d'annulation est passé. Depuis le terminal de la vente, en
ligne, il demande l'annulation avec un motif. Le superviseur de l'événement voit la demande dans une file au back-office.
Il la valide, ce qui annule la vente par l'écriture d'annulation liée, inverse exacte de la vente. Ou il la refuse, avec
un motif que le terminal affiche.

**Why this priority**: c'est un geste d'argent quotidien en événement ; sans lui, le superviseur doit se déplacer ou
passer par une demande à deux personnes au back-office.

**Independent Test**: sur la démonstration, une vente passée hors délai est demandée par le terminal, apparaît dans la
file du superviseur, est validée (le solde du festivalier revient, la vente est marquée annulée) ou refusée (rien ne
change, le motif revient au terminal).

**Acceptance Scenarios**:

1. **Given** une vente du terminal, hors délai, non annulée, **When** le vendeur demande l'annulation en ligne avec un
   motif, **Then** une demande en attente est créée, visible du superviseur de l'événement, et le terminal l'indique.
2. **Given** une demande en attente, **When** le superviseur la valide, **Then** l'écriture d'annulation liée est passée
   une fois, le festivalier est recrédité exactement, la demande est close, et une seconde validation est refusée.
3. **Given** une demande en attente, **When** le superviseur la refuse avec un motif, **Then** rien n'est écrit au grand
   livre et le terminal voit le refus et son motif.
4. **Given** un terminal hors ligne, **When** le vendeur veut demander l'annulation, **Then** la demande n'est pas
   possible et le terminal l'explique (aucune demande hors ligne).
5. **Given** une vente d'un autre terminal, déjà annulée, ou un événement en clôture, **When** une demande est faite ou
   validée, **Then** elle est refusée avec un message clair.

---

### User Story 2 - Portefeuilles de l'app bloqués (Priority: P1)

L'administrateur du prestataire voit la liste des portefeuilles de l'app bloqués après une contestation de paiement,
avec la cause et la date. Il demande le déblocage d'un portefeuille. Un autre administrateur du prestataire approuve la
demande, et le portefeuille est débloqué. L'administrateur de l'organisateur n'a plus ce droit.

**Why this priority**: un festivalier bloqué ne peut plus payer ; la règle de la SPEC 2.0 (§3.4) contredit aujourd'hui
le contrat et la base, et cette contradiction doit être levée.

**Independent Test**: un portefeuille bloqué par une contestation apparaît dans la liste ; la demande puis l'approbation
par deux administrateurs distincts du prestataire le débloquent ; la même personne ne peut pas approuver sa propre
demande ; un administrateur de l'organisateur est refusé.

**Acceptance Scenarios**:

1. **Given** un administrateur du prestataire, **When** il ouvre « Portefeuilles de l'app bloqués », **Then** il voit
   les portefeuilles bloqués de son prestataire seulement, avec la cause et la date du blocage.
2. **Given** une demande de déblocage, **When** son auteur tente de l'approuver, **Then** l'approbation est refusée ;
   **When** un second administrateur du prestataire l'approuve, **Then** le portefeuille est débloqué.
3. **Given** un administrateur de l'organisateur, **When** il demande un déblocage, **Then** l'API refuse.
4. **Given** un portefeuille bloqué pour une autre cause que la contestation, **When** un déblocage est demandé,
   **Then** il est refusé avec la raison.

---

### User Story 3 - Notifications de clôture et escalades (Priority: P1)

Quand un événement dépasse sa fin prévue sans que la clôture avance, les administrateurs de l'organisateur reçoivent un
rappel : 1 h après la fin prévue, puis toutes les 6 h, puis chaque jour. Après 3 rappels sans action, les
administrateurs du prestataire reçoivent une escalade. Chaque rappel arrive dans la cloche du back-office (non lu ou lu,
par personne), par e-mail si le compte d'envoi du prestataire est actif, et par SMS si son compte SMS l'est.

**Why this priority**: un événement non clôturé bloque les versements et le rapprochement ; la maquette v2.1 et la
SPEC 2.0 (S38) le prévoient, et rien ne l'avertit aujourd'hui.

**Independent Test**: sur un événement dont la fin prévue est passée, l'horloge avancée produit les rappels attendus
dans la cloche des bonnes personnes, puis l'escalade au troisième rappel sans action ; une avancée de la clôture arrête
les rappels.

**Acceptance Scenarios**:

1. **Given** un événement dont la fin prévue est passée depuis 1 h, **When** la clôture n'a pas avancé, **Then** chaque
   administrateur de l'organisateur a un rappel non lu ; la cloche affiche le nombre de non lus.
2. **Given** 3 rappels sans action, **When** le délai suivant passe, **Then** les administrateurs du prestataire
   reçoivent une escalade.
3. **Given** un rappel, **When** la personne l'ouvre ou le marque lu, **Then** il passe en lu pour elle seule.
4. **Given** un compte d'envoi ou un compte SMS inactif, **When** un rappel part, **Then** il arrive au moins dans la
   cloche, et l'échec d'un canal n'empêche pas les autres.
5. **Given** la clôture qui avance, **When** l'étape attendue est atteinte, **Then** les rappels de cette étape
   s'arrêtent.

---

### User Story 4 - Écrans du commerçant (Priority: P2)

L'administrateur d'un commerçant consulte le catalogue de ses points de vente, et le modifie si l'organisateur le lui a
délégué. Sinon, il le voit en lecture seule, avec la mention « catalogue géré par l'organisateur ». Il voit la liste des
administrateurs de son commerce (nom et date d'attribution) et les versements dont son commerce est bénéficiaire
(montant, statut, date, événement), jamais ceux d'un autre commerçant.

**Why this priority**: le profil commerçant est le dernier profil incomplet du back-office.

**Independent Test**: avec le compte de démonstration d'un commerçant, le catalogue est modifiable ou non selon la
délégation, la liste des administrateurs et celle des versements ne montrent que son commerce.

**Acceptance Scenarios**:

1. **Given** un catalogue non délégué, **When** l'administrateur du commerçant l'ouvre, **Then** il le lit sans aucun
   bouton d'écriture.
2. **Given** un catalogue délégué, **When** il ajoute ou modifie un article, **Then** l'écriture passe par l'opération
   existante.
3. **Given** deux commerçants du même événement, **When** l'un ouvre ses versements ou ses administrateurs, **Then** il
   ne voit rien de l'autre.
4. **Given** un versement, **When** il est affiché, **Then** aucun IBAN ni aucune coordonnée bancaire n'apparaît.

---

### User Story 5 - Vues de la plateforme et de l'organisateur complétées (Priority: P2)

L'administrateur de la plateforme règle le compte SMS de chaque prestataire (PLT-09). Sur sa vue d'ensemble (PLT-01), il
voit les contrôles en cours (approbations en attente, anomalies ouvertes, événements en clôture) et la redevance par
statut et par devise. Il lit le journal d'audit d'un prestataire choisi, avec un motif, après réauthentification
(COM-06). Chaque lecture est inscrite dans le journal du prestataire. L'administrateur de l'organisateur voit, sur
l'écran des anomalies, le solde du compte d'attente de chaque événement (ORG-15).

**Why this priority**: ce sont les derniers écrans partiels de la plateforme et de l'organisateur.

**Independent Test**: chaque tuile ou écran affiche une valeur exacte comparée à la base de démonstration ; la lecture
de l'audit d'un prestataire sans motif ou sans réauthentification est refusée, et la trace apparaît chez le prestataire.

**Acceptance Scenarios**:

1. **Given** un administrateur de la plateforme, **When** il règle le compte SMS d'un prestataire, **Then** le secret
   n'est jamais réaffiché ni relu en clair, et le compte peut être activé, désactivé et testé.
2. **Given** un administrateur de la plateforme, **When** il lit le journal d'un prestataire avec un motif, **Then** il
   voit les lignes de ce prestataire seulement, et le prestataire voit la trace (qui, quand, motif, filtres).
3. **Given** un administrateur de l'organisateur, **When** il ouvre les anomalies d'un événement, **Then** il voit le
   solde du compte d'attente de cet événement.

---

### User Story 6 - Code d'activation du caissier (Priority: P2)

L'organisateur crée un caissier, puis obtient son code d'activation : 8 chiffres, affichés une seule fois, valables
72 h. Il le remet en main propre. Renvoyer un code annule le précédent. *Amendé au plan (10/12/2026)* : la saisie du
code sur le terminal et le choix du PIN arrivent avec la session du personnel (mission E) ; ORG-12 reste partiel.

**Why this priority**: sans code, l'organisateur doit aujourd'hui connaître l'identifiant technique de la personne au
serveur d'identité (ORG-12 partiel).

**Independent Test**: un code émis s'affiche une fois, avec son expiration à 72 h ; un nouveau code annule le
précédent ; il n'apparaît dans aucun journal, aucune ligne d'audit ni aucune réponse rejouée.

**Acceptance Scenarios**:

1. **Given** un organisateur réauthentifié, **When** il émet le code d'un caissier, **Then** le code s'affiche une fois
   avec sa date d'expiration ; il ne peut plus être relu ensuite.
2. **Given** un code émis, **When** l'organisateur en émet un nouveau, **Then** l'ancien est annulé (état visible).
3. **Given** une personne qui n'est pas caissier d'un événement de l'organisateur, **When** un code est demandé,
   **Then** la demande est refusée.

---

### User Story 7 - Restes de la revue de la 14k (Priority: P3)

Les règles de l'API que les écrans recopient sont comparées à l'API par un test. Les droits à versement et les
configurations de paiement actives sont lus sur toutes leurs pages. L'inventaire des champs couvre tout le back-office.
Aucun dialogue n'échappe au piège de focus commun.

**Why this priority**: la revue post-fusion de la 14k les a laissés ouverts (OP-N302, m5, m6, dialogues).

**Independent Test**: changer une règle côté API sans la changer côté écran fait échouer un test ; un dialogue fait
main sans piège de focus fait échouer une garde ; un bénéficiaire en page 2 est bien proposé.

**Acceptance Scenarios**:

1. **Given** une règle « action → rôles » de l'API modifiée, **When** les tests tournent, **Then** le test de dérive
   échoue.
2. **Given** plus d'une page de configurations de paiement actives, **When** l'organisateur choisit une configuration,
   **Then** toutes sont proposées.
3. **Given** un nouveau dialogue sans le piège de focus commun, **When** les tests tournent, **Then** la garde échoue.

---

### Edge Cases

- Demande d'annulation sur une vente déjà annulée sur place pendant l'attente : la validation est refusée et la demande
  close, sans double écriture.
- Deux superviseurs valident la même demande en même temps : une seule annulation est passée.
- Événement passé en clôture avec des demandes en attente : les demandes sont refusées automatiquement ou bloquées,
  avec un motif lisible (pas d'écriture après la clôture).
- Rappel de clôture pour un événement sans administrateur d'organisateur actif : l'escalade part sans attendre.
- Compte SMS ou d'envoi en panne : les rappels restent dans la cloche ; l'échec est visible de la plateforme.
- Portefeuille débloqué entre la demande et l'approbation : l'approbation est refusée sans effet.
- Commerçant sans versement ni administrateur : liste vide expliquée.
- Lecture d'audit croisée sur un prestataire inconnu : même réponse que pour un objet inexistant.
- Code d'activation émis pour une personne qui n'est pas caissier de l'organisateur : refusé.
- Langue du back-office autre que le français : tous les nouveaux textes existent dans les cinq langues.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Demande d'annulation hors délai (terminal) | Le terminal de la vente, en ligne, demande l'annulation d'une de ses ventes hors délai, non annulée, avec un motif d'une liste fermée et une note courte ; une seule demande en attente par vente. (US1) | High | Open | [build] | no |
| FR-002 | File et décision du superviseur (SUP-08) | Le superviseur de l'événement voit la file des demandes de son événement et valide (écriture d'annulation liée, inverse exacte, une seule par vente) ou refuse avec un motif ; le terminal voit l'issue. (US1) | High | Open | [build] | no |
| FR-003 | Aucune demande hors ligne | Une demande d'annulation hors délai n'est possible qu'en ligne ; le parcours hors ligne d'annulation reste inchangé (même terminal, dans le délai). (US1) | High | Open | [ratchet] | no |
| FR-004 | Liste des portefeuilles de l'app bloqués (OPE-14) | L'administrateur du prestataire lit les portefeuilles de l'app bloqués de son prestataire, avec cause et date. (US2) | High | Open | [build] | no |
| FR-005 | Déblocage à deux administrateurs du prestataire | Le déblocage d'un portefeuille bloqué par une contestation est demandé puis approuvé par deux `OPERATOR_ADMIN` distincts ; `ORGANIZER_ADMIN` est refusé ; la base, le contrat et la SPEC disent la même chose. (US2) | High | Open | [build] | no |
| FR-006 | Rappels de clôture et escalades (COM-08) | Rappel aux administrateurs de l'organisateur 1 h après la fin prévue, puis toutes les 6 h, puis chaque jour ; escalade aux administrateurs du prestataire après 3 rappels sans action ; arrêt quand l'étape attendue est atteinte. (US3) | High | Open | [build] | no |
| FR-007 | Cloche et liste des notifications | Chaque personne voit ses notifications (non lues, lues), leur nombre non lu dans la cloche, et les marque lues ; seulement les siennes. (US3) | High | Open | [build] | no |
| FR-008 | Envoi par e-mail et SMS | Chaque rappel part aussi par e-mail (compte d'envoi du prestataire actif) et par SMS (compte SMS du prestataire actif), avec le contenu minimal : nom de l'événement, étape attendue, lien ; aucune donnée de festivalier. (US3) | Medium | Open | [build] | no |
| FR-009 | Catalogue du commerçant (MCH-06) | L'administrateur du commerçant lit le catalogue de ses points de vente ; il ajoute et modifie seulement si l'organisateur l'a délégué, sinon lecture seule avec la mention. (US4) | Medium | Open | [build] | no |
| FR-010 | Administrateurs du commerçant (MCH-08) | L'administrateur du commerçant voit la liste des administrateurs de son commerce (nom affiché, date d'attribution), sans écriture. (US4) | Medium | Open | [build] | no |
| FR-011 | Versements du commerçant (MCH-07) | L'administrateur du commerçant lit les versements dont son commerce est bénéficiaire (montant, statut, date, événement), jamais d'IBAN, jamais ceux d'un autre. (US4) | Medium | Open | [build] | no |
| FR-012 | Compte SMS par prestataire (PLT-09) | L'administrateur de la plateforme crée, active, désactive et teste le compte SMS d'un prestataire ; le secret n'est jamais réaffiché. (US5) | Medium | Open | [build] | no |
| FR-013 | Agrégats de la vue plateforme (PLT-01) | La vue d'ensemble de la plateforme affiche les contrôles en cours (approbations en attente, anomalies ouvertes, événements en clôture) et la redevance par statut et devise. (US5) | Medium | Open | [build] | no |
| FR-014 | Solde du compte d'attente (ORG-15) | L'écran des anomalies affiche le solde du compte d'attente de l'événement aux administrateurs de l'organisateur et du prestataire. (US5) | Medium | Open | [build] | no |
| FR-015 | Audit d'un prestataire lu par la plateforme (COM-06) | L'administrateur de la plateforme choisit un prestataire et lit son journal d'audit, avec un motif obligatoire et après réauthentification récente ; chaque lecture est inscrite (qui, quand, prestataire, filtres, motif) et visible du prestataire dans son journal. (US5) | High | Open | [build] | no |
| FR-016 | Code d'activation du caissier (ORG-12) | L'administrateur de l'organisateur, réauthentifié, émet le code d'activation d'un de ses caissiers : 8 chiffres, affiché une fois, 72 h, gardé en empreinte seule ; un nouveau code annule l'ancien. (US6) | High | Open | [build] | no |
| FR-017 | Activation du caissier sur le terminal | **Reportée à la mission E (amendement du plan, 10/12/2026)** : saisie du code, PIN et session du personnel ; la 14m garde les champs d'essais et d'usage du code pour que E les consomme. (US6) | Low | Deferred | [folded] | yes |
| FR-018 | Test de dérive des règles recopiées | Les règles de l'API recopiées par les écrans (approbations, versements, rôles par portée, statuts) sont comparées à l'API par un test qui échoue en cas d'écart (OP-N302). (US7) | Medium | Open | [build] | no |
| FR-019 | Pagination complète | Les droits à versement et les configurations de paiement actives sont lus sur toutes leurs pages là où un choix en dépend. (US7) | Medium | Open | [build] | no |
| FR-020 | Inventaire des champs étendu | L'inventaire des champs couvre tous les dossiers du back-office et tout composant de saisie ; une entrée périmée ne masque pas une entrée manquante. (US7) | Medium | Open | [build] | no |
| FR-021 | Piège de focus imposé | Tous les dialogues du back-office passent par le piège de focus commun ; une garde échoue sur un dialogue qui y échappe. (US7) | Medium | Open | [build] | no |
| FR-022 | Carte des écrans et menu | Les nouveaux écrans ont leur entrée de menu selon le rôle ; la carte des écrans les marque servis ; restent partiels OPE-12 (« attend la mission H ») et ORG-12 (« activation : mission E »). (US1-US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Cinq langues | 100 % des nouveaux textes dans les cinq langues, aucune dette ; mêmes variables dans chaque langue. | Qualité | High | Open |
| NFR-002 | Délai des rappels | Un rappel dû apparaît dans la cloche au plus 5 min après son échéance (mesure sur horloge avancée). | Performance | Medium | Open |
| NFR-003 | Accessibilité | 0 violation critique ou sérieuse au contrôle automatique d'accessibilité des nouveaux écrans ; dialogues au clavier (focus piégé, Échap, focus rendu). | Accessibilité | Medium | Open |
| NFR-004 | Isolement | 0 donnée d'un autre prestataire, organisateur, événement ou commerçant dans une nouvelle lecture, prouvé par un cas d'isolement par opération ajoutée. | Sécurité | High | Open |
| NFR-005 | Rapidité des listes | Les nouvelles listes (file des demandes, portefeuilles bloqués, notifications, versements) s'affichent en moins de 1 s au 95e centile sur la démonstration locale (20 ouvertures). | Performance | Medium | Open |
| NFR-006 | Secret d'activation | Le code d'activation n'apparaît dans aucun journal, aucune ligne d'audit, aucune réponse rejouée ni aucun stockage du navigateur ; 0 occurrence trouvée par un test qui cherche le code émis. | Sécurité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Contrat élargi par ajouts | Le contrat ne gagne que des ajouts rétrocompatibles, chacun soumis au porteur au plan (`contract-baseline.json`, `x-roles`) ; seule exception, le retrait du droit de `ORGANIZER_ADMIN` sur `requestWalletUnblock` (décision du 09/12/2026). | Sécurité | High | Open |
| C-002 | Écarts de sécurité consignés | Chaque écart accepté (OPE-14, MCH-07, MCH-08, COM-06, PLT-09, ORG-12, SUP-08) a un ADR, une entrée de point ouvert si une limite subsiste, un test qui échoue si la limite s'élargit, et un report dans `PRD.md` et `PROMPTS-A-ENVOYER.md` ; tout autre écart est soumis au porteur avant d'être codé. | Sécurité | High | Open |
| C-003 | Grand livre | Toute validation d'annulation passe par l'écriture d'annulation liée existante (inverse exact, une seule par vente) ; aucune écriture manuelle au grand livre. | Intégrité | High | Open |
| C-004 | Aucun faux en production | Tout faux (fournisseur SMS, envoi de courrier, horloge des rappels, serveur d'identité) fait refuser le démarrage en configuration de production, preuve par un test. | Sécurité | High | Open |
| C-005 | Secrets | Le secret du compte SMS est scellé comme le mot de passe SMTP, jamais relu en clair par l'API après saisie ; le code d'activation n'est gardé que sous forme d'empreinte. | Sécurité | High | Open |
| C-006 | Hors périmètre | OPE-12 (liaisons et remboursements de l'app, mission H) ; activation du caissier et PIN, envois du code d'activation par SMS ou e-mail, session du personnel, déblocage et vendeurs (mission E) ; reste de la mission P ; notifications de l'app du festivalier. | Périmètre | High | Open |
| C-007 | Fichiers à relire | Les fichiers de droits de la base, de secrets, d'authentification et de lecture croisée sont signalés au porteur pour une relecture humaine. | Sécurité | High | Open |

### Key Entities

- **Demande d'annulation** : vente visée, terminal demandeur, motif, note, état (en attente, validée, refusée),
  décideur, motif du refus.
- **Portefeuille bloqué** : portefeuille de l'app, cause du blocage, date ; demande de déblocage à deux.
- **Rappel de clôture** : événement, étape attendue, nombre de rappels, dernier envoi, escalade, canaux.
- **Notification** : destinataire, rappel ou escalade, lu ou non lu par personne.
- **Compte SMS du prestataire** : fournisseur, expéditeur, secret scellé, état actif ou non.
- **Lecture croisée de l'audit** : lecteur, prestataire, filtres, motif, date ; inscrite dans le journal du prestataire.
- **Code d'activation** : caissier, empreinte, expiration, essais restants, usage unique.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 écran « manquant » ; seuls OPE-12 (mission H) et ORG-12 (activation, mission E) restent « partiels »
  parmi les écrans de la mission dans la carte des écrans du back-office. — [build] · no-op passable: no
- **SC-002**: Une annulation hors délai demandée au terminal est décidée par le superviseur en moins de 1 min sans
  qu'il se déplace (essai sur la démonstration). — [build] · no-op passable: no
- **SC-003**: Un événement dont la fin prévue est passée produit son premier rappel dans l'heure, et l'escalade au
  troisième rappel sans action, dans 100 % des essais sur horloge avancée. — [build] · no-op passable: no
- **SC-004**: 0 donnée d'un autre commerçant, prestataire ou événement dans les nouvelles lectures (balayages
  d'isolement). — [build] · no-op passable: no
- **SC-005**: L'organisateur obtient le code d'activation d'un caissier en moins de 30 s, affiché une seule fois, et
  aucun code n'est retrouvé dans les journaux, l'audit ni les réponses rejouées. — [build] · no-op passable: no
- **SC-006**: Chaque lecture de l'audit d'un prestataire par la plateforme est visible du prestataire, avec le motif,
  dans 100 % des essais. — [build] · no-op passable: no

## Assumptions

- Les maquettes v2.1 de COM-08, OPE-14, ORG-12 et COM-06 servent de base ; les écrans sans maquette (SUP-08, MCH-06 à
  MCH-08) suivent les écrans voisins du même rôle.
- La « fin prévue » d'un événement et l'« étape attendue » de la clôture se lisent dans les données existantes de
  l'événement et de sa clôture.
- Le délai d'annulation est le réglage existant de l'organisateur (`reversal_window_minutes`) ; la demande d'annulation
  ne vaut qu'au-delà.
- Vérifié au plan : le serveur d'identité ne permet aujourd'hui ni compte sans e-mail ni PIN ; l'activation est donc
  reportée à la mission E (DM `01M9EX9WSGANQ39G838PMAC0CB`).
- SUP-08 : la décision du superviseur seul, réauthentifié, est un écart consigné (DM `01M9EXA445NS1437Q9VD38E7YN`).
- Les comptes et données de démonstration manquants sont ajoutés par un semis gardé contre la production.

## Domain Language

| Terme canonique | À éviter | Sens |
|---|---|---|
| Annulation (de vente) | remboursement, contre-passation manuelle | Écriture liée qui inverse exactement une vente |
| Demande d'annulation hors délai | réclamation | Demande du stand, décidée par le superviseur |
| Rappel de clôture | alerte, relance | Notification due à un événement dont la clôture tarde |
| Escalade | alerte | Rappel transmis au prestataire après 3 rappels sans action |
| Compte d'attente | compte suspens | Compte du grand livre de l'événement qui doit être à zéro avant le règlement |
| Code d'activation | mot de passe, PIN | Secret à usage unique qui permet au caissier de choisir son PIN |
