# Mission Specification: Back-office web, second lot : écritures à deux personnes

**Mission**: `back-office-ecritures-01M90MS5` (mission 14b)
**Created**: 2026-12-04
**Status**: Draft
**Input**: décision 2 du porteur du 02/12/2026 et contrainte C-005 de la mission 14 (`back-office-web-01M8W82D`) ;
entrée « Mission 14b » de `PROMPTS-A-ENVOYER.md` ; SPECIFICATION §3.2, §7.7, §9.3, §11, §12 ; ADR-310 à ADR-312.

Le premier lot du back-office ne fait que lire. Ce second lot permet au personnel d'agir depuis le back-office, sur
les routes déjà servies par l'API : décider les demandes à deux personnes, agir sur les terminaux et les bracelets,
identifier un festivalier, publier une configuration, importer un relevé et le rapprocher. Il resserre aussi la
sécurité des sessions du premier lot.

Décisions du porteur au specify (04/12/2026, Decision Moments) :
1. **Ordre du lot** (`01M90MSTYX2CGBGG298G9KVPPZ`) : approbations d'abord, puis terminaux et bracelets, puis
   identification, puis configuration et PSP, puis relevé et rapprochement ; la sécurité des sessions en parallèle ;
   chaque étape démontrable seule.
2. **Reconnexion récente avant toute écriture** (`01M90MWYEHYSG9KRMH9JJEY2AE`) : authentification de moins de
   5 minutes auprès du serveur d'identité, sinon nouvelle authentification puis reprise de l'action.
3. **Session** (`01M90PSFKBSPRA8BS3D7ZCYXT5`) : durée absolue de 12 h (inactivité 30 min inchangée) ; connexions en
   cours plafonnées à 20 par adresse.
4. **Saisie de la configuration** (`01M90Q4FF3ENKWZZ2F6RVTRH48`) : table des réglages préremplie depuis la version en
   vigueur, aperçu des différences avant publication, refus du serveur affichés en face de la clé.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Demande à deux personnes | Demande d'approbation créée par une personne et décidée par une autre (`approval_request`) | « ticket », « validation » seule |
| Décider | Approuver ou refuser une demande | « valider » (ambigu avec la validation de saisie) |
| Reconnexion récente | Authentification auprès du serveur d'identité datant de moins de 5 minutes | « double authentification » (ce n'est pas un second facteur) |
| Écriture | Toute action du back-office qui modifie un état côté serveur | « action » seule quand la lecture est aussi visée |
| Identification | Vérification de l'identité d'un festivalier (KYC) | « inscription », « enregistrement » |
| Version de configuration | Contenu complet d'un niveau (plateforme, prestataire, organisateur), jamais un différentiel | « mise à jour de config » |
| Rapprochement | Rattachement d'une ligne de relevé bancaire à une transaction ou à une anomalie | « réconciliation » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Décider une demande à deux personnes (Priority: P1)

Une personne habilitée ouvre une demande en attente, en lit le détail (action, auteur, objet, échéance) et l'approuve,
ou la refuse en écrivant une note.

**Why this priority**: presque toutes les écritures sensibles (réintégration d'un bracelet, configuration PSP,
retraits de clé…) passent par une demande à deux ; sans décision au back-office, elles restent bloquées.

**Independent Test**: une personne A crée une demande (par exemple une réintégration de bracelet) ; une personne B
l'approuve depuis le back-office ; la demande passe à « exécutée » et l'effet est visible.

**Acceptance Scenarios**:

1. **Given** une demande en attente créée par A, **When** B (rôle exigé par l'action) l'approuve, **Then** la demande
   est exécutée et l'écran affiche son nouvel état.
2. **Given** la même demande, **When** A l'ouvre, **Then** aucune action de décision ne lui est proposée, et l'API
   refuserait si elle était appelée.
3. **Given** une demande en attente, **When** B la refuse sans note, **Then** le refus n'est pas envoyé et la note est
   signalée obligatoire.
4. **Given** une demande décidée entre-temps par une autre personne, **When** B tente de la décider, **Then** l'écran
   affiche que la demande n'est plus en attente, avec son état actuel.

---

### User Story 2 - Agir sur un terminal ou un bracelet (Priority: P1)

Un prestataire ou un organisateur suspend, réactive ou révoque un terminal ; un superviseur ou un caissier met un
bracelet en liste noire, le déclare perdu, le récupère, ou demande sa réintégration.

**Why this priority**: réaction immédiate à un terminal volé ou à une fraude pendant le festival.

**Independent Test**: suspendre un terminal actif avec un motif, le réactiver, puis le révoquer ; déclarer un bracelet
perdu puis le récupérer.

**Acceptance Scenarios**:

1. **Given** un terminal actif, **When** la personne le suspend avec un motif, **Then** il apparaît suspendu.
2. **Given** un terminal, **When** la personne choisit « révoquer », **Then** un avertissement indique que c'est
   définitif, et la révocation n'est envoyée qu'après confirmation et motif.
3. **Given** un bracelet bloqué, **When** le superviseur demande sa réintégration, **Then** une demande à deux
   personnes est créée et rien ne change tant qu'une autre personne ne l'a pas approuvée.
4. **Given** un terminal déjà révoqué, **When** la personne tente une action, **Then** aucune action ne lui est
   proposée, et un refus de l'API est affiché dans sa langue.

---

### User Story 3 - Identifier un festivalier ou révoquer son identification (Priority: P2)

Un caissier ou un organisateur enregistre l'identification d'un festivalier après contrôle d'une pièce ; un
organisateur ou un prestataire révoque une identification avec un motif.

**Why this priority**: certaines opérations exigent un festivalier identifié (plafonds réglementaires).

**Independent Test**: identifier un festivalier, constater l'état « vérifié », puis révoquer avec motif.

**Acceptance Scenarios**:

1. **Given** un festivalier non identifié, **When** la personne saisit l'identification, **Then** l'état « vérifié »
   s'affiche.
2. **Given** une identification vérifiée, **When** la personne la révoque sans motif, **Then** la révocation n'est pas
   envoyée.

---

### User Story 4 - Publier une version de configuration (Priority: P2)

Une personne habilitée ouvre la configuration de son niveau (plateforme, prestataire ou organisateur), modifie des
réglages dans une table préremplie depuis la version en vigueur, voit les différences et publie. Un prestataire crée
une configuration PSP en brouillon puis demande son activation ou sa suspension.

**Why this priority**: régler un événement sans passer par un développeur.

**Independent Test**: modifier un réglage du niveau organisateur, voir l'aperçu des différences, publier, constater la
nouvelle version ; saisir une valeur hors bornes et voir le refus en face de la clé.

**Acceptance Scenarios**:

1. **Given** la version en vigueur, **When** la personne modifie une valeur, **Then** l'aperçu montre l'ancienne et la
   nouvelle valeur avant publication.
2. **Given** une valeur refusée par le serveur, **When** la personne publie, **Then** le refus s'affiche en face de la
   clé concernée et rien n'est publié.
3. **Given** une version publiée par quelqu'un d'autre depuis l'ouverture, **When** la personne publie, **Then** elle
   est prévenue et invitée à recharger, sans écraser l'autre version.
4. **Given** une configuration PSP en brouillon, **When** le prestataire demande son activation, **Then** une demande
   à deux personnes est créée.

---

### User Story 5 - Importer un relevé et le rapprocher (Priority: P3)

Un prestataire ou un organisateur importe un relevé bancaire, voit ses lignes, et rattache chaque ligne à une
transaction ou à une anomalie ouverte.

**Why this priority**: complète la comptabilité en lecture du premier lot (FR-014 de la mission 14).

**Independent Test**: importer un fichier de relevé valide, voir ses lignes non rattachées, rattacher une ligne à une
transaction, voir le rapprochement mis à jour.

**Acceptance Scenarios**:

1. **Given** un fichier valide, **When** la personne l'importe, **Then** ses lignes s'affichent.
2. **Given** un fichier mal formé, **When** la personne l'importe, **Then** le refus indique les lignes en cause et rien
   n'est importé.
3. **Given** une ligne non rattachée, **When** la personne la rattache à une transaction, **Then** la ligne apparaît
   rattachée.

---

### User Story 6 - Agir en sécurité (Priority: P1)

Toute personne connectée qui écrit doit s'être authentifiée récemment ; sa session a une durée absolue ; une page du
back-office ne peut pas exécuter de script injecté.

**Why this priority**: lève les écarts de sécurité du premier lot (ADR-310 à ADR-312) avant d'ouvrir les écritures.

**Independent Test**: se connecter, attendre plus de 5 minutes, tenter une écriture : le serveur d'identité redemande
l'authentification, puis l'action reprend sans ressaisie ; une session de plus de 12 h est fermée.

**Acceptance Scenarios**:

1. **Given** une authentification de plus de 5 minutes, **When** la personne lance une écriture, **Then** une nouvelle
   authentification est demandée, puis l'écriture reprend avec les mêmes données.
2. **Given** une session ouverte depuis 12 h, même active, **When** la personne agit, **Then** elle doit se reconnecter.
3. **Given** plus de 20 connexions en cours depuis une même adresse, **When** une nouvelle commence, **Then** elle est
   refusée sans toucher les connexions des autres adresses.
4. **Given** un texte contenant un script dans une donnée affichée, **When** la page s'affiche, **Then** le script ne
   s'exécute pas.

---

### Edge Cases

- Une demande à deux personnes expire (24 h) pendant que la personne la lit : la décision est refusée, l'état
  « expirée » s'affiche.
- Double clic sur une écriture : une seule écriture côté serveur.
- La personne perd un rôle pendant sa session : l'action est refusée par l'API et le message s'affiche ; l'écran se
  met à jour au rechargement.
- Retour du serveur d'identité après la reconnexion avec un autre compte que celui de la session : l'action n'est pas
  reprise et la session est fermée.
- Redémarrage du back-office : les sessions en cours ne sont pas perdues.
- Fichier de relevé dans une autre devise que celle du grand livre : refus de l'API affiché.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Décider une demande | En tant que personne habilitée, je veux approuver ou refuser une demande à deux personnes en attente, avec une note obligatoire au refus. (US1) | High | Open | [build] | no |
| FR-002 | Jamais sa propre demande | En tant que plateforme, je veux qu'aucune action de décision ne soit proposée à l'auteur de la demande ; l'API reste seule juge. (US1) | High | Open | [build] | no |
| FR-003 | Demande décidée ailleurs | En tant que personne habilitée, je veux être prévenue quand une demande n'est plus en attente (décidée, expirée) et voir son état actuel. (US1) | Medium | Open | [build] | no |
| FR-004 | Terminaux | En tant que prestataire ou organisateur, je veux suspendre, réactiver et révoquer un terminal, avec un motif obligatoire et un avertissement avant la révocation définitive. (US2) | High | Open | [build] | no |
| FR-005 | Bracelets | En tant que superviseur ou caissier selon l'action, je veux mettre un bracelet en liste noire, le déclarer perdu, le récupérer, ou demander sa réintégration (demande à deux personnes). (US2) | High | Open | [build] | no |
| FR-006 | Identification | En tant que caissier ou organisateur, je veux enregistrer l'identification d'un festivalier ; en tant qu'organisateur ou prestataire, la révoquer avec un motif. (US3) | Medium | Open | [build] | no |
| FR-007 | Version de configuration | En tant que personne habilitée pour un niveau, je veux publier une nouvelle version de configuration à partir d'une table préremplie depuis la version en vigueur, avec un aperçu des différences avant publication. (US4) | Medium | Open | [build] | no |
| FR-008 | Refus par réglage | En tant que personne qui publie une configuration, je veux voir chaque refus du serveur en face du réglage concerné, et être prévenue si une autre version a été publiée depuis l'ouverture. (US4) | Medium | Open | [build] | no |
| FR-009 | Configurations PSP | En tant que prestataire, je veux créer une configuration PSP en brouillon et demander son activation ou sa suspension (demande à deux personnes). (US4) | Medium | Open | [build] | no |
| FR-010 | Relevé et rapprochement | En tant que prestataire ou organisateur, je veux importer un relevé bancaire, voir ses lignes et rattacher une ligne à une transaction ou à une anomalie ouverte. (US5) | Medium | Open | [build] | no |
| FR-011 | Reconnexion récente | En tant que plateforme, je veux que toute écriture exige une authentification de moins de 5 minutes, sinon une nouvelle authentification suivie de la reprise de l'action avec les mêmes données. (US6) | High | Open | [build] | no |
| FR-012 | Durée absolue de session | En tant que plateforme, je veux qu'une session soit fermée 12 h après la connexion, même active ; l'inactivité de 30 min reste. (US6, ADR-312) | High | Open | [build] | no |
| FR-013 | Plafond des connexions par adresse | En tant que plateforme, je veux limiter à 20 les connexions en cours par adresse, sans évincer celles des autres adresses. (US6, ADR-312) | High | Open | [build] | no |
| FR-014 | Sessions durables | En tant que plateforme, je veux que les sessions survivent à un redémarrage et soient partagées entre plusieurs instances du back-office. (US6, ADR-310) | High | Open | [build] | no |
| FR-015 | Script injecté sans effet | En tant que plateforme, je veux qu'aucune page du back-office n'exécute de script qui ne vient pas du back-office lui-même. (US6) | High | Open | [build] | no |
| FR-016 | Actions selon les rôles | En tant que personne connectée, je veux ne voir que les écritures que mes rôles permettent, selon les rôles déclarés de chaque opération. (US1-US5) | High | Open | [build] | no |
| FR-017 | Une seule écriture par geste | En tant que personne du personnel, je veux qu'un double clic ou un nouvel essai après une coupure n'écrive qu'une fois. (US1-US5) | High | Open | [build] | no |
| FR-018 | Refus lisibles et deux langues | En tant que personne du personnel, je veux chaque écran et chaque refus de l'API en français et en anglais. (US1-US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Jeton hors du navigateur | 0 jeton du personnel lisible par le code exécuté dans le navigateur, y compris pendant la reconnexion récente et la reprise d'une action ; vérifié par un test. | Sécurité | High | Open |
| NFR-002 | Serveur seul juge | 100 % des écritures masquées à l'écran sont aussi refusées par l'API ; vérifié sur au moins une écriture par famille (décision, terminal, bracelet, identification, configuration, relevé). | Sécurité | High | Open |
| NFR-003 | Fraîcheur de l'authentification | 100 % des écritures envoyées à l'API le sont avec une authentification de moins de 5 minutes ; un test échoue au-delà. | Sécurité | High | Open |
| NFR-004 | Couverture des textes | 100 % des textes affichés existent en français et en anglais ; un test échoue si une clé manque. | Qualité | Medium | Open |
| NFR-005 | Réactivité | 95 % des écritures affichent leur résultat en moins de 2 s sur l'API partagée avec les données de démo (hors reconnexion). | Performance | Medium | Open |
| NFR-006 | Sessions après redémarrage | 100 % des sessions valides restent utilisables après un redémarrage du back-office ; vérifié par un test. | Disponibilité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat inchangé | Seulement les routes déjà servies par l'API ; aucun ajout ni retrait au contrat sans accord du porteur (consigne du 05/11/2026). | Contrat | High | Open |
| C-002 | Pile fixée | Pile de `docs/08-pile-logicielle.md` (ADR-78) et de la mission 14 ; toute dépendance de plus (dont le stockage des sessions) est soumise au porteur au plan. | Méthode | High | Open |
| C-003 | Aucun faux en production | Tout faux (identité, données) fait refuser le démarrage en configuration de production, et un test le prouve (règle 2 de `CLAUDE.md`). | Sécurité | High | Open |
| C-004 | Aucun droit plus large | Aucune écriture au-delà des rôles déclarés par le contrat ; tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé (règle 1). | Sécurité | High | Open |
| C-005 | Hors périmètre | Personnel (mission E), guichet (C), versements (F), clôture (G), remboursements (retirés par B), écrans de la plateforme de J, accès de la plateforme aux prestataires (P), nouvelles langues. | Périmètre | High | Open |
| C-006 | Types générés | Les types et la carte des rôles viennent du contrat, jamais recopiés à la main. | Méthode | High | Open |

### Key Entities

- **Demande à deux personnes** : action, objet, auteur, échéance, statut, décideur, note (lue et décidée selon le
  contrat).
- **Terminal**, **bracelet**, **identification d'un festivalier**, **version de configuration**, **configuration
  PSP**, **relevé bancaire** et **ligne de relevé** : tels que le contrat les décrit.
- **Session du personnel** : personne, date de connexion, date de dernière authentification, dernière activité.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Une personne habilitée décide une demande à deux personnes en moins de 1 minute depuis l'ouverture de la
  liste. — [build] · no-op passable: no
- **SC-002**: 0 demande décidée par son propre auteur sur l'ensemble des parcours testés. — [build] · no-op passable: no
- **SC-003**: 100 % des écritures des cinq familles se font depuis le back-office, sans outil tiers, sur l'API
  partagée. — [build] · no-op passable: no
- **SC-004**: 0 écriture acceptée avec une authentification de plus de 5 minutes ou une session de plus de 12 h.
  — [build] · no-op passable: no
- **SC-005**: Les écarts de sécurité ADR-310 et ADR-312 sont levés ou resserrés, chacun épinglé par un test.
  — [build] · no-op passable: no

## Assumptions

- Les rôles exigés par chaque écriture sont ceux que le contrat déclare ; la carte des rôles générée du contrat fait
  foi pour l'affichage.
- Le serveur d'identité (Keycloak) sait exiger une authentification récente et indiquer sa date ; la manière exacte est
  choisie au plan.
- Le retrait du jeton d'identité de l'URL de déconnexion dépend du serveur d'identité de production (ADR-311) ; s'il
  n'est pas possible, l'écart reste nommé.
- Le moyen de stockage partagé des sessions est choisi au plan d'après `docs/08-pile-logicielle.md` ; une dépendance
  nouvelle est soumise au porteur.
- Les données de démonstration de l'API partagée suffisent à jouer chaque famille d'écritures.
