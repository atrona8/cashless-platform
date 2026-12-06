# Mission Specification: Back-office, cycle de l'événement de l'organisateur

**Mission** : `back-office-cycle-evenement-01M96NC3` (mission 14e)
**Branche** : `feat/back-office-evenement` (part de la 14d, `feat/back-office-prestataire`, PR #43)
**Créée** : 06/12/2026
**Statut** : Brouillon
**Source** : décision du porteur du 06/12/2026 (`PROMPTS-A-ENVOYER.md`, section « Mission 14e » ; `PRD.md` §8) ;
carte des écrans `docs/maquettes-backoffice-v2/carte-ecrans.md` ; maquettes PC v2 (référence non normative).

## Résumé

L'administrateur d'un organisateur pilote le cycle de son événement depuis le back-office : il le crée par un
assistant, en suit la vue d'ensemble, le règle par onglets (dont l'app festivalier), fixe sa politique hors ligne et le
clôt étape par étape. Tout repose sur des opérations **déjà au contrat** de l'API ; le contrat et les droits ne
changent pas. Exigence transversale du porteur : dans tout le back-office, chaque identifiant affiché est précédé du
nom lisible de l'objet.

Décisions de l'entretien (06/12/2026) :

- DM `01M96ND9G5CGMK6XZ28AV1RT6D` : format « Nom · identifiant abrégé (8 caractères) », identifiant complet au survol
  et copiable.
- DM `01M96NDGTSN0PRMJ2F1W9R67RN` : écrans réservés à l'administrateur de l'organisateur, même si le contrat permet
  aussi certaines opérations au prestataire.
- DM `01M96NDR5FTYP23ZBK87A73DNV` : vue d'ensemble limitée aux valeurs rendues par l'API, aucun total recalculé à
  l'écran.
- DM `01M96NDZHRDEHS153V58JFARH0` : chaque étape de clôture exige un aperçu, puis une confirmation explicite avec
  réauthentification récente.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Événement | Unité organisée par un organisateur, avec un état (cycle de vie) et une configuration | « festival », « manifestation » dans l'interface |
| Étape de clôture | Une des étapes ordonnées que l'API expose pour clore un événement ; chacune a un aperçu et une exécution | « phase » |
| Conditions de clôture | Liste rendue par l'API des conditions qui permettent ou empêchent une transition d'état | « prérequis » |
| Politique hors ligne | Réglage de ce qu'un terminal peut faire sans réseau, au niveau de l'événement ou d'un terminal | « mode avion » |
| Demande à deux | Écriture acceptée par l'API avec `202` : en attente de la validation d'une seconde personne | « succès », « validé » |
| Libellé d'objet | Affichage « Nom · identifiant abrégé » d'un objet référencé | « ID », « clé » seuls |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Créer un événement (Priority: P1)

L'administrateur de l'organisateur ouvre « Mes événements », choisit « Nouvel événement » et suit un assistant qui
demande les informations obligatoires (nom, devise, fuseau horaire, profil de législation, détenteur des fonds) puis
les informations facultatives (dates, contrat, mode d'identité, modes d'activation, politique des bracelets perdus,
plafond de remboursement en espèces, délai d'annulation). À la création, la fiche du nouvel événement s'ouvre.

**Why this priority** : sans création, aucun autre écran de la mission n'a d'objet.

**Independent Test** : avec un compte d'organisateur, créer un événement et vérifier que sa fiche s'ouvre et qu'il
figure dans « Mes événements ».

**Acceptance Scenarios** :

1. **Given** un organisateur connecté, **When** il remplit les champs obligatoires et valide, **Then** l'événement est
   créé et sa fiche s'ouvre.
2. **Given** l'API refuse un champ, **When** la réponse revient, **Then** le refus s'affiche sous le champ concerné et
   les saisies sont conservées.
3. **Given** un nouvel essai après une erreur réseau, **When** il renvoie, **Then** la même clé d'idempotence est
   réutilisée (aucun doublon).
4. **Given** un compte sans le droit de créer, **When** il ouvre « Mes événements », **Then** l'action de création
   n'apparaît pas.

### User Story 2 - Suivre la vue d'ensemble d'un événement (Priority: P1)

L'organisateur ouvre un événement et voit d'un coup d'œil : son état, les conditions de clôture (remplies ou non), les
soldes restants, le risque hors ligne, le nombre d'anomalies ouvertes et les terminaux, tous tels que l'API les rend.

**Why this priority** : c'est le tableau de bord quotidien de l'organisateur et le point d'entrée de la clôture.

**Independent Test** : ouvrir un événement de démonstration et vérifier que chaque chiffre correspond à la réponse de
l'API, sans calcul supplémentaire.

**Acceptance Scenarios** :

1. **Given** un événement, **When** la vue d'ensemble s'ouvre, **Then** les conditions de clôture sont listées avec
   leur état.
2. **Given** une lecture refusée ou en échec, **When** la page s'affiche, **Then** seule la carte concernée montre un
   message d'erreur, les autres restent visibles.
3. **Given** des données de l'API, **When** la vue s'affiche, **Then** aucun chiffre n'est un total calculé par le
   back-office.

### User Story 3 - Régler un événement (Priority: P1)

L'organisateur modifie les réglages de son événement, regroupés par onglets (général, identité et bracelets, argent,
synchronisation et terminaux, app festivalier). La configuration résolue sert de valeur de départ. Si l'API accepte
directement, les valeurs sont à jour ; si elle répond par une demande à deux, l'écran affiche « en attente d'une
seconde personne » avec un lien vers la demande.

**Why this priority** : les réglages conditionnent le comportement des terminaux et de l'app pendant l'événement.

**Independent Test** : changer un réglage simple (nom) puis un réglage soumis à deux personnes, et vérifier les deux
issues.

**Acceptance Scenarios** :

1. **Given** un onglet modifié, **When** il enregistre, **Then** seules les valeurs changées sont envoyées.
2. **Given** une réponse `202`, **When** elle revient, **Then** l'écran montre la demande en attente, jamais un succès
   définitif.
3. **Given** une réauthentification nécessaire, **When** il enregistre, **Then** l'invite de réauthentification
   s'affiche puis l'envoi reprend avec la même clé.
4. **Given** un conflit (`409`), **When** il revient, **Then** un message invite à recharger les valeurs.

### User Story 4 - Fixer la politique hors ligne (Priority: P2)

L'organisateur consulte et modifie la politique hors ligne de l'événement, et celle d'un terminal particulier.

**Why this priority** : réglage de sécurité financière, utile avant l'ouverture de l'événement.

**Independent Test** : modifier la politique de l'événement puis celle d'un terminal, relire les deux.

**Acceptance Scenarios** :

1. **Given** la politique de l'événement, **When** il la modifie, **Then** la nouvelle valeur est relue et affichée.
2. **Given** un terminal, **When** il ouvre sa politique, **Then** il voit si elle hérite de l'événement ou la
   surcharge.
3. **Given** un refus de l'API (`422`), **When** il revient, **Then** le message est affiché sans perdre la saisie.

### User Story 5 - Clore un événement (Priority: P1)

L'organisateur suit la piste des étapes de clôture. Pour chaque étape, il ouvre l'aperçu (ce qui va se passer), puis
confirme explicitement ; l'exécution exige une réauthentification récente. Il peut aussi demander une transition
d'état ; si l'API la soumet à deux personnes, elle apparaît en attente.

**Why this priority** : la clôture règle l'argent de l'événement ; une erreur est irréversible.

**Independent Test** : sur un événement de démonstration, ouvrir l'aperçu d'une étape, confirmer, vérifier l'état
suivant ; tenter une étape sans aperçu et constater que la confirmation n'est pas proposée.

**Acceptance Scenarios** :

1. **Given** une étape, **When** l'aperçu n'a pas été ouvert, **Then** le bouton d'exécution n'est pas disponible.
2. **Given** l'aperçu ouvert, **When** il confirme, **Then** l'étape s'exécute et la piste se met à jour.
3. **Given** une condition non remplie (`409`), **When** l'exécution est refusée, **Then** la condition manquante est
   affichée.
4. **Given** une transition d'état répondue par `202`, **When** elle revient, **Then** elle est affichée en attente.

### User Story 6 - Lire les noms plutôt que les identifiants (Priority: P2)

Partout dans le back-office (écrans des missions 14b à 14e), un objet référencé de l'un des **7 types suivants** :
événement, organisateur, prestataire, commerçant, profil de législation, personne (quand c'est permis) et terminal
s'affiche « Nom · 8 premiers caractères de l'identifiant », l'identifiant complet étant visible au survol et copiable.
Le terminal n'a aucun nom au contrat : son libellé reste l'identifiant abrégé seul. **Hors périmètre** : points de
vente, vendeurs, bracelets (et contrats, versions, clés, demandes) gardent leur identifiant abrégé seul.

**Why this priority** : demande explicite du porteur ; rend les écrans lisibles sans retirer la traçabilité.

**Independent Test** : parcourir les écrans de démonstration et vérifier qu'aucun identifiant n'apparaît seul quand
le nom est lisible par le rôle.

**Acceptance Scenarios** :

1. **Given** un objet dont le nom est lisible par le rôle, **When** il est affiché, **Then** on voit « Nom ·
   abc12345 ».
2. **Given** un objet dont le nom n'est pas lisible par le rôle, **When** il est affiché, **Then** l'identifiant
   abrégé reste seul, sans appel refusé.
3. **Given** le libellé, **When** on le survole ou le copie, **Then** l'identifiant complet est disponible.

### Edge Cases

- Lecture d'un nom en échec ou refusée : l'identifiant abrégé reste seul, l'écran n'échoue pas.
- Même objet affiché plusieurs fois dans une page : un seul appel de lecture de son nom.
- Événement sans dates : l'assistant accepte, la vue d'ensemble affiche « non définies ».
- Étape de clôture déjà exécutée : affichée comme faite, sans action.
- Transition d'état refusée faute de condition : la condition manquante est nommée.
- Réponse `202` sur un réglage : aucune valeur locale n'est présentée comme appliquée.
- Page nouvelle (création, réglages, hors ligne, clôture) ouverte par un rôle autre qu'organisateur : entrée absente de
  la barre, page en « accès refusé ». La liste et la fiche existantes de l'événement restent ouvertes aux rôles qui les
  ont déjà ; seuls la création et les liens vers les pages nouvelles leur sont cachés.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Mes événements et action de création | En tant qu'administrateur de l'organisateur, je veux voir mes événements et lancer la création d'un événement. (US1) | High | Open | [build] | no |
| FR-002 | Assistant de création | Je veux créer un événement par un assistant (champs obligatoires puis facultatifs), refus de l'API sous le champ, clé d'idempotence stable, fiche ouverte à la création. (US1) | High | Open | [build] | no |
| FR-003 | Vue d'ensemble | Je veux la vue d'ensemble d'un événement : état, conditions de clôture, soldes restants, risque hors ligne, anomalies ouvertes, terminaux, chacun tel que l'API le rend. (US2) | High | Open | [build] | no |
| FR-004 | Réglages par onglets | Je veux modifier les réglages de l'événement par onglets, à partir de la configuration résolue, en n'envoyant que les valeurs changées. (US3) | High | Open | [build] | no |
| FR-005 | Réglages de l'app festivalier | Je veux un onglet dédié aux réglages de l'app festivalier de l'événement. (US3) | Medium | Open | [build] | no |
| FR-006 | Demande à deux sur les réglages | Quand l'API répond `202` à un réglage ou à une transition, je veux voir « en attente d'une seconde personne » et un lien vers la demande, jamais un succès. (US3, US5) | High | Open | [build] | no |
| FR-007 | Politique hors ligne de l'événement | Je veux consulter et modifier la politique hors ligne de l'événement. (US4) | Medium | Open | [build] | no |
| FR-008 | Politique hors ligne d'un terminal | Je veux consulter et modifier la politique hors ligne d'un terminal de l'événement, en voyant s'il hérite ou surcharge. (US4) | Medium | Open | [build] | no |
| FR-009 | Piste de clôture | Je veux la liste ordonnée des étapes de clôture avec leur état. (US5) | High | Open | [build] | no |
| FR-010 | Aperçu obligatoire | Je veux ouvrir l'aperçu d'une étape ; l'exécution n'est proposée qu'après l'aperçu. (US5) | High | Open | [build] | no |
| FR-011 | Exécution confirmée | Je veux exécuter une étape après une confirmation explicite, avec réauthentification récente ; un refus nomme la condition manquante. (US5) | High | Open | [build] | no |
| FR-012 | Transitions d'état | Je veux demander une transition d'état de l'événement, avec les conditions affichées et le cas `202` traité. (US5) | High | Open | [build] | no |
| FR-013 | Libellé d'objet | Dans tout le back-office, je veux voir « Nom · identifiant abrégé » pour chaque objet référencé dont le nom est lisible par mon rôle, l'identifiant complet au survol et copiable. Liste fermée de 7 types : événement, organisateur, prestataire, commerçant, profil de législation, personne, terminal (ce dernier sans nom au contrat : identifiant abrégé seul). Points de vente, vendeurs et bracelets : identifiant abrégé seul, hors périmètre. (US6) | High | Open | [build] | no |
| FR-014 | Repli sans nom | Si le nom n'est pas lisible par mon rôle ou si sa lecture échoue, je veux l'identifiant abrégé seul, sans erreur d'écran. (US6) | High | Open | [build] | no |
| FR-015 | Barre et carte à jour | Je veux que les entrées de ces écrans soient actives dans la barre de l'organisateur, et la carte des écrans reclassée. (US1-US5) | Medium | Open | [build] | no |
| FR-016 | Réservé à l'organisateur | Je veux que les pages et actions **nouvelles** (création `events/new`, réglages, hors ligne, clôture, bouton « Nouvel événement », liens vers ces pages depuis la fiche) ne soient proposées qu'à l'administrateur de l'organisateur ; un autre rôle voit « accès refusé » sans requête d'écriture. La liste « Mes événements » (`events`) et la fiche (`events/[eventId]`) existantes restent accessibles comme aujourd'hui aux rôles qui les ont (PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR). (US1-US5) | High | Open | [build] | no |
| FR-017 | Deux langues | Je veux tous les textes ajoutés en français et en anglais. (US1-US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Relais borné | Le relais du back-office accepte exactement les opérations ajoutées par la mission en plus des existantes ; un test échoue si une opération hors liste est ajoutée. | Sécurité | High | Open |
| NFR-002 | Réauthentification | 100 % des écritures de la mission passent par la réauthentification récente ; un test par famille (création, réglages, hors ligne, clôture, transition). | Sécurité | High | Open |
| NFR-003 | Noms sans droit nouveau | 0 appel de lecture de nom vers une opération non permise au rôle ; vérifié par un test qui parcourt les libellés pour chaque rôle de démonstration. | Sécurité | High | Open |
| NFR-004 | Lectures de noms économes | Un même objet n'entraîne qu'une lecture de nom par page ; une page avec 50 objets distincts reste utilisable en moins de 2 s sur l'API de démonstration. | Performance | Medium | Open |
| NFR-005 | Textes | 100 % des clés ajoutées en français et en anglais ; le test existant des clés reste vert. | Qualité | Medium | Open |
| NFR-006 | Non-régression | 100 % des tests existants du back-office et de l'API restent verts. | Qualité | High | Open |
| NFR-007 | Aucune donnée en plus | Aucune donnée personnelle supplémentaire dans une URL, un journal, la console ou le stockage du navigateur ; vérifié par revue et test sur les libellés de personnes. La réponse de `listUsers` porte aussi e-mail et téléphone : leur transit vers le navigateur est inchangé (lecture déjà permise au rôle), mais ils ne sont ni conservés au-delà de la réponse (cache compris) ni affichés ; seul `display_name` est retenu en cache. | Sécurité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat inchangé | `packages/contracts/openapi.yaml` n'est pas modifié ; aucune opération ajoutée à l'API. | Technique | High | Open |
| C-002 | Droits inchangés | Les `x-roles` ne changent pas ; aucune garde du back-office n'est retirée ni contournée. | Sécurité | High | Open |
| C-003 | Pile existante | Même pile et mêmes composants que la 14b à la 14d ; aucune dépendance ajoutée. | Technique | High | Open |
| C-004 | Apparence | Composants et jetons de la 14c ; aucun style en ligne (CSP). | Technique | Medium | Open |
| C-005 | Hors périmètre | Écrans de la mission 14f, opérations absentes du contrat, élargissement des droits. | Périmètre | High | Open |

### Key Entities

- **Événement** : nom, état, devise, fuseau, dates, organisateur, profil de législation, contrat, détenteur des fonds,
  réglages.
- **Conditions de clôture** : conditions nommées, chacune remplie ou non.
- **Étape de clôture** : identifiant d'étape, ordre, état, aperçu.
- **Politique hors ligne** : niveau (événement ou terminal) et valeurs.
- **Libellé d'objet** : type, identifiant, nom lisible facultatif.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- SC-001 : un organisateur crée un événement complet en moins de 3 minutes, sans quitter l'assistant. Vérifié par les
  captures et le parcours manuel (WP09), non par un test automatisé. — [build] · no-op passable: no
- SC-002 : 100 % des étapes de clôture exécutées l'ont été après ouverture de leur aperçu et confirmation. — [build] ·
  no-op passable: no
- SC-003 : 0 identifiant affiché seul dans les écrans de démonstration, pour les 7 types de FR-013 hors terminal, quand
  le rôle peut lire le nom de l'objet. Vérifié par les captures et le parcours manuel (WP09), le test NFR-003 couvrant
  les appels. — [build] · no-op passable: no
- SC-004 : 0 réglage soumis à deux personnes présenté comme appliqué avant sa validation. — [build] · no-op passable:
  no

## Assumptions

- L'organisateur connaît son prestataire et son organisateur par son profil de personnel ; les listes de choix de
  l'assistant (profils de législation, contrats) viennent de lectures déjà permises à son rôle.
- Les noms des personnes ne sont affichés que si une lecture déjà permise au rôle les rend ; sinon l'identifiant seul.
- Les données de démonstration de l'API partagée suffisent pour essayer chaque écran ; un écran vide faute de données
  est signalé dans l'index des captures.

## Dependencies

- Missions 14b (écritures à deux, réauthentification), 14c (apparence), 14d (relais étendu, libellés à reprendre).
- API partagée de démonstration pour les captures ; la position de trésorerie reste hors de cette mission.
