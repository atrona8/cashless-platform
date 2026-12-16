# Spécification de mission : Corrections issues de l'audit UI/UX du back-office (mission AU)

**Mission** : `corrections-audit-01M9XGQ7` · **Branche** : `feat/corrections-audit` · **Créée** : 15/12/2026
**Sources** :
- Audit UI/UX du back-office : `docs/audit-ui-ux/` (rapport `AUDIT_UI_UX_BACK-OFFICE.md`, `PLAN_CORRECTION.md`,
  `SCENARIOS_TEST.md`, `ecrans_manquants.json`) ; PR #69 (audit, fusionnée) ; PR #68 (corrections du collaborateur,
  en brouillon, branche `fix/audit-au7-coque`).
- `PRD.md` §2.10 (puces « Audit UI/UX » et « Mission AU ») ; section « Mission AU » de `PROMPTS-A-ENVOYER.md`.
- Rapport de revue post-fusion de la mission E (`kitty-specs/personnel-droits-01M9R1ES/mission-review-report.md`).

**Décisions du porteur (15/12/2026)** :
- Q-C, sortie de liste noire : la fusion actuelle est gardée (`DM-01M9XGR062A96RCW1XRQ0M2M57`).
- Q-E, autorité de débit : hors V1 (`DM-01M9XGR7KY0A5ZHXPCZKJZ5M1N`).
- Q-F, branche des maquettes v2 : la fermer (`DM-01M9XGREZRM4D5Z299EJ8WX5MG`).
- Q-G, opérations du guichet : au terminal seulement (`DM-01M9XGRPAFYM320WS2X2SYJBS4`).
- Règles de redevance : comme le contrat, par un `PLATFORM_ADMIN` seul (`DM-01M9XHA3BQDMH8B8653YF3XP5V`).
- Format des montants : FCFA (`DM-01M9XHAAPA4SX7NWEX3EY9NSV4`).
- Décisions prises avant cette spécification : menu en 7 thèmes ; écarts de la PR #68 acceptés, à condition d'ajouter
  la réactivation ; reprise de la PR #68 par l'agent après la mission E ; l'organisateur lit les vendeurs de ses
  commerçants internes (DRIFT-2) ; les suites de la revue de E entrent dans AU.

## Contexte et objectif

L'audit du 15/12/2026 a relevé dans le back-office :
- **des tâches impossibles** : inviter le premier administrateur d'un prestataire ou d'un commerçant, régler un plafond
  hors ligne, modifier une fiche ;
- **des tâches introuvables** : Identité et SMS, résultat d'un import de journal ;
- **des écrans en double** : deux accueils, trois endroits pour les mêmes réglages ;
- **des opérations du contrat sans écran** : 52 sur 228.

Une partie des corrections est déjà codée par un collaborateur (PR #68). D'autres étaient rattachées aux missions F, G
et H.

Cette mission livre **toutes les corrections encore à faire**, de sorte que chaque administrateur trouve et accomplisse
ses tâches au back-office, puis **revérifie** tous les scénarios de l'audit. Elle ne crée aucune règle métier nouvelle :
elle sert ce que le contrat permet déjà, avec une seule exception, décidée par le porteur (DRIFT-2 : l'organisateur lit
les vendeurs de ses commerçants internes).

## Langage du domaine

| Terme canonique | Sens | À éviter |
|---|---|---|
| Thème du menu | L'un des 7 groupes de la barre latérale, dans cet ordre : Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages (« Mon compte » en bas) | « section », « groupe main » |
| Invitation | Création du compte d'un administrateur, avec un lien envoyé par e-mail ; l'invité choisit son mot de passe | « création d'utilisateur » (ambigu avec le personnel de terrain) |
| Fiche | La page d'une partie (prestataire, organisateur, commerçant, participation, point de vente), consultable et modifiable selon le rôle | « détail », « profil » |
| Écran hors maquette | Un écran codé sans fiche dans `screens.json` (BO-01 à BO-17) | — |
| Défaut UX-nnn | Un constat numéroté du rapport d'audit | — |
| Scénario CU-nn | Un cas d'usage de `SCENARIOS_TEST.md` | — |

## Scénarios utilisateur et tests *(obligatoire)*

### Récit 1 — Chaque administrateur invite et retire ses administrateurs (Priorité : P1)

Un `PLATFORM_ADMIN` ouvre la fiche d'un prestataire, onglet Administrateurs, et invite son premier `OPERATOR_ADMIN`.
De la même façon :
- un `OPERATOR_ADMIN` invite deux `ORGANIZER_ADMIN` depuis la fiche de l'organisateur ;
- un `ORGANIZER_ADMIN` désigne le premier administrateur d'un commerçant en le créant ;
- un `MERCHANT_ADMIN` invite et retire les administrateurs de son commerçant.

L'invité reçoit un lien valable 72 h ; une invitation expirée se renvoie. Le retrait demande une confirmation qui en
dit les conséquences ; le dernier administrateur d'une organisation ne se retire pas sans avertissement.

**Tests indépendants** : scénarios CU-02, CU-04, CU-07, CU-09 et CU-22, avec deux comptes par rôle. Un autre
commerçant ou un autre organisateur reçoit 404.

### Récit 2 — Le menu mène à chaque tâche en deux clics (Priorité : P1)

Quel que soit le rôle, la barre présente les mêmes thèmes dans le même ordre. Chaque tâche fréquente de
`SCENARIOS_TEST.md` s'atteint en deux clics depuis l'accueil du rôle. Identité et SMS est au menu de la plateforme.
Il n'y a qu'un accueil par rôle, et un seul endroit par réglage.

**Tests indépendants** : un test automatique vérifie qu'aucune route n'est sans entrée de menu ni lien entrant ; un
parcours mesure le nombre de clics par tâche.

### Récit 3 — Les réglages et fiches se modifient là où on les lit (Priorité : P1)

Les écritures suivantes se font depuis l'écran qui les montre :
- **le prestataire** règle son plafond hors ligne ; **l'organisateur** règle sa politique hors ligne ;
- **la plateforme** crée ou remplace une règle de redevance, et ajoute, modifie ou retire un modèle de téléphone ;
- **le prestataire** crée une version de ses correspondances comptables et relance un travail de clé ;
- **l'organisateur** édite un lot de bracelets (codes de rattachement, rattrapage du préchargement) ;
- **les fiches** (prestataire, organisateur, commerçant, participation, point de vente) se modifient au rôle que
  prévoit le contrat ;
- **le catalogue** se modifie et se délègue.

**Tests indépendants** : pour chaque écriture, un essai réussi au bon rôle, un essai refusé à un autre rôle, et un
essai refusé chez un autre prestataire ou organisateur.

### Récit 4 — La clôture et le terrain montrent ce qui manque (Priorité : P2)

Avant de demander le règlement, l'organisateur voit les terminaux qui n'ont pas encore remonté leurs lots hors ligne.
Le superviseur voit le résultat de l'import de journal d'un terminal. Le payeur voit le justificatif du versement unique
au prestataire. Les listes ouvrent le détail d'un paiement, d'un vendeur, d'une recharge PSP, d'une participation et
d'un point de vente.

**Tests indépendants** : CU-13, CU-16, CU-19 ; chaque bloc a ses états vide, en cours et erreur.

### Récit 5 — L'organisateur voit les vendeurs de ses commerçants internes (Priorité : P2)

L'organisateur crée déjà les vendeurs de ses commerçants internes et règle leur PIN. Désormais, il les liste et ouvre
leur fiche depuis son menu, et rien de plus : il ne voit ni les vendeurs d'un commerçant externe ni ceux d'un autre
organisateur.

**Tests indépendants** : la liste et la fiche réussissent pour un commerçant interne ; 404 pour un commerçant externe
ou un autre organisateur, sans oracle.

### Récit 6 — Les comptes du personnel restent cohérents malgré une panne du serveur d'identité (Priorité : P2)

Si le serveur d'identité échoue pendant la création du compte d'un caissier ou pendant une réactivation, le système
finit par rattraper l'écart, sans bloquer la personne en silence. Le délai réseau vers le royaume des terminaux est
garanti par un test. Une coupure du processus des PIN après l'enregistrement ne laisse pas le vendeur avec un PIN qu'il
ne connaît pas.

**Tests indépendants** : une panne simulée après la création chez le serveur d'identité est rattrapée à la passe
suivante ; une réactivation dont l'appel au serveur d'identité échoue est rattrapée ; le test du délai échoue si le
délai disparaît.

### Récit 7 — Tous les scénarios de l'audit passent (Priorité : P1)

Les 31 scénarios de `SCENARIOS_TEST.md` sont joués de bout en bout avec deux comptes par rôle. L'accessibilité
(clavier, focus, contraste AA) est contrôlée sur tous les écrans. Le rapport d'audit est mis à jour : chaque défaut
UX-nnn est levé, ou rattaché à une mission nommée avec sa raison.

**Tests indépendants** : la suite de scénarios et la suite d'accessibilité passent en CI.

### Cas limites

- **Invitation déjà acceptée** : renvoyer l'invitation rend 409, avec le message « déjà activée ».
- **Dernier administrateur** : retirer le dernier administrateur d'un organisateur ou d'un commerçant affiche un
  avertissement explicite. Le dernier `OPERATOR_ADMIN` d'un prestataire est refusé par la base (garde existante de la
  mission E).
- **Écriture concurrente** : deux personnes modifient la même fiche ; la seconde reçoit 409 et relit la fiche.
- **Connexion perdue pendant une saisie** : le bandeau s'affiche, les boutons d'écriture sont désactivés, et la saisie
  n'est pas perdue.
- **Lot de bracelets d'un événement clos** : l'écran est en lecture seule.
- **Écran du grand livre de l'app** : tant que le serveur de la mission H n'est pas livré, l'écran reste en lecture
  seule et le dit.
- **Réactivation d'une personne qui a d'autres rôles que `OPERATOR_ADMIN`** : un `PLATFORM_ADMIN` reçoit le refus
  neutre, y compris sans session de prestataire (DRIFT-1).

## Exigences *(obligatoire)*

### Exigences fonctionnelles

| ID | Titre | Récit utilisateur | Priorité | Statut | Livraison | Passable sans rien faire ? |
|----|-------|-------------------|----------|--------|-----------|----------------------------|
| FR-001 | Reprise de la PR #68 | En tant que porteur, je veux les corrections déjà codées par le collaborateur (invitation, retrait, désactivation, renvoi, menu en 7 thèmes, coque, catalogue, lisibilité, règlement et clôture à deux, renommage du plafond de caution) dans `main`. Les numéros d'ADR, d'OP et de migration pris par la mission E sont renumérotés, une seule désactivation est gardée (celle de E), la réactivation est obligatoire, et chaque écart accepté est consigné sous son nouveau numéro. | Haute | Ouvert | [build] | no — la PR #68 n'est pas dans `main` ; ses écrans et ses tests n'existent pas sur la branche de départ |
| FR-002 | Inviter les administrateurs | En tant que `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` ou `MERCHANT_ADMIN`, j'invite les administrateurs que je gère depuis leur fiche (PLT-03, OPE-04, ORG-07, MCH-08) ; l'invité reçoit un lien par e-mail. | Haute | Ouvert | [build] | no — UX-001 à UX-004 : aucun de ces quatre emplacements n'invite aujourd'hui |
| FR-003 | Renvoyer et retirer | En tant qu'administrateur, je renvoie une invitation expirée et je retire un administrateur avec une confirmation qui dit les conséquences ; le dernier administrateur d'une organisation est signalé avant le retrait. | Haute | Ouvert | [build] | no — UX-012 : aucun renvoi hors caissiers aujourd'hui |
| FR-004 | Menu en 7 thèmes | En tant qu'utilisateur de tout rôle, je vois les mêmes thèmes dans le même ordre ; aucune route n'est sans entrée de menu ni lien entrant ; Identité et SMS est au menu de la plateforme. | Haute | Ouvert | [build] | no — UX-010, UX-025 : le groupe « main » mélange les thèmes et PLT-09 n'a pas d'entrée |
| FR-005 | Un seul accueil, un seul endroit par réglage | En tant qu'utilisateur, je n'ai qu'un accueil par rôle (BO-01 fondu dans les accueils) et un seul écran par réglage (BO-06 à BO-08 fondus avec OPE-07, ORG-04, PLT-05 ; BO-16 dans ORG-20) ; BO-09 à BO-11 s'appellent « Prestataires de paiement ». | Moyenne | Ouvert | [build] | no — UX-026 : deux accueils et trois endroits pour les réglages aujourd'hui |
| FR-006 | Connexion perdue et session expirée | En tant qu'utilisateur, je vois « Connexion perdue. Les données affichées datent de HH:MM. » et les boutons d'écriture se désactivent ; une session expirée me ramène à la connexion, puis à la page où j'étais. | Haute | Ouvert | [build] | no — UX-011 : aucun bandeau aujourd'hui |
| FR-007 | Plafonds hors ligne et politique de l'organisateur | En tant qu'`OPERATOR_ADMIN`, je règle le plafond hors ligne de mon prestataire ; en tant qu'`ORGANIZER_ADMIN`, la politique hors ligne de mon organisation ; avec la règle à deux livrée par FR-001. | Haute | Ouvert | [build] | no — UX-015 : `setOfflineCeiling` et `setOrganizerOfflinePolicy` n'ont aucun écran |
| FR-008 | Terminaux à remonter avant le règlement | En tant qu'`ORGANIZER_ADMIN`, je vois dans la clôture (ORG-17) les terminaux qui n'ont pas remonté leurs lots, avant de demander le règlement. | Haute | Ouvert | [build] | no — UX-019 : `getEventDeviceSyncStatus` n'a aucun écran |
| FR-009 | Justificatif du versement unique | En tant que payeur ou bénéficiaire du versement unique au prestataire (OPE-09, PLT-07), j'ouvre son justificatif depuis la ligne du versement. | Moyenne | Ouvert | [build] | no — UX-023 : `getOperatorPayoutJustification` n'a aucun écran |
| FR-010 | Grand livre de l'app | En tant qu'`OPERATOR_ADMIN`, je fais depuis OPE-12 les actions à deux du grand livre de l'app que le serveur de la mission H expose ; sans ce serveur, l'écran est en lecture seule et le dit. | Moyenne | Ouvert | [build] | no — UX-024 : l'écran est en lecture seule, sans message |
| FR-011 | Message de `APP_USE_NOT_ALLOWED` | En tant qu'utilisateur, je lis un message clair en cinq langues quand l'erreur `APP_USE_NOT_ALLOWED` survient. | Basse | Ouvert | [build] | no — UX-040 : le code n'a pas de message |
| FR-012 | Fiches modifiables | En tant que rôle prévu par le contrat, je modifie la fiche d'un prestataire, d'un organisateur, d'un commerçant, d'une participation et le nom d'un point de vente depuis la fiche. | Haute | Ouvert | [build] | no — UX-014 : ces cinq opérations n'ont aucun écran |
| FR-013 | Catalogue modifiable et délégué | En tant qu'administrateur du catalogue, je modifie et désactive catégories et articles, je consulte une version, et je règle la délégation du catalogue d'un point de vente. | Haute | Ouvert | [folded] | no — livré par FR-001 (AU-5 de la PR #68), vérifié par CU-20 |
| FR-014 | Règles de redevance | En tant que `PLATFORM_ADMIN`, je liste, crée et remplace les règles de redevance d'un prestataire (PLT-12), et j'ouvre une ligne de redevance ; seul, journalisé, comme le contrat. | Moyenne | Ouvert | [build] | no — UX-016 : aucun écran |
| FR-015 | Correspondances comptables | En tant qu'`OPERATOR_ADMIN`, je consulte et crée une version des correspondances comptables (OPE-19) ; l'`ORGANIZER_ADMIN` les consulte. | Moyenne | Ouvert | [build] | no — UX-017 : aucun écran |
| FR-016 | Lots de bracelets | En tant qu'`ORGANIZER_ADMIN`, je modifie un lot, je commande ses codes de rattachement, j'importe les associations et je lance le rattrapage du préchargement (ORG-13b). | Moyenne | Ouvert | [build] | no — UX-018 : quatre opérations sans écran |
| FR-017 | Modèles de téléphone | En tant que `PLATFORM_ADMIN`, j'ajoute, modifie et retire un modèle de téléphone (BO-05). | Basse | Ouvert | [build] | no — UX-020 : BO-05 est en lecture seule |
| FR-018 | Travaux de clé | En tant qu'`OPERATOR_ADMIN`, je relance un travail de clé en échec et je consulte les contrôles quotidiens (OPE-08). | Moyenne | Ouvert | [build] | no — UX-021 : aucun écran |
| FR-019 | Import de journal | En tant que `SUPERVISOR` ou `ORGANIZER_ADMIN`, je vois le résultat d'un import de journal d'un terminal (SUP-04). | Moyenne | Ouvert | [build] | no — UX-022 : `getDeviceJournalImport` n'a aucun écran |
| FR-020 | Lectures de détail | En tant que rôle prévu par le contrat, j'ouvre depuis les listes le détail d'un paiement, d'un vendeur, d'une recharge PSP, d'une participation et d'un point de vente. | Moyenne | Ouvert | [build] | no — UX-046 : ces cinq lectures n'ont aucun écran |
| FR-021 | Lecture des vendeurs par l'organisateur | En tant qu'`ORGANIZER_ADMIN`, je liste et j'ouvre les vendeurs des commerçants internes de mon organisateur, depuis mon menu ; un commerçant externe ou un autre organisateur rend 404. | Haute | Ouvert | [build] | no — DRIFT-2 : `listVendors` et `getVendor` refusent l'`ORGANIZER_ADMIN` aujourd'hui |
| FR-022 | Borne de la réactivation par la plateforme | En tant que porteur, je veux qu'un `PLATFORM_ADMIN` ne réactive qu'une personne dont tous les rôles actifs sont `OPERATOR_ADMIN`, même sans session de prestataire (ADR-371). | Haute | Ouvert | [build] | no — DRIFT-1 : sans session de prestataire, un profil mixte est réactivé aujourd'hui |
| FR-023 | Compte miroir rattrapé | En tant que caissier, si le serveur d'identité crée mon compte mais que l'enregistrement échoue, le rattrapage retrouve le compte au prochain passage ; l'activation ne reste pas bloquée en silence. | Moyenne | Ouvert | [build] | no — RISK-1 : le compte orphelin n'est jamais retrouvé aujourd'hui |
| FR-024 | Réactivation rattrapée dans le serveur d'identité | En tant qu'administrateur, une réactivation dont l'appel au serveur d'identité a échoué est rattrapée automatiquement, et l'échec reste visible jusque-là. | Moyenne | Ouvert | [build] | no — RISK-2 : seule une alerte est écrite aujourd'hui |
| FR-025 | PIN cohérent après une coupure | En tant que vendeur, une coupure entre l'API et le processus des PIN, survenue après l'enregistrement, ne me laisse pas avec un PIN changé ou un code consommé sans le savoir : la réponse est rejouable, ou l'état m'est indiqué. | Moyenne | Ouvert | [build] | no — RISK-4 : erreur rendue alors que le changement est validé |
| FR-026 | Liste noire, autorité de débit, guichet | En tant que porteur, je veux les décisions Q-C, Q-E et Q-G appliquées : un lien depuis le poste du superviseur vers la sortie de liste noire (recherche, puis fiche du bracelet) ; ni écran d'autorité de débit ni opérations du guichet au back-office, avec la raison écrite dans le rapport d'audit. | Basse | Ouvert | [build] | no — le poste du superviseur n'a pas ce lien et le rapport ne porte pas ces décisions |
| FR-027 | Carte et branche des maquettes | En tant que porteur, je veux la carte PDF des écrans régénérée avec les numéros d'ADR actuels, une fiche `screens.json` et une maquette pour chaque écran nouveau ou gardé hors maquette, et la branche `feat/back-office-maquettes-v2` fermée après vérification. | Basse | Ouvert | [build] | no — UX-042, UX-043 et la branche sont ouverts aujourd'hui |
| FR-028 | Revérification de l'audit | En tant que porteur, je veux les 31 scénarios de `SCENARIOS_TEST.md` joués de bout en bout et le rapport d'audit mis à jour : chaque UX-nnn levé, ou rattaché à une mission nommée. | Haute | Ouvert | [build] | no — les scénarios ne sont pas automatisés et le rapport date d'avant les corrections |

### Exigences non fonctionnelles

| ID | Titre | Exigence | Catégorie | Priorité | Statut |
|----|-------|----------|-----------|----------|--------|
| NFR-001 | Deux clics | Chaque tâche fréquente de `SCENARIOS_TEST.md` s'atteint en 2 clics au plus depuis l'accueil du rôle (mesuré par le parcours automatique, 100 % des tâches listées). | Ergonomie | Haute | Ouvert |
| NFR-002 | Accessibilité | 0 violation axe-core de niveau « serious » ou « critical » sur 100 % des écrans servis ; navigation au clavier possible sur chaque fenêtre ; contraste AA. | Accessibilité | Haute | Ouvert |
| NFR-003 | Cinq langues | 0 clé manquante en fr, en, es, it et pt (tests i18n du back-office). | Langues | Haute | Ouvert |
| NFR-004 | États des écrans | Chaque écran nouveau ou complété a ses états vide, chargement, erreur, 409 et lecture seule, vérifiés par un test d'interface (100 % des écrans touchés). | Qualité | Haute | Ouvert |
| NFR-005 | Cloisonnement | Chaque opération nouvellement servie a un cas dans les balayages d'isolement : un autre prestataire, organisateur ou commerçant reçoit 404, sans oracle (100 % des opérations touchées). | Sécurité | Haute | Ouvert |
| NFR-006 | Rattrapage | Un compte miroir orphelin ou une réactivation non propagée est rattrapé en 2 passes au plus du travailleur de rapprochement (FR-023, FR-024). | Fiabilité | Moyenne | Ouvert |
| NFR-007 | Délai réseau garanti | Un test échoue si le délai d'un appel au serveur d'identité des terminaux disparaît ou dépasse 15 s. | Fiabilité | Moyenne | Ouvert |

### Contraintes

| ID | Titre | Contrainte | Catégorie | Priorité | Statut |
|----|-------|------------|-----------|----------|--------|
| C-001 | Sources normatives | Les tests exécutables priment, puis le schéma SQL, `openapi.yaml` et `sync_protocol.md`, puis la SPECIFICATION, puis `PRD.md` (SPECIFICATION §0.3) ; toute contradiction est signalée au porteur. | Méthode | Haute | Ouvert |
| C-002 | Contrat stable | Les écrans implémentent ce que `openapi.yaml` déclare. Seul ajout prévu : `ORGANIZER_ADMIN` dans les `x-roles` de `listVendors` et `getVendor` (décision du 15/12/2026) ; trois opérations dédiées aux administrateurs du commerçant (MCH-08, décision du 16/12/2026, ADR-380, WP16) ; le champ en lecture seule `StaffUser.kc_sync_pending` (A8, décision du 16/12/2026, ADR-381, WP18). Tout autre ajout, rétrocompatible, est soumis au porteur avant d'être codé. | Contrat | Haute | Ouvert |
| C-003 | Sécurité | Tout écart qui affaiblit la sécurité est soumis au porteur avant le code ; un écart qui la renforce se fait, puis se consigne (règle 1 de `CLAUDE.md`). Les écarts de la PR #68 déjà acceptés sont consignés sous leurs nouveaux numéros, avec un test de borne. | Sécurité | Haute | Ouvert |
| C-004 | Aucun faux en production | Aucun faux nouveau, ou chacun refusé en configuration de production, avec un test (règle 2). | Sécurité | Haute | Ouvert |
| C-005 | Fichiers générés | Les `.sql` générés de `packages/ledger-sql/` ne sont jamais modifiés à la main ; les types du contrat (TypeScript et Dart), `operation-roles.ts` et `audit-codes.ts` sont régénérés. | Méthode | Haute | Ouvert |
| C-006 | Maquette avant code | Chaque écran nouveau (PLT-12, OPE-19, ORG-13b) a sa fiche `screens.json` et sa maquette avant son code. | Méthode | Moyenne | Ouvert |
| C-007 | Hors périmètre fermé | Rien n'est codé pour Q-C (écran dédié), Q-E (autorité de débit) ni Q-G (guichet au back-office) ; le format des montants reste « FCFA » (UX-048 clos). G garde les rappels, l'escalade, `liaison_drift` et les alertes d'OPE-01 ; H garde le serveur du grand livre de l'app ; F et P gardent le 403 opposé au `PLATFORM_ADMIN` sur le justificatif (OP-N237). | Périmètre | Haute | Ouvert |

### Entités clés

- **Écran** : identifiant de la carte (PLT-, OPE-, ORG-, SUP-, MCH-, COM-, BO-), thème du menu, rôles, états.
- **Invitation** : personne invitée, rôle, portée, état (envoyée, expirée, activée), date d'expiration.
- **Règle de redevance** : portée, payeur, bénéficiaire, assiette, taux, montant fixe, minimum, maximum, période de
  validité.
- **Correspondance comptable** : version, lignes compte par compte.
- **Lot de bracelets** : codes de rattachement, associations, préchargement.
- **Défaut UX-nnn** : état (levé, rattaché à une mission) et preuve.

## Critères de succès *(obligatoire)*

### Résultats mesurables

- **SC-001** : les 31 scénarios CU-01 à CU-31 passent de bout en bout avec deux comptes par rôle (aujourd'hui 5 sont
  BLOQUÉS et 24 NON VÉRIFIABLES). — [build] · no-op passable: no
- **SC-002** : 100 % des opérations du contrat de l'audit §4.1 marquées « écran à créer ou compléter » ont un appel
  dans l'interface, ou une décision écrite « hors back-office » avec la mission qui les porte. — [build] · no-op
  passable: no
- **SC-003** : 0 route sans entrée de menu ni lien entrant ; chaque tâche fréquente en 2 clics au plus. — [build] ·
  no-op passable: no
- **SC-004** : 0 violation d'accessibilité grave ou critique sur l'ensemble des écrans servis. — [build] · no-op
  passable: no
- **SC-005** : chaque défaut UX-nnn du rapport est marqué « levé » ou rattaché à une mission nommée, sans exception.
  — [build] · no-op passable: no
- **SC-006** : les suites de la revue de la mission E (DRIFT-1, DRIFT-2, RISK-1 à RISK-4) sont closes, chacune avec
  un test qui échoue si la correction est retirée. — [build] · no-op passable: no

## Hypothèses et dépendances

- **Mission E dans `main`** (PR #70) : la règle « qui gère qui », la désactivation et la réactivation existent déjà ;
  la PR #68 s'aligne sur elles.
- **Envoi des e-mails d'invitation** : il passe par le SMTP de Keycloak, à configurer avant le premier événement ;
  dans les tests, l'envoi est simulé.
- **Écran du grand livre de l'app (FR-010)** : il dépend du serveur de la mission H. Si AU se termine avant H, l'écran
  reste en lecture seule avec un message, et le lot d'actions est reporté à H.
- **Renumérotation (FR-001)** : elle suit une table de correspondance explicite (ancien numéro vers nouveau). Les tests
  de consignation (`consignation.spec.ts`) échouent si un numéro est oublié.
- **Les scénarios de l'audit** sont joués sur l'environnement de test, avec des comptes semés et deux comptes par rôle.

## Hors du périmètre

- Écran dédié de sortie de liste noire (Q-C), écran de l'autorité de débit (Q-E, V2), opérations du guichet au
  back-office (Q-G).
- Changement du format des montants (« FCFA » gardé).
- Règle à deux pour les règles de redevance (le contrat est gardé).
- Rappels, escalade, `liaison_drift` et alertes de la clôture (mission G) ; serveur du grand livre de l'app (mission
  H) ; calendrier et validation des versements (mission F).
