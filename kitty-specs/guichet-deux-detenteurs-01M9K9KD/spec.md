# Mission Specification: Guichet : moyen « Autre » et fermeture de caisse par moyen (mission C de la refonte SPEC 2.0)

**Mission Branch**: `feat/guichet-deux-detenteurs`
**Created**: 2026-12-11
**Status**: Draft
**Input**: User description: "Guichet sans PSP et deux détenteurs (SPEC 2.0 §5, §8.5, §11 ; ADR-292 à ADR-294, ADR-298) :
`createDeskTopup` (moyens `CASH` et `OTHER`) remplace `createCashTopup` ; comptes « Autre » par moyen et par événement
(preuve au-delà de 10 000, superviseur au-delà de 50 000, photo effacée à 90 jours) ; compte `A-DETENTEUR-<titulaire>`
à la place de `CASH_DEPOSIT`, `A-TRANSIT` et `A-BANQUE-*` ; fermeture de caisse par moyen ; positions des détenteurs
et invariant G9."

**Cadrage confirmé par le porteur le 11/12/2026** (décisions `DM-01M9K9MFB9FE6F3R14CFVF5XBD`,
`DM-01M9K9MRC2437ZSY8FXRWRBFSP`, `DM-01M9K9N1C7V2V3CK1S5DA5XDX3`, `DM-01M9K9NABY35M0CRFSK4VHF9KW`) :

1. **Périmètre après la mission J.** ADR-313 a remplacé les deux détenteurs par le modèle `PLATFORM` (la plateforme
   détient l'argent, le guichet lui doit les espèces). Les comptes `A-DETENTEUR-*`, la position par détenteur, l'invariant
   G9 et la compensation **sortent de la mission** ; les grands livres `LEGACY` ne changent pas. La mission garde le
   moyen « Autre » au guichet, la fermeture de caisse par moyen et le rapprochement des relevés « Autre », en modèle
   `PLATFORM`. La SPEC 2.0 cible est corrigée dans ce sens.
2. **Dette « Autre ».** À la fermeture, le total déclaré de chaque moyen « Autre » rejoint la dette du guichet avec les
   espèces comptées : une seule dette, soldée par le dépôt du détenteur sur le compte de la plateforme, élargi à tout
   moyen.
3. **Contrat.** Une seule opération d'achat d'UV au guichet (moyens espèces et « Autre ») remplace l'opération des
   espèces, retirée du contrat (retraits autorisés pour la SPEC 2.0, ADR-307) ; l'équipe de l'app terminal est prévenue
   avant la fusion.
4. **Preuve.** Les deux preuves de la SPEC : photo du reçu (donnée personnelle, stockée chiffrée, effacée 90 jours après
   le rapprochement) ou quatre derniers caractères de la référence du paiement.

**Changement en masse.** Cette mission retire l'opération `createCashTopup` au profit de `createDeskTopup`
(moyen `CASH`) dans le contrat, l'API, les tests et la documentation vivante, selon les règles par catégorie de
`occurrence_map.yaml` (produit au plan) : les ADR, passations et comptes rendus historiques gardent l'ancien nom ;
le code généré est régénéré, jamais modifié à la main.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| Guichet | Poste où un caissier vend des UV, sur un terminal de guichet | « caisse » pour un stand de commerçant |
| Session de caisse | De l'ouverture à la fermeture d'un poste du guichet par un caissier | « service », « shift » |
| Moyen « Autre » | Paiement reçu hors du système sur un compte du détenteur du guichet (Wave, Orange Money, carte sur TPE, virement, divers) | « paiement externe », « PSP » (aucun PSP n'intervient) |
| Détail du moyen | Le moyen « Autre » précis choisi par le caissier (Wave, Orange Money, TPE, virement, divers) | « canal » (réservé aux PSP) |
| Détenteur du guichet | Partie désignée par l'événement (`funds_holder`) qui reçoit les espèces et les paiements « Autre » et en doit le montant à la plateforme | « détenteur des fonds » (la plateforme les détient, ADR-313) |
| Dette du guichet | Ce que le détenteur du guichet doit à la plateforme : espèces et paiements « Autre » arrêtés à la fermeture, moins les dépôts | « solde de caisse » |
| Dépôt | Versement par le détenteur du guichet, sur le compte de la plateforme, de tout ou partie de sa dette | « remise », « versement » (réservé aux versements aux bénéficiaires) |
| Preuve | Photo du reçu ou quatre derniers caractères de la référence du paiement, exigée au-delà du seuil de preuve | « justificatif » (réservé au justificatif de versement) |
| Rapprochement | Mise en correspondance d'une ligne du relevé d'un compte de réception avec un achat | « réconciliation » |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Vendre des UV payées par un moyen « Autre » (Priority: P1)

Un festivalier paie 15 000 FCFA par Wave sur le téléphone du guichet. Le caissier, session de caisse ouverte, choisit
« Autre », puis « Wave », saisit le montant et valide après avoir vu le paiement arriver. Le bracelet est crédité de
15 000 UV ; l'argent est dû par le détenteur du guichet à la plateforme.

**Why this priority**: c'est le besoin principal de la mission : sans lui, un guichet sans espèces ne peut rien vendre.

**Independent Test**: un achat « Autre » sous le seuil de preuve, puis la lecture du portefeuille et du grand livre de
l'événement, suffit à prouver le parcours.

**Acceptance Scenarios**:

1. **Given** une session de caisse ouverte par le caissier sur un terminal de guichet d'un événement `LIVE` du modèle
   plateforme, **When** il valide un achat « Autre » de 8 000 par Wave, **Then** le bracelet gagne 8 000 UV payées, le
   compte « Autre Wave » de l'événement augmente de 8 000 et l'émission passe par la conversion, dans une seule écriture.
2. **Given** le même achat rejoué avec la même clé d'idempotence, **When** il arrive une seconde fois, **Then** rien de
   neuf n'est écrit et la même réponse revient.
3. **Given** aucune session ouverte par ce caissier sur ce terminal, **When** il tente un achat « Autre », **Then**
   l'achat est refusé et rien n'est écrit.
4. **Given** un achat qui dépasserait le plafond de solde ou le plafond mensuel du portefeuille, **When** le caissier le
   valide, **Then** il est refusé en entier (pas de découpage) et rien n'est écrit.
5. **Given** le terminal sans réseau, ou un rejeu par la passerelle, **When** un achat « Autre » est présenté, **Then**
   il est refusé.

---

### User Story 2 - Preuve et validation selon le montant (Priority: P1)

Au-delà du seuil de preuve, le caissier joint une preuve : il photographie le reçu en un geste, ou saisit les quatre
derniers caractères de la référence. Au-delà du seuil du superviseur, un superviseur présent valide l'achat.

**Why this priority**: c'est la protection principale contre un caissier qui crédite un bracelet sans paiement reçu.

**Independent Test**: trois achats (sous le seuil de preuve, entre les deux seuils, au-delà du seuil du superviseur)
et leurs refus quand la preuve ou la validation manque.

**Acceptance Scenarios**:

1. **Given** les seuils par défaut (preuve 10 000, superviseur 50 000), **When** le caissier valide un achat « Autre »
   de 10 000 sans preuve, **Then** l'achat est accepté.
2. **Given** les mêmes seuils, **When** il valide un achat de 10 001 sans preuve, **Then** l'achat est refusé avec un
   motif qui dit qu'une preuve est exigée ; **And** avec les quatre derniers caractères de la référence, ou avec une
   photo du reçu, il est accepté.
3. **Given** les mêmes seuils, **When** il valide un achat de 50 001 avec une preuve mais sans validation d'un
   superviseur, **Then** l'achat est refusé ; **And** avec le jeton d'approbation d'un superviseur de l'événement, qui
   n'est pas le caissier, il est accepté.
4. **Given** un jeton de superviseur déjà utilisé, ou émis pour un autre montant, un autre terminal ou une autre
   opération, **When** il accompagne un achat, **Then** l'achat est refusé.
5. **Given** une photo de reçu jointe à un achat, **When** 90 jours ont passé depuis le rapprochement de cet achat,
   **Then** la photo est effacée et seule la trace de son existence et de son effacement reste.

---

### User Story 3 - Fermer la caisse moyen par moyen (Priority: P1)

En fin de session, le caissier compte ses espèces à l'aveugle et déclare le total reçu pour chaque moyen « Autre ». Le
superviseur ferme. Chaque moyen est arrêté : ce qui a été déclaré rejoint la dette du guichet, un écart est imputé au
payeur des écarts de caisse.

**Why this priority**: sans fermeture par moyen, l'argent « Autre » ne rejoint jamais la dette du guichet et la clôture
de l'événement reste bloquée.

**Independent Test**: une session avec des espèces et deux moyens « Autre », dont un avec un manque déclaré, fermée puis
lue dans le grand livre.

**Acceptance Scenarios**:

1. **Given** une session avec 20 000 en espèces et 30 000 de Wave, **When** le caissier déclare 20 000 et 30 000 et le
   superviseur ferme, **Then** les comptes de caisse et « Autre Wave » de la session reviennent à 0 et la dette du
   guichet augmente de 50 000.
2. **Given** 30 000 de Wave enregistrés et 28 000 déclarés, **When** la session est fermée, **Then** 28 000 rejoignent
   la dette et le manque de 2 000 est imputé au payeur des écarts de caisse du contrat, comme un manque d'espèces.
3. **Given** un moyen « Autre » utilisé pendant la session et non déclaré, **When** la fermeture est demandée, **Then**
   elle est refusée.
4. **Given** la session fermée, **When** le détenteur du guichet dépose 50 000 sur le compte de la plateforme et que deux
   personnes valident le dépôt, **Then** la dette du guichet est soldée, quel que soit le moyen d'origine de l'argent.
5. **Given** un dépôt supérieur à la dette, **When** il est présenté, **Then** il est refusé.

---

### User Story 4 - Rapprocher les achats « Autre » avec les relevés (Priority: P2)

Après l'événement, le détenteur du guichet fournit l'export du compte qui a reçu les paiements Wave. Le back-office
l'importe et rapproche chaque ligne avec un achat. Un achat sans ligne est un écart à expliquer ; une perte confirmée est
écrite à deux.

**Why this priority**: c'est le contrôle a posteriori qui détecte un achat validé sans paiement reçu ; il vient après la
vente et la fermeture.

**Independent Test**: un relevé de trois lignes face à quatre achats : trois rapprochés, un écart, puis la perte
confirmée.

**Acceptance Scenarios**:

1. **Given** un relevé du compte de réception Wave importé, **When** une ligne a le montant et le sens d'un achat « Autre
   Wave », **Then** elle peut être rapprochée de cet achat, achat par achat, même après la fermeture de la session.
2. **Given** une ligne déjà rapprochée, **When** on tente de la rapprocher d'un second achat, **Then** c'est refusé.
3. **Given** un achat « Autre » sans ligne au relevé, **When** on consulte les écarts, **Then** il apparaît comme écart
   à expliquer.
4. **Given** un écart confirmé comme perte, **When** deux personnes valident l'écriture de perte, **Then** elle est
   imputée au payeur des écarts de caisse et la dette du guichet est réduite d'autant ; une seule personne ne peut pas
   l'écrire.

---

### User Story 5 - Contrat, documents et clients alignés (Priority: P2)

L'opération des espèces disparaît du contrat au profit de l'opération unique du guichet. Les équipes clientes (app
terminal) sont prévenues avant la fusion. La SPEC 2.0 cible et la SPEC courante disent la même chose que le code.

**Why this priority**: un contrat retiré sans prévenir casse l'app terminal ; une SPEC qui décrit encore les deux
détenteurs induit en erreur.

**Independent Test**: le contrôle de stabilité du contrat, la comparaison des sections de la SPEC et la recherche de
l'ancien nom dans les fichiers vivants.

**Acceptance Scenarios**:

1. **Given** le contrat après la mission, **When** on cherche l'ancienne opération des espèces, **Then** elle n'y est
   plus, son retrait est déclaré dans la référence de stabilité en citant ADR-307, et l'opération unique couvre les
   espèces.
2. **Given** la SPEC 2.0 cible, **When** on lit les sections du guichet, **Then** elles décrivent le modèle plateforme
   (dette du guichet) et ne demandent plus `A-DETENTEUR`, G9 ni compensation pour les grands livres `PLATFORM`.

---

### Edge Cases

- Montant exactement égal à un seuil : le seuil est inclus (10 000 sans preuve ; 50 000 sans superviseur).
- Seuils réglés autrement dans la configuration : les valeurs en vigueur à l'heure de l'achat s'appliquent.
- Événement du modèle `LEGACY` : aucun achat « Autre » n'y est servi ; les espèces y gardent leur comportement actuel.
- Événement qui n'est pas `LIVE`, bracelet bloqué, perdu ou non activé : refusé comme un achat en espèces.
- Achat « Autre » annulé : l'annulation passe par la contre-passation existante ; la dette du guichet n'en garde rien.
- Photo trop lourde ou d'un format non admis : refusée, l'achat n'est pas écrit.
- Session fermée avant le rapprochement : le rapprochement reste possible achat par achat.
- Deux superviseurs, ou caissier superviseur de sa propre vente : le superviseur qui valide n'est jamais le caissier.
- Relevé importé deux fois : chaque ligne reste unique par compte, source et référence externe.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Opération unique du guichet | En tant que caissier, je veux une seule opération d'achat d'UV au guichet, avec le moyen espèces ou « Autre », qui remplace l'opération des espèces. (US1, US5) | High | Open | [build] | no |
| FR-002 | Achat « Autre » | En tant que caissier, je veux créditer un bracelet d'un achat payé hors du système, en choisissant le détail du moyen (Wave, Orange Money, carte sur TPE, virement, divers), dans ma session de caisse ouverte. (US1) | High | Open | [build] | no |
| FR-003 | Compte « Autre » par moyen et par événement | En tant que plateforme, je veux un compte « Autre » par détail de moyen dans chaque événement, au nom du détenteur du guichet, créé à la demande. (US1, US3) | High | Open | [build] | no |
| FR-004 | Conversion de l'achat « Autre » | En tant qu'émetteur, je veux que l'achat « Autre » passe par la conversion de la mission J dans une seule écriture : aucune UV sans argent reçu. (US1) | High | Open | [build] | no |
| FR-005 | En ligne seulement | En tant que plateforme, je veux qu'un achat « Autre » soit refusé hors ligne et au rejeu de la passerelle. (US1) | High | Open | [build] | no |
| FR-006 | Plafonds sans découpage | En tant que régulateur, je veux qu'un achat « Autre » qui dépasse un plafond du portefeuille soit refusé en entier, comme un achat en espèces. (US1) | High | Open | [build] | no |
| FR-007 | Preuve au-delà du seuil | En tant que plateforme, je veux qu'au-delà du seuil de preuve (10 000 par défaut, réglable) un achat « Autre » exige une photo du reçu ou les quatre derniers caractères de la référence. (US2) | High | Open | [build] | no |
| FR-008 | Superviseur au-delà du seuil | En tant que plateforme, je veux qu'au-delà du seuil du superviseur (50 000 par défaut, réglable) un achat « Autre » exige un jeton d'approbation d'un superviseur de l'événement, à usage unique, lié au montant, au terminal et à l'opération, d'une autre personne que le caissier. (US2) | High | Open | [build] | no |
| FR-009 | Photo protégée et effacée | En tant que festivalier, je veux que la photo de mon reçu soit stockée chiffrée, lisible seulement par les rôles qui rapprochent, et effacée 90 jours après le rapprochement de l'achat. (US2) | High | Open | [build] | no |
| FR-010 | Déclaration par moyen à la fermeture | En tant que superviseur, je veux qu'une session ne ferme que si le caissier a déclaré le total reçu pour chaque moyen « Autre » utilisé. (US3) | High | Open | [build] | no |
| FR-011 | Arrêt de chaque moyen | En tant que plateforme, je veux qu'à la fermeture le total déclaré de chaque moyen rejoigne la dette du guichet avec les espèces comptées, et qu'un écart soit imputé au payeur des écarts de caisse du contrat. (US3) | High | Open | [build] | no |
| FR-012 | Dépôt de tout moyen | En tant que détenteur du guichet, je veux solder ma dette par un dépôt validé à deux, quel que soit le moyen d'origine de l'argent ; un dépôt supérieur à la dette est refusé. (US3) | High | Open | [build] | no |
| FR-013 | Relevé d'un compte de réception | En tant que personne qui rapproche, je veux importer le relevé d'un compte de réception « Autre » fourni par le détenteur, chaque ligne unique par compte, source et référence. (US4) | Medium | Open | [build] | no |
| FR-014 | Rapprochement achat par achat | En tant que personne qui rapproche, je veux rapprocher une ligne du relevé avec un achat « Autre » de même montant et de même sens, même après la fermeture de la session, et voir les achats sans ligne. (US4) | Medium | Open | [build] | no |
| FR-015 | Perte confirmée à deux | En tant qu'organisation, je veux qu'une perte confirmée sur un achat « Autre » s'écrive à deux, au débit du payeur des écarts de caisse et en réduction de la dette du guichet. (US4) | Medium | Open | [build] | no |
| FR-016 | Retrait de l'ancienne opération | En tant qu'équipe cliente, je veux que l'opération des espèces soit retirée du contrat, avec son retrait déclaré (ADR-307) et une note aux équipes avant la fusion. (US5) | Medium | Open | [build] | no |
| FR-017 | Espèces inchangées | En tant que caissier, je veux que l'achat en espèces garde ses règles actuelles (session, plafonds, refus hors ligne, conversion) sous l'opération unique. (US1, US5) | High | Open | [ratchet] | no |
| FR-018 | SPEC alignée | En tant que lecteur de la SPEC, je veux que la SPEC 2.0 cible et la SPEC courante décrivent le guichet du modèle plateforme sans `A-DETENTEUR`, G9 ni compensation pour `PLATFORM`. (US5) | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Couverture exacte | Écart de couverture de l'émission égal à 0 sur 100 % des parcours « Autre » testés, et invariants du grand livre (équilibre, soldes en cache, comptes chauds) à 0 après chaque parcours. | Intégrité | High | Open |
| NFR-002 | Rapidité au guichet | Un achat « Autre » sans photo répond en moins de 500 ms au 95e centile sur le poste de test, comme l'achat en espèces. | Performance | Medium | Open |
| NFR-003 | Photo bornée | Photo refusée au-delà de 2 Mio ou hors JPEG et PNG ; jamais écrite en clair sur disque ni dans les journaux (0 occurrence dans les journaux des tests). | Sécurité | High | Open |
| NFR-004 | Effacement à l'heure | 100 % des photos dont le rapprochement a plus de 90 jours sont effacées au passage suivant du travail d'effacement, au plus 24 h après l'échéance. | Confidentialité | High | Open |
| NFR-005 | Messages traduits | Tout nouveau motif de refus a un message en français et en anglais, et tout nouveau texte du back-office existe en fr, en, es, it et pt. | Accessibilité | Medium | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Grand livre immuable | Aucune écriture n'est modifiée ni effacée ; toute correction passe par une contre-passation ou une écriture à deux. | Intégrité | High | Open |
| C-002 | Modèle plateforme seul | Le moyen « Autre » n'est servi que pour les grands livres `PLATFORM` ; les grands livres `LEGACY` ne changent pas. | Périmètre | High | Open |
| C-003 | Aucun accès aux comptes du détenteur | La plateforme n'accède à aucun compte Wave, Orange Money ou bancaire du détenteur ; elle ne lit que les relevés qu'il fournit. | Sécurité | High | Open |
| C-004 | Écarts de sécurité soumis | Tout écart qui affaiblit la sécurité (stockage de la photo, portée du jeton du superviseur, élargissement du dépôt) est soumis au porteur au plan, avant d'être codé (règle du 13/10/2026). | Gouvernance | High | Open |
| C-005 | Aucun faux en production | Un stockage ou un chiffrement factice de la photo fait refuser le démarrage en configuration de production, et un test le prouve. | Sécurité | High | Open |
| C-006 | Fichiers générés | Les `.sql` générés de `packages/ledger-sql/` ne sont jamais modifiés à la main (générateurs, `scenario_reference.json`) ; le code généré du contrat est régénéré. | Méthode | High | Open |
| C-007 | Codes d'erreur libres | Tout nouveau code d'erreur de la base prend un numéro libre sur `main` (collision `CL066`, OP-N219). | Méthode | Medium | Open |
| C-008 | Production fermée | La mission ne lève pas OP-B3 : la production reste fermée par le régime réglementaire de l'argent. | Réglementaire | High | Open |

### Key Entities *(include if the mission involves data)*

- **Achat « Autre »** : écriture d'achat d'UV au guichet, rattachée à une session de caisse, avec le détail du moyen, le
  montant, la preuve éventuelle (photo ou quatre caractères) et le superviseur éventuel.
- **Compte « Autre » d'un moyen** : compte d'argent d'un événement, au nom du détenteur du guichet, un par détail de
  moyen.
- **Déclaration de fermeture par moyen** : total déclaré par le caissier pour chaque moyen « Autre » d'une session, avec
  l'écart constaté.
- **Photo de reçu** : pièce chiffrée liée à un achat, avec sa date d'échéance d'effacement et la trace de l'effacement.
- **Ligne de relevé d'un compte de réception** : ligne importée d'un export fourni par le détenteur, rapprochée au plus
  d'un achat.
- **Dette du guichet** : espèces et totaux « Autre » arrêtés à la fermeture, moins les dépôts et les pertes confirmées.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un caissier vend des UV payées par chacun des cinq détails de moyen « Autre », sur un événement du modèle
  plateforme, et chaque vente crédite le bracelet en une seule écriture équilibrée qui passe par la conversion. —
  [build] · no-op passable: no
- **SC-002**: 100 % des achats « Autre » au-delà du seuil de preuve sans preuve, et au-delà du seuil du superviseur sans
  validation d'un superviseur distinct, sont refusés sans aucune écriture. — [build] · no-op passable: no
- **SC-003**: Après la fermeture d'une session à espèces et deux moyens « Autre », les comptes de la session valent 0, la
  dette du guichet égale la somme déclarée, et l'événement passe en règlement dès que la dette est déposée. — [build] ·
  no-op passable: no
- **SC-004**: Sur un relevé de test, chaque achat « Autre » est soit rapproché d'une seule ligne, soit listé comme écart ;
  aucun achat n'est rapproché deux fois. — [build] · no-op passable: no
- **SC-005**: Aucune photo de reçu n'est lisible 90 jours plus 24 h après le rapprochement de son achat. — [build] ·
  no-op passable: no
- **SC-006**: L'ancienne opération des espèces ne figure plus dans le contrat ni dans le code vivant, et tous les tests
  des espèces passent par l'opération unique. — [build] · no-op passable: no

## Assumptions

- Les seuils par défaut (10 000 et 50 000) sont des valeurs de la cascade de configuration, réglables comme les autres
  paramètres de l'événement ; leur niveau de réglage est fixé au plan.
- Le jeton d'approbation du superviseur réutilise le mécanisme existant de validation sur place (§3.4).
- Le relevé d'un compte de réception est importé par le mécanisme d'import de relevés existant, étendu aux comptes
  « Autre ».
- Le dépôt existant (validé à deux) est élargi à l'argent « Autre » sans changer ses droits ; la façon de le dire au
  contrat est fixée au plan.
- Le stockage de la photo s'appuie sur un stockage d'objets chiffré déjà utilisé par le projet ou sur un équivalent ;
  le choix et la clé sont soumis au porteur au plan (C-004).
- L'app terminal (déléguée) suit le contrat ; ses écrans du moyen « Autre » ne font pas partie de cette mission.
- Le back-office gagne ce qu'il faut pour le rapprochement et la consultation des achats « Autre » ; le détail des
  écrans est fixé au plan.

## Dependencies

- Mission J (`conversion-uv-01M8VE70`, ADR-313) : conversion, dette du guichet, dépôt, passage en créance.
- Mission B (ADR-309) : refus des recharges au-delà du plafond, sans découpage.
- Mission A (OP-N219, ADR-308) : collision des codes d'erreur.
- Dettes de J reprises : OP-N240 (relevé du festivalier à une ligne), OP-N241 (purpose `CONVERSION`).
