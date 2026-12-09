# Mission Specification: Back-office 14i : appels des stands, redevance, jours fermés

**Mission** : `back-office-appels-redevance-01M9ATR7` · **Branche** : `feat/back-office-appels-redevance`, empilée sur
`feat/back-office-ajouts-contrat` (PR #48 non fusionnée, choix du porteur du 08/12/2026) · **Créée** : 08/12/2026
**Origine** : découpage de la 14h au specify du 08/12/2026 (DM `01M99TMFEVV5M666QKJ1Z3FVH2`) ; décisions de la 14h :
appels lancés par le terminal (DM `01M99TMPREBF5MVSA3SEA4K12E`), redevance sans effet comptable
(DM `01M99TN596FJ4B5GBE8BCD8J8N`) ; `PROMPTS-A-ENVOYER.md` « Mission 14i », `PRD.md` (puce « mission 14i ») ;
maquettes SUP-01, SUP-02, PLT-07, PLT-08 (`docs/maquettes-backoffice-v2/screens.json`).

## Intent Summary

Confirmé par le porteur le 08/12/2026.

- **Acteurs** : terminal d'un stand (vendeur), superviseur de l'événement (`SUPERVISOR`), administrateur de la
  plateforme (`PLATFORM_ADMIN`), administrateur du prestataire (`OPERATOR_ADMIN`).
- **Déclencheurs et résultats** :
  - un vendeur a besoin d'aide : son terminal appelle le superviseur, qui prend l'appel en charge (le terminal lit
    « X arrive ») puis le clôt avec un résultat ;
  - un événement est clôturé : sa redevance devient une ligne à valider ; la plateforme valide, bloque ou débloque ;
    le prestataire confirme son virement ou conteste avant de payer ;
  - la plateforme tient les jours fermés de chaque pays (week-ends, fériés fixes, fêtes à date variable).
- **Règles qui tiennent toujours** : le montant d'une ligne de redevance vient des écritures et ne change jamais ;
  aucune écriture d'argent ; un terminal n'appelle que pour son propre stand et n'a qu'un appel ouvert ; chaque
  personne ne voit et n'agit que dans son périmètre (hors périmètre : réponse d'un objet inexistant).
- **Décisions du specify** (DM de cette mission) : cycle complet de la redevance avec contestation
  (`01M9ATSGBJNQMGCC3RFRPGSKP0`) ; une ligne par événement clôturé (`01M9ATSQNE7Y8EP3MJK5080656`) ; le terminal
  appelle, lit l'état et annule (`01M9ATSZ0JS7ZH6ZQWG5AY1QTQ`) ; jours fermés par pays seulement
  (`01M9ATT6D02ER5W17NR5AAP9K8`) ; contestation avant paiement, délai réglable par prestataire
  (`01M9AVDQSHS60GSYYD9B1WC57B`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un vendeur appelle le superviseur (Priority: P1)

Le terminal d'un stand envoie un appel (motif choisi dans une liste, texte court facultatif). Le superviseur de
l'événement le voit en tête de son poste de supervision avec le temps d'attente, le prend en charge (le terminal lit
alors son nom), puis le clôt en choisissant un résultat.

**Why this priority** : le poste de supervision (SUP-01) est le premier écran de terrain ; sans appels, il reste
partiel et l'écran SUP-02 n'existe pas.

**Independent Test** : avec deux terminaux de l'événement A et un superviseur de A, un appel du terminal 1 apparaît
chez le superviseur, la prise en charge est lue par le terminal 1, la clôture le retire des appels ouverts.

**Acceptance Scenarios**:

1. **Given** un terminal enrôlé sur un stand de l'événement A sans appel ouvert, **When** il appelle avec le motif
   « bracelet refusé », **Then** l'appel est enregistré, non pris en charge, et apparaît chez le superviseur de A en
   tête, avec le temps d'attente.
2. **Given** un appel ouvert, **When** le même terminal appelle de nouveau, **Then** la demande est refusée (un seul
   appel ouvert par terminal) et l'appel existant reste inchangé.
3. **Given** un appel non pris en charge, **When** le superviseur de A le prend en charge, **Then** le terminal lit
   l'état « pris en charge » et le nom du superviseur.
4. **Given** un appel pris en charge par un premier superviseur, **When** un second superviseur tente de le prendre,
   **Then** il reçoit un conflit qui nomme le premier et l'heure de prise en charge.
5. **Given** un appel pris en charge, **When** le superviseur le clôt avec un résultat de la liste, **Then** l'appel
   est clos, tracé (qui, quand, résultat) et le terminal lit « clos ».
6. **Given** un appel ouvert ou pris en charge, **When** le terminal l'annule, **Then** il est clos avec le résultat « annulé par le
   stand » ; un appel déjà clos ne peut plus être annulé.
7. **Given** un superviseur de l'événement B, **When** il lit ou prend un appel de A, **Then** la réponse est celle
   d'un objet inexistant.

### User Story 2 - La plateforme valide la redevance d'un événement clôturé (Priority: P1)

À la clôture d'un événement, une ligne de redevance apparaît chez la plateforme (prestataire, événement, devise,
montant calculé depuis les écritures de redevance). La plateforme la valide (« à payer ») ou la bloque avec un motif
visible du prestataire, et peut la débloquer.

**Why this priority** : l'écran PLT-07 est « manquant » ; c'est la seule action de la plateforme sur l'argent dû par
les prestataires.

**Independent Test** : un événement de démonstration clôturé produit une ligne à valider dont le montant égale la
somme de ses écritures de redevance ; la validation et le blocage changent l'état sans aucune écriture comptable.

**Acceptance Scenarios**:

1. **Given** un événement clôturé avec des écritures de redevance, **When** la plateforme ouvre la redevance,
   **Then** elle voit une ligne « à valider » pour cet événement, dans sa devise, au montant de ces écritures.
2. **Given** une ligne à valider, **When** la plateforme la valide (après réauthentification), **Then** elle passe
   « à payer », l'action est auditée et aucune écriture comptable n'est créée.
3. **Given** une ligne, **When** la plateforme la bloque sans motif, **Then** la demande est refusée (motif en
   erreur) ; avec un motif, elle passe « bloquée » et le prestataire voit le motif.
4. **Given** une ligne bloquée, **When** la plateforme la débloque, **Then** elle revient à l'état d'avant le blocage
   et l'action est auditée.
5. **Given** un prestataire, **When** il lit la redevance, **Then** il ne voit que ses propres lignes ; il ne peut ni
   valider, ni bloquer, ni débloquer.

### User Story 3 - Le prestataire paie ou conteste (Priority: P2)

Le prestataire voit ses lignes de redevance. Une fois une ligne « à payer », il fait le virement hors système et le
confirme : la ligne passe « payée ». Avant de payer, il peut contester une ligne avec un motif ; la plateforme
l'examine.

**Why this priority** : ferme le cycle de la maquette ; dépend de US2.

**Independent Test** : un prestataire confirme le paiement d'une ligne à payer ; un autre conteste une ligne, la
plateforme la valide malgré la contestation avec une note.

**Acceptance Scenarios**:

1. **Given** une ligne « à payer », **When** le prestataire confirme son virement (après réauthentification),
   **Then** elle passe « payée », l'action est auditée ; une ligne non validée ou bloquée ne peut pas être confirmée.
2. **Given** une ligne « à valider » ou « à payer » non payée, **When** le prestataire la conteste avec un motif,
   **Then** elle passe « contestée » et la plateforme voit le motif ; sans motif, ou sur une ligne payée ou
   bloquée, la contestation est refusée.
3. **Given** une ligne contestée, **When** la plateforme la valide malgré la contestation sans note, **Then** la
   demande est refusée ; avec une note, elle passe « à payer » et la note est visible du prestataire.
4. **Given** une ligne contestée, **When** la plateforme la bloque, **Then** elle passe « bloquée » avec le motif.
5. **Given** une ligne contestée sans action de la plateforme, **When** le délai maximal est dépassé, **Then** elle
   redevient « à valider » et une alerte la signale à la plateforme.
6. **Given** la plateforme, **When** elle règle le délai de contestation d'un prestataire, **Then** la valeur
   s'applique aux contestations suivantes de ce prestataire ; sans réglage, le délai vaut 15 jours (provisoire).

### User Story 4 - La plateforme tient les jours fermés par pays (Priority: P3)

La plateforme consulte et tient, pour chaque pays, les jours de week-end, les fériés fixes qui reviennent chaque année
et les fêtes à date variable saisies pour une année. Un bandeau signale qu'une année n'a pas encore ses fêtes
variables.

**Why this priority** : l'écran PLT-08 est « manquant » ; sans effet sur les versements avant la mission F.

**Independent Test** : pour le Sénégal, ajouter samedi-dimanche, le 4 avril et la Tabaski 2027 ; la liste les montre ;
un second ajout du même jour est refusé.

**Acceptance Scenarios**:

1. **Given** un pays sans calendrier, **When** la plateforme ajoute un férié fixe, **Then** il apparaît pour chaque
   année ; **When** elle ajoute une fête variable datée, **Then** elle n'apparaît que pour cette date.
2. **Given** un jour déjà fermé (même date, ou férié fixe déjà présent), **When** la plateforme l'ajoute, **Then** la
   demande est refusée (« Ce jour est déjà fermé. »).
3. **Given** un jour fermé, **When** la plateforme le retire, **Then** il disparaît et l'action est auditée.
4. **Given** l'année en cours sans aucune fête variable saisie pour un pays, **When** la plateforme ouvre son
   calendrier, **Then** un bandeau le signale.
5. **Given** un rôle autre que `PLATFORM_ADMIN`, **When** il appelle l'une des trois opérations, **Then** il est
   refusé.

### Edge Cases

- Terminal non enrôlé, révoqué, ou d'un autre événement : appel refusé.
- Événement clôturé : un terminal ne peut plus appeler ; le superviseur dont le rôle a pris fin est refusé (SUP-01).
- Appel jamais pris en charge : il reste ouvert jusqu'à annulation ou clôture ; aucune expiration automatique.
- Superviseur qui clôt un appel pris par un autre superviseur : refusé avec le nom de celui qui l'a pris (seul celui
  qui l'a pris clôt ; hypothèse A-3).
- Événement clôturé sans écriture de redevance : aucune ligne (pas de ligne à zéro).
- Prestataire en redevance facturée hors grand livre (`INVOICED`) : une ligne naît quand même (hypothèse A-2 amendée).
- Deux actions concurrentes sur une même ligne (validation et contestation) : la seconde reçoit un conflit d'état.
- Contestation d'une ligne déjà payée ou bloquée : refusée.
- Jours fermés : date invalide, pays inconnu (hors ISO 3166), jour de week-end en double : refusés.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Appel du terminal | En tant que terminal enrôlé sur un stand, j'enregistre un appel (motif d'une liste fermée, texte court facultatif) pour mon propre stand ; un seul appel ouvert par terminal ; terminal non enrôlé, révoqué ou événement clôturé : refusé. (US1) | High | Open | [build] | no |
| FR-002 | État de l'appel pour le terminal | En tant que terminal, je lis l'état de mon appel ouvert (non pris, pris en charge avec le nom du superviseur, clos) et rien d'autre. (US1) | High | Open | [build] | no |
| FR-003 | Annulation par le terminal | En tant que terminal, j'annule mon appel tant qu'il n'est pas clos ; il est clos avec le résultat « annulé par le stand ». (US1) | Medium | Open | [build] | no |
| FR-004 | Appels du superviseur | En tant que superviseur d'un événement, je liste les appels de mon événement, non pris en charge en tête avec le temps d'attente, et j'ouvre le détail d'un appel (stand, terminal, motif, texte, horaires). (US1) | High | Open | [build] | no |
| FR-005 | Prise en charge | En tant que superviseur, je prends un appel non pris en charge ; s'il est déjà pris, je reçois un conflit qui nomme le superviseur et l'heure de prise en charge. (US1) | High | Open | [build] | no |
| FR-006 | Clôture | En tant que superviseur qui a pris l'appel, je le clos avec un résultat d'une liste fermée ; la clôture est tracée (qui, quand, résultat). (US1) | High | Open | [build] | no |
| FR-007 | Écrans SUP-01 et SUP-02 | En tant que superviseur, mon poste de supervision montre les appels en attente en tête et l'écran d'un appel offre prendre en charge, clore et les raccourcis vers le terminal (SUP-04) et le personnel bloqué (SUP-07). (US1) | High | Open | [build] | no |
| FR-008 | Lignes de redevance | En tant que plateforme, je vois une ligne par événement clôturé ayant des écritures de redevance : prestataire, événement, devise, montant égal à la somme de ces écritures, état. (US2) | High | Open | [build] | no |
| FR-009 | Valider, bloquer, débloquer | En tant que plateforme, je valide une ligne (« à payer »), la bloque avec un motif obligatoire visible du prestataire, ou la débloque (retour à l'état d'avant) ; une seule personne, réauthentification, audit ; aucune écriture comptable. (US2) | High | Open | [build] | no |
| FR-010 | Lecture du prestataire | En tant que prestataire, je lis mes seules lignes de redevance, avec l'état, le motif de blocage et la note de validation. (US2, US3) | High | Open | [build] | no |
| FR-011 | Paiement confirmé | En tant que prestataire, je confirme le virement d'une ligne « à payer » : elle passe « payée » ; réauthentification, audit ; autre état : refusé. (US3) | High | Open | [build] | no |
| FR-012 | Contestation | En tant que prestataire, je conteste une ligne « à valider » ou « à payer » non payée, avec un motif obligatoire ; elle passe « contestée » pour la durée maximale réglée pour mon prestataire. (US3) | Medium | Open | [build] | no |
| FR-013 | Examen d'une contestation | En tant que plateforme, je valide une ligne contestée avec une note obligatoire (« à payer ») ou je la bloque ; à l'échéance du délai sans action, la ligne redevient « à valider » avec une alerte. (US3) | Medium | Open | [build] | no |
| FR-014 | Délai de contestation | En tant que plateforme, je règle le délai maximal de contestation par prestataire ; défaut 15 jours, signalé comme provisoire. (US3) | Medium | Open | [build] | no |
| FR-015 | Écran PLT-07 et vue prestataire | En tant que plateforme, j'ai l'écran de la redevance (onglets par état, origine, actions) ; en tant que prestataire, je vois mes lignes et j'agis (confirmer, contester). (US2, US3) | High | Open | [build] | no |
| FR-016 | Jours fermés : lister | En tant que plateforme, je liste les jours fermés d'un pays : week-ends, fériés fixes récurrents, fêtes variables datées. (US4) | Medium | Open | [build] | no |
| FR-017 | Jours fermés : ajouter et retirer | En tant que plateforme, j'ajoute un jour fermé (week-end, férié fixe ou fête variable datée) ou je le retire ; un doublon est refusé ; audit. (US4) | Medium | Open | [build] | no |
| FR-018 | Écran PLT-08 | En tant que plateforme, j'ai l'écran des calendriers par pays, avec un bandeau quand l'année en cours n'a pas de fête variable saisie. (US4) | Medium | Open | [build] | no |
| FR-019 | Isolement | Chaque opération nouvelle ne rend ou ne modifie que le périmètre du rôle (terminal : son stand ; superviseur : son événement ; prestataire : ses lignes ; plateforme : tout) ; hors périmètre, réponse d'objet inexistant. (US1-US4) | High | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Isolement | 0 lecture ou écriture réussie hors périmètre dans les tests de borne (terminal d'un autre stand, superviseur d'un autre événement, prestataire tiers). | Security | High | Open |
| NFR-002 | Aucune écriture d'argent | 0 écriture ajoutée au grand livre par les opérations de redevance, vérifié par un test qui compte les écritures avant et après chaque action. | Integrity | High | Open |
| NFR-003 | Réauthentification | 100 % des écritures de redevance (valider, bloquer, débloquer, confirmer, contester, régler le délai) exigent une authentification de moins de 300 s ; sinon refus sans effet. | Security | High | Open |
| NFR-004 | Délai de l'appel | Un appel enregistré est visible du superviseur en moins de 10 s (rafraîchissement du poste), mesuré sur l'environnement de démonstration. | Performance | Medium | Open |
| NFR-005 | Lisibilité terrain | Poste de supervision et écran d'un appel : texte de liste ≥ 15 px, cibles ≥ 44 px (maquette SUP-01). | Usability | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Contrat rétrocompatible | Ajouts seulement à `openapi.yaml`, signalés au porteur avant d'être codés ; chaque ajout inscrit dans la base de stabilité du contrat. | Technical | High | Open |
| C-002 | Migrations additives | Migrations au premier numéro libre, sans reprise de données ; `.sql` générés jamais modifiés ; droits de la base au plus juste, relus par une personne. | Technical | High | Open |
| C-003 | Montant figé | Le montant d'une ligne de redevance vient des écritures ; aucune opération ne le modifie. | Business | High | Open |
| C-004 | Hors périmètre | Bouton de l'app terminal (mission 12) ; arrêté mensuel de la redevance de l'app (mission H) ; jours fermés propres à un prestataire (OPE-11) ; effet des jours fermés sur les dates de versement (mission F). | Business | High | Open |
| C-005 | Valeur provisoire | Le délai de contestation par défaut (15 jours) est provisoire et présenté comme tel (§17.2). | Regulatory | Medium | Open |
| C-006 | Aucun faux en production | Toute simulation de terminal ou d'appel est refusée au démarrage en configuration de production. | Security | High | Open |

### Key Entities *(include if the mission involves data)*

- **Appel de stand** : terminal, stand, événement, motif, texte court, état (ouvert non pris, pris en charge, clos),
  superviseur qui l'a pris, résultat de clôture, horaires de chaque étape.
- **Ligne de redevance** : prestataire, événement clôturé, devise, montant (dérivé des écritures), état (à valider,
  à payer, payée, bloquée, contestée), motif de blocage, motif de contestation, note de validation, historique.
- **Délai de contestation** : réglage par prestataire (jours), défaut provisoire.
- **Jour fermé** : pays, nature (week-end, férié fixe récurrent, fête variable datée), date ou jour de la semaine,
  libellé.

## Assumptions

- A-1 : les écritures de redevance sont celles de l'étape de clôture `PLATFORM_FEE` (comptes `PLT_REDEV` et `PLT_TAX`) ;
  confirmé au plan (research R-02).
- A-2 (amendée au plan, research R-03) : la clôture écrit `PLATFORM_FEE` quel que soit le mode ; une ligne naît donc
  aussi pour un prestataire `INVOICED` ; l'écart est consigné (point ouvert), la 14i ne corrige pas la clôture.
- A-3 : seul le superviseur qui a pris l'appel peut le clore ; aucune reprise d'un appel pris par un autre.
- A-4 : listes fermées proposées, à valider au plan : motifs d'appel (annulation, bracelet refusé, terminal, espèces,
  autre) ; résultats de clôture (résolu, annulation demandée, renvoyé au prestataire, sans suite, annulé par le stand).
- A-5 (précisée au plan, DM `01M9AWABZTTYFEKC8KVDR5W1CE`) : le délai est la durée maximale d'une contestation ; la
  plateforme le règle par prestataire dans un réglage dédié, la contestation est possible tant que la ligne n'est pas
  payée.
- A-6 : le terminal s'authentifie comme aujourd'hui pour ses autres opérations ; aucune nouvelle forme
  d'authentification.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur la démonstration, un appel lancé par un terminal est pris en charge et clos par le superviseur en
  4 gestes au plus depuis le poste de supervision (ouvrir l'appel, prendre en charge, choisir le résultat,
  clore ; amendé par le porteur le 08/12/2026 à l'acceptation : prendre et clore sont deux moments distincts). — [build] · no-op passable: no
- **SC-002**: Pour chaque événement clôturé de la démonstration, la ligne de redevance égale au franc près la somme
  de ses écritures de redevance. — [build] · no-op passable: no
- **SC-003**: Les 5 états de la redevance et leurs transitions sont atteignables depuis les écrans, et toute
  transition interdite est refusée sans effet (0 écriture, 0 changement d'état). — [build] · no-op passable: no
- **SC-004**: Les écrans SUP-02, PLT-07 et PLT-08 passent de « manquant » à « servi » et SUP-01 de « partiel » à
  « servi » dans la carte des écrans. — [build] · no-op passable: no
