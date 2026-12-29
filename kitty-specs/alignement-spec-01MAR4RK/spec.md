# Mission Specification: Alignement du code sur la SPEC (mission AL)

**Mission Branch**: `feat/alignement-spec`  
**Created**: 2026-12-26  
**Status**: Draft  
**Input**: User description: "Alignement du code sur la SPECIFICATION (mission AL, ADR-411) : voir PROMPTS-A-ENVOYER.md, section « Mission AL »"

## Contexte

La SPECIFICATION est la première source du projet (ADR-411). L'inventaire de la mission RS a relevé 49 écarts à décider entre elle et
le code. Le porteur les a tranchés le 21/12/2026, mais aucun n'a été corrigé dans RS. Cette mission les corrige, avant le premier
événement réel. Certains écarts se corrigent dans le code, d'autres dans le texte, quand le code est juste.

L'état de chaque ligne a été revérifié le 26/12/2026 après RS et MU (`revalidation.md`), où figurent aussi les décisions du porteur
du même jour : bornes des écritures manuelles et détail des alignements qui affaiblissent la sécurité.

## Domain Language

| Terme retenu | Sens | À éviter |
|---|---|---|
| Écart en attente | Part d'une vente hors ligne que le solde ne couvre pas, gardée sur le compte d'attente | « perte » avant la décision |
| Écriture manuelle | Écriture d'argent demandée puis validée par deux personnes au back-office | « correction », « régularisation » |
| Habilitation | Droit d'un vendeur de travailler sur un point de vente précis | « affectation » |
| Casse | Solde payé non dépensé à la clôture ou à la restitution d'un bracelet | « reliquat » |
| Prestataire | Entreprise qui exploite le système pour des organisateurs | « partenaire » (vocabulaire de la PR #86, pas encore adopté) |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Solder un écart pour pouvoir clore (Priority: P1)

Un administrateur du prestataire voit une vente hors ligne dont une part n'a pas pu être débitée. Il demande sa résolution avec un
motif. Un second administrateur du prestataire la valide. L'écart est imputé à la partie prévue au contrat et l'événement peut se clore.

**Why this priority**: Sans cela, un seul écart en attente bloque la clôture d'un événement réel, sans aucune issue.

**Independent Test**: Créer un écart hors ligne, le résoudre à deux, puis clore l'événement.

**Acceptance Scenarios**:

1. **Given** un écart de 3 000 en attente, **When** un administrateur le demande et qu'un autre le valide, **Then** 3 000 sont imputés à la partie prévue au contrat et le compte d'attente revient à zéro.
2. **Given** une demande, **When** son auteur tente de la valider, **Then** il est refusé.
3. **Given** une demande, **When** quelqu'un tente d'en fixer ou d'en changer le montant, **Then** c'est impossible : le montant vient de l'anomalie.
4. **Given** une anomalie déjà résolue, **When** une seconde écriture est demandée, **Then** elle est refusée.
5. **Given** une vente arrivée après la date limite ou un commerçant à indemniser, **When** deux administrateurs valident l'écriture, **Then** le commerçant est crédité du montant réel, au débit de la partie désignée.
6. **Given** une vente arrivée trop tard et un portefeuille qui a encore 2 000 sur 5 000, **When** deux administrateurs la valident, **Then** 2 000 sont débités du portefeuille et 3 000 de la partie désignée.
7. **Given** toute autre écriture manuelle qui toucherait le portefeuille d'un festivalier, **When** elle est tentée, même directement en base, **Then** elle est refusée.

---

### User Story 2 - Des règles d'argent qui s'appliquent vraiment (Priority: P1)

Un administrateur enregistre une règle de frais, un profil de pays ou un contrat. Ce qui est accepté est appliqué ; ce que le système ne
sait pas appliquer est refusé tout de suite, avec une raison.

**Why this priority**: Une règle acceptée puis ignorée fausse l'argent sans que personne ne le voie.

**Independent Test**: Enregistrer chaque sorte de règle ; chacune est soit refusée, soit visible dans les écritures.

**Acceptance Scenarios**:

1. **Given** une règle de frais que le moteur n'applique pas, **When** elle est enregistrée par le prestataire ou l'organisateur, **Then** elle est refusée avec une explication.
2. **Given** un pays qui attribue la casse au prestataire et un contrat à 30 % pour l'organisateur, **When** l'événement se clôt, **Then** 30 % vont à l'organisateur et le reste au prestataire, au franc près.
3. **Given** une version de profil datée d'hier, **When** elle est enregistrée, **Then** elle est refusée.
4. **Given** une vente ou une recharge, **When** elle est écrite, **Then** elle garde la version de configuration et la règle de frais utilisées.
5. **Given** le compte d'un PSP devenu du mauvais côté, **When** le contrôle périodique passe, **Then** une alerte part.
6. **Given** un événement en règlement, **When** un guichet tente une casse par restitution de bracelet, **Then** elle est refusée.

---

### User Story 3 - Un vendeur sur ses points de vente seulement (Priority: P1)

Un responsable de commerçant choisit les points de vente où chaque vendeur peut travailler. Ailleurs, le vendeur n'apparaît pas et ses
opérations sont refusées. Un vendeur sans choix précis garde l'accès à tous les points de vente de son commerçant.

**Why this priority**: La règle est promise par le contrat et n'est appliquée nulle part.

**Independent Test**: Habiliter un vendeur sur un seul point de vente et tenter une vente sur un autre.

**Acceptance Scenarios**:

1. **Given** un vendeur habilité sur le bar A, **When** il ouvre une session ou vend au bar B, **Then** il est refusé.
2. **Given** un vendeur sans habilitation précise, **When** il vend sur un point de vente de son commerçant, **Then** la vente passe.
3. **Given** un terminal, **When** il demande la liste des vendeurs, **Then** il reçoit au plus 100 vendeurs actifs et habilités.
4. **Given** un vendeur retiré pendant une coupure, **When** ses ventes faites avant le retrait se synchronisent, **Then** elles sont acceptées.

---

### User Story 4 - Des contrôles que l'on ne contourne pas (Priority: P1)

Les protections décrites par la SPEC tiennent même sans passer par l'API et même si une configuration est oubliée.

**Why this priority**: Ces contrôles protègent l'identité, les clés et les secrets avant le premier événement réel.

**Independent Test**: Tenter chaque contournement directement en base ou par la configuration ; chacun échoue.

**Acceptance Scenarios**:

1. **Given** un agent sans téléphone enregistré, **When** il identifie un festivalier, **Then** il est refusé.
2. **Given** aucune demande approuvée, **When** une identification est révoquée directement en base, **Then** c'est refusé.
3. **Given** une production sans région d'hébergement déclarée, **When** le service démarre, **Then** il refuse.
4. **Given** une clé de bracelets désactivée et sans bracelet encore en service, **When** le traitement passe, **Then** sa destruction est programmée à 30 jours et reste annulable.
5. **Given** un accès direct de l'application à la liste des vendeurs, **When** elle est lue, **Then** aucune empreinte de code secret n'est visible.
6. **Given** un QR de paiement, **When** 60 s sont passées, **Then** il ne peut plus servir, quelle que soit la demande du terminal.

---

### User Story 5 - Le compte SMS du prestataire (Priority: P2)

La plateforme autorise ses prestataires à utiliser leur propre compte SMS. Un administrateur du prestataire saisit alors ses
identifiants, envoie un SMS d'essai, puis bascule.

**Why this priority**: Prévu par la SPEC, utile au prestataire, mais les SMS partent déjà par le compte de la plateforme.

**Independent Test**: Avec et sans autorisation, tenter la bascule ; vérifier par quel compte part le SMS.

**Acceptance Scenarios**:

1. **Given** aucune autorisation de la plateforme, **When** le prestataire tente d'utiliser son compte, **Then** il est refusé.
2. **Given** l'autorisation et un essai réussi, **When** le prestataire bascule, **Then** ses SMS suivants partent par son compte.
3. **Given** des identifiants enregistrés, **When** quiconque lit le réglage, un journal ou l'audit, **Then** aucun secret n'apparaît.
4. **Given** un prestataire sur son compte, **When** la plateforme retire l'autorisation, **Then** ses SMS repartent par la plateforme et il est averti.

---

### User Story 6 - Enquêter et surveiller (Priority: P2)

L'exploitation retrouve une notification de paiement refusée pour comprendre un incident, et une transaction bloquée ne gêne pas les
ventes.

**Why this priority**: Utile dès le premier incident réel ; les alertes existent déjà.

**Independent Test**: Envoyer une notification mal signée, puis ouvrir une transaction trop longue.

**Acceptance Scenarios**:

1. **Given** une notification mal signée ou d'un compte inconnu, **When** elle arrive, **Then** la réponse ne change pas, et son contenu est gardé 30 jours au plus.
2. **Given** une rafale de notifications refusées, **When** le plafond est atteint, **Then** seul le compteur continue.
3. **Given** une transaction de l'application ouverte depuis plus de 60 s, **When** la surveillance passe, **Then** elle est coupée et signalée.
4. **Given** une migration, une sauvegarde ou un scellement de plus de 60 s, **When** la surveillance passe, **Then** il est signalé mais jamais coupé.

---

### User Story 7 - Relevé détaillé et preuves (Priority: P3)

Un commerçant lit ses ventes par article et par taux de taxe. Une personne qui relit le projet trouve, pour chaque règle, le test qui la
protège, et une preuve qu'une longue coupure ne perd ni ne double rien.

**Why this priority**: Complète le produit et sa preuve, sans bloquer un événement.

**Independent Test**: Comparer le total du détail au total du relevé ; jouer l'essai de coupure.

**Acceptance Scenarios**:

1. **Given** des ventes d'un commerçant, **When** il ouvre son relevé, **Then** le total par article et par taux égale le total des ventes détaillées.
2. **Given** 10 terminaux coupés 30 minutes, **When** ils se synchronisent, **Then** il n'y a aucun doublon et le compte d'attente égale la somme des dépassements.
3. **Given** un bracelet remis mais pas encore actif et un événement qui l'autorise, **When** il est rechargé la première fois au guichet, **Then** il devient actif dans la même opération.

### Edge Cases

- Le contrat ou le bénéficiaire de la perte a changé entre l'anomalie et sa résolution : le contrat en vigueur à la date de l'opération s'applique.
- L'anomalie est résolue par une autre voie (annulation de la vente) pendant qu'une demande attend : la validation est refusée.
- L'événement change de statut entre la demande et la validation : les statuts admis par le grand livre s'appliquent à la validation.
- Un prestataire n'a qu'un administrateur : la résolution est impossible et l'écran le dit.
- Des règles de frais non appliquées existent déjà : elles restent lisibles, sont signalées et ne peuvent plus être créées.
- Un bracelet à activer dont la caution se paie à part : la recharge ne l'active pas et renvoie vers l'activation au guichet.
- Une clé encore utilisée par un seul bracelet actif : sa destruction n'est pas programmée.
- La casse ne se divise pas exactement : l'arrondi en vigueur s'applique et la somme est conservée.
- Le contenu d'une notification refusée contient des données personnelles : il s'efface au bout de 30 jours sans exception.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Textes corrigés | As a relecteur, I want que la SPEC soit corrigée là où le code est juste (AL-032, 044, 045, 050, 062, 073, 079, 087, 098, 101 ; relecture d'AL-043 et AL-060) so that la première source dise vrai. | High | Open | [build] | no |
| FR-002 | Écarts consignés | As a porteur, I want que chaque alignement qui affaiblit la sécurité ait son point ouvert, son ADR et son test de limite, écrits avant le code, so that aucun risque ne soit pris en silence. | High | Open | [build] | no |
| FR-003 | Résolution d'un écart à deux | As a administrateur du prestataire, I want demander et faire valider par un second administrateur la résolution d'un écart en attente so that l'événement puisse se clore. | High | Open | [build] | no |
| FR-004 | Ajustement en deux cas | As a administrateur du prestataire, I want créditer à deux un commerçant pour une vente arrivée trop tard ou une indemnisation so that il soit payé de ce qu'il a vendu. | High | Open | [build] | no |
| FR-005 | Écritures manuelles bornées en base | As a porteur, I want que la base refuse toute écriture manuelle qui crédite un portefeuille, le débite hors d'une vente tardive ou au-delà de son solde, dépasse l'écart réel ou répète une résolution so that aucun contournement ne soit possible. | High | Open | [build] | no |
| FR-006 | Écrans des écritures manuelles | As a administrateur du prestataire, I want demander, suivre et valider ces écritures au back-office en cinq langues so that je n'aie besoin d'aucun outil technique. | High | Open | [build] | no |
| FR-007 | Règles de frais appliquées ou refusées | As a organisateur, I want que toute règle de frais que le système n'applique pas soit refusée so that je ne compte pas sur des frais jamais prélevés. | High | Open | [build] | no |
| FR-008 | Version et règle gardées | As a relecteur, I want que chaque vente et recharge garde sa version de configuration, et chaque ligne de frais sa règle, so that tout montant s'explique. | High | Open | [build] | no |
| FR-009 | Profil jamais rétroactif | As a porteur, I want qu'une version de profil ne prenne jamais effet avant le jour de sa création so that aucune règle légale ne change le passé. | High | Open | [build] | no |
| FR-010 | Sens des comptes PSP contrôlé | As a exploitant, I want être alerté si le compte d'un PSP passe du mauvais côté so that l'erreur se voie avant la clôture. | High | Open | [build] | no |
| FR-011 | Casse partagée selon le contrat | As a organisateur, I want recevoir ma part de casse prévue au contrat, même quand le pays l'attribue au prestataire, so that le contrat soit respecté. | High | Open | [build] | no |
| FR-012 | Pas de casse au guichet en règlement | As a porteur, I want qu'une restitution au guichet n'écrive plus de casse pendant le règlement so that les comptes en cours de clôture ne bougent plus. | Medium | Open | [build] | no |
| FR-013 | Vendeurs habilités | As a responsable de commerçant, I want habiliter ou retirer un vendeur par point de vente so that chacun ne vende que là où il travaille. | High | Open | [build] | no |
| FR-014 | Habilitation contrôlée partout | As a porteur, I want que sessions, ventes, annulations, QR et opérations hors ligne vérifient l'habilitation so that la règle n'ait pas de porte dérobée. | High | Open | [build] | no |
| FR-015 | Écran d'habilitation | As a responsable de commerçant, I want régler les habilitations au back-office en cinq langues so that je le fasse sans aide. | Medium | Open | [build] | no |
| FR-016 | Identification renforcée | As a porteur, I want qu'un agent sans téléphone ne puisse pas identifier, qu'une révocation exige une demande approuvée et qu'un plafond exige une date so that ces règles tiennent en base. | High | Open | [build] | no |
| FR-017 | Vues qui respectent les droits | As a relecteur, I want que toutes les vues appliquent les droits de celui qui lit, sans exposer de secret, so that le cloisonnement ne dépende pas d'une exception. | High | Open | [build] | no |
| FR-018 | Émetteur du grand livre gardé | As a porteur, I want que la base refuse un grand livre émis par un autre que la plateforme et que l'ancien champ d'émetteur disparaisse (OP-N405, AL-040) so that le modèle unique soit complet. | High | Open | [build] | no |
| FR-019 | Clés détruites à terme | As a exploitant, I want que la destruction d'une clé désactivée et sans bracelet en service soit programmée à 30 jours so that une vieille clé ne traîne pas. | Medium | Open | [build] | no |
| FR-020 | Réglages sûrs | As a exploitant, I want que la production refuse de démarrer sans région déclarée ou avec plus de 10 demandes de code par adresse et par heure so that un oubli ne passe pas. | High | Open | [build] | no |
| FR-021 | Listes et hiérarchie en base | As a relecteur, I want que la base connaisse toutes les actions à deux personnes du contrat et refuse un parent du mauvais type so that base et contrat disent la même chose. | Medium | Open | [build] | no |
| FR-022 | QR de 60 s | As a porteur, I want qu'un QR de paiement dure toujours 60 s so that un QR photographié ne serve pas plus tard. | High | Open | [build] | no |
| FR-023 | Étiquettes du contrat justes | As a équipe cliente, I want que le contrat ne prête plus à la passerelle, reportée en V2, des accès qu'elle n'a pas so that je ne code rien d'inutile. | Low | Open | [build] | no |
| FR-024 | Compte SMS du prestataire | As a administrateur du prestataire, I want utiliser mon propre compte SMS quand la plateforme le permet so that mes messages partent en mon nom. | Medium | Open | [build] | no |
| FR-025 | Notifications refusées conservées | As a exploitant, I want retrouver pendant 30 jours le contenu d'une notification refusée so that je comprenne un incident de paiement. | Medium | Open | [build] | no |
| FR-026 | Transactions longues coupées | As a exploitant, I want que la surveillance coupe les transactions de l'application ouvertes depuis plus de 60 s so that elles ne bloquent pas les ventes. | Medium | Open | [build] | no |
| FR-027 | Relevé par article et par taux | As a commerçant, I want lire mes ventes par article et par taux de taxe so that je tienne ma comptabilité. | Medium | Open | [build] | no |
| FR-028 | Activation à la première recharge | As a festivalier, I want que mon bracelet s'active à ma première recharge quand l'événement le permet so that je ne passe pas deux fois au guichet. | Medium | Open | [build] | no |
| FR-029 | Essai de coupure | As a porteur, I want un essai automatique de 10 terminaux coupés 30 minutes so that la promesse hors ligne soit prouvée. | High | Open | [build] | no |
| FR-030 | Registre règle et test | As a relecteur, I want un registre qui relie chaque règle alignée ici au test qui la protège so that une règle sans test se voie. | Medium | Open | [build] | no |
| FR-031 | Note aux équipes | As a porteur, I want une note prête à envoyer aux équipes clientes so that je décide moi-même de l'envoi. | Medium | Open | [build] | no |
| FR-032 | Frais d'activation prélevés | As a organisateur, I want que les frais d'activation soient pris sur le premier crédit payé, avec la caution prise sur le solde, et qu'un crédit trop faible soit refusé so that une règle de frais acceptée soit toujours payée (OP-N413, ADR-441). | High | Open | [build] | no |
| FR-033 | Une clé par prestataire | As a exploitant, I want que la base refuse une même clé de bracelets pour deux prestataires so that la destruction d'une clé ne casse jamais les bracelets d'un autre (ADR-442). | High | Open | [build] | no |
| FR-034 | Annulation exacte exigée par la base | As a porteur, I want que la base refuse une annulation qui n'est pas l'inverse exact de l'écriture d'origine so that une API compromise ne déplace pas d'argent sous le nom d'une annulation (ADR-447). | High | Open | [build] | no |
| FR-035 | Écriture de versement liée à son ordre | As a porteur, I want que la base refuse une écriture de versement sans l'ordre et les personnes correspondants so that une API compromise ne puisse ni engager, ni payer, ni défaire un versement par une écriture directe (ADR-448). | High | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Équilibre | 100 % des écritures nouvelles ont une somme nulle, et le scénario de référence garde 100 % de ses soldes attendus. | Reliability | High | Open |
| NFR-002 | Pas de ralentissement | Le temps serveur du 95e centile d'un paiement en ligne reste au plus à 200 ms et n'augmente pas de plus de 10 % par rapport à la mesure faite avant la mission sur la même machine. | Performance | High | Open |
| NFR-003 | Exécution unique | Sur 20 validations simultanées de la même écriture manuelle, exactement 1 écriture est créée. | Reliability | High | Open |
| NFR-004 | Stockage borné | Une notification refusée garde au plus 64 Ko, 30 jours, et le nombre de lignes par jour a un plafond fixe prouvé par un test. | Security | High | Open |
| NFR-005 | Couverture | 0 ligne « à faire » de `revalidation.md` sans test ou sans texte corrigé à la fin de la mission. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Décisions du porteur | Les bornes du 26/12/2026 (`revalidation.md`) ne s'élargissent pas ; tout nouvel affaiblissement s'arrête et lui est soumis avant le code. | Security | High | Open |
| C-002 | Contrat soumis | La liste exacte des changements du contrat est soumise au porteur avant le code ; la durée du QR le rétrécit et lui est présentée ainsi. | Process | High | Open |
| C-003 | Test d'abord | Chaque règle entre par un test qui échoue avant le code. | Quality | High | Open |
| C-004 | Fichiers générés | Les fichiers `.sql` générés ne se modifient jamais à la main ; les migrations fusionnées ne se modifient pas ; les nouvelles suivent `0149`. | Technical | High | Open |
| C-005 | Aucun faux en production | Tout double de fournisseur (SMS, clés) fait refuser le démarrage en production, avec un test. | Security | High | Open |
| C-006 | Relecture humaine | Les fichiers d'argent, de droits de la base et de clés sont signalés au porteur pour relecture par une personne avant la fusion. | Process | High | Open |
| C-007 | Hors périmètre | Restent hors de AL : AL-055 (collaborateur), AL-021 (RV), AL-090 (terminal), AL-095 (juriste), AL-104 et AL-106 (à décider), pertes « Autre » (PE), vocabulaire de la PR #86. | Scope | High | Open |
| C-008 | Envoi des notes | Aucune note n'est envoyée aux équipes extérieures sans accord du porteur. | Process | Medium | Open |

### Key Entities

- **Écriture manuelle** : anomalie ou vente visée, cas, montant calculé, motif, auteur, valideur.
- **Habilitation** : vendeur, point de vente, auteur, date, retrait.
- **Compte SMS du prestataire** : mode, autorisation de la plateforme, expéditeur, secret scellé, résultat de l'essai.
- **Notification refusée** : date, raison, contenu borné, date d'effacement.
- **Registre des règles** : identifiant de la règle, section de la SPEC, test qui la protège.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un événement avec un écart hors ligne se clôt sans intervention technique — [build] · no-op passable: no
- **SC-002**: 100 % des essais d'écriture manuelle seul, sur un portefeuille hors d'une vente tardive, au-delà de l'écart ou deux fois sont refusés — [build] · no-op passable: no
- **SC-003**: Aucune règle de frais acceptée ne reste sans effet — [build] · no-op passable: no
- **SC-004**: 100 % des opérations d'un vendeur non habilité sont refusées, quel que soit le chemin — [build] · no-op passable: no
- **SC-005**: Les 49 lignes de l'inventaire ont chacune une issue : faite, texte corrigé ou renvoi nommé — [build] · no-op passable: no
- **SC-006**: Après une coupure de 30 minutes sur 10 terminaux, 0 doublon et 0 franc d'écart inexpliqué — [build] · no-op passable: no
- **SC-007**: Aucun secret n'apparaît dans une réponse, un journal ou l'audit — [build] · no-op passable: no

## Assumptions

- Une notification refusée n'est lue que par l'exploitation, jamais par l'API publique ni le back-office.
- Le plafond de lignes des notifications refusées est de 1 000 par jour et par compte de paiement, les comptes inconnus partageant un seul plafond.
- L'événement réel n'existe pas encore : les contrôles nouveaux valent pour toutes les écritures futures, sans reprise de données.
- La partie qui supporte une perte vient du contrat ou du fournisseur du terminal ; elle n'est jamais choisie par l'auteur de la demande.
- Une vente tardive garde la commission d'une vente normale ; une indemnisation n'en porte pas (SPEC §5.3, §9.6, §12.1).
- Le responsable du commerçant gère les habilitations ; l'organisateur le fait pour un commerçant interne (ADR-277).
