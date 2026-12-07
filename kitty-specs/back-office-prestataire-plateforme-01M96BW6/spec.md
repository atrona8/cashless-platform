# Mission Specification: Back-office, écrans du prestataire et de la plateforme

**Mission**: `back-office-prestataire-plateforme-01M96BW6` (mission 14d)
**Created**: 2026-12-06
**Status**: Draft
**Input**: Back-office, écrans du prestataire et de la plateforme : PLT-01 à PLT-06, OPE-02 à OPE-05, OPE-08, sur les
opérations existantes du contrat ; demandes à deux personnes pour les versions de contrat, les profils de législation
et les clés des bracelets ; relais du back-office étendu à ces seules opérations. Besoin : `PROMPTS-A-ENVOYER.md`,
section « Mission 14d ».

**Branche** : planification, base et cible `feat/back-office-prestataire` (au-dessus de la 14c, PR #42) ; mission liée
à une PR.

**Sources** : `packages/contracts/openapi.yaml` (fait foi pour les opérations, rôles `x-roles`, corps et réponses),
maquettes PC v2 (`docs/maquettes-backoffice-v2/`, référence non normative), carte des écrans
(`docs/maquettes-backoffice-v2/carte-ecrans.md`). Contradiction entre maquettes et contrat : signalée au porteur,
jamais tranchée en silence (`SPECIFICATION.md` §0.3).

**Décisions de l'entretien (06/12/2026)** :
- DM-01M96BX8AH8ZA10XAPEC3FJDES : PLT-01 inclus, **réduit à la position de trésorerie** de la plateforme.
- DM-01M96BXFN1F1WH75Y6MF81KP61 : profil de législation, le champ libre `rules` est **repris de la version en vigueur
  et affiché en lecture**, non modifiable ; seuls les champs typés se saisissent.
- DM-01M96C7SVVQ4JAJ0MS81D74HAB (plan, 06/12/2026) : les trois **créations directes** du contrat sont incluses : premier
  contrat plateforme–prestataire, premier contrat prestataire–organisateur, profil de législation d'un nouveau pays
  (champs typés seulement, règles libres vides).

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Prestataire | Partie qui exploite le service cashless pour des organisateurs (`operator`) | « opérateur » dans les textes affichés |
| Organisateur | Partie qui organise des événements chez un prestataire (`organizer`) | « client » |
| Contrat plateforme–prestataire | Contrat versionné entre la plateforme et un prestataire | « abonnement » |
| Contrat prestataire–organisateur | Contrat versionné entre un prestataire et un organisateur | |
| Version de contrat | Version datée (`valid_from`) d'un contrat ; une nouvelle version ne modifie pas les précédentes | « modification du contrat » |
| Profil de législation | Règles d'un pays qui bornent la configuration, versionnées | « loi » |
| Clé des bracelets | Clé d'un prestataire servant aux bracelets, désignée par son index ; seules ses métadonnées sont visibles | « secret » |
| Demande à deux personnes | Écriture qui crée une demande (réponse `202`) décidée par une seconde personne | « validation » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gérer les prestataires (Priority: P1)

L'administrateur de la plateforme ouvre « Prestataires », voit la liste, en crée un (raison sociale, pays, identifiant
fiscal facultatif), ouvre sa fiche et y voit ses contrats plateforme–prestataire et leurs versions.

**Why this priority** : c'est le point d'entrée du réseau ; sans prestataire, rien d'autre n'existe.

**Independent Test** : avec un compte plateforme, créer un prestataire et le retrouver dans la liste et sa fiche.

**Acceptance Scenarios** :

1. **Given** un administrateur de la plateforme, **When** il ouvre « Prestataires », **Then** il voit la liste des
   prestataires (raison sociale, pays, date de création), et le bouton « Nouveau prestataire ».
2. **Given** le formulaire de création rempli, **When** il valide, **Then** le prestataire est créé par l'API et
   apparaît dans la liste ; un refus de l'API s'affiche sous le champ concerné.
3. **Given** un administrateur du prestataire, **When** il ouvre la fiche de **son** prestataire, **Then** il la voit
   en lecture ; il n'a ni la liste des prestataires ni la création.

---

### User Story 2 - Faire évoluer un contrat par une demande à deux (Priority: P1)

L'administrateur de la plateforme (contrat plateforme–prestataire) ou du prestataire (contrat prestataire–organisateur)
prépare une nouvelle version datée d'un contrat. L'écran crée une **demande à deux personnes** et l'affiche en attente.

**Why this priority** : les contrats fixent qui paie quoi ; une version ne doit jamais passer sans seconde personne.

**Independent Test** : préparer une version, constater la réponse « en attente d'une seconde personne », retrouver la
demande dans les approbations (écran de la 14b).

**Acceptance Scenarios** :

1. **Given** la fiche d'un contrat, **When** la personne ouvre « Nouvelle version », **Then** le formulaire est
   prérempli avec les valeurs de la version en vigueur, et la date d'effet est obligatoire.
2. **Given** le formulaire validé, **When** l'API répond `202`, **Then** l'écran affiche « Demande créée, en attente
   d'une seconde personne » avec un lien vers la demande ; la liste des versions ne change pas tant que la demande
   n'est pas exécutée.
3. **Given** une demande refusée ou expirée, **Then** aucune version n'apparaît.

---

### User Story 3 - Gérer les organisateurs du prestataire (Priority: P1)

L'administrateur du prestataire ouvre « Organisateurs », voit la liste, en crée un, ouvre sa fiche et ses contrats.

**Independent Test** : avec `presta.demo`, créer un organisateur et le retrouver dans la liste et sa fiche.

**Acceptance Scenarios** :

1. **Given** un administrateur du prestataire, **When** il ouvre « Organisateurs », **Then** il voit les organisateurs
   de son prestataire seulement, et peut en créer un (raison sociale, pays et identifiant fiscal facultatifs).
2. **Given** la fiche d'un organisateur, **Then** ses contrats prestataire–organisateur et leurs versions s'affichent,
   avec l'action « Nouvelle version » (US2).
3. **Given** un administrateur de la plateforme, **Then** il voit les organisateurs d'un prestataire en lecture
   depuis la fiche du prestataire, sans création.

---

### User Story 4 - Tenir les profils de législation (Priority: P2)

L'administrateur de la plateforme consulte les profils de législation par pays et leurs versions, et prépare une
nouvelle version (demande à deux) des champs typés ; les règles libres sont reprises de la version en vigueur.

**Independent Test** : ouvrir un profil, préparer une version avec un nouveau plafond, constater la demande en attente.

**Acceptance Scenarios** :

1. **Given** la liste des profils, **Then** chaque profil montre son pays, sa version en vigueur et sa date d'effet.
2. **Given** « Nouvelle version », **Then** les champs typés (destination des soldes non réclamés, plafonds,
   seuil d'identification, limites mensuelles) sont préremplis et modifiables, et les règles libres sont affichées en
   lecture avec la mention « reprises de la version en vigueur ».
3. **Given** un administrateur du prestataire ou de l'organisateur, **Then** il voit les profils en lecture, sans
   action.

---

### User Story 5 - Suivre et demander les clés des bracelets (Priority: P2)

L'administrateur du prestataire voit les clés des bracelets de son prestataire (index, état, portée, événement dédié,
date), leurs travaux en cours, et demande une nouvelle clé, une rotation ou un retrait, chacun par une demande à deux.

**Independent Test** : avec `presta.demo`, ouvrir les clés, demander une rotation, voir la demande en attente puis le
travail dans la liste des travaux.

**Acceptance Scenarios** :

1. **Given** la page des clés, **Then** chaque clé montre son index, son état, sa portée et la fin de sa référence
   technique telle que l'API la rend ; **aucune valeur secrète** n'est affichée ni demandée.
2. **Given** « Retirer la clé », **Then** un avertissement explique, avant toute confirmation, que le retrait est
   définitif et ses effets sur les bracelets ; la confirmation crée une demande à deux.
3. **Given** des travaux en cours, **Then** chacun montre son type, son état, ce qu'il attend, sa progression et sa
   dernière erreur, sans recalcul local.

---

### User Story 6 - Voir la position de trésorerie (Priority: P3)

L'administrateur de la plateforme ouvre la vue d'ensemble et voit la position de trésorerie de la plateforme (total,
détail par événement).

**Acceptance Scenarios** :

1. **Given** la vue d'ensemble, **Then** le total et le détail par événement s'affichent tels que l'API les rend, en
   chiffres clés et tableau ; aucun autre chiffre n'est inventé.

---

### Edge Cases

- Prestataire ou organisateur sans contrat : la fiche le dit, sans erreur.
- Version de contrat dont la date d'effet est passée ou incohérente : le refus de l'API s'affiche sous la date.
- Demande à deux déjà en attente pour le même objet : le refus de l'API (conflit) s'affiche, sans doublon local.
- Clé déjà retirée : aucune action de rotation ni de retrait proposée ; l'API reste seule juge.
- Personne sans le rôle requis qui tape l'URL d'un écran : page « accès refusé » ou refus de l'API, comme aujourd'hui.
- Liste longue : pagination du contrat respectée, aucun chargement de tout d'un coup.
- Réauthentification de plus de 5 minutes : la réauthentification récente de la 14b se déclenche avant l'écriture, et
  l'écriture reprend avec les mêmes données.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Liste des prestataires | En tant qu'administrateur de la plateforme, je veux la liste paginée des prestataires. (US1) | High | Open | [build] | no |
| FR-002 | Créer un prestataire | En tant qu'administrateur de la plateforme, je veux créer un prestataire (raison sociale, pays, identifiant fiscal facultatif), refus de l'API sous le champ. (US1) | High | Open | [build] | no |
| FR-003 | Fiche d'un prestataire | En tant qu'administrateur de la plateforme ou du prestataire concerné, je veux la fiche d'un prestataire avec ses contrats plateforme–prestataire et leurs versions. (US1) | High | Open | [build] | no |
| FR-004 | Version de contrat plateforme–prestataire | En tant qu'administrateur de la plateforme, je veux préparer une nouvelle version datée, préremplie depuis la version en vigueur, qui crée une demande à deux affichée en attente. (US2) | High | Open | [build] | no |
| FR-005 | Liste et création des organisateurs | En tant qu'administrateur du prestataire, je veux la liste des organisateurs de mon prestataire et en créer un. (US3) | High | Open | [build] | no |
| FR-006 | Fiche d'un organisateur | En tant qu'administrateur de la plateforme, du prestataire ou de l'organisateur concerné, je veux la fiche d'un organisateur et ses contrats prestataire–organisateur. (US3) | High | Open | [build] | no |
| FR-007 | Version de contrat prestataire–organisateur | En tant qu'administrateur du prestataire, je veux préparer une nouvelle version datée, préremplie, qui crée une demande à deux affichée en attente. (US2, US3) | High | Open | [build] | no |
| FR-008 | Profils de législation | En tant que personne habilitée, je veux la liste des profils de législation et le détail d'une version. (US4) | Medium | Open | [build] | no |
| FR-009 | Version d'un profil de législation | En tant qu'administrateur de la plateforme, je veux préparer une nouvelle version des champs typés, les règles libres reprises de la version en vigueur et affichées en lecture, par une demande à deux. (US4) | Medium | Open | [build] | no |
| FR-010 | Clés des bracelets | En tant qu'administrateur du prestataire, je veux la liste et le détail des clés de mon prestataire (métadonnées seulement) et leurs travaux. (US5) | High | Open | [build] | no |
| FR-011 | Demandes sur les clés | En tant qu'administrateur du prestataire, je veux demander une nouvelle clé, une rotation ou un retrait, chacun par une demande à deux, avec un avertissement avant le retrait définitif. (US5) | High | Open | [build] | no |
| FR-012 | Position de trésorerie | En tant qu'administrateur de la plateforme, je veux la position de trésorerie (total, détail par événement) dans la vue d'ensemble. (US6) | Low | Open | [build] | no |
| FR-013 | Relais étendu et borné | En tant que plateforme, je veux que le relais du back-office accepte les opérations de cette mission, et aucune autre en plus. (US1-US6) | High | Open | [build] | no |
| FR-014 | Barre et carte à jour | En tant que personne connectée, je veux que les entrées de ces écrans soient actives dans la barre de mon profil quand mes rôles le permettent, la carte des écrans reclassée en conséquence. (US1-US6) | Medium | Open | [build] | no |
| FR-015 | Demande à deux lisible | En tant que personne qui prépare une écriture à deux, je veux toujours voir « en attente d'une seconde personne » et un lien vers la demande, jamais un succès définitif, tant que la demande n'est pas exécutée. (US2, US4, US5) | High | Open | [build] | no |
| FR-017 | Premier contrat d'une partie | En tant qu'administrateur de la plateforme (prestataire) ou du prestataire (organisateur), je veux, sur la fiche d'une partie sans contrat, créer son premier contrat (création directe du contrat de l'API) ; les versions suivantes passent par FR-004 ou FR-007. (US1, US3) | High | Open | [build] | no |
| FR-018 | Profil d'un nouveau pays | En tant qu'administrateur de la plateforme, je veux créer le profil de législation d'un pays qui n'en a pas, avec les seuls champs typés ; les règles libres sont vides et ne se saisissent pas (C-005). (US4) | Medium | Open | [build] | no |
| FR-016 | Deux langues | En tant que personne du personnel, je veux tous les textes ajoutés en français et en anglais. (US1-US6) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Relais borné | Le nombre d'opérations du relais augmente exactement du nombre d'opérations de la mission (22 : les 23 de la mission moins `listOrganizers`, déjà relayée) ; un test échoue si une opération hors liste est ajoutée. | Sécurité | High | Open |
| NFR-002 | Aucun secret | 0 valeur secrète de clé affichée, demandée, journalisée ou placée dans une URL ; vérifié par un test sur les écrans des clés. | Sécurité | High | Open |
| NFR-003 | Réauthentification récente | 100 % des écritures de la mission passent par la réauthentification récente de la 14b ; un test par famille (prestataire, contrat, profil, organisateur, clé). | Sécurité | High | Open |
| NFR-004 | Serveur seul juge | 100 % des actions masquées à l'écran sont aussi refusées par l'API pour un rôle sans droit ; vérifié sur au moins une écriture par famille. | Sécurité | High | Open |
| NFR-005 | Textes | 100 % des clés ajoutées en français et en anglais ; le test existant des clés reste vert. | Qualité | Medium | Open |
| NFR-006 | Non-régression | 100 % des tests existants du back-office et de l'API restent verts. | Qualité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat inchangé | Aucune modification de `openapi.yaml` ; seules les opérations existantes sont utilisées (consigne du 05/11/2026). | Contrat | High | Open |
| C-002 | Aucune dépendance | Aucun paquet ajouté. | Pile | High | Open |
| C-003 | Apparence de la 14c | Coque, composants et jetons de la 14c ; aucune couleur ni style en ligne nouveaux. | Périmètre | High | Open |
| C-004 | Écritures de la 14b | Écritures par le mécanisme d'écriture unique et la réauthentification récente de la 14b ; aucun appel direct. | Sécurité | High | Open |
| C-005 | Règles libres en lecture | Le champ `rules` d'un profil de législation n'est jamais saisi dans le back-office (DM-01M96BXFN1F1WH75Y6MF81KP61) ; à la création d'un pays, il est envoyé vide. | Sécurité | High | Open |
| C-006 | Écart de sécurité | Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé (règle du 13/10/2026). | Sécurité | High | Open |
| C-007 | Hors périmètre | Redevance, jours ouvrés, identité et SMS, indicateurs du prestataire, préférences, grand livre de l'app, journal d'audit, écrans organisateur et clôture : non traités. | Périmètre | High | Open |

### Key Entities

- **Prestataire** : raison sociale, pays, identifiant fiscal, date de création.
- **Organisateur** : raison sociale, pays, identifiant fiscal, prestataire.
- **Contrat et version de contrat** : contrat d'une partie ; versions datées avec mode de redevance, porteurs des
  pertes et écarts, part des soldes non réclamés, base des frais du prestataire, porteur des rétrofacturations.
- **Profil de législation** : pays, versions datées, plafonds et seuils typés, règles libres.
- **Clé des bracelets et travail** : index, état, portée, événement dédié, fin de référence technique ; travaux
  (type, état, attente, progression, dernière erreur, demande associée).
- **Position de trésorerie** : devise, total, détail par événement.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** : un administrateur de la plateforme crée un prestataire et prépare une version de son contrat en moins de
  3 minutes, sans quitter le back-office. — [build] · no-op passable: no
- **SC-002** : 100 % des écritures soumises à deux personnes au contrat apparaissent « en attente » et dans les
  approbations, 0 affichée comme faite avant exécution. — [build] · no-op passable: no
- **SC-003** : 0 opération relayée en plus de celles de la mission (contrôle par test). — [build] · no-op passable: no
- **SC-004** : les 11 écrans de la mission passent de « manquant » à « servi » ou « partiel » dans la carte des écrans.
  — [build] · no-op passable: no

## Assumptions

- Une partie nouvelle n'a pas de contrat : sa fiche propose « Créer le contrat » (FR-017) ; une partie qui en a un ne
  propose que « Nouvelle version ».
- Les demandes à deux créées ici se décident dans l'écran des approbations de la 14b, sans écran nouveau.
- Les comptes de démonstration `plateforme.demo` (PLATFORM_ADMIN) et `presta.demo` (OPERATOR_ADMIN) servent aux essais.
- La pagination, les codes d'erreur et les corps suivent le contrat ; aucune donnée n'est recalculée localement.

## Dependencies

- Mission 14c (`back-office-maquettes-v2-01M95XY3`, PR #42) et 14b (PR #41) : coque, composants, relais, écritures.
- API partagée et Keycloak pour les essais de bout en bout.
