# Mission Specification: Back-office, refonte visuelle selon les maquettes PC v2

**Mission**: `back-office-maquettes-v2-01M95XY3` (mission 14c)
**Created**: 2026-12-06
**Status**: Draft
**Input**: Back-office, refonte visuelle selon les maquettes PC v2 (`docs/maquettes-backoffice-v2/`) : jetons, polices,
coque par profil, barre du haut, composants communs, talon à deux signatures et piste des étapes, appliqués aux écrans
existants (missions 14 et 14b) sans route nouvelle ; carte des 62 écrans face au contrat. Périmètre et hors-périmètre :
`PROMPTS-A-ENVOYER.md`, section « Mission 14c ».

**Branche** : planification, base et cible `feat/back-office-maquettes-v2` (au-dessus de la 14b, PR #41) ; mission
liée à une PR.

**Sources** : maquettes PC v2 transmises le 04/12/2026 (référence non normative, `docs/maquettes-backoffice-v2/README.md`).
En cas de contradiction avec `openapi.yaml`, le schéma SQL, `docs/SPECIFICATION.md` ou `PRD.md`, la règle de priorité de
`SPECIFICATION.md` §0.3 s'applique et la contradiction est signalée au porteur, jamais tranchée en silence.

**Décisions de l'entretien (06/12/2026)** :
- DM-01M95XZYNSKWQ5XWWY0F2TZQPV : barre latérale **par profil**, entrées non servies **grisées** (« bientôt disponible »).
- DM-01M95Y2VKAFXZQKBKY3ABZKJ2E : icônes Lucide **recopiées en SVG** dans le dépôt (licence ISC), sans dépendance ajoutée.
- DM-01M95Y33CQAVKKWPBXQC4K173N : **thème Keycloak** aux couleurs des maquettes (COM-01, COM-02) **dans** la mission.
- DM-01M95YZD7V7GH6DYHFM21AKBNS (plan, 06/12/2026) : contradiction maquettes (« F ») et ADR-275 (« FCFA ») signalée au
  porteur, tranchée pour **FCFA** ; seuls l'espacement et le signe moins suivent les maquettes.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Maquettes PC v2 | Le paquet `docs/maquettes-backoffice-v2/` (PNG, `styles.css`, `tokens.json`, `screens.json`) | « Figma », « design » seuls |
| Profil | Famille d'écrans des maquettes : PLT (plateforme), OPE (prestataire), ORG (organisateur), SUP (superviseur), MCH (commerçant), COM (commun) | « rôle » pour désigner le profil |
| Espace | Couple profil et périmètre (prestataire, organisateur ou commerçant) dans lequel la personne travaille | « compte », « tenant » |
| Coque | Barre latérale, barre du haut et zone de contenu communes aux écrans connectés | « layout » dans les textes |
| Écran servi | Écran des maquettes dont le back-office affiche déjà les données avec des opérations du contrat | « écran fait » |
| Entrée grisée | Entrée de la barre latérale vers un écran non servi : visible, non cliquable | « lien mort » |
| Talon à deux signatures | Bloc qui montre l'auteur d'une demande à deux et la seconde personne attendue ou qui a décidé | « double validation » |
| Piste des six étapes | Frise des six étapes du cycle de l'événement, étape en cours mise en avant | « stepper » |
| Carte des écrans | Livrable qui classe les 62 écrans : servi, partiel, manquant | « inventaire » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retrouver la coque de son profil (Priority: P1)

Une personne du personnel se connecte et arrive dans la coque des maquettes : barre latérale noire avec les groupes et
l'ordre de son profil, sélecteur d'espace en haut, sa personne en bas ; barre du haut avec fil d'Ariane, sélecteur
d'événement et son étape, langue. Les écrans servis sont cliquables, les autres sont grisés.

**Why this priority**: c'est ce que voit chaque personne sur chaque écran ; sans elle, rien ne ressemble aux maquettes.

**Independent Test**: se connecter avec un compte de démo de chaque profil disponible et comparer la coque au PNG
d'un écran du même profil.

**Acceptance Scenarios**:

1. **Given** un organisateur connecté, **When** il ouvre le back-office, **Then** la barre latérale montre les entrées
   ORG dans l'ordre des maquettes, l'entrée de l'écran courant est active, et chaque entrée vers un écran non servi est
   grisée, non cliquable et annoncée « bientôt disponible » aux lecteurs d'écran.
2. **Given** une personne qui n'a qu'un espace, **When** elle regarde le haut de la barre latérale, **Then** le nom de
   son espace s'affiche sans liste déroulante ; **Given** une personne qui en a plusieurs, **Then** le sélecteur permet
   de passer de l'un à l'autre.
3. **Given** un écran d'événement ouvert, **When** la personne regarde la barre du haut, **Then** le fil d'Ariane
   indique le chemin, le sélecteur montre l'événement courant et son étape ; **When** elle choisit un autre événement,
   **Then** le back-office ouvre l'écran correspondant de cet événement (route existante).
4. **Given** une personne qui n'a pas le droit d'une opération servie, **When** elle regarde la barre latérale,
   **Then** l'entrée de cet écran n'est pas cliquable non plus, et l'accès direct par l'URL reste refusé par le serveur
   comme aujourd'hui.

---

### User Story 2 - Lire les écrans existants dans l'apparence des maquettes (Priority: P1)

Une personne ouvre un écran déjà servi (événements, ventes, finances, anomalies, terminaux, bracelets, approbations,
configuration, PSP, recherche, modèles de téléphone) et retrouve les composants des maquettes : en-tête de page, cartes,
tableaux avec recherche et filtres, chiffres clés, onglets, états en mots colorés, bandeaux, boutons.

**Why this priority**: c'est le démontrable attendu par le directeur.

**Independent Test**: capturer chaque écran servi en 1440 × 900 et le placer à côté du PNG des maquettes le plus proche.

**Acceptance Scenarios**:

1. **Given** la liste des ventes, **When** elle s'affiche, **Then** les montants en XOF s'écrivent `1 184 500 FCFA` (espace
   insécable, signe moins `−` pour un négatif), les dates `4 déc., 10:12` dans le fuseau de l'événement, et les états
   en mots colorés sans pastille ronde.
2. **Given** un écran avec des chiffres clés, **Then** les chiffres sont en Outfit et le reste en Public Sans.
3. **Given** un écran avec une action attendue de la personne, **Then** seule cette action porte l'or ; l'or n'apparaît
   nulle part comme décoration.
4. **Given** un écran vide, en chargement, en erreur ou en lecture seule, **Then** chaque état garde son message actuel
   dans l'apparence des maquettes.

---

### User Story 3 - Décider une demande avec le talon à deux signatures (Priority: P1)

Sur le détail d'une demande d'approbation, la personne voit le talon à deux signatures : qui a demandé, quand, et la
seconde personne attendue ou celle qui a décidé, avec la décision.

**Why this priority**: les maquettes en font la signature visuelle du produit ; l'écran existe déjà (14b).

**Independent Test**: ouvrir une demande en attente, une approuvée et une refusée ; comparer au PNG de COM-05.

**Acceptance Scenarios**:

1. **Given** une demande en attente, **Then** le talon montre l'auteur et une seconde signature « en attente » ; les
   boutons de décision restent ceux de la 14b (jamais proposés à l'auteur).
2. **Given** une demande décidée, **Then** le talon montre les deux signatures et l'état final en mot coloré.

---

### User Story 4 - Voir où en est l'événement (Priority: P2)

Sur le détail d'un événement, la personne voit la piste des six étapes, l'étape en cours mise en avant.

**Independent Test**: ouvrir un événement de démo à deux étapes différentes et comparer au PNG d'ORG-03.

**Acceptance Scenarios**:

1. **Given** un événement dans une étape donnée, **Then** la piste montre les six étapes, les étapes passées comme
   faites, l'étape en cours mise en avant, les suivantes neutres, à partir de l'état que l'API renvoie déjà.
2. **Given** un état d'événement que la piste ne sait pas placer, **Then** la piste ne met aucune étape en avant et
   affiche l'état brut, sans deviner.

---

### User Story 5 - Se connecter sur une page aux couleurs des maquettes (Priority: P2)

La personne arrive sur la page de connexion (COM-01) ou d'activation de son compte d'invité (COM-02), servie par le
serveur d'identité, et y retrouve la mise en page en deux panneaux, les polices et les couleurs des maquettes.

**Independent Test**: ouvrir la page de connexion du royaume de démo et la page de définition du mot de passe d'un
invité ; comparer aux PNG de COM-01 et COM-02.

**Acceptance Scenarios**:

1. **Given** la page de connexion, **Then** elle a l'apparence des maquettes, en français et en anglais, et le parcours
   (mot de passe, code à usage unique, erreurs) est inchangé.
2. **Given** la page de connexion, **Then** elle ne charge aucune ressource d'une autre origine que le serveur
   d'identité lui-même.

---

### User Story 6 - Savoir quels écrans restent à faire (Priority: P2)

Le porteur ouvre la carte des écrans et y lit, pour chacun des 62 écrans : servi, partiel ou manquant, les opérations
du contrat qu'il utilise ou qui lui manquent, et l'écran actuel qui le sert.

**Independent Test**: la carte compte 62 lignes, une par identifiant de `screens.json`, chacune avec un classement.

**Acceptance Scenarios**:

1. **Given** la carte, **Then** chaque écran a un classement, et chaque écran « partiel » ou « manquant » nomme ce qui
   manque (opération absente du contrat, donnée absente, route à créer).
2. **Given** la carte, **Then** l'état grisé ou actif de chaque entrée de la barre latérale correspond à son classement.

---

### Edge Cases

- Personne sans aucun espace reconnu : écran « accès refusé » actuel, dans l'apparence des maquettes, sans coque de profil.
- Personne qui cumule plusieurs profils : le sélecteur d'espace change la barre latérale ; la page courante n'est pas
  rechargée vers un écran que le nouvel espace ne permet pas.
- Écran servi aujourd'hui sans équivalent dans les maquettes (par exemple modèles de téléphone) : il reste joignable
  depuis la barre latérale pour les mêmes personnes qu'aujourd'hui, rangé dans le groupe le plus proche.
- Montant nul, très grand (plus de 9 chiffres) ou négatif : format respecté, aucune coupure de ligne au milieu.
- Texte anglais plus long que le français : pas de débordement de la barre latérale ni des boutons en 1440 × 900.
- Police non chargée : le texte reste lisible avec une police de secours.
- Navigation au clavier : focus visible sur chaque entrée, entrées grisées sautées ou annoncées comme indisponibles.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Jetons et polices | En tant que personne du personnel, je veux que les couleurs, rayons, espacements et polices (Public Sans, Outfit) du back-office soient ceux de `tokens.json` et `styles.css`, polices servies par le back-office. (US2) | High | Open | [build] | no |
| FR-002 | Barre latérale par profil | En tant que personne connectée, je veux une barre latérale noire avec les groupes et l'ordre des maquettes pour mon profil. (US1) | High | Open | [build] | no |
| FR-003 | Entrées grisées | En tant que personne connectée, je veux que chaque entrée vers un écran non servi, ou servi mais non permis à mes rôles, soit visible, grisée, non cliquable et annoncée « bientôt disponible » ou « non disponible ». (US1) | High | Open | [build] | no |
| FR-004 | Aucun écran perdu | En tant que personne du personnel, je veux que chaque écran joignable aujourd'hui depuis la barre latérale le reste pour les mêmes rôles. (US1) | High | Open | [ratchet] | no |
| FR-005 | Sélecteur d'espace | En tant que personne qui a plusieurs espaces, je veux passer de l'un à l'autre depuis le haut de la barre latérale ; avec un seul espace, je vois son nom. (US1) | Medium | Open | [build] | no |
| FR-006 | Barre du haut | En tant que personne connectée, je veux une barre du haut avec fil d'Ariane, sélecteur d'événement et son étape (sur les écrans d'événement), et choix de la langue. (US1) | High | Open | [build] | no |
| FR-007 | Composants communs | En tant que personne du personnel, je veux que les écrans servis utilisent les composants des maquettes : en-tête de page, carte, tableau avec recherche et filtres, liste à lignes, chiffres clés, onglets, liste clé-valeur, formulaire, boutons, bandeau, fenêtre. (US2) | High | Open | [build] | no |
| FR-008 | États en mots colorés | En tant que personne du personnel, je veux chaque état (succès, attente, refus, action attendue, neutre) écrit en mot coloré, sans pastille ronde. (US2) | High | Open | [build] | no |
| FR-009 | Formats | En tant que personne du personnel, je veux les montants en XOF en `1 184 500 FCFA` (suffixe d'ADR-275, espace insécable, `−` pour un négatif ; UV inchangées) et les dates en `4 déc., 10:12` (listes) ou `4 décembre 2026` (textes), dans le fuseau de l'événement. (US2) | High | Open | [build] | no |
| FR-010 | Or réservé | En tant que personne du personnel, je veux que l'or ne marque que l'action attendue de moi. (US2) | Medium | Open | [build] | no |
| FR-011 | Talon à deux signatures | En tant que personne habilitée, je veux voir sur le détail d'une demande à deux l'auteur, la date et la seconde signature (attendue ou faite, avec la décision). (US3) | High | Open | [build] | no |
| FR-012 | Piste des six étapes | En tant que personne du personnel, je veux voir sur le détail d'un événement la piste des six étapes, l'étape en cours mise en avant ; un état inconnu n'en met aucune en avant. (US4) | Medium | Open | [build] | no |
| FR-013 | Icônes | En tant que personne du personnel, je veux les icônes Lucide des maquettes (trait 2 px), servies par le back-office sans dépendance ajoutée. (US1, US2) | Medium | Open | [build] | no |
| FR-014 | Thème de connexion | En tant que personne du personnel, je veux les pages de connexion et d'activation d'un compte invité du serveur d'identité dans l'apparence de COM-01 et COM-02, en français et en anglais. (US5) | Medium | Open | [build] | no |
| FR-015 | Parcours de connexion inchangé | En tant que plateforme, je veux que le thème ne change que l'apparence : mêmes étapes, même code à usage unique, mêmes réglages de sécurité du royaume. (US5) | High | Open | [ratchet] | no |
| FR-016 | Carte des écrans | En tant que porteur, je veux une carte des 62 écrans : classement (servi, partiel, manquant), écran actuel, opérations utilisées, opérations ou données manquantes. (US6) | High | Open | [build] | no |
| FR-017 | Barre alignée sur la carte | En tant que porteur, je veux que l'état actif ou grisé de chaque entrée de la barre latérale découle de la carte des écrans, sans seconde liste à tenir. (US1, US6) | Medium | Open | [build] | no |
| FR-018 | Deux langues | En tant que personne du personnel, je veux tous les textes ajoutés (coque, entrées, talon, piste, thème) en français et en anglais. (US1-US5) | Medium | Open | [build] | no |
| FR-019 | Comportement inchangé | En tant que plateforme, je veux que les écritures, gardes, reconnexions et refus des missions 14 et 14b se comportent exactement comme avant. (US2, US3) | High | Open | [ratchet] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Ressemblance | 100 % des écrans servis ont une capture 1440 × 900 placée à côté du PNG de référence dans un dossier de relecture ; 0 écran servi sans capture. | Qualité | High | Open |
| NFR-002 | CSP inchangée | 0 origine ajoutée à la politique de sécurité des contenus du back-office ; le test existant de la CSP reste vert sans modification de ses attentes. | Sécurité | High | Open |
| NFR-003 | Thème sans origine externe | 0 ressource chargée par les pages de connexion depuis une autre origine que le serveur d'identité ; vérifié par un test. | Sécurité | High | Open |
| NFR-004 | Accessibilité | Contraste d'au moins 4,5:1 pour le texte courant (3:1 pour le texte de 18 px et plus, y compris les entrées grisées lisibles), focus visible sur 100 % des éléments interactifs de la coque. | Accessibilité | Medium | Open |
| NFR-005 | Non-régression | 100 % des tests unitaires et Playwright existants du back-office restent verts ; les seules attentes modifiées portent sur l'apparence (classes, textes de format), chacune justifiée. | Qualité | High | Open |
| NFR-006 | Couverture des textes | 100 % des clés de texte ajoutées existent en français et en anglais ; le test existant échoue si une clé manque. | Qualité | Medium | Open |
| NFR-007 | Carte complète | 62 lignes dans la carte, une par identifiant de `screens.json`, 0 sans classement. | Qualité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat inchangé | Aucune route d'API ni opération absente de `openapi.yaml` ; aucune modification du contrat (consigne du 05/11/2026). | Contrat | High | Open |
| C-002 | Aucune dépendance ajoutée | Aucun paquet ajouté au back-office ; icônes recopiées en SVG avec la mention de licence ISC, polices auto-hébergées avec leur licence OFL. | Pile | High | Open |
| C-003 | URL actuelles | Les routes actuelles du back-office sont gardées ; les URL des maquettes sont des propositions, non appliquées. | Périmètre | High | Open |
| C-004 | Sécurité non touchée | Ni le relais vers l'API, ni les sessions, ni la CSP, ni les gardes d'accès ne sont modifiés ; tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé (règle du 13/10/2026). | Sécurité | High | Open |
| C-005 | Griser n'est pas protéger | L'état de la barre latérale ne sert jamais de contrôle d'accès ; le serveur reste seul juge. | Sécurité | High | Open |
| C-006 | Ordinateur seulement | Cible 1440 × 900 ; tablette et téléphone hors périmètre, le responsive n'est pas figé. | Périmètre | Medium | Open |
| C-007 | Thème Keycloak limité | Le thème ne modifie que les gabarits et feuilles de style de connexion ; aucun flux, action requise, politique de mot de passe ou réglage OTP du royaume n'est changé ; les gabarits sont signalés au porteur pour relecture humaine. | Sécurité | High | Open |
| C-008 | Maquettes non normatives | Toute contradiction entre maquettes et sources normatives est signalée au porteur, jamais tranchée en silence. | Gouvernance | High | Open |

### Key Entities

- **Écran des maquettes** : identifiant (`ORG-03`…), profil, titre, URL proposée, opérations nécessaires.
- **Entrée de la carte des écrans** : écran des maquettes, classement (servi, partiel, manquant), route actuelle du
  back-office si elle existe, opérations utilisées, manques.
- **Espace** : profil et périmètre dans lesquels la personne travaille, déduits de son profil renvoyé par l'API.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : un relecteur reconnaît en moins de 10 s l'écran des maquettes correspondant à chaque écran servi, sur
  100 % des captures du dossier de relecture. — [build] · no-op passable: no
- **SC-002** : 100 % des entrées de la barre latérale d'un profil mènent à un écran servi ou sont grisées ; 0 lien mort.
  — [build] · no-op passable: no
- **SC-003** : 0 test existant du back-office ne passe au rouge du fait de la mission. — [ratchet] · no-op passable: yes
  (contrôle positif : les tests ajoutés pour FR-002, FR-009 et FR-011 échouent sur la version d'avant la mission)
- **SC-004** : la carte des écrans permet au porteur de choisir la mission suivante sans rouvrir les maquettes : chaque
  écran non servi nomme ce qui lui manque. — [build] · no-op passable: no
- **SC-005** : une démonstration complète (connexion, coque, une liste, un détail d'événement, une demande à deux) se
  déroule sans écran dans l'ancienne apparence. — [build] · no-op passable: no

## Assumptions

- Le profil (PLT, OPE, ORG, SUP, MCH) et le ou les espaces se déduisent des rôles et du périmètre que l'API renvoie déjà
  pour la personne connectée ; aucune donnée nouvelle n'est demandée à l'API.
- Le sélecteur d'événement ne fait que naviguer vers les écrans d'événement existants ; l'étape affichée vient de l'état
  que l'API renvoie déjà.
- Les six étapes de la piste sont celles du cycle de l'événement de la SPEC ; leur correspondance avec les états du
  contrat est fixée au plan, et tout écart est signalé au porteur.
- La vérification visuelle est une relecture humaine des captures à côté des PNG ; pas de comparaison au pixel, les
  données de démo différant des données des maquettes.
- COM-03 « Choisir un espace » est rendu par le sélecteur d'espace de la barre latérale, sans page dédiée.
- COM-04 à COM-07 : seuls les écrans déjà servis (approbations, détail d'une demande) sont refaits ; journal d'audit et
  mon compte restent grisés s'ils ne sont pas servis.
- Les pastilles de nombre (anomalies, approbations) ne s'affichent que si une opération existante du contrat les fournit.

## Dependencies

- Mission 14b (`back-office-ecritures-01M90MS5`, PR #41, non fusionnée) : la branche part de son état.
- Serveur d'identité de démo (`tools/keycloak/`, Keycloak 26.8.2) pour le thème.
- Maquettes PC v2 (`docs/maquettes-backoffice-v2/`).
