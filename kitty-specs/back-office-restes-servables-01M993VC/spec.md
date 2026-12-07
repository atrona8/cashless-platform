# Mission Specification: Back-office, restes servables sur l'existant (14g)

**Mission**: `back-office-restes-servables-01M993VC` · **Branche** : `feat/back-office-restes` · **Créée** : 07/12/2026
**Origine** : autonomie accordée par le porteur le 07/12/2026 (« continue par toi-même pour tout ce que tu peux faire sans
mon input pour la complétude du back-office »). Besoin consigné avant le specify dans `PROMPTS-A-ENVOYER.md`
(« Mission 14g ») et `PRD.md` (commit `3b70cddbd`).

## Intent Summary

Découverte réduite à la demande du porteur (aucune question pendant ce lot) ; les hypothèses sont écrites plus bas et les
points qui exigeraient une décision sont exclus du périmètre, pas tranchés.

- **Acteurs** : organisateur (`ORGANIZER_ADMIN`), prestataire (`OPERATOR_ADMIN`), superviseur (`SUPERVISOR`) et
  personnes qui décident d'une demande à deux, chacun avec les droits qu'il a déjà.
- **Déclencheur** : la carte des écrans du back-office classe encore « partiels » des écrans dont les manques peuvent être
  comblés avec les lectures déjà au contrat et déjà permises au rôle.
- **Résultat attendu** : ces écrans passent « servi » (ou leur manque restant est nommé), sans ajout au contrat, sans
  droit nouveau, sans écriture nouvelle.
- **Règle qui tient toujours** : un écran n'appelle que des opérations que le rôle a déjà le droit d'appeler ; une
  information que le rôle ne peut pas lire n'est ni affichée ni devinée.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ventes filtrées et exportées (Priority: P1)

Un organisateur ouvre les ventes de son événement, restreint la liste à un point de vente (et, s'il en a le droit, à un
vendeur), puis exporte la liste affichée en CSV pour son comptable.

**Why this priority** : c'est la demande la plus fréquente des organisateurs après un événement (MCH-02 partiel).

**Independent Test** : avec un événement de démonstration, choisir un point de vente réduit la liste aux seules ventes de
ce point de vente ; l'export produit un fichier dont les lignes correspondent exactement à la liste affichée.

**Acceptance Scenarios**:

1. **Given** un événement avec des ventes sur deux points de vente, **When** l'organisateur choisit le premier,
   **Then** seules les ventes de ce point de vente sont listées (filtre appliqué par l'API, pas par l'écran).
2. **Given** une liste filtrée, **When** il exporte, **Then** le fichier contient les mêmes ventes, colonnes et montants
   que l'écran, et aucune donnée de festivalier ni de paiement.
3. **Given** un rôle qui ne peut pas lister les vendeurs, **When** il ouvre les ventes, **Then** le filtre par vendeur
   n'apparaît pas.

### User Story 2 - Vue d'ensemble de l'événement complète (Priority: P1)

L'organisateur ouvre la vue d'ensemble de son événement et voit l'allure des ventes dans le temps et une carte
« À traiter » qui rassemble ce qui attend une action.

**Why this priority** : ORG-03 est l'écran d'accueil de l'organisateur ; il est « plus simple que la maquette ».

**Independent Test** : sur un événement avec des ventes et des anomalies ouvertes, le graphique montre les ventes par
heure et la carte « À traiter » compte les anomalies ouvertes et les conditions de passage non remplies.

**Acceptance Scenarios**:

1. **Given** des ventes réparties sur plusieurs heures, **When** la vue s'ouvre, **Then** un graphique montre le montant
   vendu par heure, dans le fuseau de l'événement, avec une alternative textuelle.
2. **Given** plus de ventes que le plafond de lecture, **When** la vue s'ouvre, **Then** le graphique indique qu'il ne
   couvre que les ventes les plus récentes lues, sans laisser croire à un total.
3. **Given** des anomalies ouvertes et une condition de passage non remplie, **When** la vue s'ouvre, **Then** la carte
   « À traiter » les liste avec un lien vers l'écran qui permet d'agir.

### User Story 3 - Chiffres clés des anomalies et des événements (Priority: P2)

L'organisateur voit en tête de la liste des anomalies combien sont ouvertes et résolues ; en tête de ses événements, il
voit combien en a chaque statut et, pour chaque événement affiché, l'étape suivante et ce qui la bloque.

**Independent Test** : les chiffres affichés égalent ceux obtenus en filtrant la liste par statut.

**Acceptance Scenarios**:

1. **Given** 3 anomalies ouvertes et 2 résolues, **When** la liste s'ouvre, **Then** l'en-tête affiche 3 et 2.
2. **Given** plus d'éléments que le plafond de comptage, **When** la liste s'ouvre, **Then** le chiffre s'affiche comme
   un minimum (« 500 ou plus »), jamais comme un nombre exact faux.
3. **Given** un événement dont une condition de passage manque, **When** la liste des événements s'ouvre, **Then** la
   ligne montre l'étape suivante et la condition qui manque.

### User Story 4 - Détail d'une vente et d'une demande à deux (Priority: P2)

Une personne qui consulte une vente voit le nom du vendeur avant son identifiant quand son rôle peut le lire ; une
personne qui doit décider d'une demande à deux voit, avant de décider, les conditions de la demande et ce qui se
passera si elle approuve.

**Independent Test** : sur une demande de démonstration, le bloc « ce qui se passera » décrit l'effet de l'action ; les
conditions viennent de la demande elle-même.

**Acceptance Scenarios**:

1. **Given** une vente et un rôle qui peut lire le vendeur, **When** le détail s'ouvre, **Then** le vendeur s'affiche
   « Nom · identifiant abrégé » ; sinon l'identifiant seul.
2. **Given** une demande à deux en attente, **When** le détail s'ouvre, **Then** les blocs « conditions au moment de la
   demande » et « ce qui se passera » s'affichent avant les boutons de décision.
3. **Given** une action pour laquelle aucun texte d'effet n'est connu, **When** le détail s'ouvre, **Then** un texte
   générique s'affiche, sans inventer d'effet.

### Edge Cases

- Événement sans aucune vente : graphique remplacé par un état vide explicite.
- Lecture refusée (403) ou en échec pour une carte : la carte affiche son erreur, les autres s'affichent.
- Export d'une liste vide : bouton désactivé.
- Fuseau de l'événement inconnu : heures en UTC, signalé.
- Langue autre que fr/en (cinq langues de la #45) : repli sur le français pour les textes non traduits.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Filtre des ventes par point de vente | En tant qu'organisateur, prestataire ou superviseur, je restreins les ventes d'un événement à un point de vente choisi dans la liste de ceux de l'événement ; le filtre est transmis à l'API. (US1) | High | Open | [build] | no |
| FR-002 | Filtre des ventes par vendeur | En tant que rôle qui peut lister les vendeurs, je restreins les ventes à un vendeur ; le filtre est absent pour les autres rôles. (US1) | Medium | Open | [build] | no |
| FR-003 | Export CSV des ventes | J'exporte en CSV les ventes chargées à l'écran, avec les colonnes affichées, sans donnée de festivalier ni de paiement ; l'export est plafonné et le dit. (US1) | High | Open | [build] | no |
| FR-004 | Graphique des ventes par heure | La vue d'ensemble de l'événement montre le montant vendu par heure (fuseau de l'événement) à partir des ventes lues, avec mention du plafond et alternative textuelle. (US2) | High | Open | [build] | no |
| FR-005 | Carte « À traiter » | La vue d'ensemble rassemble les anomalies ouvertes et les conditions de passage non remplies, chacune avec un lien vers l'écran d'action. (US2) | High | Open | [build] | no |
| FR-006 | Chiffres clés des anomalies | La liste des anomalies affiche en tête le nombre d'anomalies ouvertes et résolues de l'événement, comptés par l'API, minimum affiché au-delà du plafond. (US3) | Medium | Open | [build] | no |
| FR-007 | Chiffres clés des événements | La liste des événements affiche en tête le nombre d'événements par statut, comptés par l'API. (US3) | Medium | Open | [build] | no |
| FR-008 | Rappel de l'étape suivante | Chaque événement affiché dans la liste montre l'étape suivante et les conditions qui manquent, pour les rôles qui peuvent les lire. (US3) | Medium | Open | [build] | no |
| FR-009 | Nom du vendeur dans le détail d'une vente | Le détail d'une vente affiche le vendeur « Nom · identifiant abrégé » si le rôle peut lire le vendeur, sinon l'identifiant seul. (US4) | Low | Open | [build] | no |
| FR-010 | Contexte d'une demande à deux | Le détail d'une demande montre, avant les boutons de décision, les conditions au moment de la demande (charge de la demande, en clair) et ce qui se passera selon l'action, texte générique si l'action n'a pas de texte connu. (US4) | High | Open | [build] | no |
| FR-011 | Carte des écrans à jour | Les écrans complétés passent « servi » dans la carte (ou gardent leur manque restant, nommé) ; la carte publiée est régénérée. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Plafond des lectures | Chaque graphique, comptage ou export lit au plus 500 éléments (10 pages de 50) ; au-delà, l'écran l'indique ; 0 lecture sans plafond. | Performance | High | Open |
| NFR-002 | Temps d'affichage | Vue d'ensemble et listes complétées : contenu principal affiché en moins de 2 s au p95 sur les données de démonstration en local. | Performance | Medium | Open |
| NFR-003 | Export sans donnée personnelle | 0 colonne de festivalier (identité, téléphone, portefeuille, bracelet) ni de paiement dans l'export, vérifié par test. | Security | High | Open |
| NFR-004 | Langues | 100 % des textes nouveaux en français et en anglais (test des clés) ; repli français pour es, it, pt. | Usability | Medium | Open |
| NFR-005 | Accessibilité du graphique | Le graphique a une alternative textuelle (tableau ou résumé) lisible par un lecteur d'écran ; contraste conforme aux composants existants. | Usability | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Contrat inchangé | Aucun ajout ni changement à `openapi.yaml` ; aucune décision de base de stabilité. | Technical | High | Open |
| C-002 | Droits inchangés | Aucun `x-roles` modifié ; un écran n'appelle que des opérations déjà permises au rôle ; tout besoin d'élargissement est consigné et soumis au porteur, pas codé. | Security | High | Open |
| C-003 | Aucune écriture nouvelle | Le lot n'ajoute aucune écriture ; le relais ne gagne, au plus, que des lectures déjà permises au rôle, chacune sous test de borne. | Security | High | Open |
| C-004 | Composants existants | Composants et visuels de la 14c à la 14f (maquettes v2.1 de la #45) ; aucun attribut `style`, aucune origine externe ; graphique sans bibliothèque nouvelle sauf décision du plan. | Technical | High | Open |
| C-005 | Hors périmètre | Écrans du commerçant sans accès à ses événements (MCH-01, MCH-06 à MCH-08), superviseur (SUP-01 à SUP-08), audit (COM-06), Mon compte (COM-07), plateforme (PLT-01, PLT-07 à PLT-09). | Business | High | Open |

### Key Entities

- **Vente** (résumé et détail, avec lignes) : lue par l'événement, filtrable par point de vente, vendeur, période, statut.
- **Anomalie** : statut ouvert ou résolu, rattachée à l'événement.
- **Événement** : statut, conditions de passage à l'étape suivante.
- **Demande à deux** : action, cible, charge, statut, échéance.

## Assumptions

- Le plafond de 500 éléments suffit aux données de démonstration et aux événements de la V1 pour une vue indicative ; les
  totaux exacts restent ceux des relevés existants.
- Les textes « ce qui se passera » sont écrits par action à partir des descriptions du contrat (`ApprovalAction`).
- Le filtre par vendeur n'est offert qu'aux rôles qui peuvent lister les vendeurs (aujourd'hui le prestataire) ;
  l'organisateur n'a que le point de vente, sans décision nouvelle.
- La PR #46 (qui contient la #45) sera fusionnée avant ou avec ce lot ; la branche en part.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les écrans MCH-02, MCH-03, ORG-01, ORG-03, ORG-15 et COM-05 n'ont plus, dans la carte des écrans, que des
  manques qui exigent une décision du porteur (0 manque servable restant). — [build] · no-op passable: no
- **SC-002**: Un organisateur de démonstration obtient le CSV des ventes d'un point de vente en 3 gestes au plus
  (choisir l'événement, le point de vente, exporter). — [build] · no-op passable: no
- **SC-003**: 100 % des chiffres clés affichés égalent le nombre d'éléments obtenus en filtrant la liste correspondante
  (ou s'affichent comme minimum au-delà du plafond). — [build] · no-op passable: no
- **SC-004**: 0 opération ajoutée au contrat et 0 droit élargi (base de stabilité et `x-roles` inchangés). — [ratchet] ·
  no-op passable: yes
