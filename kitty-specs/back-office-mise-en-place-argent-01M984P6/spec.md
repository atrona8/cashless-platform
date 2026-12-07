# Mission Specification: Back-office, mise en place, argent et écrans du prestataire (14f)

**Mission**: `back-office-mise-en-place-argent-01M984P6`
**Créée**: 2026-12-07
**Branche**: `feat/back-office-mise-en-place` (partie de `feat/back-office-evenement`, mission 14e)
**Source du besoin**: `PRD.md`, paragraphe « Back-office, mise en place et argent (mission 14f) », élargi le 07/12/2026 ;
`PROMPTS-A-ENVOYER.md`, entrée « Mission 14f ». Décisions du specify : DM `01M984QBD9NYPYJ7VZFWSHMKVZ` (OPE-01),
`01M984QJT87BKGDXNYJTPFBVAC` (OPE-11), `01M984QT7DRA6JYDFWG07BJFXF` (OPE-12).

## Résumé

Après la 14e, l'organisateur, le prestataire, le superviseur et le commerçant doivent encore passer par l'API pour
préparer un événement (commerçants, points de vente, terminaux, personnel, bracelets) et pour agir sur l'argent
(versements, relevés, sessions de caisse). La mission ajoute ces écrans dans le back-office.

- **Partie 1** : écrans sur les opérations **déjà au contrat** (aucun ajout à l'API), mêmes règles que la 14e.
- **Partie 2** : trois écrans du prestataire qui demandent des **ajouts rétrocompatibles au contrat et à l'API**
  (accord du porteur du 07/12/2026) : tableau de bord (OPE-01), préférences d'envoi des e-mails (OPE-11), grand livre de
  l'app (OPE-12, lecture seule).

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Prestataire | Opérateur cashless qui sert les événements (`OPERATOR_ADMIN`) | opérateur (ambigu avec le personnel) |
| Organisateur | Partie qui organise l'événement (`ORGANIZER_ADMIN`) | client |
| Commerçant | Partie qui vend sur l'événement (`MERCHANT_ADMIN`) | marchand, stand |
| Demande à deux | Écriture qui exige l'accord d'une seconde personne (réponse `202` de l'API) | validation |
| Compte d'envoi des e-mails | Réglage du prestataire : expéditeur et serveur d'envoi des e-mails qu'il émet | SMTP (au sens technique seul) |
| Grand livre de l'app | Vue de l'argent des achats faits dans l'app festivalier, chez les PSP et sur les événements | comptabilité de l'app |
| Secret à affichage unique | Code d'activation, PIN ou code d'enrôlement montré une seule fois à sa création | mot de passe temporaire |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Préparer un événement (Priority: P1)

L'organisateur prépare son événement : il crée les commerçants et leurs participations, les points de vente et le
catalogue, les codes d'enrôlement des terminaux, le personnel et ses rôles, les lots de bracelets.

**Why this priority**: sans ces écrans, un événement ne peut pas être mis en place sans l'API.

**Independent Test**: un organisateur de démonstration crée un commerçant, un point de vente, un article, un code
d'enrôlement et un membre du personnel, et les voit dans les listes.

**Acceptance Scenarios**:

1. **Given** un organisateur connecté, **When** il crée un commerçant puis sa participation à l'événement, **Then** le
   commerçant apparaît dans la liste de l'événement, nommé lisiblement.
2. **Given** un code d'enrôlement créé, **When** l'écran l'affiche, **Then** il n'est montré qu'une fois et ne reste ni
   dans l'adresse de la page, ni dans le stockage du navigateur, ni dans un journal.
3. **Given** une création qui exige une seconde personne, **When** l'API répond `202`, **Then** l'écran affiche « en
   attente d'une seconde personne » avec le lien de la demande, jamais un succès.

### User Story 2 - Agir sur l'argent (Priority: P1)

L'organisateur et le prestataire traitent les versements (demande de lot, confirmation, export), lisent les relevés
et exportent la comptabilité ; le superviseur ferme une session de caisse.

**Independent Test**: sur l'événement de démonstration, une demande de lot de versements part en demande à deux ; une
session de caisse se ferme ; un relevé s'affiche et s'exporte.

**Acceptance Scenarios**:

1. **Given** des droits à verser, **When** le prestataire demande un lot, **Then** la demande est « en attente d'une
   seconde personne » et le montant affiché est celui de l'API.
2. **Given** une session de caisse ouverte, **When** le superviseur la ferme avec les montants comptés, **Then** l'écran
   montre l'écart rendu par l'API, sans calcul local.

### User Story 3 - Gérer les vendeurs du commerçant (Priority: P2)

Le commerçant crée ses vendeurs, change leur statut et fixe leur PIN.

**Acceptance Scenarios**:

1. **Given** un commerçant, **When** il fixe le PIN d'un vendeur, **Then** le PIN n'est jamais relu, affiché après
   saisie, journalisé ni gardé dans le navigateur.

### User Story 4 - Régler les événements et l'app côté prestataire (Priority: P2)

Le prestataire règle, pour un événement, les clés qui lui reviennent (synchronisation, terminaux, cartes de l'app) et
le mode de l'app festivalier.

**Acceptance Scenarios**:

1. **Given** les réglages d'un événement, **When** le prestataire enregistre, **Then** seules ses clés changées partent ;
   les clés de l'organisateur et l'état de l'événement ne sont jamais envoyés.

### User Story 5 - Suivre son activité (tableau de bord du prestataire) (Priority: P1)

Le prestataire ouvre son tableau de bord : événements en cours, achats d'UV du jour (dont ceux faits dans l'app),
terminaux en ligne et hors ligne, versements à traiter, alertes, tableau des événements en cours.

**Independent Test**: le compte `presta.demo` voit ses chiffres ; un second prestataire ne voit que les siens.

**Acceptance Scenarios**:

1. **Given** le prestataire A connecté, **When** il ouvre le tableau de bord, **Then** tous les chiffres viennent de
   l'API et ne portent que sur A.
2. **Given** le prestataire A, **When** il demande le tableau de bord de B, **Then** l'API refuse et aucun chiffre de B
   n'apparaît.

### User Story 6 - Régler le compte d'envoi des e-mails (Priority: P2)

Le prestataire règle l'adresse d'expédition, le nom affiché, le serveur, le port, l'identifiant et le mot de passe du
compte d'envoi, puis envoie un e-mail d'essai.

**Acceptance Scenarios**:

1. **Given** un mot de passe enregistré, **When** le prestataire rouvre l'écran, **Then** il voit « enregistré le … »
   et jamais le mot de passe ; aucune réponse de l'API ne le contient.
2. **Given** un champ du mot de passe laissé vide, **When** il enregistre, **Then** le mot de passe en place est gardé.
3. **Given** le bouton d'essai, **When** il l'utilise, **Then** l'écran dit si l'envoi a réussi ou échoué, sans
   détail technique du serveur.

### User Story 7 - Lire le grand livre de l'app (Priority: P2)

Le prestataire lit l'argent des achats faits dans l'app : chez les PSP, en attente sur les événements, à rembourser
à la main, et les liaisons par événement. Lecture seule.

**Acceptance Scenarios**:

1. **Given** le prestataire A, **When** il ouvre le grand livre, **Then** les montants sont ceux de l'API, pour A seul,
   et l'écran ne propose aucune action d'argent.

### Edge Cases

- Rôle sans droit sur une page : la page n'est pas montrée dans la barre ; ouverte par l'adresse, elle dit « accès
  refusé » sans appel d'écriture ; l'API reste seule juge.
- Refus définitif de l'API (`4xx`) puis saisie corrigée : nouvelle clé d'idempotence ; erreur serveur ou réseau : même
  clé (règle de la 14e).
- Envoi d'e-mail d'essai vers un serveur injoignable : échec lisible, aucun secret ni détail du serveur affiché.
- Tableau de bord ou grand livre sans événement en cours : écrans vides lisibles, pas d'erreur.
- Lot de bracelets ou code d'enrôlement créé deux fois par double clic : un seul envoi.
- Prestataire sans compte d'envoi réglé : l'écran le dit et propose de le régler.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Commerçants et participations | En tant qu'organisateur, je liste et crée les commerçants et leurs participations à un événement (ORG-06, ORG-07). (US1) | High | Open | [build] | no |
| FR-002 | Points de vente et catalogue | Je liste et crée les points de vente et les articles du catalogue (ORG-08). (US1) | High | Open | [build] | no |
| FR-003 | Codes d'enrôlement des terminaux | Je crée et liste les codes d'enrôlement ; le code n'est affiché qu'une fois (ORG-09, ORG-10). (US1) | High | Open | [build] | no |
| FR-004 | Personnel et rôles | Je liste, crée le personnel, attribue et retire un rôle ; le code d'activation n'est affiché qu'une fois (ORG-11, ORG-12). (US1) | High | Open | [build] | no |
| FR-005 | Lots de bracelets | Je liste, crée un lot, change son statut et lis son inventaire (ORG-13). (US1) | High | Open | [build] | no |
| FR-006 | Détail d'une anomalie | J'ouvre une anomalie et je la classe, en demande à deux si l'API l'exige (ORG-16). (US2) | Medium | Open | [build] | no |
| FR-007 | Actions sur les versements | L'organisateur et le prestataire demandent un lot, confirment un versement et exportent un lot (ORG-18, OPE-09). (US2) | High | Open | [build] | no |
| FR-008 | Relevés et export comptable | Je lis le relevé d'une partie et j'exporte la comptabilité (ORG-19). (US2) | Medium | Open | [build] | no |
| FR-009 | Fermeture d'une session de caisse | Le superviseur ferme une session de caisse avec les montants comptés ; l'écart est celui de l'API (SUP-09). (US2) | High | Open | [build] | no |
| FR-010 | Vendeurs du commerçant | Le commerçant liste et crée ses vendeurs, change leur statut et fixe leur PIN (MCH-04, MCH-05). (US3) | Medium | Open | [build] | no |
| FR-011 | Onglets et talon des demandes | Les demandes ont des onglets et filtres (COM-04) et un talon à deux signatures (COM-05). (US1, US2) | Medium | Open | [build] | no |
| FR-012 | Réglages des événements par le prestataire | Le prestataire modifie ses clés d'un événement (synchronisation, terminaux, cartes de l'app), un envoi limité à ses clés (OPE-07). (US4) | High | Open | [build] | no |
| FR-013 | Mode de l'app festivalier | Le prestataire choisit le mode de l'app festivalier (OPE-06). (US4) | Medium | Open | [build] | no |
| FR-014 | Tableau de bord du prestataire | Le prestataire voit ses événements en cours, achats d'UV du jour (dont app), terminaux en ligne / hors ligne, versements à traiter, alertes et le tableau des événements en cours, lus d'une nouvelle lecture d'API limitée à lui (OPE-01). (US5) | High | Open | [build] | no |
| FR-015 | Compte d'envoi des e-mails | Le prestataire lit et enregistre adresse, nom affiché, serveur, port, identifiant et mot de passe du compte d'envoi ; le mot de passe est en écriture seule (OPE-11). (US6) | High | Open | [build] | no |
| FR-016 | E-mail d'essai | Le prestataire envoie un e-mail d'essai et lit le résultat (réussite ou échec lisible) (OPE-11). (US6) | Medium | Open | [build] | no |
| FR-017 | Grand livre de l'app | Le prestataire lit, sans action, l'argent chez les PSP, en attente sur les événements, à rembourser à la main, et les liaisons par événement, d'une nouvelle lecture d'API limitée à lui (OPE-12). (US7) | High | Open | [build] | no |
| FR-018 | Demandes à deux | Toute réponse `202` affiche « en attente d'une seconde personne » et le lien de la demande, jamais un succès. (US1, US2) | High | Open | [build] | no |
| FR-019 | Navigation et carte des écrans | Les écrans livrés apparaissent dans la barre du seul profil qui y a droit et passent « servi » dans la carte des écrans. (tous) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Secrets à affichage unique | Codes d'enrôlement, codes d'activation et PIN : 0 occurrence dans les journaux, l'adresse de la page, le stockage du navigateur ou une seconde réponse de l'API, vérifié par test pour chaque écran. | Sécurité | High | Open |
| NFR-002 | Mot de passe du compte d'envoi | 0 réponse de l'API contenant le mot de passe ; stockage chiffré au repos ; 0 occurrence dans les journaux ; vérifié par test. | Sécurité | High | Open |
| NFR-003 | Cloisonnement du prestataire | Tableau de bord, préférences et grand livre : 100 % des appels pour un autre prestataire refusés par l'API, vérifié par test d'API. | Sécurité | High | Open |
| NFR-004 | Réauthentification des écritures | 100 % des écritures passent par la réauthentification récente de la 14b, avec une clé d'idempotence stable sur les nouveaux essais. | Sécurité | High | Open |
| NFR-005 | Temps de réponse | Tableau de bord et grand livre : p95 ≤ 1 s sur les données de démonstration en local. | Performance | Medium | Open |
| NFR-006 | Langues | 100 % des textes affichés en français et en anglais, vérifié par le test des clés. | Accessibilité | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat | Partie 1 : contrat inchangé. Partie 2 : ajouts rétrocompatibles seulement, chacun inscrit avec la décision du porteur dans la base de stabilité du contrat ; aucun retrait ni changement d'une opération existante. | Contrat | High | Open |
| C-002 | Droits | Droits nouveaux réservés à `OPERATOR_ADMIN` sur ses propres données ; tout élargissement est soumis au porteur avant le code (règle 1). | Sécurité | High | Open |
| C-003 | Aucun faux en production | L'envoi réel des e-mails refuse de démarrer avec un faux en configuration de production, prouvé par test (règle 2). | Sécurité | High | Open |
| C-004 | Composants existants | Écritures par les composants de la 14b et visuels de la 14c ; aucun attribut `style`, aucune origine externe. | Technique | High | Open |
| C-005 | Relais en liste fermée | Le relais du back-office n'ajoute que les opérations de la mission, chacune testée. | Sécurité | High | Open |
| C-006 | Fichiers SQL générés | Les fichiers `.sql` générés de `packages/ledger-sql/` ne sont jamais modifiés à la main. | Technique | High | Open |
| C-007 | Hors périmètre | Onglets Versements, SMS et Jours fermés d'OPE-11 ; remboursement manuel et toute écriture depuis OPE-12. | Périmètre | High | Open |

### Key Entities

- **Commerçant, participation, point de vente, article** : préparation de la vente sur un événement.
- **Code d'enrôlement** : secret à affichage unique qui lie un terminal à un événement.
- **Membre du personnel, rôle** : personne et droits sur une partie.
- **Lot de bracelets, inventaire** : bracelets commandés et leur état.
- **Versement, droit à verser, lot de versements** : argent dû aux parties.
- **Session de caisse** : espèces d'un terminal, ouverte puis fermée.
- **Vendeur** : personne qui vend pour un commerçant, avec un PIN.
- **Indicateurs du prestataire** : agrégats du tableau de bord.
- **Compte d'envoi des e-mails** : expéditeur et serveur, mot de passe en écriture seule, date d'enregistrement, dernier
  essai.
- **Grand livre de l'app** : montants chez les PSP, en attente, à rembourser à la main, liaisons par événement.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un organisateur de démonstration prépare un événement complet (commerçant, point de vente, article, code
  d'enrôlement, personnel, lot) en moins de 15 minutes sans appel direct à l'API. — [build] · no-op passable: no
- **SC-002**: Les 22 écrans visés passent « servi » dans la carte des écrans. — [build] · no-op passable: no
- **SC-003**: Aucun secret (code, PIN, mot de passe du compte d'envoi) n'apparaît dans un journal, une adresse, le
  stockage du navigateur ou une réponse relue, vérifié sur 100 % des écrans concernés. — [build] · no-op passable: no
- **SC-004**: Un prestataire ne voit jamais les chiffres d'un autre prestataire (0 fuite sur les tests de
  cloisonnement). — [build] · no-op passable: no
- **SC-005**: Le tableau de bord du prestataire s'affiche en moins d'une seconde sur les données de démonstration. —
  [build] · no-op passable: no

## Assumptions

- Les écrans de la Partie 1 s'appuient sur les opérations déjà au contrat, listées dans l'entrée 14f de
  `PROMPTS-A-ENVOYER.md`.
- Le compte d'envoi des e-mails est propre à chaque prestataire ; sans réglage, l'envoi suit le comportement actuel de
  la plateforme.
- Les achats d'UV « du jour » s'entendent dans le fuseau de l'événement.
- Les alertes du tableau de bord sont celles que la maquette montre (passage au règlement en retard, achats de l'app à
  rembourser à la main) ; la liste exacte est fixée au plan.

## Dependencies

- Mission 14e (PR #44) : relais, `ObjectLabel`, règle de clé d'idempotence, réglages par onglets.
- Missions 14b et 14c : écritures à deux personnes et visuels.
- API partagée à jour pour les démonstrations (la version actuelle est ancienne, voir `captures-14e/index.md`).
