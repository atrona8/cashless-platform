# Mission Specification: Modèle d'argent unique (mission MU)

**Mission Branch**: `feat/modele-unique`  
**Created**: 2026-12-24  
**Status**: Draft  
**Input**: User description: "Retrait du modèle LEGACY (mission MU, ADR-407) : voir PROMPTS-A-ENVOYER.md, section « Mission MU »"

## Contexte

Le système porte deux modèles d'argent. Dans `PLATFORM`, la plateforme émet les UV et détient l'argent. Dans `LEGACY`, le
détenteur des fonds de l'événement tenait tous les comptes d'argent. Aucun événement réel n'a utilisé `LEGACY`, et l'API n'en
crée plus. Chaque règle s'écrit et se teste pourtant deux fois, et le scénario de référence joue encore l'ancien modèle dans
l'ancien ordre de clôture. Le porteur a décidé son retrait (ADR-407) et un schéma complet produit depuis les migrations (ADR-400).

Décisions du porteur du 24/12/2026 : le champ `funds_model` quitte le contrat d'API dans cette mission, sans attendre RV
(ADR-428) ; le virement d'un prestataire de paiement (PSP) vers la banque, qu'aucune opération n'écrit aujourd'hui, est livré ici
(ADR-429, OP-N387) ; ordre des missions : MU, AL, PE, puis les changements du collaborateur.

## Domain Language

| Terme retenu | Sens | À éviter |
|---|---|---|
| Modèle unique | La plateforme émet les UV et détient l'argent reçu en ligne et en banque | « modèle PLATFORM » dans les textes nouveaux |
| Détenteur du guichet | Titulaire des caisses et des espèces en transit, débiteur de la plateforme | « détenteur des fonds » |
| Virement PSP | Argent net versé par un PSP sur le compte bancaire de la plateforme (`PSP_SETTLEMENT`) | « règlement », « versement » |
| Versement | Argent versé par la plateforme au prestataire | « virement PSP » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un seul modèle d'argent (Priority: P1)

Une personne qui relit, teste ou fait évoluer une règle d'argent ne trouve plus qu'une façon de tenir les comptes. Tout
événement, quelle que soit la façon dont il est créé, a la plateforme pour titulaire de l'argent en ligne et en banque.

**Why this priority**: AL, PE et RV écrivent des règles d'argent ; sans ce retrait, chacune s'écrit et se teste deux fois.

**Independent Test**: Créer un événement et le mener jusqu'à sa clôture ; aucun chemin ne permet d'obtenir l'ancien modèle.

**Acceptance Scenarios**:

1. **Given** une base neuve, **When** un grand livre d'événement est ouvert, **Then** les comptes d'argent en ligne et en banque sont à la plateforme, et les caisses et le transit au détenteur du guichet.
2. **Given** une écriture directe en base qui demande l'ancien modèle, **When** elle est tentée, **Then** elle est refusée.
3. **Given** un événement, **When** l'organisateur demande lui-même un versement à un commerçant ou à lui-même, comme l'ancien modèle le permettait, **Then** la demande est refusée.
4. **Given** le résultat d'un versement, payé ou en échec, **When** une seule personne tente de l'enregistrer entièrement, **Then** il attend une seconde personne.

---

### User Story 2 - Un scénario de référence qui dit vrai (Priority: P1)

Une personne qui vérifie les calculs lit un scénario complet joué dans le modèle unique et dans l'ordre de clôture en
vigueur : la casse d'abord, puis les cautions, les crédits offerts, les droits de place, les frais du prestataire et la
redevance ; ensuite un seul versement au prestataire.

**Why this priority**: Le scénario est la preuve chiffrée des règles ; faux, il protège les mauvaises règles.

**Independent Test**: Jouer le scénario sur une base neuve ; chaque solde attendu est atteint et la somme des lignes est nulle.

**Acceptance Scenarios**:

1. **Given** le scénario réécrit, **When** il est joué sur la version d'avant la mission, **Then** il échoue, pour une raison notée.
2. **Given** le scénario réécrit, **When** il est joué par la base et par le moteur du serveur, **Then** les deux donnent les mêmes lignes.
3. **Given** la fin du scénario, **When** les soldes sont lus, **Then** les droits versés plus les soldes restants égalent l'argent reçu moins les frais des PSP.

---

### User Story 3 - Enregistrer le virement d'un PSP vers la banque (Priority: P1)

Un administrateur de la plateforme voit sur son relevé bancaire que Wave, Orange Money ou le PSP carte a viré l'argent. Il
demande l'enregistrement du virement, avec son montant et sa référence. Un second administrateur l'approuve. L'argent passe
alors du compte du PSP au compte bancaire de la plateforme, et peut être versé.

**Why this priority**: Sans cela, l'argent d'une carte reste compté chez le PSP et ne peut jamais être versé au prestataire.

**Independent Test**: Recharger par carte, enregistrer le virement à deux personnes, puis constater le solde bancaire et verser.

**Acceptance Scenarios**:

1. **Given** 100 000 chez un PSP, **When** un administrateur de la plateforme demande un virement de 60 000 et qu'un autre l'approuve, **Then** la banque augmente de 60 000 et il reste 40 000 chez le PSP.
2. **Given** une demande de virement, **When** son auteur tente de l'approuver, **Then** il est refusé.
3. **Given** 40 000 chez un PSP, **When** un virement de 50 000 est approuvé, **Then** il échoue et aucun solde ne change.
4. **Given** un administrateur du prestataire ou de l'organisateur, **When** il demande ou approuve un virement, **Then** il est refusé.
5. **Given** une demande rejouée ou approuvée deux fois en même temps, **When** elle s'exécute, **Then** l'argent ne bouge qu'une fois.

---

### User Story 4 - Un contrat d'API sans l'ancien modèle (Priority: P2)

Une équipe cliente qui lit le contrat n'y trouve plus de champ ni de règle de l'ancien modèle. Une note lui dit ce qui est
retiré, ce qui est ajouté et ce qu'elle doit changer.

**Why this priority**: Le retrait touche des équipes extérieures ; il doit être exact et annoncé.

**Independent Test**: Comparer le contrat avant et après ; chaque écart figure dans la liste acceptée par le porteur.

**Acceptance Scenarios**:

1. **Given** un événement lu par l'API, **When** la réponse arrive, **Then** elle ne contient plus `funds_model`.
2. **Given** les écrans d'argent du back-office, **When** la plateforme, le prestataire ou l'organisateur les ouvre, **Then** chacun voit ce qu'il voyait pour un événement `PLATFORM`.
3. **Given** un retrait du contrat hors de la liste acceptée, **When** la CI s'exécute, **Then** elle échoue.

---

### User Story 5 - Le schéma complet en un fichier (Priority: P2)

Une personne qui cherche l'état réel de la base lit un seul fichier, produit depuis les migrations et jamais écrit à la main.

**Why this priority**: Le schéma réel est la somme de plus de 140 migrations (ADR-400) ; personne ne peut le lire ainsi.

**Independent Test**: Ajouter une migration sans régénérer le fichier ; la CI échoue et dit quelle commande lancer.

**Acceptance Scenarios**:

1. **Given** des migrations inchangées, **When** le fichier est produit deux fois, **Then** les deux résultats sont identiques.
2. **Given** une migration ajoutée ou un fichier modifié à la main, **When** la CI s'exécute, **Then** elle échoue.

---

### User Story 6 - Une démonstration dans le modèle unique (Priority: P3)

Le porteur montre un événement complet, carte comprise, dont l'argent suit le modèle unique du début à la fin.

**Why this priority**: La démonstration actuelle repose en partie sur un événement de l'ancien modèle.

**Independent Test**: Régénérer la base de démonstration depuis zéro et ouvrir chaque écran d'argent.

**Acceptance Scenarios**:

1. **Given** une base vide, **When** les données de démonstration sont produites, **Then** tous les événements suivent le modèle unique et les contrôles de cohérence passent.
2. **Given** l'activité simulée, **When** un PSP vire l'argent à la banque, **Then** elle passe par la nouvelle opération et non par un accès direct au moteur.

### Edge Cases

- Une base de démonstration ou de développement contient des grands livres de l'ancien modèle : la mise à jour s'arrête avec un message clair, sans rien convertir ni effacer. Ces bases se régénèrent.
- Une règle n'était vérifiée que par un test de l'ancien modèle : le test est réécrit dans le modèle unique, pas supprimé.
- Un même virement bancaire est saisi deux fois avec la même référence pour le même PSP : la seconde saisie est refusée.
- Un PSP vire en plusieurs fois, ou regroupe plusieurs événements : un enregistrement par événement et par virement reçu ; le rapprochement garde sa limite connue sur les virements multiples.
- Une contestation de carte arrive après le virement : le compte du PSP suit les règles déjà en vigueur ; aucune règle n'est ajoutée ici.
- Le virement est demandé hors des statuts où le grand livre l'admet, ou sur un grand livre verrouillé : refus.
- Un moyen « Autre » du guichet n'est pas un PSP : aucun virement PSP ne le concerne.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Modèle unique à l'ouverture | As a porteur, I want tout grand livre d'événement ouvert dans le modèle unique so that l'argent n'ait qu'un titulaire possible par compte. | High | Open | [build] | no |
| FR-002 | Ancien modèle impossible | As a relecteur, I want que la base refuse toute création ou tout passage à l'ancien modèle so that il ne revienne jamais, même sans passer par l'API. | High | Open | [build] | no |
| FR-003 | Règles sans double cas | As a développeur, I want que les règles, vues, contrôles et services n'aient plus de branche pour l'ancien modèle so that chaque règle s'écrive et se teste une fois. | High | Open | [build] | no |
| FR-004 | Droits de l'ancien modèle retirés | As a porteur, I want que les droits qui n'existaient que pour l'ancien modèle disparaissent (versement demandé par l'organisateur, résultat de versement à une personne) so that l'écart connu d'ADR-397 soit levé. | High | Open | [build] | no |
| FR-005 | Mise à jour prudente | As a exploitant, I want que la mise à jour s'arrête si elle trouve un grand livre de l'ancien modèle so that aucune donnée ne soit convertie ni perdue en silence. | High | Open | [build] | no |
| FR-006 | Scénario réécrit | As a relecteur, I want un scénario de référence dans le modèle unique et dans l'ordre de clôture d'ADR-309, avec un seul versement au prestataire, so that la preuve chiffrée suive la SPEC. | High | Open | [build] | no |
| FR-007 | Protection gardée | As a relecteur, I want une table qui relie chaque test retiré ou réécrit à la règle qu'il protégeait et au test qui la protège désormais so that aucune protection ne se perde. | High | Open | [build] | no |
| FR-008 | Demande de virement PSP | As a administrateur de la plateforme, I want demander l'enregistrement d'un virement PSP (PSP, montant net, référence bancaire) so that l'argent reçu en banque soit compté en banque. | High | Open | [build] | no |
| FR-009 | Virement à deux personnes | As a porteur, I want que seul un second administrateur de la plateforme, distinct de l'auteur, approuve le virement so that personne ne déplace seul de l'argent. | High | Open | [build] | no |
| FR-010 | Virement borné | As a porteur, I want qu'un virement soit refusé au-delà du solde du PSP, hors des statuts admis, ou déjà enregistré avec la même référence so that l'argent ne soit jamais compté deux fois. | High | Open | [build] | no |
| FR-011 | Virement tracé et rapproché | As a administrateur de la plateforme, I want que le virement soit audité (auteur, valideur, montant, référence) et se rapproche avec le relevé du PSP et celui de la banque so that les comptes se justifient. | Medium | Open | [build] | no |
| FR-012 | Écran du virement | As a administrateur de la plateforme, I want demander, suivre et approuver un virement PSP au back-office, dans les cinq langues, so that je n'aie besoin d'aucun outil technique. | Medium | Open | [build] | no |
| FR-013 | Contrat sans ancien modèle | As a équipe cliente, I want que `funds_model` et les textes de l'ancien modèle quittent le contrat so that je ne code rien pour un cas disparu. | High | Open | [build] | no |
| FR-014 | Écrans d'argent inchangés | As a utilisateur du back-office, I want voir ce que je voyais pour un événement `PLATFORM` so that le retrait ne me coûte rien. | High | Open | [ratchet] | yes — même jeu de données, comparé avec le contrôle de FR-013 |
| FR-015 | Note aux équipes | As a porteur, I want une note prête à envoyer aux équipes terminal et festivalier so that je décide moi-même de l'envoi. | Medium | Open | [build] | no |
| FR-016 | Schéma consolidé | As a relecteur, I want un schéma complet produit depuis les migrations, en lecture seule, so that l'état réel de la base se lise en un fichier. | Medium | Open | [build] | no |
| FR-017 | Schéma périmé refusé | As a relecteur, I want que la CI échoue si le schéma consolidé ne correspond plus aux migrations so that il reste vrai. | Medium | Open | [build] | no |
| FR-018 | Démonstration régénérée | As a porteur, I want les données de démonstration et l'activité simulée dans le modèle unique, carte et virement PSP compris, so that je montre le produit réel. | Medium | Open | [build] | no |
| FR-019 | Documents à jour | As a relecteur, I want que la SPEC, le PRD et les diagrammes ne décrivent plus l'ancien modèle que comme historique so that la première source reste vraie. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Équilibre | 100 % des transactions du scénario ont une somme nulle, et l'écart entre UV émises et argent converti vaut 0. | Reliability | High | Open |
| NFR-002 | Pas de ralentissement | Le temps serveur du 95e centile d'un paiement en ligne reste au plus à 200 ms et n'augmente pas de plus de 10 % par rapport à la mesure faite avant la mission sur la même machine. | Performance | High | Open |
| NFR-003 | Contrôle du schéma rapide | Produire et comparer le schéma consolidé prend moins de 2 minutes en CI. | Maintainability | Medium | Open |
| NFR-004 | Exécution unique | Sur 20 approbations simultanées du même virement PSP, exactement 1 écriture est créée. | Reliability | High | Open |
| NFR-005 | Couverture gardée | 0 règle sans test dans la table de FR-007 à la fin de la mission. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Aucune règle d'argent nouvelle | Hors le virement PSP (déjà décrit en SPEC §5.4), aucune règle d'argent n'est ajoutée ni changée. Le justificatif d'un versement refait (ADR-431, ajout du porteur du 24/12/2026) ne change que la lecture. Tout autre écart est soumis au porteur. | Business | High | Open |
| C-002 | Sécurité | Aucun droit élargi, aucun contrôle retiré hors de l'ancien modèle. Seule exception, acceptée par le porteur le 24/12/2026 : l'accès d'un administrateur de la plateforme à une demande de virement PSP d'un prestataire (ADR-430). Un affaiblissement découvert en route est soumis au porteur avant le code (règle du 13/10/2026). | Security | High | Open |
| C-003 | Contrat soumis | La liste exacte des retraits et des ajouts du contrat est soumise au porteur avant le code ; tout retrait hors liste est refusé par la CI. | Process | High | Open |
| C-004 | Fichiers générés | Les fichiers `.sql` générés ne se modifient jamais à la main ; le schéma d'origine et les migrations déjà fusionnées ne se modifient pas. | Technical | High | Open |
| C-005 | Pas de reprise | Aucune reprise de données : aucun événement réel n'existe et la production part d'une base neuve. | Business | High | Open |
| C-006 | Relecture humaine | Les fichiers d'argent, de droits de la base et le virement PSP sont signalés au porteur pour relecture par une personne avant la fusion. | Process | High | Open |
| C-007 | Hors périmètre | Restent hors de MU : grand livre créé à l'acceptation et grand livre commun (RV), alignements (AL), pertes « Autre » (PE), configuration PSP au nom de la plateforme (HE), contestation tardive (CT). | Scope | High | Open |
| C-008 | Envoi des notes | Aucune note n'est envoyée aux équipes extérieures sans accord du porteur. | Process | Medium | Open |

### Key Entities

- **Grand livre d'événement** : tient les comptes d'un événement ; la plateforme y détient l'argent en ligne et en banque, le détenteur du guichet les caisses et le transit.
- **Virement PSP** : montant net, PSP, référence bancaire, auteur, valideur ; passe l'argent du compte du PSP à la banque.
- **Scénario de référence** : suite chiffrée d'opérations et de soldes attendus, jouée par la base et par le serveur.
- **Schéma consolidé** : image complète de la base, produite depuis les migrations.
- **Table de protection** : lien entre chaque règle, son ancien test et son test actuel.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Aucun chemin, ni par l'API ni directement en base, ne permet de créer un événement dans l'ancien modèle — [build] · no-op passable: no
- **SC-002**: Le scénario de référence atteint 100 % de ses soldes attendus, dans la base et dans le serveur, dans l'ordre de clôture en vigueur — [build] · no-op passable: no
- **SC-003**: L'argent d'une recharge par carte arrive jusqu'au versement du prestataire sans aucune intervention technique — [build] · no-op passable: no
- **SC-004**: 100 % des essais d'enregistrer un virement PSP seul, avec un autre rôle ou au-delà du solde sont refusés — [build] · no-op passable: no
- **SC-005**: Les équipes clientes ont une note qui couvre 100 % des écarts du contrat — [build] · no-op passable: no
- **SC-006**: Un schéma consolidé périmé est détecté à chaque fois avant la fusion — [build] · no-op passable: no
- **SC-007**: La démonstration se régénère depuis une base vide et tous ses contrôles de cohérence passent — [build] · no-op passable: no

## Assumptions

- Les deux personnes du virement PSP sont des administrateurs de la plateforme, puisque l'argent est à elle. Même forme que le dépôt d'espèces : demande, puis approbation.
- Le virement PSP s'enregistre dans les statuts où le grand livre l'admet déjà ; cette liste ne change pas.
- Un virement regroupant plusieurs événements se saisit événement par événement ; aucune répartition automatique.
- Le sort de la colonne interne qui porte le modèle (retirée ou figée) est un choix de réalisation, fait au plan.
- Le champ `funds_holder` reste au contrat : il désigne le détenteur du guichet. Seul son texte change.
- Les notes aux équipes déjà en attente (missions C et RS) restent en attente ; celle de MU s'y ajoute.
