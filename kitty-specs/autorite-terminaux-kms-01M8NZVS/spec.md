# Mission Specification: Autorité des terminaux et signataire des jetons d'appareil sur AWS KMS (mission 12b-2)

**Mission Branch**: `feat/autorite-terminaux-kms`
**Created**: 2026-11-30
**Status**: Draft
**Input**: User description: "Adaptateurs réels de l'autorité des terminaux (DeviceCaPort) et du signataire des jetons d'appareil (TokenSignerPort) sur AWS KMS (SPECIFICATION §8.2, §13.2, §13.4 ; ADR-107, ADR-119 ; OP-N73, OP-N209) : jetons ES256 signés par kms:Sign (DER vers r||s), certificats clients des terminaux signés par une clé KMS selon les règles d'émission existantes, rotation sans couper les terminaux enrôlés, commande d'essai par service, garde de production levée pour ces deux ports seulement après essai réel et PR relue. Clés jamais hors du KMS ; aucun faux en production."

Un terminal de paiement s'enrôle auprès du serveur. Il reçoit alors un **certificat client**, qui l'authentifie à
chaque connexion, puis des **jetons d'appareil** de courte durée, qu'il renouvelle. Aujourd'hui, le certificat et les
jetons sont signés par des **faux**, refusés en production (OP-N73, ADR-119). Les processus public et `tag-keys`
refusent donc de démarrer en production (OP-N209), et aucun terminal ne peut être mis en service réel.

Cette mission remplace les deux faux par des adaptateurs réels dont les clés vivent dans AWS KMS. Elle réutilise
l'adaptateur KMS écrit par la mission 12b-1. Elle ne dépend pas du modèle d'argent, en refonte (OP-B3) : elle a été
décidée par le porteur le 30/11/2026 pour avancer pendant cette refonte.

Décisions du porteur du 30/11/2026 (Decision Moments de cette mission) :
1. Autorité **auto-signée**, dont la clé P-256 vit dans KMS et n'en sort jamais. AWS Private CA n'est pas retenu
   (coût). La révocation reste celle d'aujourd'hui : statut du terminal et empreinte du certificat en base.
2. Rotation **par recouvrement** :
   - la nouvelle clé signe, l'ancienne ne signe plus ;
   - les jetons de l'ancienne clé restent acceptés jusqu'à leur expiration ;
   - l'ancienne autorité reste dans la liste de confiance jusqu'à l'échéance de ses certificats ;
   - aucun terminal n'est coupé.
3. Le **processus public** détient le droit de signer, limité aux deux clés. C'est un écart de sécurité accepté, à
   consigner : voir C-006.

## Domain Language

| Terme canonique | Sens | À éviter |
|---|---|---|
| **Autorité des terminaux** | Clé et certificat qui signent le certificat client de chaque terminal à l'enrôlement | « CA » seul en prose |
| **Certificat client** | Certificat d'un terminal, qui l'authentifie à chaque connexion (TLS mutuel) | « certificat d'appareil » |
| **Jeton d'appareil** | Jeton de courte durée, signé, présenté par le terminal à chaque requête | « token », « JWT » en prose |
| **Signataire des jetons** | Clé qui signe les jetons d'appareil, identifiée par son `kid` | — |
| **Clé active** | Seule clé de son type qui signe à un instant donné | — |
| **Clé retirée** | Ancienne clé qui ne signe plus, mais dont les signatures restent acceptées pendant le recouvrement | « clé révoquée » (la révocation vise un terminal, pas une clé) |
| **Recouvrement** | Période où une clé retirée et la clé active sont acceptées ensemble | — |
| **Faux** | Implémentation de test d'un port, refusée en production | « mock » |
| **Essai réel** | Commande lancée par l'exploitant contre le vrai KMS, hors production | « test » seul (réservé aux tests automatiques) |
| **Garde de production** | Refus de démarrer en configuration de production avec un faux ou un adaptateur non essayé | — |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Enrôler un terminal avec un certificat signé dans KMS (Priority: P1)

Un terminal s'enrôle avec un code et ses preuves d'attestation, comme aujourd'hui. Le serveur lui remet un certificat
client signé par l'autorité des terminaux, dont la clé ne quitte jamais KMS. Le terminal se connecte ensuite en TLS
mutuel avec ce certificat.

**Why this priority**: sans autorité réelle, aucun terminal ne peut être enrôlé en production.

**Independent Test**: enrôler un terminal contre un KMS simulé, puis vérifier le certificat obtenu avec le certificat
public de l'autorité, et l'accepter en TLS mutuel.

**Acceptance Scenarios**:

1. **Given** une autorité active dans KMS, **When** un terminal s'enrôle avec une demande valide, **Then** il reçoit un
   certificat dont la signature se vérifie avec le certificat de l'autorité. Ce certificat respecte les règles
   d'émission actuelles : sujet imposé, clé P-256, numéro de série aléatoire de 128 bits, usage « authentification
   client ».
2. **Given** une demande de certificat non signée par sa propre clé, ou dont la clé n'est pas P-256, **When** le
   terminal s'enrôle, **Then** la demande est refusée, comme aujourd'hui, et KMS n'est jamais appelé.
3. **Given** KMS indisponible, **When** un terminal s'enrôle, **Then** l'enrôlement échoue proprement, sans état
   partiel : aucun terminal enregistré comme enrôlé, aucun code d'enrôlement consommé.

---

### User Story 2 - Délivrer et vérifier des jetons d'appareil signés dans KMS (Priority: P1)

Un terminal enrôlé obtient et renouvelle ses jetons d'appareil. Ils sont signés par la clé KMS du signataire et
vérifiés par le serveur à chaque requête.

**Why this priority**: sans signataire réel, le processus public refuse de démarrer en production.

**Independent Test**: obtenir un jeton contre un KMS simulé, puis le présenter à une route protégée. Un jeton forgé ou
modifié doit être refusé.

**Acceptance Scenarios**:

1. **Given** une clé de signature active, **When** un terminal obtient un jeton, **Then** le jeton est signé en ES256 et
   porte le `kid` de la clé active et le type attendu. Une bibliothèque standard le vérifie avec la clé publique.
2. **Given** un jeton dont la signature, le `kid`, l'algorithme ou le type ne correspondent pas, **When** il est
   présenté, **Then** il est refusé, comme aujourd'hui.
3. **Given** KMS indisponible, **When** un terminal renouvelle son jeton, **Then** le renouvellement échoue proprement :
   le jeton de renouvellement n'est pas consommé, et le terminal peut réessayer.
4. **Given** un jeton valide, **When** le serveur le vérifie, **Then** la vérification n'appelle pas KMS : la clé
   publique est connue localement.

---

### User Story 3 - Faire tourner les clés sans couper les terminaux (Priority: P2)

L'exploitant crée une nouvelle clé (d'autorité ou de jetons) et l'active. Les terminaux déjà enrôlés continuent de
fonctionner. Seuls les nouveaux enrôlements, ou les nouveaux jetons, utilisent la nouvelle clé.

**Why this priority**: une clé doit pouvoir être changée (fuite supposée, échéance) sans réenrôler le parc.

**Independent Test**: enrôler un terminal, faire tourner les deux clés, puis vérifier que l'ancien certificat et le
dernier jeton de l'ancienne clé restent acceptés, et que les nouveaux sont signés par les nouvelles clés.

**Acceptance Scenarios**:

1. **Given** un terminal enrôlé sous l'autorité A, **When** l'autorité B devient active, **Then** son certificat reste
   accepté en TLS mutuel jusqu'à son échéance, et un nouvel enrôlement reçoit un certificat signé par B.
2. **Given** un jeton signé par la clé K1, **When** K2 devient active, **Then** le jeton K1 reste accepté jusqu'à son
   expiration, et tout nouveau jeton porte le `kid` de K2.
3. **Given** une clé retirée, **When** le serveur doit signer, **Then** il ne signe jamais avec elle.
4. **Given** une clé retirée dont le recouvrement est terminé, **When** l'exploitant la sort de la liste, **Then** ses
   signatures sont refusées.

---

### User Story 4 - Passer en production après un essai réel (Priority: P1)

L'exploitant lance une commande d'essai contre le vrai KMS. Il fait ensuite relire la modification qui lève la garde de
production pour ces deux services seulement. Les processus public et `tag-keys` peuvent alors démarrer en production.

**Why this priority**: c'est le but de la mission, lever OP-N73.

**Independent Test**: démarrer les processus en configuration de production avec un faux, puis avec un adaptateur réel
non levé, puis avec l'adaptateur levé.

**Acceptance Scenarios**:

1. **Given** une configuration de production, **When** un processus porte le faux de l'autorité ou du signataire,
   **Then** il refuse de démarrer en nommant le service, comme aujourd'hui.
2. **Given** l'adaptateur réel non encore levé, **When** le processus démarre en production, **Then** il refuse en
   nommant le service.
3. **Given** l'adaptateur réel levé, **When** le processus démarre en production avec ses réglages, **Then** il démarre.
   Les autres services non levés restent refusés.
4. **Given** la commande d'essai et un KMS joignable, **When** l'exploitant la lance hors production, **Then** elle
   signe un certificat et un jeton d'essai avec les vraies clés, les vérifie, et affiche un compte rendu sans aucun
   secret. En production, la commande refuse de tourner.

---

### Edge Cases

- Le certificat de l'autorité ne correspond pas à la clé KMS déclarée : le processus refuse de démarrer.
- Une clé KMS est désactivée, ou n'est pas P-256 : le démarrage est refusé, ou l'essai échoue en le disant.
- La signature renvoyée par KMS est malformée ou ne se vérifie pas : rien n'est remis au terminal.
- L'échéance demandée pour un certificat de terminal dépasse celle de l'autorité active : la demande est refusée.
- Deux clés actives déclarées en même temps : le démarrage est refusé.
- Un jeton porte le `kid` d'une clé sortie de la liste : il est refusé, sans appel à KMS.
- KMS est lent : la limite de temps de l'enrôlement et du renouvellement s'applique, et l'échec est propre.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|---|---|---|---|---|---|---|
| FR-001 | Autorité réelle dans KMS | En tant qu'exploitant, je veux que le certificat client d'un terminal soit signé par une clé P-256 de KMS, sous un certificat d'autorité auto-signé, afin qu'aucune clé d'autorité n'existe hors de KMS. | High | Open | [build] | no |
| FR-002 | Règles d'émission inchangées | En tant que porteur, je veux que l'autorité réelle applique exactement les règles d'émission actuelles (sujet imposé, clé P-256, série aléatoire, extensions imposées, CSR vérifié avant tout appel à KMS), afin que le passage au réel n'élargisse rien. | High | Open | [ratchet] | no |
| FR-003 | Signataire réel dans KMS | En tant qu'exploitant, je veux que les jetons d'appareil soient signés en ES256 par une clé P-256 de KMS, la signature de KMS étant convertie au format attendu par les jetons, afin qu'aucune clé de jetons n'existe hors de KMS. | High | Open | [build] | no |
| FR-004 | Vérification locale | En tant que porteur, je veux que la vérification d'un jeton se fasse avec des clés publiques connues localement, sans appel à KMS, afin que chaque requête ne dépende pas de KMS. | High | Open | [build] | no |
| FR-005 | Concordance au démarrage | En tant que porteur, je veux qu'un processus refuse de démarrer si une clé KMS déclarée est absente, désactivée, d'un autre type que P-256, ou ne correspond pas au certificat d'autorité déclaré, afin qu'une erreur de réglage se voie au démarrage et non à l'enrôlement. | High | Open | [build] | no |
| FR-006 | Recouvrement des autorités | En tant qu'exploitant, je veux déclarer une autorité active et des autorités retirées : la seule active signe, et toutes restent dans la liste de confiance du TLS mutuel, afin de changer d'autorité sans couper les terminaux enrôlés. | Medium | Open | [build] | no |
| FR-007 | Recouvrement des clés de jetons | En tant qu'exploitant, je veux déclarer une clé de jetons active et des clés retirées : la seule active signe, et les jetons de toutes les clés déclarées sont acceptés, afin de changer de clé sans couper les terminaux. | Medium | Open | [build] | no |
| FR-008 | Une seule clé active | En tant que porteur, je veux que le démarrage soit refusé si zéro ou plus d'une clé active est déclarée pour un même usage, afin d'éviter toute ambiguïté sur la clé qui signe. | High | Open | [build] | no |
| FR-009 | Échec propre | En tant que terminal, je veux qu'une indisponibilité, une lenteur ou une réponse invalide de KMS fasse échouer l'enrôlement ou le renouvellement sans état partiel (code d'enrôlement et jeton de renouvellement non consommés), afin de pouvoir réessayer. | High | Open | [build] | no |
| FR-010 | Commandes d'essai | En tant qu'exploitant, je veux une commande d'essai pour l'autorité et une pour le signataire, qui signent et vérifient contre le vrai KMS hors production, refusent de tourner en production, et n'affichent aucun secret, afin de prouver chaque service avant de le lever. | High | Open | [build] | no |
| FR-011 | Garde de production levée service par service | En tant que porteur, je veux que l'autorité et le signataire réels restent refusés en production jusqu'à leur ajout, par une modification relue, à la liste des services levés, et que les faux restent toujours refusés, afin que la levée suive un essai réel. | High | Open | [build] | no |
| FR-012 | Échéance bornée par l'autorité | En tant que porteur, je veux qu'un certificat de terminal ne puisse pas expirer après le certificat de l'autorité qui le signe, afin qu'aucun certificat ne survive à son autorité. | Medium | Open | [build] | no |
| FR-013 | Création des clés par l'administration | En tant qu'exploitant, je veux créer les clés P-256 de l'autorité et des jetons par la commande d'administration des clés existante, puis produire le certificat auto-signé de l'autorité avec la clé KMS, afin qu'aucune étape ne fasse sortir une clé de KMS. | Medium | Open | [build] | no |
| FR-014 | Consignation de l'écart de signature | En tant que porteur, je veux que l'écart C-006 (droit de signer détenu par le processus public) ait son point ouvert, son ADR et un test qui échoue si le droit s'élargit à d'autres clés ou à d'autres processus, afin que la dette soit nommée (règle 3 de `CLAUDE.md`). | High | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|---|---|---|---|---|---|
| NFR-001 | Aucun réseau en test | 0 appel réseau vers AWS pendant les tests automatiques : KMS est simulé localement, comme dans la 12b-1. | Fiabilité | High | Open |
| NFR-002 | Coût de la vérification | La vérification d'un jeton ajoute moins de 1 ms en médiane par rapport au faux, sur 1 000 vérifications (aucun appel réseau). | Performance | Medium | Open |
| NFR-003 | Délai d'enrôlement | Avec un KMS simulé qui répond en 50 ms, l'enrôlement complet reste sous 1 s au 95e centile sur 100 enrôlements. | Performance | Medium | Open |
| NFR-004 | Limite de temps KMS | Un appel de signature à KMS est abandonné au-delà de 5 s (réglable), et l'échec est propre (FR-009). | Fiabilité | High | Open |
| NFR-005 | Rien de secret dans les journaux | 0 clé privée, jeton complet ou identifiant de connexion AWS dans les journaux, les réponses d'erreur et la sortie des commandes d'essai, vérifié par test. | Sécurité | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|---|---|---|---|---|---|
| C-001 | Contrat d'API stable | `openapi.yaml` ne change que par un ajout rétrocompatible décidé par le porteur le 30/11/2026 (D5 du plan) : réponse `503 SERVICE_UNAVAILABLE` (réessayer) sur `enrollDevice` et `refreshDeviceToken`. Rien d'autre ne change. | Contrat | High | Open |
| C-002 | Clés jamais hors de KMS | Aucune clé privée de l'autorité ou des jetons n'est générée, lue ou stockée hors de KMS, ni dans le code, l'environnement ou un fichier (SPEC §13.2). | Sécurité | High | Open |
| C-003 | Réutiliser l'adaptateur KMS de la 12b-1 | Les appels à KMS passent par les ports et l'adaptateur existants (`SignPort`, `KeyAdminPort`). Toute nouvelle dépendance suit `docs/08-pile-logicielle.md`. | Architecture | High | Open |
| C-004 | Aucun faux en production | Les faux restent refusés au démarrage en production, et le test qui le prouve reste en place (règle 2 de `CLAUDE.md`). | Sécurité | High | Open |
| C-005 | Hors périmètre | Autorité et clés de la passerelle (OP-N100, OP-N101), serveur d'identité OIDC, envoi des codes, et tout ce qui touche à l'argent (OP-B3) ne sont pas modifiés. | Périmètre | High | Open |
| C-006 | Écart accepté : signature par le processus public | Le processus public détient `kms:Sign` sur les deux clés actives et retirées de cette mission, et sur aucune autre. Risque : une API compromise peut faire signer des certificats et des jetons tant qu'elle reste compromise, sans pouvoir emporter les clés. Décision du porteur du 30/11/2026, consignée par FR-014. | Sécurité | High | Open |
| C-007 | Révocation inchangée | La révocation d'un terminal reste fondée sur son statut et l'empreinte de son certificat en base ; aucune liste de révocation ni OCSP n'est ajouté. | Périmètre | Medium | Open |

### Key Entities *(include if the mission involves data)*

- **Autorité des terminaux** : référence de clé KMS, certificat public auto-signé, état (active ou retirée), échéance.
- **Clé de jetons** : référence de clé KMS, `kid`, clé publique, état (active ou retirée).
- **Liste des services levés** : services réels autorisés en production après essai (existe depuis la 12b-1).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Les processus public et `tag-keys` démarrent en configuration de production avec les adaptateurs réels levés, et 100 % refusent avec un faux ou un adaptateur non levé, en nommant le service. — [build] · no-op passable: no
- **SC-002**: 100 % des certificats et des jetons émis pendant les tests se vérifient avec les seules clés publiques, et 100 % des certificats et jetons forgés ou modifiés sont refusés. — [build] · no-op passable: no
- **SC-003**: Après une rotation des deux clés, 100 % des terminaux enrôlés avant la rotation restent acceptés jusqu'à l'échéance de leur certificat ou de leur jeton, sans réenrôlement. — [build] · no-op passable: no
- **SC-004**: 0 clé privée de l'autorité ou des jetons n'existe hors de KMS : aucune dans le dépôt, l'environnement ou les fichiers de réglage de production. — [build] · no-op passable: no
- **SC-005**: OP-N73 est levé côté code, en attente de l'essai réel, et l'écart C-006 a son point ouvert, son ADR et son test de borne. — [build] · no-op passable: no

## Assumptions

- Le certificat de l'autorité est valable 5 ans par défaut (réglable). Il est toujours plus long que la durée maximale d'un certificat de terminal (`DEVICE_CERT_VALIDITY_DAYS`, 730 jours au plus).
- La durée de vie des jetons d'appareil et des certificats des terminaux ne change pas.
- La région AWS reste `eu-west-3` provisoire (OP-N11) et se règle par configuration.
- Le compte AWS de l'essai réel n'est pas disponible pendant la mission : l'essai est lancé par l'exploitant après la mission, comme pour la 12b-1.
- Les terminaux déjà enrôlés en test sous l'autorité factice ne sont pas migrés : en production, aucun terminal n'a encore été enrôlé.
- La passerelle locale garde son propre signataire et sa propre autorité (OP-N100, OP-N101), hors de cette mission.
