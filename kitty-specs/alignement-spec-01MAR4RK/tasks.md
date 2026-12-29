# Tasks: Alignement du code sur la SPEC (mission AL)

**Mission** : `alignement-spec-01MAR4RK` | **Branche** : `feat/alignement-spec` (planification et fusion) | **Date** : 2026-12-26

Sources : `spec.md`, `plan.md`, `revalidation.md`, `interfaces.md`, `contracts/contract-delta.md`. Fiche commune : `docs/passation-AL/fiche-implementation.md`.

## Ordre

```mermaid
flowchart LR
    WP01 --> WP03
    WP03 --> WP04
    WP05 --> WP06
    WP04 & WP06 --> WP07
    WP02 & WP07 --> WP08
    WP08 --> WP09
    WP02 & WP07 --> WP10
    WP09 & WP10 --> WP11
    WP01 & WP10 & WP11 --> WP13
    WP01 & WP13 --> WP14
    WP01 & WP14 --> WP15
    WP02 & WP13 --> WP16
    WP02 --> WP17
    WP08 --> WP18
    WP02 & WP05 & WP17 --> WP20
    WP12 --> WP21
    WP15 & WP20 --> WP22
    WP22 --> WP23
    WP03 & WP04 & WP05 & WP06 & WP09 & WP11 & WP12 & WP15 & WP16 & WP17 & WP18 & WP20 & WP21 & WP22 & WP23 --> WP19
```

Départ en parallèle : WP01, WP02, WP05, WP12. Les lots qui touchent `post-roles.sql` se suivent : WP03, WP04, WP07, WP10, WP13, WP14, WP15.

**Relecture par une personne avant la fusion** : WP03, WP04, WP05, WP06, WP07, WP08, WP10, WP12, WP13, WP14, WP15, WP17, WP20, WP21, WP22, WP23.

## Subtask Index

| ID | Sous-tâche | WP | Parallel |
|---|---|---|---|
| T001 | Corriger les textes | WP01 | [P] |
| T002 | AL-062 et AL-055 | WP01 | [P] |
| T003 | Écrire ADR-433 à ADR-439 | WP01 | [P] |
| T004 | Écrire OP-N407 à OP-N411 | WP01 | [P] |
| T005 | Version de la SPEC | WP01 | [P] |
| T006 | R1 et contrôle du serveur | WP02 | [P] |
| T007 | Étiquettes E1 à E3 | WP02 | [P] |
| T008 | Ajouts A1 à A10 | WP02 | [P] |
| T009 | Génération et témoin | WP02 | [P] |
| T010 | Note aux équipes | WP02 | [P] |
| T011 | Tests qui échouent d’abord | WP03 |   |
| T012 | Identification | WP03 |   |
| T013 | Hiérarchie et actions | WP03 |   |
| T014 | Émetteur (OP-N405) | WP03 |   |
| T015 | Droits, mutations, schéma | WP03 |   |
| T016 | Tests qui échouent d’abord | WP04 |   |
| T017 | `vendor_public` | WP04 |   |
| T018 | `edge_device_seq_acked` | WP04 |   |
| T019 | Preuve | WP04 |   |
| T020 | Tests qui échouent d’abord | WP05 | [P] |
| T021 | Refus partagé | WP05 | [P] |
| T022 | Version de configuration | WP05 | [P] |
| T023 | Règle de frais | WP05 | [P] |
| T024 | Preuve | WP05 | [P] |
| T025 | Tests qui échouent d’abord | WP06 |   |
| T026 | Profil | WP06 |   |
| T027 | Comptes PSP | WP06 |   |
| T028 | Casse | WP06 |   |
| T029 | Guichet en règlement | WP06 |   |
| T030 | Tests qui échouent d’abord | WP07 |   |
| T031 | Anomalie qui dit à qui revient l’argent | WP07 |   |
| T032 | Table et fonction | WP07 |   |
| T033 | Garde d’`ADJUSTMENT` | WP07 |   |
| T034 | Annulation entre-temps | WP07 |   |
| T035 | Tests qui échouent d’abord | WP08 |   |
| T036 | Demande | WP08 |   |
| T037 | Exécution | WP08 |   |
| T038 | Versement du commerçant | WP08 |   |
| T039 | Lecture et balayages | WP08 |   |
| T040 | Demande | WP09 |   |
| T041 | Suivi et validation | WP09 |   |
| T042 | Cinq langues | WP09 |   |
| T043 | Vrai navigateur | WP09 |   |
| T044 | Tests qui échouent d’abord | WP10 |   |
| T045 | Base | WP10 |   |
| T046 | Contrôles | WP10 |   |
| T047 | API | WP10 |   |
| T048 | Mesure | WP10 |   |
| T049 | Écran | WP11 |   |
| T050 | Droits | WP11 |   |
| T051 | Langues et navigateur | WP11 |   |
| T052 | Tests qui échouent d’abord | WP12 | [P] |
| T053 | Port KMS | WP12 | [P] |
| T054 | Travail | WP12 | [P] |
| T055 | Réglages | WP12 | [P] |
| T056 | Déploiement | WP12 | [P] |
| T057 | Tests qui échouent d’abord | WP13 |   |
| T058 | Réglage de la plateforme | WP13 |   |
| T059 | Droits du prestataire | WP13 |   |
| T060 | Envoi | WP13 |   |
| T061 | Écrans | WP13 |   |
| T062 | Tests qui échouent d’abord | WP14 |   |
| T063 | Base | WP14 |   |
| T064 | Écriture | WP14 |   |
| T065 | Purge | WP14 |   |
| T066 | Tests qui échouent d’abord | WP15 |   |
| T067 | Fonction | WP15 |   |
| T068 | Travail | WP15 |   |
| T069 | Test de limite | WP15 |   |
| T070 | Tests qui échouent d’abord | WP16 |   |
| T071 | Lecture | WP16 |   |
| T072 | CSV et écran | WP16 |   |
| T073 | Tests qui échouent d’abord | WP17 |   |
| T074 | Parcours | WP17 |   |
| T075 | Réponse | WP17 |   |
| T076 | Scénario | WP18 |   |
| T077 | Synchronisation | WP18 |   |
| T078 | Contrôles | WP18 |   |
| T079 | Durée | WP18 |   |
| T080 | Registre | WP19 |   |
| T081 | Preuves | WP19 |   |
| T082 | Relecture humaine | WP19 |   |
| T083 | Documents | WP19 |   |
| T084 | Schéma et démonstration | WP19 |   |
| T085 | Conception et changements du contrat | WP20 |   |
| T086 | Tests qui échouent d’abord | WP20 |   |
| T087 | Prélèvement | WP20 |   |
| T088 | Règle de frais rouverte | WP20 |   |
| T089 | Textes et preuves | WP20 |   |
| T090 | Tests qui échouent d’abord | WP21 |   |
| T091 | Garde et contrôle de l’existant | WP21 |   |
| T092 | Preuve | WP21 |   |
| T093 | Inventaire des voies d’annulation | WP22 |   |
| T094 | Tests qui échouent d’abord | WP22 |   |
| T095 | Contrôle en base | WP22 |   |
| T096 | Preuve | WP22 |   |
| T097 | Inventaire des écritures de versement | WP23 |   |
| T098 | Tests qui échouent d’abord | WP23 |   |
| T099 | Contrôles en base | WP23 |   |
| T100 | Limite restante et preuve | WP23 |   |

## Work Packages

### WP01 : Textes de la SPEC, décisions et points ouverts

- **Prompt** : `tasks/WP01-textes.md`
- **Phase** : Phase 1 - Fondations
- **Dépendances** : aucune
- **But** : La SPEC dit vrai là où le code est juste, et chaque alignement qui affaiblit la sécurité a son ADR et son point ouvert avant le code.
- **Exigences** : FR-001, FR-002, C-001
- **Risque principal** : La PR #86 utilise les mêmes numéros d’ADR et d’OP : ceux de `main` font foi. Ne touche pas à sa branche.

**Sous-tâches** :

T001 Corriger les textes (WP01)
T002 AL-062 et AL-055 (WP01)
T003 Écrire ADR-433 à ADR-439 (WP01)
T004 Écrire OP-N407 à OP-N411 (WP01)
T005 Version de la SPEC (WP01)

### WP02 : Contrat d’API : liste acceptée, QR de 60 s

- **Prompt** : `tasks/WP02-contrat.md`
- **Phase** : Phase 1 - Fondations
- **Dépendances** : aucune
- **But** : Le contrat porte exactement la liste acceptée ; un QR dure toujours 60 s.
- **Exigences** : FR-022, FR-023, FR-031, C-002, C-008
- **Risque principal** : Un ajout qui manque à un lot se signale ; il ne s’ajoute pas ici sans le porteur.

**Sous-tâches** :

T006 R1 et contrôle du serveur (WP02)
T007 Étiquettes E1 à E3 (WP02)
T008 Ajouts A1 à A10 (WP02)
T009 Génération et témoin (WP02)
T010 Note aux équipes (WP02)

### WP03 : Base : identification, hiérarchie, actions, émetteur du grand livre

- **Prompt** : `tasks/WP03-base-controles.md`
- **Phase** : Phase 2 - Base et argent
- **Dépendances** : WP01
- **But** : Ces contrôles tiennent même par une écriture directe en base sous `cashless_app`.
- **Exigences** : FR-016, FR-018, FR-021, C-003, C-004
- **Risque principal** : **À faire relire par une personne** : migration et droits.

**Sous-tâches** :

T011 Tests qui échouent d’abord (WP03)
T012 Identification (WP03)
T013 Hiérarchie et actions (WP03)
T014 Émetteur (OP-N405) (WP03)
T015 Droits, mutations, schéma (WP03)

### WP04 : Base : vues qui appliquent les droits du lecteur

- **Prompt** : `tasks/WP04-vues.md`
- **Phase** : Phase 2 - Base et argent
- **Dépendances** : WP03
- **But** : Toutes les vues du schéma sont en `security_invoker`, et aucune empreinte de code secret ne devient lisible.
- **Exigences** : FR-017, C-001
- **Risque principal** : **À faire relire par une personne.** Une exception à `security_invoker` affaiblit la règle : elle revient au porteur, jamais décidée ici.

**Sous-tâches** :

T016 Tests qui échouent d’abord (WP04)
T017 `vendor_public` (WP04)
T018 `edge_device_seq_acked` (WP04)
T019 Preuve (WP04)

### WP05 : Frais appliqués ou refusés, version et règle gardées

- **Prompt** : `tasks/WP05-frais-version.md`
- **Phase** : Phase 2 - Base et argent
- **Dépendances** : aucune
- **But** : Une règle de frais acceptée est toujours appliquée. Toute vente et recharge garde sa version, toute ligne de frais sa règle.
- **Exigences** : FR-007, FR-008, NFR-001, C-003
- **Risque principal** : **À faire relire par une personne** (écritures). Un test qui écrit à la main se corrige par son montage, jamais en affaiblissant la règle.

**Sous-tâches** :

T020 Tests qui échouent d’abord (WP05)
T021 Refus partagé (WP05)
T022 Version de configuration (WP05)
T023 Règle de frais (WP05)
T024 Preuve (WP05)

### WP06 : Profil jamais rétroactif, comptes PSP, casse

- **Prompt** : `tasks/WP06-profil-casse.md`
- **Phase** : Phase 2 - Base et argent
- **Dépendances** : WP05
- **But** : La casse suit le contrat, un profil ne change pas le passé et un compte PSP du mauvais côté se voit.
- **Exigences** : FR-009, FR-010, FR-011, FR-012, NFR-001
- **Risque principal** : **À faire relire par une personne** : `backoffice.ts`, `breakage.ts`, migration.

**Sous-tâches** :

T025 Tests qui échouent d’abord (WP06)
T026 Profil (WP06)
T027 Comptes PSP (WP06)
T028 Casse (WP06)
T029 Guichet en règlement (WP06)

### WP07 : Base : résolution d’une anomalie bornée

- **Prompt** : `tasks/WP07-resolution-base.md`
- **Phase** : Phase 3 - Résolution et vendeurs
- **Dépendances** : WP04, WP06
- **But** : La base n’admet une écriture manuelle que dans les trois formes, au montant réel, une fois, et après deux personnes.
- **Exigences** : FR-003, FR-004, FR-005, C-001, C-003
- **Risque principal** : **À faire relire par une personne** : c’est le nouveau droit d’écriture manuelle (ADR-433, OP-N407).

**Sous-tâches** :

T030 Tests qui échouent d’abord (WP07)
T031 Anomalie qui dit à qui revient l’argent (WP07)
T032 Table et fonction (WP07)
T033 Garde d’`ADJUSTMENT` (WP07)
T034 Annulation entre-temps (WP07)

### WP08 : Serveur : demander et valider une résolution

- **Prompt** : `tasks/WP08-resolution-api.md`
- **Phase** : Phase 3 - Résolution et vendeurs
- **Dépendances** : WP02, WP07
- **But** : Deux administrateurs du prestataire soldent un écart et l’événement se clôt.
- **Exigences** : FR-003, FR-004, NFR-003
- **Risque principal** : **À faire relire par une personne.** Un seul administrateur chez le prestataire : la résolution est impossible, sans contournement.

**Sous-tâches** :

T035 Tests qui échouent d’abord (WP08)
T036 Demande (WP08)
T037 Exécution (WP08)
T038 Versement du commerçant (WP08)
T039 Lecture et balayages (WP08)

### WP09 : Back-office : résoudre une anomalie

- **Prompt** : `tasks/WP09-resolution-ecrans.md`
- **Phase** : Phase 3 - Résolution et vendeurs
- **Dépendances** : WP08
- **But** : L’administrateur du prestataire demande, suit et valide sans outil technique.
- **Exigences** : FR-006
- **Risque principal** : Un organisateur ou un commerçant ne voit pas l’action.

**Sous-tâches** :

T040 Demande (WP09)
T041 Suivi et validation (WP09)
T042 Cinq langues (WP09)
T043 Vrai navigateur (WP09)

### WP10 : Vendeurs habilités par point de vente

- **Prompt** : `tasks/WP10-vendeurs.md`
- **Phase** : Phase 3 - Résolution et vendeurs
- **Dépendances** : WP02, WP07
- **But** : Un vendeur ne travaille que sur ses points de vente ; sans choix précis, sur tous ceux de son commerçant.
- **Exigences** : FR-013, FR-014, NFR-002
- **Risque principal** : **À faire relire par une personne** : migration et droits.

**Sous-tâches** :

T044 Tests qui échouent d’abord (WP10)
T045 Base (WP10)
T046 Contrôles (WP10)
T047 API (WP10)
T048 Mesure (WP10)

### WP11 : Back-office : habilitations des vendeurs

- **Prompt** : `tasks/WP11-vendeurs-ecrans.md`
- **Phase** : Phase 3 - Résolution et vendeurs
- **Dépendances** : WP09, WP10
- **But** : Le responsable du commerçant règle les points de vente de chaque vendeur.
- **Exigences** : FR-015
- **Risque principal** : Aucun.

**Sous-tâches** :

T049 Écran (WP11)
T050 Droits (WP11)
T051 Langues et navigateur (WP11)

### WP12 : Clés détruites à terme, réglages sûrs

- **Prompt** : `tasks/WP12-cles-reglages.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : aucune
- **But** : Une clé retirée et sans bracelet en service est détruite 30 jours plus tard. La production ne démarre pas sur un réglage oublié.
- **Exigences** : FR-019, FR-020, C-005
- **Risque principal** : **À faire relire par une personne** : la destruction est irréversible après 30 jours.

**Sous-tâches** :

T052 Tests qui échouent d’abord (WP12)
T053 Port KMS (WP12)
T054 Travail (WP12)
T055 Réglages (WP12)
T056 Déploiement (WP12)

### WP13 : Compte SMS du prestataire, si la plateforme l’autorise

- **Prompt** : `tasks/WP13-sms.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP01, WP10, WP11
- **But** : Fermé par défaut. Autorisé, l’administrateur du prestataire règle son compte ; retiré, ses SMS repartent par la plateforme.
- **Exigences** : FR-024, C-001, C-005
- **Risque principal** : **À faire relire par une personne** : droit nouveau sur un secret scellé.

**Sous-tâches** :

T057 Tests qui échouent d’abord (WP13)
T058 Réglage de la plateforme (WP13)
T059 Droits du prestataire (WP13)
T060 Envoi (WP13)
T061 Écrans (WP13)

### WP14 : Notifications refusées conservées 30 jours

- **Prompt** : `tasks/WP14-webhooks.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP01, WP13
- **But** : Le contenu d’une notification refusée se retrouve 30 jours, sans ouvrir de surface d’attaque.
- **Exigences** : FR-025, NFR-004, C-001
- **Risque principal** : **À faire relire par une personne.** Contenu envoyé par un inconnu : jamais interprété, jamais affiché.

**Sous-tâches** :

T062 Tests qui échouent d’abord (WP14)
T063 Base (WP14)
T064 Écriture (WP14)
T065 Purge (WP14)

### WP15 : Transactions longues coupées

- **Prompt** : `tasks/WP15-transactions.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP01, WP14
- **But** : La surveillance coupe les sessions applicatives de plus de 60 s, et elles seules.
- **Exigences** : FR-026, C-001
- **Risque principal** : **À faire relire par une personne.** Si un droit de superutilisateur est nécessaire : arrête et signale.

**Sous-tâches** :

T066 Tests qui échouent d’abord (WP15)
T067 Fonction (WP15)
T068 Travail (WP15)
T069 Test de limite (WP15)

### WP16 : Relevé par article et par taux

- **Prompt** : `tasks/WP16-releve.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP02, WP13
- **But** : Le commerçant lit ses ventes par article et par taux, en JSON, en CSV et à l’écran.
- **Exigences** : FR-027
- **Risque principal** : Lecture seule, aucune écriture.

**Sous-tâches** :

T070 Tests qui échouent d’abord (WP16)
T071 Lecture (WP16)
T072 CSV et écran (WP16)

### WP17 : Activation à la première recharge

- **Prompt** : `tasks/WP17-premiere-recharge.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP02
- **But** : Un bracelet remis s’active à sa première recharge au guichet, dans la même opération.
- **Exigences** : FR-028
- **Risque principal** : **À faire relire par une personne** (espèces, bracelet).

**Sous-tâches** :

T073 Tests qui échouent d’abord (WP17)
T074 Parcours (WP17)
T075 Réponse (WP17)

### WP18 : Essai de coupure : 10 terminaux, 30 minutes

- **Prompt** : `tasks/WP18-coupure.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP08
- **But** : Preuve automatique qu’une longue coupure ne perd ni ne double rien.
- **Exigences** : FR-029
- **Risque principal** : Un défaut trouvé se signale ; il ne se contourne pas dans le test.

**Sous-tâches** :

T076 Scénario (WP18)
T077 Synchronisation (WP18)
T078 Contrôles (WP18)
T079 Durée (WP18)

### WP19 : Registre, preuves et documents

- **Prompt** : `tasks/WP19-preuves.md`
- **Phase** : Phase 5 - Clôture
- **Dépendances** : WP03, WP04, WP05, WP06, WP09, WP11, WP12, WP15, WP16, WP17, WP18, WP20, WP21, WP22, WP23
- **But** : Chaque ligne de l’inventaire a son issue et son test ; les documents disent l’état réel.
- **Exigences** : FR-030, NFR-002, NFR-005, C-006, C-007
- **Risque principal** : Une preuve manquante se dit ; elle ne s’invente pas.

**Sous-tâches** :

T080 Registre (WP19)
T081 Preuves (WP19)
T082 Relecture humaine (WP19)
T083 Documents (WP19)
T084 Schéma et démonstration (WP19)

### WP20 : Frais d’activation prélevés

- **Prompt** : `tasks/WP20-frais-activation.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP02, WP05, WP17
- **But** : Les frais d’activation sont pris sur le premier crédit payé ; un crédit trop faible est refusé.
- **Exigences** : FR-032, NFR-001, C-002
- **Risque principal** : **À faire relire par une personne** (écritures). Le détail du contrat est soumis au porteur avant le code.

**Sous-tâches** :

T085 Conception et changements du contrat (WP20)
T086 Tests qui échouent d’abord (WP20)
T087 Prélèvement (WP20)
T088 Règle de frais rouverte (WP20)
T089 Textes et preuves (WP20)

### WP21 : Une clé de bracelets, un seul prestataire

- **Prompt** : `tasks/WP21-cle-prestataire.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP12
- **But** : Détruire la clé d’un prestataire ne touche jamais les bracelets d’un autre.
- **Exigences** : FR-033, C-001
- **Risque principal** : **À faire relire par une personne** (clés, migration).

**Sous-tâches** :

T090 Tests qui échouent d’abord (WP21)
T091 Garde et contrôle de l’existant (WP21)
T092 Preuve (WP21)

### WP22 : Annulation exacte exigée par la base

- **Prompt** : `tasks/WP22-annulation-exacte.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP15, WP20
- **But** : Aucune annulation ne passe si elle n’est pas l’inverse exact de l’écriture d’origine.
- **Exigences** : FR-034, NFR-001, C-001
- **Risque principal** : **À faire relire par une personne** (grand livre, migration).

**Sous-tâches** :

T093 Inventaire des voies d’annulation (WP22)
T094 Tests qui échouent d’abord (WP22)
T095 Contrôle en base (WP22)
T096 Preuve (WP22)

### WP23 : Écriture de versement liée à son ordre

- **Prompt** : `tasks/WP23-ecriture-versement.md`
- **Phase** : Phase 4 - Clés, sécurité et compléments
- **Dépendances** : WP22
- **But** : Aucune écriture de versement ne passe sans l’ordre, le montant, les comptes et les personnes correspondants.
- **Exigences** : FR-035, NFR-001, C-001
- **Risque principal** : **À faire relire par une personne** (grand livre, versements, migration).

**Sous-tâches** :

T097 Inventaire des écritures de versement (WP23)
T098 Tests qui échouent d’abord (WP23)
T099 Contrôles en base (WP23)
T100 Limite restante et preuve (WP23)
