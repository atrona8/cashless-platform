---
work_package_id: WP11
title: "Documents"
dependencies:
- WP05
- WP07
- WP08
requirement_refs:
- FR-016
- FR-018
- C-004
- C-008
planning_base_branch: feat/guichet-deux-detenteurs
merge_target_branch: feat/guichet-deux-detenteurs
branch_strategy: Planning artifacts for this mission were generated on feat/guichet-deux-detenteurs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes
  must merge back into feat/guichet-deux-detenteurs unless the human explicitly redirects the landing branch.
subtasks:
- T048
- T049
- T050
phase: Phase 4 - Back-office et documents
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: planning_artifact
owned_files:
- docs/SPECIFICATION.md
- docs/SPECIFICATION-2.0-CIBLE.md
- docs/07-api-reference.md
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- docs/notes/equipe-terminal-mission-C.md
- docs/02-use-case-diagram.md
- docs/spec-index.json
authoritative_surface: docs/
create_intent:
- docs/notes/equipe-terminal-mission-C.md
history:
- timestamp: '2026-12-11T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP11 : Documents

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-C/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/spec.md` (FR-016, FR-018, C-004, C-008), `<M>/interfaces.md` (entier : noms, codes, messages), `<M>/contracts/contract-delta.md`,
  `<M>/data-model.md`, `<M>/research.md` R-01 à R-12 ; les notes de lane de WP05, WP07, WP08 (écarts constatés au code : le code
  gagne sur ce prompt, et sur les documents) ;
- documents à aligner : `docs/SPECIFICATION.md` (grep ci-dessous), `docs/SPECIFICATION-2.0-CIBLE.md` §4.4 (l. 395), §5.1 (l. 428-448,
  invariant G9 l. 444), §5.2 (l. 449-500, `A-AUTRE-` l. 459, `A-DETENTEUR-` l. 460), §5.3 (l. 502-540, `TOPUP_OTHER` l. 514, `CASH_CLOSE`
  l. 528), tableau des refus (l. 597, 727-729), §8.5 (l. 1188-1196), §11.2 (l. 1442-1456), §11.3 (l. 1458-1464), §11.5 (l. 1515-1530),
  annexes de schéma (l. 1797, 1809-1810, 1828) ; `docs/07-api-reference.md` (rubrique « Recharges, caisses et identification », l. 44-50) ;
- `docs/DECISIONS_ADR.md` : ADR-351 (l. ~6625) et ADR-352 (l. ~6649) ; `docs/POINTS_OUVERTS.md` : OP-N324 et OP-N325 (tableau l. 308-309,
  fiches l. ~4829-4850), ligne OP-N219 (l. 209), OP-N236 ;
- `docs/00-README-onboarding.md` et `.docmeta/preferences-utilisateur.md` pour le ton et la forme des documents.

> **Les corrections E4 de `interfaces.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

## Objective

La SPEC courante et la SPEC 2.0 cible décrivent le guichet du modèle plateforme tel que WP01 à WP10 le livrent : `createDeskTopup`,
achat « Autre » (`TOPUP_OTHER`), déclaration par moyen au comptage, `CASH_CLOSE` vers `A-TRANSIT`, dette unique du guichet, rapprochement,
perte confirmée, photo chiffrée ; sans `A-DETENTEUR-*`, G9 ni compensation **pour `PLATFORM`**. La référence d'API et une note à l'équipe de
l'app terminal annoncent le retrait de `createCashTopup` avant la fusion. Les ADR et points ouverts de la mission sont alignés sur le code final.

## Branch Strategy

- Planification et fusion : `feat/guichet-deux-detenteurs`. Dépend de WP05, WP07, WP08 (le comportement documenté doit exister dans ta
  lane) : `merge-deps.sh <lettre>` d'abord. Lot de documents : pas de base de données, pas de Jest (sauf `api-docs.spec.ts`, voir T049).
- Travaille dans le worktree de la lane qui porte WP11 (`lanes.json`). `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent
  claude --mission guichet-deux-detenteurs-01M9K9KD`.

## Périmètre et arbitrages

- `owned_files` seulement. **À l'orchestrateur, pas à toi** : `PRD.md`, `PROMPTS-A-ENVOYER.md`, `docs/06-docs-status.md`,
  `docs/spec-index.json`, `docs/docs-state.json`, les diagrammes et `docs/CHANGEMENTS*.md` (le skill `spec-kitty-docs-maintain` les tient).
  Ne les modifie pas ; signale seulement ce qui y reste faux. `docs/02-use-case-diagram.md` cite aussi `createCashTopup` : hors carte, à signaler.
- **Ce que le code fait gagne** : avant d'écrire une règle, vérifie-la dans le code de ta lane (`grep` des noms de `interfaces.md`) ;
  une différence entre document et code est un constat à signaler, jamais une phrase inventée. Priorité des sources : `SPECIFICATION.md`
  §0.3 (tests exécutables > schéma SQL, `openapi.yaml` > SPEC > PRD).
- **Ne réécris pas ce qui est à d'autres missions** : les passages de la SPEC 2.0 cible sur les deux détenteurs qui concernent le
  versement programmé (§11.4), la liaison de l'app (§6.6, §6.7, `APP_*`, `LIAISON_SETTLEMENT`) ou les grands livres `LEGACY` restent ; tu
  y ajoutes seulement « sauf modèle `PLATFORM` (ADR-313, ADR-351) » quand la phrase décrit le guichet. Ne supprime jamais une ligne : nuance-la.
- **Ne change aucun ADR ni point ouvert antérieur** (occurrence map : ADR et points ouverts antérieurs inchangés) ; seuls ADR-351, ADR-352,
  OP-N324 et OP-N325 (et la mention de C dans la ligne OP-N219) évoluent.
- Pas de nouvelle décision, pas de nouvel écart de sécurité : si un document que tu aligne révèle un affaiblissement non consigné,
  arrête-toi sur ce point et décris-le à l'orchestrateur (règle du 13/10/2026).

## Subtask T048 : `SPECIFICATION.md` et SPEC 2.0 cible

- **But** : les deux SPEC disent la même chose que le code.
- Méthode : `grep -n "createCashTopup\|TOPUP_CASH\|CASH_CLOSE\|desk_debt\|DESK_DEBT_OPEN\|issuance_coverage\|A-AUTRE\|OTHER_PAYMENT\|TOPUP_OTHER
  \|CL07[0-9]\|CL08" docs/SPECIFICATION.md docs/SPECIFICATION-2.0-CIBLE.md` ; traite chaque occurrence par une décision écrite dans la note de lane.
- **SPEC courante** (`SPECIFICATION.md`) : §5.3 (tableau des types : ajouter `TOPUP_OTHER` ; `CASH_CLOSE` : lignes en `PLATFORM`, voir
  `interfaces.md` §1.4) ; paragraphe « Achats d'UV en modèle `PLATFORM` » (l. ~388-395 : `TOPUP_OTHER` ajouté aux trois listes de la garde de
  conversion, quatre gardes), l. ~442 (blocage `CLOSING`), l. ~503 et ~524 (assiette de la redevance et plafonds : `TOPUP_OTHER` y entre ou
  non, **selon le code**), §6.3 plafonds au guichet (l. ~583 : « Autre » refusé en entier, sans découpage, comme les espèces), §9
  (« jamais hors ligne », l. ~1001 : achat « Autre » ajouté), §11.2 (l. ~1164-1175 : déclaration par moyen au comptage, refus `CL081`, dette
  qui compte `A-AUTRE-*` ; dépôt inchangé en droits ; message), §11.3 (comptes « Autre » rapprochés, écarts, perte confirmée `OTHER_PAYMENT_LOSS`),
  table des codes d'erreur (CL078 à CL082, `interfaces.md` §1.5), API (§10 : `createDeskTopup`, les trois lectures et la demande), schéma (§14 : tables
  `other_payment`, `receipt_photo`, `cash_session_other_count`, vues, colonnes de l'événement), valeurs par défaut (§17 : 10 000, 50 000 et leurs
  plafonds), photo (§13 : chiffrement, rôles de lecture, effacement 90 jours, `RECEIPT_KEYRING`), historique des versions en tête du document.
- **SPEC 2.0 cible** : §4.4 (tableau l. ~414 : guichet « espèces et Autre » en `PLATFORM` : l'argent est chez la plateforme jusqu'au dépôt, pas
  chez le détenteur des fonds ; la phrase de `LEGACY` est gardée) ; §5.1 (G9 et `holder_position` : « hors modèle `PLATFORM` ») ; §5.2 (`A-DETENTEUR-*`
  idem, `A-AUTRE-*` : titulaire = détenteur du guichet, `ensure_other_payment_account`, `allow_negative` faux) ; §5.3 (`TOPUP_OTHER` : lignes
  `A-AUTRE` → `C-CONVERSION` → `L-WAL-P` ; `CASH_CLOSE` : `A-TRANSIT`) ; tableau des refus (l. 597 et 727 : **remplacer** `CL066` /
  `OFFLINE_NOT_ALLOWED` 403 par `CL078` / `OTHER_PAYMENT_NOT_ALLOWED` 409 pour le guichet, E2 et E3 de `interfaces.md`, et ajouter CL079 à CL082 ;
  mentionne que la collision `CL066` d'OP-N219 est levée pour C) ; §8.5 (l. 1192-1196) ; §11.2 (l. 1442-1456 : `A-TRANSIT` à la place de
  `A-DETENTEUR`, une dette unique), §11.3, §11.5 (compensation : « non codée pour `PLATFORM` », ADR-351 point 1) ; annexes S20, S28-S29, tableau de
  l. 1828 (`CASH_DEPOSIT` : `A-TRANSIT` en `PLATFORM`).
- Vérifications : aucune phrase ne dit plus qu'un achat « Autre » se fait hors ligne ou en `LEGACY` ; aucune ne laisse `A-DETENTEUR`/G9/compensation
  applicables à `PLATFORM` ; les deux seuils et leurs plafonds figurent avec leurs défauts ; les numéros d'ADR cités existent (351 et 352).
- Piège : la SPEC cible emploie `createDeskTopup` depuis la mission 5 ; ne la « corrige » pas là où elle est déjà juste.

## Subtask T049 : référence d'API et note à l'équipe de l'app terminal

- **But** : `docs/07-api-reference.md` et la note `docs/notes/equipe-terminal-mission-C.md` (**nouveau fichier**, dossier à créer).
- Référence d'API (produit, jamais les schémas : le contrat ne se duplique pas) : rubrique « Recharges, caisses et identification » : `POST
  /topups/cash` → `POST /topups/desk` (`createDeskTopup`, moyens espèces et « Autre »), `listOtherPaymentGaps`,
  `getOtherPaymentReceipt`, `requestOtherPaymentLoss` ; le compte d'opérations et de chemins du contrat régénéré (relis l'en-tête et la ligne
  « Spécification OpenAPI » pour la forme) ; ligne datée au bloc « Complément du … » en tête, au format des compléments voisins ; tableau « Détail
  par rubrique » si présent. Chiffres : compte-les dans `openapi.yaml` de ta lane (`grep -c "operationId:"`), n'en devine aucun.
- Note à l'équipe de l'app terminal (Dart ; **à envoyer avant la fusion** : dis-le en tête) : ce qui change pour elle, dans l'ordre :
  1. `createCashTopup` **retirée** du contrat (ADR-307, ADR-351) ; `createDeskTopup`, `POST /topups/desk`, même sécurité, mêmes rôles
     (`SUPERVISOR`, `CASHIER`, `DEVICE`), même clé d'idempotence `<série>:<seq>`, corps de `createCashTopup` **plus** `method` obligatoire
     (`CASH` | `OTHER`), `other_method`, `proof` ; réponse augmentée de `method`, `other_method`, `other_payment_id` ;
  2. preuve : `REFERENCE_SUFFIX` (4 caractères) ou `PHOTO` (JPEG ou PNG, 2 Mio décodés, corps 3 Mio) au-delà du seuil de preuve ;
     `X-Approval-Token` d'un superviseur distinct du caissier au-delà du seuil du superviseur (usage unique, 5 minutes, lié au corps) ;
  3. refus nouveaux et leurs codes : `OTHER_PAYMENT_PROOF_REQUIRED` 422, `APPROVAL_REQUIRED` 403, `OTHER_PAYMENT_NOT_ALLOWED` 409,
     `RECEIPT_INVALID` 422, 413 ; hors ligne : jamais d'achat « Autre » (la passerelle le refuse) ;
  4. `countCashSession` : `other_totals` ; la vue du caissier reste aveugle ; `closeCashSession` : `OTHER_COUNT_MISSING` 409 ; `CashSession.other_lines` ;
  5. `EdgeStaffTokenAudit.route` : `createCashTopup` → `createDeskTopup` (passerelle V2 fermée) ; modèles Dart régénérés dans
     `packages/contracts/dart/lib/src/generated/` ; l'ancien nom d'audit `CASH_TOPUP` côté journal ne change pas ;
  6. calendrier : vérifie dans la note de lane de WP04 ce qui est déjà régénéré ; ne promets aucune date.
  Ton : liste courte, un exemple de corps JSON par moyen (valeurs fictives, jamais d'octets de photo réels : un PNG 1×1 en base64 suffit),
  aucun secret, aucune clé.
- Cas à vérifier : chaque nom du texte existe dans `openapi.yaml` de ta lane (`grep -n`) ; la note ne contredit ni la référence d'API ni le contrat.
  Si `docs/07-api-reference.md` change, lance `test/integration/docs/api-docs.spec.ts` (fiche commune, base `cashless_wp11`) : il doit rester vert.

## Subtask T050 : ADR-351, ADR-352, points ouverts : alignement final

- **But** : ce qui a été décidé au plan est écrit comme livré.
- ADR-351 / ADR-352 existent (commit `8d23e28f3`) : relis-les contre le code **final** et corrige seulement ce qui a dérivé : noms (migrations
  `0123`, `0124`, `0125`), `createDeskTopup`, déclaration au comptage (plus strict que la réponse du plan : déjà dit), photo (fonctions de la base
  `store_receipt_photo`, `read_receipt_photo`, `purge_receipt_photos`), niveaux de test de borne. Ajoute à ADR-351 la section « Écarts constatés à
  l'implémentation » seulement s'il y en a (liste de la note de lane de chaque lot : renforcements, un par ligne, et tout écart de
  sécurité consigné, **sans en inventer**). ADR-352 : la mission qui lève (hébergement) et la condition de levée restent identiques.
- Points ouverts : OP-N324 et OP-N325 (tableau et fiches) alignés sur le code ; ligne OP-N219 : « la collision `CL066` ne concerne plus la mission
  C (CL078 à CL082) » ; OP-N236 inchangé ; si l'implémentation a laissé une limite nouvelle **non consignée**, ne la devine pas : signale-la à
  l'orchestrateur. Aucune ligne antérieure n'est réécrite.
- Cas à vérifier : toute référence de `SPEC` à ADR-351/352 pointe vers une section qui existe ; le registre des ADR (`docs/adr_renumbering.yaml` s'il
  liste les numéros) n'a rien à changer.

## Validation

- Relecture : `git diff` de chaque fichier ; `grep -n "createCashTopup" docs/SPECIFICATION.md docs/SPECIFICATION-2.0-CIBLE.md docs/07-api-reference.md`
  ne rend que des mentions historiques datées (« retirée »), jamais une opération servie.
- Cohérence : les noms (`TOPUP_OTHER`, `A-AUTRE-WAVE|OM|TPE|VIREMENT|DIVERS`, `other_payment_proof_threshold`, `other_payment_supervisor_threshold`,
  CL078 à CL082, `RECEIPT_KEYRING`, `RECEIPT_ACTIVE_KID`, `RECEIPT_PURGE_INTERVAL_SECONDS`, `OTHER_PAYMENT_LOSS`) s'écrivent partout comme dans le code.
- Mutation de relecture : retire une phrase de la note terminal et vérifie qu'un cas du contrat reste sans mention ; retiens la liste.

## Definition of Done

- Commit : `docs(WP11): …`, fiche commune (pas de push) ; fichiers uniquement de `owned_files` ; ni `PRD.md`, ni `PROMPTS-A-ENVOYER.md`, ni
  `docs/06-docs-status.md` modifiés.
- Compte rendu : décisions par occurrence de `createCashTopup` et de `A-DETENTEUR` ; différences document/code trouvées ; constats hors carte
  (`docs/02-use-case-diagram.md`, `docs/spec-index.json`, `PRD.md`) ; point à soumettre au porteur, le cas échéant.

## Risques et points de sécurité

- Un document qui annonce un contrôle absent du code est un risque : chaque règle de sécurité écrite (seuils, superviseur distinct, rôles de la
  photo, effacement à 90 jours, refus de démarrage sans anneau) se vérifie dans le code ou le test cité.
- La note à l'équipe terminal ne contient aucun secret, aucune clé, aucun jeton, aucune photo réelle.
- Ne relâche jamais une exigence en la « simplifiant » : un document plus faible que la décision du porteur est un constat.

## Ce que le relecteur doit tenter de casser

Une règle de la SPEC non vérifiable dans le code (ou un seuil, un code d'erreur, un rôle différent) ; `A-DETENTEUR`, G9 ou la compensation
encore applicables à `PLATFORM` ; un achat « Autre » décrit comme possible hors ligne ou en `LEGACY` ; `CL066` encore cité pour le guichet ; une
opération du contrat sans mention dans la référence d'API ou la note terminal ; un nom d'opération, de champ ou de code écrit autrement que dans
`openapi.yaml` ; un ADR ou un point ouvert antérieur modifié ; un fichier hors carte touché ; un secret dans la note.
