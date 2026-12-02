# Mission Specification: Back-office web, premier lot

**Mission Branch**: `feat/back-office-web`
**Created**: 2026-12-02
**Status**: Draft
**Input**: User description: "Back-office web, premier lot (décision du porteur du 02/12/2026, pour le vendredi
04/12/2026 ; SPEC §3.2, §10.4 ; docs/passation-11b/note-equipes.md) : application web du personnel construite dans ce
dépôt ; connexion OIDC du personnel ; menus et actions selon getStaffProfile et les x-roles ; écrans événements, ventes,
anomalies, recherche, terminaux et modèles de téléphone ; demandes à deux personnes ; seulement les routes servies du
contrat, aucun ajout."

Le back-office était prévu comme une mission déléguée à une équipe cliente (mission 11). Le porteur a décidé le
02/12/2026 qu'il serait construit dans ce dépôt, avec un premier lot démontrable le vendredi 04/12/2026 sur l'API
partagée. Ce premier lot donne au personnel de la plateforme, des prestataires et des organisateurs une application web
de consultation : se connecter, voir ce que ses rôles autorisent, suivre les événements, les ventes et les anomalies,
retrouver un bracelet, un portefeuille ou un client, et suivre les terminaux. Le dossier de design fonctionnel
(`docs/DOSSIER-DESIGN-BACKOFFICE.md`) sert de référence pour les écrans ; le contrat `openapi.yaml` fait foi pour les
données.

Décisions du porteur (02/12/2026, Decision Moments) :
1. **Serveur d'identité : Keycloak auto-hébergé** (`01M8W83JNBPVS2Z6M1265C27BT`), le même en démonstration et en
   production.
2. **Premier lot : les deux profils (organisateur et prestataire), lecture d'abord** (`01M8W856EPPS4KEAANETWBC2SD`) ;
   les écritures à deux personnes (approbation, identification, révocation, configuration) suivent dans un second lot.
3. **Français et anglais ; démonstration sur l'API partagée**, redéployée avec les missions A et B et Keycloak
   (`01M8W86T9GQ2GGSR8DE0A5H8CP`).
4. **Amendé au plan : comptabilité et finances de l'événement en lecture dès vendredi** (besoin du directeur, transmis
   par le porteur le 02/12/2026 ; `01M8W8VJHBDM710GEQCHR6H8DS`) : US8 et FR-014.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Personnel** | Personne authentifiée par le serveur d'identité et rattachée à un prestataire, avec des rôles | « utilisateur », « admin » |
| **Rôle** | Droit nommé du contrat (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `CASHIER`…), avec une portée | « permission » |
| **Prestataire** | Opérateur qui exploite le système pour des organisateurs (`operator`) | « tenant » en prose |
| **Demande à deux personnes** | Action qui exige l'approbation d'une seconde personne habilitée (`approval_request`) | « validation » seule |
| **UV** | Unité affichée des soldes et paiements (1 UV = 1 FCFA, ADR-275) ; l'argent réel reste en FCFA | « crédits » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Se connecter et voir ce que ses rôles permettent (Priority: P1)

Une personne du personnel ouvre le back-office, se connecte par le serveur d'identité, et arrive sur un tableau de bord
dont les menus correspondent à ses rôles. Une action qu'elle n'a pas le droit de faire n'est pas proposée.

**Why this priority**: sans connexion ni droits, aucun autre écran n'est utilisable.

**Independent Test**: se connecter avec une personne organisatrice puis avec une personne du prestataire : les menus
diffèrent selon les rôles ; une personne sans rôle voit un écran « aucun accès ».

**Acceptance Scenarios**:

1. **Given** une personne avec le rôle `ORGANIZER_ADMIN`, **When** elle se connecte, **Then** elle voit les menus
   événements, ventes et anomalies, et pas ceux réservés au prestataire.
2. **Given** une personne sans aucun rôle actif, **When** elle se connecte, **Then** elle voit un écran « aucun accès »
   qui l'invite à contacter son administrateur, sans menu métier.
3. **Given** une session expirée, **When** la personne agit, **Then** elle est renvoyée vers la connexion sans perdre
   l'écran visé.
4. **Given** une personne connectée, **When** elle se déconnecte, **Then** la session est close côté back-office et
   côté serveur d'identité.

---

### User Story 2 - Suivre les événements (Priority: P1)

L'organisateur ou le prestataire consulte la liste de ses événements, puis le détail d'un événement : statut, dates,
fuseau, configuration en vigueur.

**Why this priority**: l'événement est le point d'entrée de tous les autres écrans.

**Independent Test**: ouvrir la liste des événements des données de démo, puis le détail d'un événement `LIVE`.

**Acceptance Scenarios**:

1. **Given** un prestataire avec trois événements, **When** la personne ouvre la liste, **Then** elle voit les trois,
   avec leur statut et leurs dates dans le fuseau de chaque événement.
2. **Given** un événement d'un autre prestataire, **When** la personne tente d'y accéder par son adresse, **Then**
   l'écran affiche « introuvable » (le serveur répond 404).

---

### User Story 3 - Consulter les ventes (Priority: P1)

L'organisateur consulte les ventes d'un événement, par pages successives, et ouvre le détail d'une vente.

**Why this priority**: c'est la première question d'un organisateur pendant un événement.

**Independent Test**: parcourir les ventes de l'événement de démo jusqu'à la dernière page, ouvrir une vente.

**Acceptance Scenarios**:

1. **Given** un événement avec plus de 50 ventes, **When** la personne ouvre la liste, **Then** elle voit les 50
   premières et peut charger la suite jusqu'à la fin.
2. **Given** une vente, **When** la personne l'ouvre, **Then** elle voit les lignes, les montants en UV, le terminal et
   le vendeur.

---

### User Story 4 - Traiter les anomalies (Priority: P1)

La personne habilitée consulte les anomalies et classe « traitée » une anomalie classable. Les anomalies non classables
s'affichent sans action.

**Why this priority**: les anomalies sont le travail quotidien du back-office ; le classement est la seule écriture du
premier lot, sans argent.

**Independent Test**: classer une anomalie classable des données de démo ; vérifier qu'une anomalie non classable n'a
aucun bouton.

**Acceptance Scenarios**:

1. **Given** une anomalie classable ouverte, **When** la personne la classe « traitée » avec un motif, **Then**
   l'anomalie passe à « traitée » et la liste se met à jour.
2. **Given** une anomalie dont le type n'est pas classable, **When** la personne l'ouvre, **Then** aucune action de
   classement n'est proposée.
3. **Given** deux personnes qui classent la même anomalie, **When** la seconde valide, **Then** elle voit un message
   clair « déjà traitée » (409), sans écran d'erreur générique.

---

### User Story 5 - Retrouver un bracelet, un portefeuille ou un client (Priority: P2)

La personne cherche un bracelet par son identifiant, un portefeuille, ou un client par son numéro de téléphone, et voit
la fiche correspondante.

**Why this priority**: répond aux demandes du festivalier au guichet ou au téléphone.

**Independent Test**: chercher un bracelet et un numéro des données de démo.

**Acceptance Scenarios**:

1. **Given** un numéro de client existant, **When** la personne le cherche, **Then** elle voit la fiche avec le numéro
   masqué.
2. **Given** trop de recherches par numéro, **When** la limite est atteinte, **Then** l'écran indique le délai avant le
   prochain essai (429 avec `Retry-After`).

---

### User Story 6 - Suivre les terminaux (Priority: P2)

Le prestataire consulte ses terminaux (statut, modèle, niveau NFC signalé) et la liste des modèles de téléphone.

**Why this priority**: préparation et suivi du parc avant et pendant l'événement.

**Independent Test**: ouvrir la liste des terminaux des données de démo et la liste des modèles.

**Acceptance Scenarios**:

1. **Given** des terminaux enrôlés, **When** la personne ouvre la liste, **Then** elle voit leur statut et leur modèle,
   et un signalement NFC le cas échéant (jamais un blocage).

---

### User Story 7 - Voir les demandes à deux personnes (Priority: P2)

La personne voit les demandes à deux personnes en attente qui la concernent. L'approbation elle-même vient au second
lot.

**Why this priority**: rend visible l'état « en attente d'approbation » dès le premier lot.

**Independent Test**: lister les demandes en attente des données de démo.

**Acceptance Scenarios**:

1. **Given** une demande `PENDING`, **When** la personne ouvre la liste, **Then** elle voit l'action, l'auteur,
   l'échéance (24 h) et le statut.

---

### User Story 8 - Consulter la comptabilité et les finances de l'événement (Priority: P1)

L'organisateur ou le prestataire consulte, pour un événement, son relevé (ce qui lui revient, ce qui a été versé), les
soldes restants des bracelets, les sessions de caisse, les droits à versement et les versements, et télécharge l'export
comptable. Rien ne s'écrit depuis ces écrans dans le premier lot.

**Why this priority**: besoin du directeur, transmis par le porteur le 02/12/2026 : tout ce qui touche à la
comptabilité et aux finances de l'événement.

**Independent Test**: ouvrir le relevé de l'organisateur et celui du prestataire pour l'événement de démo, puis
télécharger l'export comptable.

**Acceptance Scenarios**:

1. **Given** un événement avec des ventes et des recharges, **When** l'organisateur ouvre son relevé, **Then** il voit
   ses montants par nature (ventes, frais, casse, versements) en FCFA, et le solde qui lui revient.
2. **Given** le prestataire, **When** il ouvre son relevé du même événement, **Then** il voit ses propres montants, pas
   ceux de l'organisateur au-delà de ce que ses rôles permettent (le serveur filtre).
3. **Given** une personne habilitée, **When** elle demande l'export comptable, **Then** le fichier se télécharge tel que
   l'API le produit.
4. **Given** une personne sans le rôle requis, **When** elle ouvre l'écran des finances, **Then** il n'apparaît pas dans
   ses menus et l'adresse directe affiche « accès refusé ».

---

### Edge Cases

- Une personne dont tous les rôles sont révoqués pendant la session : la prochaine requête est refusée (403) et
  l'écran « aucun accès » s'affiche.
- Une erreur dont le code n'a pas de message connu : message générique dans la langue choisie, avec le code affiché.
- Le serveur d'identité injoignable : page de connexion qui l'indique, sans boucle de redirection.
- L'API injoignable : bannière « service indisponible » et nouvel essai possible.
- Une liste vide : message explicite, pas un tableau vide sans texte.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Connexion du personnel | En tant que personne du personnel, je veux me connecter et me déconnecter par le serveur d'identité Keycloak, pour accéder au back-office. (US1) | High | Open | [build] | no |
| FR-002 | Menus selon les rôles | En tant que personne connectée, je veux que les menus et les actions affichés suivent mes rôles (profil du personnel et rôles déclarés de chaque opération), pour ne voir que ce que j'ai le droit de faire. (US1) | High | Open | [build] | no |
| FR-003 | Aucun accès | En tant que personne sans rôle actif, je veux un écran « aucun accès » au lieu des menus métier. (US1) | High | Open | [build] | no |
| FR-004 | Session expirée | En tant que personne connectée, je veux être renvoyée vers la connexion quand ma session expire, puis revenir à l'écran visé. (US1) | Medium | Open | [build] | no |
| FR-005 | Événements | En tant qu'organisateur ou prestataire, je veux la liste de mes événements et le détail de chacun (statut, dates dans le fuseau de l'événement, configuration en vigueur). (US2) | High | Open | [build] | no |
| FR-006 | Ventes | En tant qu'organisateur, je veux la liste des ventes d'un événement, chargée par pages successives jusqu'à la fin, et le détail d'une vente. (US3) | High | Open | [build] | no |
| FR-007 | Anomalies | En tant que personne habilitée, je veux la liste des anomalies et classer « traitée » une anomalie classable ; une anomalie non classable n'a pas d'action. (US4) | High | Open | [build] | no |
| FR-008 | Recherche | En tant que personne habilitée, je veux retrouver un bracelet, un portefeuille ou un client par son numéro (affiché masqué), avec le délai d'attente quand la limite de recherche est atteinte. (US5) | Medium | Open | [build] | no |
| FR-009 | Terminaux | En tant que prestataire, je veux la liste de mes terminaux (statut, modèle, signalement NFC) et la liste des modèles de téléphone. (US6) | Medium | Open | [build] | no |
| FR-010 | Demandes à deux personnes | En tant que personne habilitée, je veux voir les demandes à deux personnes en attente (action, auteur, échéance, statut). (US7) | Medium | Open | [build] | no |
| FR-011 | Erreurs lisibles | En tant que personne du personnel, je veux que chaque refus de l'API s'affiche par un message dans ma langue, déduit de son code stable, et que les erreurs de champ s'affichent sous le champ concerné. (US1-US7) | High | Open | [build] | no |
| FR-012 | Deux langues | En tant que personne du personnel, je veux utiliser le back-office en français ou en anglais, et changer de langue à tout moment. (US1-US7) | Medium | Open | [build] | no |
| FR-014 | Comptabilité et finances | En tant qu'organisateur ou prestataire, je veux consulter pour un événement mon relevé, les soldes restants, les sessions de caisse, les droits à versement et les versements, et télécharger l'export comptable, sans écriture (amendé au plan, besoin du directeur). (US8) | High | Open | [build] | no |
| FR-013 | Montants et dates | En tant que personne du personnel, je veux voir les soldes et paiements en UV, l'argent réel en FCFA, et les dates dans le fuseau de l'événement. (US2, US3, US5) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Jeton hors du navigateur | 0 jeton du personnel lisible par le code exécuté dans le navigateur (aucun stockage local, aucun accès en JavaScript) ; vérifié par un test. | Sécurité | High | Open |
| NFR-002 | Serveur seul juge | 100 % des actions masquées à l'écran sont aussi refusées par l'API ; le back-office n'accorde aucun droit que l'API refuserait (vérifié sur au moins une action par profil). | Sécurité | High | Open |
| NFR-003 | Réactivité | 95 % des écrans de liste s'affichent en moins de 2 s sur l'API partagée avec les données de démo. | Performance | Medium | Open |
| NFR-004 | Couverture des textes | 100 % des textes affichés existent en français et en anglais ; un test échoue si une clé manque dans l'une des deux langues. | Qualité | Medium | Open |
| NFR-005 | Démonstration | Le parcours de démonstration (connexion, événements, ventes, anomalies, recherche, terminaux) passe de bout en bout sur l'API partagée le 04/12/2026. | Livraison | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat inchangé | Seulement les routes déjà servies par l'API ; aucun ajout ni retrait au contrat sans accord du porteur (consigne du 05/11/2026). | Contrat | High | Open |
| C-002 | Pile fixée | Pile de `docs/08-pile-logicielle.md` §2 (ADR-78) ; aucune dépendance de plus sans accord du porteur. | Méthode | High | Open |
| C-003 | Aucun faux en production | Le serveur d'identité est réel (Keycloak) ; tout faux d'identité ou de données fait refuser le démarrage en configuration de production, et un test le prouve (règle 2 de `CLAUDE.md`). | Sécurité | High | Open |
| C-004 | Types générés | Les types de l'API viennent du contrat (`packages/contracts`), jamais recopiés à la main. | Méthode | High | Open |
| C-005 | Hors périmètre | Gestion du personnel (mission E), écritures du guichet (C), des versements (F) et de la clôture (G), écritures à deux personnes, import de relevé et rapprochement (second lot), espagnol, portugais, italien. | Périmètre | High | Open |

### Key Entities

- **Personne du personnel** : identité du serveur d'identité, prestataire, rôles et portées (`getStaffProfile`).
- **Événement**, **vente**, **anomalie**, **bracelet**, **portefeuille**, **client**, **terminal**, **modèle de
  téléphone**, **demande à deux personnes** : lus tels que le contrat les décrit.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Une personne organisatrice et une personne du prestataire se connectent et parcourent chacune les écrans
  de leur profil en moins de 5 minutes, sans aide. — [build] · no-op passable: no
- **SC-002**: 100 % des actions qu'un rôle n'autorise pas sont absentes de l'écran de ce rôle. — [build] · no-op passable: no
- **SC-003**: 100 % des refus de l'API rencontrés dans le parcours de démonstration s'affichent par un message lisible
  dans la langue choisie. — [build] · no-op passable: no
- **SC-004**: Le parcours de démonstration passe sur l'API partagée le 04/12/2026, en français et en anglais. — [build] · no-op passable: no

## Assumptions

- Les données de démo de l'API partagée (`tools/demo-data/seed-demo.ts`) suffisent pour la démonstration ; le plan dit
  ce qu'il faut y ajouter (personnes du personnel dans Keycloak, rôles).
- Les routes de lecture nécessaires sont servies (mission 11b) ; un manque se signale au porteur, il ne s'ajoute pas au
  contrat en silence (C-001).
- Le choix exact du mécanisme qui garde le jeton hors du navigateur (relais côté serveur de l'application web, cookie
  protégé) se fait au plan et se soumet au porteur s'il touche la sécurité.
- Redéployer l'API partagée avec les missions A et B change son contrat (retraits de B) : les données de démo et
  l'exemple d'app festivalier sont alignés en même temps.
