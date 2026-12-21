# Plan de l'alignement sur la SPEC (WP21, ADR-411)

- **Date** : 21/12/2026. **Entrée** : `alignment-inventory.md` (WP01, approuvé) et sa section « Décisions du porteur (21/12/2026) ».
- **Portée** : ce document découpe en lots les 49 lignes à décider. Il ne code rien. Aucun lot n'est lancé avant la mise à jour de
  `tasks.md` par l'orchestrateur (`/spec-kitty.tasks`) ou la création d'une mission d'alignement.
- **Nommage** : les lots de ce plan s'appellent `L0` à `L20`, pour ne pas les confondre avec les parties A, C, D, F, G de RS ni avec les
  lots A à G de l'inventaire.

## 1. Couverture des 49 lignes

41 lignes sont portées par un lot, 8 sont renvoyées (§6). Chaque ligne figure une seule fois.

| Groupe | Lignes | Lot |
|---|---|---|
| Textes de la SPEC | AL-032, 043, 044, 045, 050, 073, 079, 087, 098, 101 | L1 |
| KYC en base | AL-049, 053, 054 | L2 |
| Session du caissier | AL-011 | L3 |
| Vendeurs par point de vente | AL-008, AL-010 | L4a, L4b, L4c |
| Frais et version de configuration | AL-051, AL-026 | L5 |
| Profil de législation et comptes PSP | AL-022, AL-042 | L6 |
| Casse destinée au prestataire | AL-047 | L7 |
| Contrat : durée du QR, étiquettes | AL-064, AL-018 | L8 |
| Réglages et contraintes de base | AL-002, AL-005, AL-014, AL-065 | L9 |
| Preuves | AL-111, AL-115 | L10 |
| Relevé par article | AL-061 | L11 |
| Casse au guichet, activation à la recharge | AL-059, AL-080 | L12 |
| Vues en `security_invoker` (renforce) | AL-089 | L13 |
| Destruction programmée des clés (renforce) | AL-058 | L14 |
| Mode SMS du prestataire (affaiblit) | AL-009 | L15 |
| Numéro de pièce complet (affaiblit) | AL-055 | L16 |
| Guichet de recharge sur iOS (affaiblit) | AL-062 | L17 |
| Corps des webhooks refusés (affaiblit) | AL-074 | L18 |
| Interruption des transactions longues (affaiblit) | AL-097 | L19 |
| Écritures manuelles à deux personnes (affaiblit) | AL-046, AL-057 | L20a, L20b, L20c |

## 2. Lectures retenues quand l'inventaire propose deux issues

« Adopter en bloc » vaut pour la première issue de chaque ligne ; l'orchestrateur ou le porteur corrige si ce n'est pas voulu.

| Ligne | Issue retenue | Autre issue |
|---|---|---|
| AL-032 | Amender la SPEC (L1) | Réduire `levels` à `['EVENT']` |
| AL-045 | Amender le texte de §5.3 (valeurs historiques gardées dans la contrainte `NOT VALID`) | Retirer les deux valeurs de la contrainte |
| AL-051 | Refuser à l'enregistrement toute règle que le moteur n'applique pas (`422 VALIDATION_FAILED`) | Coder `PER_TERMINAL_DAY`, `FIXED`, `tax_inclusive` (L) |
| AL-042 | Migration : `allow_negative = false` sur les `A-PSP-*` | Amender §5.2 (« Oui, ADR-133 ») |
| AL-047 | Aligner le code : partager selon `breakage_organizer_bps` aussi pour `OPERATOR` | Amender §4.2 et §5.3 |
| AL-064 | Borner `ttl_seconds` à 60 (`minimum = maximum = 60`), rétrocompatible | Retirer le champ (retrait du contrat) |
| AL-065 | Plafonner la variable à 10 en production | Écrire « 10 par défaut, réglable » |
| AL-080 | Retirer la clé du guichet de retour du motif `SETTLING` (renforce) | Amender la SPEC |
| AL-058, AL-089 | Corriger le code, voir L13 et L14 | Exception nommée par un ADR (L13 seulement) |

## 3. Ordre et dépendances

Règles communes à tous les lots :

- **Code seulement après RS.** Presque tous les lots touchent des fichiers possédés par WP06 à WP19 (contrat, `config.ts`,
  `settings-catalog.ts`, `status-matrix.ts`, `backoffice.ts`, `jurisdiction.service.ts`, `post-roles.sql`). Ils forment une mission
  d'alignement, lancée après la consolidation de RS sur `feat/rattrapage-spec20`. Seuls L1 (SPEC) et L0 (documents) peuvent partir avant.
- **Migrations** : nouvelles seulement, à partir de `0142`. Le numéro est attribué par l'orchestrateur au lancement du lot
  (une migration par lot au plus, jamais de rôle `cashless_*` dans une migration). `post-roles.sql` et
  `tests_execute_grants.sql` : un seul lot à la fois (chaîne L2, L13, L19, L17, L18, L15, L16, L4a, L20a).
- **Contrat** : L4a, L8, L11, L15, L20b touchent `openapi.yaml`. Le contrat est figé (consigne du 05/11) : chaque ajout
  rétrocompatible, étiquette changée ou retrait est signalé au porteur avant le code. Un seul de ces lots à la fois ; ils
  suivent WP06 et WP19, et L11 et L8 suivent le dernier changement de balayages.
- **Test d'abord** : chaque règle nouvelle entre par un test qui échoue avant le code. Les lignes « argent » (AL-011, 022, 026, 042,
  047, 051, 046, 057, 080, 111) le disent dans leur lot. Chaque contrôle ajouté a une mutation vérifiée au premier plan.

Ordre proposé :

```
maintenant   L1 (SPEC)          L0 (OP, ADR, PRD, PROMPTS) ──────────────────────────┐
                                                                                     │
après RS     L9, L10 (indépendants)                                                  │
             L2 → L3                                                                 │
             L5 → L6 → L7                                                            │
             L13, L14 (renforcent : pas besoin de L0)                                │
             L8, L11, L12                                                            │
             L4a → L4b → L4c                                                         │
 après L0 et │  L19, L17, L18, L15, L16 (un à la fois, détail soumis au porteur)  ◄───┘
 décision    L20a → L20b → L20c  (bornes soumises au porteur ; après L7, car même fichier `backoffice.ts`)
```

Parallélisme possible (fichiers disjoints) : {L2, L9, L10}, {L5, L12}, {L13, L14}. À sérialiser : L6 après WP15 et L5
(moteur de frais) ; L7 et L20 (builder `backoffice.ts`, WP10) ; L3 après WP09 et WP10 (`counter-access.ts`, cash-sessions).

## 4. Les lots

Coûts : S, M, L comme dans l'inventaire ; « T » = nombre de sous-tâches prévu (3 à 7).

### L0 — Consignation des écarts de sécurité (documents, avant tout code de sécurité)

- **Lignes** : AL-009, 046, 055, 057, 062, 074, 097 (affaiblissent), AL-058, 089 (renforcent : consigner après).
- **Fichiers** : `docs/POINTS_OUVERTS.md`, `docs/DECISIONS_ADR.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md`. Le détail est au §5.
- **Qui** : orchestrateur et porteur ; ce plan n'écrit rien dans ces fichiers. À faire avant WP20 ou fusionné dans WP20.
- **Coût** : M. **T** : 5. **Dépend de** : décision du porteur sur chaque détail du §5.

### L1 — Textes de la SPEC (aucun code)

- **Lignes** : AL-032, 043, 044, 045, 050, 073, 079, 087, 098, 101.
- **Fichier** : `docs/SPECIFICATION.md` (WP02 est terminé, plus de conflit). Corrections : §4.2 niveau de `spend_order` ; §5.2 titulaire
  de `A-PSP-*` et `A-BANQUE` selon le modèle, phrase du déclencheur `account_merchant_hot` ; §5.3 liste de la contrainte
  `CHECK` ; §5.4 deux gardes avant l'étape 1 (ADR-302, `0060`) ; §10.2 préfixe `plt:` ; §12.1 `DESK_DEBT_TO_OPERATOR` en
  `RECONCILING` et `SETTLING` ; §12.2 ligne `ISSUANCE_COVERAGE_GAP` et « 12 » au lieu de « 13 » ; §14.3 `PHONE_CHANGE` ; §15
  critères du banc NFC alignés sur l'ADR-39 (ou p99 retiré du banc : choix du porteur sur AL-101).
- **Test** : `idempotency-exceptions.spec.ts` (AL-073) ; pour le reste, relecture. Chaque phrase corrigée cite l'ADR de la règle et ADR-411.
- **Sécurité** : neutre. **Coût** : S. **T** : 4. **Dépend de** : rien.

### L2 — Identification (KYC) en base

- **Lignes** : AL-053 (refus si le téléphone de l'agent est NULL, `CL061`), AL-054 (la révocation exige l'identifiant d'une demande
  `APPROVED` ; `revoke_kyc_verification`), AL-049 (`wallet_topup_headroom` refuse `occurred_at` NULL, `CL001`).
- **Fichiers** : une migration `0142_*`, `tests/tests_kyc_guards.sql`, `post-roles.sql`, `tests_execute_grants.sql`,
  `apps/api/src/kyc/**` (appel de `revoke_kyc_verification` avec la demande).
- **Test d'abord** : pgTAP « agent sans téléphone », « révocation sans demande approuvée », « headroom avec NULL ». Une signature de
  fonction qui change : la nouvelle ne remplace pas l'ancienne sans retirer le droit d'exécution de l'ancienne.
- **Risque** : changement de signature d'une fonction accordée à `cashless_app` ; à relire par une personne (droits de la base).
- **Sécurité** : renforce. **Coût** : M. **T** : 5. **Dépend de** : WP05, WP17 (chaîne `post-roles.sql`).

### L3 — Session du caissier au guichet (argent)

- **Ligne** : AL-011. Dans `authorize()` de `apps/api/src/media/lifecycle/counter-access.ts`, refuser en `409 CONFLICT_STATE` si
  `cash_session.opened_by` n'est pas le caissier connecté.
- **Fichiers** : `counter-access.ts`, tests des recharges en espèces et du guichet de retour, un test à deux caissiers sur un terminal.
- **Test d'abord** : deux caissiers, un terminal : la seconde opération est refusée ; la première passe.
- **Risque** : change le parcours des caissiers qui se relaient sans fermer la session ; à annoncer à l'équipe terminal.
- **Sécurité** : renforce. **Coût** : M. **T** : 4. **Dépend de** : WP08, WP09, WP10 (parcours du guichet).

### L4 — Vendeurs habilités par point de vente (touche le contrat)

Trois lots, car le contrat, les contrôles et l'écran se relisent séparément.

- **L4a, base et contrat** : table `vendor_pos_authorization` (migration, RLS, droits), opérations d'habilitation et de retrait,
  filtre et `LIMIT 100` de `listTerminalVendors` (AL-010), `maxItems: 100`. **Ajout rétrocompatible au contrat : à signaler au porteur
  avant le code.** Fichiers : migration, `tests_vendor_pos_authorization.sql`, `openapi.yaml` et fichiers générés, `apps/api/src/vendors/**`.
  Test d'abord : pgTAP d'isolement (un vendeur d'un autre prestataire) ; contrat. **Coût** : L. **T** : 7.
- **L4b, contrôles** : `VENDOR_NOT_ALLOWED` levé sur ventes, annulations, QR et opérations hors ligne ; effet sur `sync_protocol.md` §7.2 (un
  vendeur retiré avec des opérations hors ligne en attente : règle à écrire et soumettre). Fichiers : `apps/api/src/sales/**`,
  `payment-requests/**`, `offline/**`, `vendors/vendor-sessions.service.ts`. Test d'abord : une vente d'un vendeur non habilité
  est refusée dans chacun des quatre chemins. **Coût** : M. **T** : 6. **Dépend de** : L4a.
- **L4c, back-office** : écran d'habilitation par point de vente en cinq langues (`i18n-translations.test.ts`). **Coût** : M. **T** : 4.
  **Dépend de** : L4a.
- **Sécurité** : renforce. **Risque** : un terminal en service sans habilitation saisie ne vend plus : prévoir la reprise des vendeurs existants
  (habilitation initiale sur tous les points du prestataire, à valider avec le porteur). **Dépend de** : WP06, WP19.

### L5 — Frais et version de configuration (argent)

- **Lignes** : AL-051 (refuser à l'enregistrement une règle que le moteur ne sait pas appliquer), AL-026 (`p_config_version` obligatoire
  pour les types de vente et de recharge ; `fee_rule_id` contrôlé sur les lignes de frais).
- **Fichiers** : `apps/api/src/organization/platform/platform.dto.ts`, `operators.service.ts`, `configuration/sql-config-resolver.ts`,
  `ledger/db/ledger-queries.ts`, une migration (`CHECK ... NOT VALID` pour les nouvelles écritures seulement), pgTAP.
- **Test d'abord** : une règle `PER_TERMINAL_DAY` est refusée ; une vente sans version de configuration est refusée en base ; une règle
  acceptée est toujours appliquée (test de couverture règle → moteur).
- **Risque** : **les grands livres `LEGACY` ne changent pas d'un octet** : la contrainte ne vaut que pour les écritures nouvelles des
  ledgers `PLATFORM` ; le « nettoyage » avant `NOT NULL` de l'inventaire n'est pas fait. À relire par une personne (écritures).
- **Sécurité** : renforce. **Coût** : M. **T** : 6. **Dépend de** : WP14, WP15.

### L6 — Profil de législation et comptes PSP (argent)

- **Lignes** : AL-022 (`valid_from` ≥ date UTC du jour, API et déclencheur), AL-042 (`allow_negative = false` sur les `A-PSP-*`,
  `open_psp_accounts`, contrôle de sens périodique par `ops_ledger_controls`).
- **Fichiers** : une migration, `tests_psp_accounts.sql`, `tests_jurisdiction_valid_from.sql`, `apps/api/src/configuration/jurisdiction.service.ts`.
- **Test d'abord** : date passée refusée ; sens inversé d'un compte PSP détecté par la vue.
- **Risque** : AL-042 modifie des comptes existants. **Question au porteur** : seulement les ledgers `PLATFORM`, ou aussi `LEGACY` ?
  (règle : `LEGACY` ne change pas). Un compte chaud non bloquant : l'alerte remplace le refus.
- **Sécurité** : renforce. **Coût** : M. **T** : 5. **Dépend de** : WP15 (`jurisdiction.service.ts`), L5.

### L7 — Casse destinée au prestataire (argent)

- **Ligne** : AL-047. `apps/api/src/ledger/builders/closing/backoffice.ts` et `closing/calculators/breakage.ts` partagent selon
  `breakage_organizer_bps` aussi quand la destination est `OPERATOR`.
- **Test d'abord** : unitaire du constructeur, destination `OPERATOR` à 30 %, somme conservée. OP-N227 est levé (à consigner par L0 ou WP20).
- **Risque** : corrige une décision du porteur consignée (OP-N227) : confirmer avant le code. **Sécurité** : neutre. **Coût** : S. **T** : 3.
- **Dépend de** : WP10.

### L8 — Contrat : durée du QR et étiquettes

- **Lignes** : AL-064 (`ttl_seconds` fixé à 60 s), AL-018 (`GATEWAY` remplacé par `PUBLIC` sur `receivePspWebhook`,
  `verifyWhatsAppWebhook`, `receiveWhatsAppWebhook` ; `getDebitAuthority` marqué `x-release: V2`).
- **Fichiers** : `openapi.yaml`, fichiers générés, `tools/contract-stability/*`, `payment-request.dto.ts`, balayages `x-roles`.
- **Changement de contrat à signaler au porteur avant le code** (borne 60/60, quatre étiquettes).
- **Test d'abord** : `ttl_seconds = 300` refusé ou ramené à 60 ; `check.mjs` et balayages d'isolement verts.
- **Sécurité** : renforce (durée) ; neutre (étiquettes). **Coût** : S. **T** : 4. **Dépend de** : WP06, WP19.

### L9 — Réglages et contraintes de base

- **Lignes** : AL-002 (retirer le défaut `'eu-west-3'` : `config.ts`, `kms.module.ts`, `psp.providers.ts`, `sealing.module.ts` ; refus de
  démarrer en production sans `AWS_REGION`), AL-065 (`CUSTOMER_OTP_IP_HOURLY_MAX` plafonné à 10 en production), AL-014 (migration :
  `APP_PSP_SELECTION` dans le `CHECK` de `approval_request.action`, test qui compare au contrat), AL-005 (déclencheur `party_parent_kind` si
  l'API ne couvre pas : à vérifier d'abord).
- **Test d'abord** : test de configuration (production sans région refusée, variable OTP à 50 refusée) ; pgTAP (CHECK, parent du mauvais type).
- **Risque** : aucun faux en production ; le démarrage échoue dans les environnements qui comptaient sur le défaut : prévenir l'équipe de déploiement.
- **Sécurité** : renforce (AL-002, 005, 065) ; neutre (AL-014). **Coût** : M. **T** : 6. **Dépend de** : WP07 (`config.ts`), WP17.

### L10 — Preuves

- **Lignes** : AL-111 (test de coupure : 10 terminaux hors ligne 30 minutes, synchronisation, zéro doublon, `S-ATTENTE` = somme des
  dépassements), AL-115 (registre règle → test, créé à partir de `alignment-inventory.md`).
- **Fichiers** : `apps/api/test/integration/offline/**` (nouveau fichier), `docs/` pour le registre (nom à fixer au lot).
- **Test** : le lot est un test. Mode accéléré : tourne seul, sans batterie complète. Argent (écarts en `S-ATTENTE`).
- **Sécurité** : renforce. **Coût** : M. **T** : 4. **Dépend de** : WP19.

### L11 — Relevé commerçant par article et par taux

- **Ligne** : AL-061. Agrégat de `sale_line` par article et taux dans `apps/api/src/statements/*`. **Ajout rétrocompatible au contrat : à
  signaler au porteur avant le code** (consigne du 05/11). Lecture seule.
- **Test d'abord** : totaux par article = total des ventes du relevé ; isolement entre prestataires.
- **Sécurité** : neutre. **Coût** : M. **T** : 4. **Dépend de** : WP06, WP19.

### L12 — Casse au guichet en `SETTLING`, activation à la recharge (argent)

- **Lignes** : AL-080 (retirer `COUNTER_BREAKAGE_KEY` du motif `SETTLING` dans `ledger/status-matrix.ts:137`), AL-059 (vérifier d'abord si le
  guichet appelle `activateMedia` avec `FIRST_TOPUP` à la première recharge ; sinon coder le déclenchement dans `apps/api/src/topups/*`).
- **Test d'abord** : restitution au guichet refusée en `SETTLING` ; première recharge active le bracelet.
- **Risque** : WP13 réécrit la casse confirmée : relire l'état après WP13 avant de coder ; AL-059 est « à confirmer », possible sans effet.
- **Sécurité** : renforce (AL-080) ; neutre (AL-059). **Coût** : M. **T** : 4. **Dépend de** : WP08, WP13.

### L13 — Vues en `security_invoker` (renforce, à consigner)

- **Ligne** : AL-089 : `vendor_public` (`0031_vendors.sql:126`) et `edge_device_seq_acked` (`0063_edge_replication.sql:237`).
- **Point dur** : avec `security_invoker`, l'appelant doit pouvoir lire la table sous-jacente. `vendor_public` existe pour masquer `pin_hash` :
  sans droit de colonne précis, le correctif exposerait le secret. Droits par colonne (`GRANT SELECT (colonnes)` sans `pin_hash`) et RLS à
  vérifier ; sinon exception nommée par un ADR (cette issue est un écart qui affaiblit : soumise au porteur avant le code).
- **Test d'abord** : pgTAP : la vue est en `security_invoker` ; `pin_hash` illisible par `cashless_app` ; le filtre `app.gateway_id` tient.
- **Fichiers à faire relire par une personne** : migration, droits (`post-roles.sql`). **Coût** : S. **T** : 4. **Dépend de** : WP05.

### L14 — Destruction programmée des clés désactivées (renforce, à consigner)

- **Ligne** : AL-058. `scheduleKeyDeletion` ajouté au port KMS (`apps/api/src/kms/**`, `aws-kms.ts`), appelé après `DisableKey` dans
  `media/keys/key-admin.worker.ts`, délai de 30 jours (le délai KMS permet d'annuler).
- **Test d'abord** : double KMS : la clé désactivée est programmée à 30 jours ; une clé encore utilisée par un bracelet actif n'est pas
  programmée ; le faux KMS reste refusé en production.
- **Risque** : la destruction rend les données illisibles (bracelets du lot). Garde : lot clos et inventaire à zéro. À faire relire par une personne (clés).
- **Sécurité** : renforce. **Coût** : S. **T** : 4. **Dépend de** : WP07 (`config.ts` si un réglage de délai est ajouté).

### L15 à L19 — Alignements du code sur la SPEC qui affaiblissent la sécurité

Décision du porteur du 21/12/2026 : coder l'alignement. **Aucun de ces lots ne démarre avant L0 et la réponse du porteur au détail
listé au §5.** Chacun a : une entrée OP, un ADR (risque, raison, mission, condition de levée), un test de limite qui échoue si la limite
s'élargit au-delà de la SPEC, un report dans `PROMPTS-A-ENVOYER.md` et `PRD.md`.

| Lot | Ligne | Ce que fait le code | Fichiers | Coût | T |
|---|---|---|---|---|---|
| L15 | AL-009 | `sms_mode` (`PLATFORM` / `OWN`) écrit par l'`OPERATOR_ADMIN` ; `PLATFORM_ADMIN` garde `sms_operator_choice` | contrat (ajout, à signaler), `external-services`, migration, back-office | M | 6 |
| L16 | AL-055 | `rules.kyc_storage` au profil ; numéro de pièce complet conservé seulement si le profil l'exige | migration, `kyc/**`, `jurisdiction.service.ts` | M | 5 |
| L17 | AL-062 | `TOPUP_DESK` permis sur iOS : retrait de `device_ios_no_topup_desk` et des refus d'enrôlement `0022:337, :409` | migration, `devices/enrollment/**` | S | 4 |
| L18 | AL-074 | corps d'un webhook invalide ou inconnu conservé et signalé (registre brut) | migration, `webhooks/webhook-rejections.ts`, purge | M | 5 |
| L19 | AL-097 | la surveillance interrompt (`pg_terminate_backend`) les transactions de plus de 60 s | migration (fonction), `processes/controls/long-transactions.worker.ts` | M | 4 |

Dépendances : L16 après L2 (mêmes fonctions KYC) ; L15 après L0 et WP06 ; L17 après WP08 (guichet) ; L18 après WP19 ;
L19 après L13 (droits). Un seul de ces lots touche `post-roles.sql` à la fois.

### L20 — Écritures manuelles `ADJUSTMENT` et `ANOMALY_RESOLUTION`, à deux personnes

- **Lignes** : AL-046, AL-057. OP-N185 est rattaché à ce lot (porté aujourd'hui par aucune mission). **Les bornes du §5 sont soumises au porteur
  avant le code.**
- **L20a, base (AL-057 d'abord)** : en base, un `ADJUSTMENT` qui touche un compte `WALLET_PAID` ou `WALLET_PROMO` autrement que par une
  contre-passation motivée est refusé ; borne de montant ; test pgTAP qui échoue d'abord (net nul entre portefeuilles, sortie d'UV).
  **Coût** : M. **T** : 5. **Dépend de** : bornes du porteur, L0, WP05, L7.
- **L20b, API et contrat** : opérations du back-office (ajout au contrat à signaler au porteur), exécuteurs sur le flux d'approbation
  (`approval-actions`), double validation par deux personnes distinctes, `classifyAnomaly` relié à `ANOMALY_RESOLUTION`. **Coût** : L. **T** : 7.
  **Dépend de** : L20a, WP06.
- **L20c, back-office** : écrans de demande et de validation, cinq langues. **Coût** : M. **T** : 4. **Dépend de** : L20b.
- **Test d'abord** : auteur = valideur refusé ; transfert entre portefeuilles refusé ; écart supérieur à l'écart réel refusé ; `S-ATTENTE` revient à
  zéro et la clôture passe ; la vente tardive du §12.1 (`SYNC_DEADLINE_PASSED`) est couverte.
- **Fichiers à faire relire par une personne** : `0142+` (garde du grand livre), `ledger/builders/closing/backoffice.ts`, exécuteurs d'approbation.

## 5. Travaux préalables des lignes qui affaiblissent la sécurité (règle du 13/10/2026)

Ce plan ne les écrit pas. Pour chaque ligne, l'orchestrateur ou le porteur produit, **avant le code** :

| Ligne | Entrée `POINTS_OUVERTS` (OP) | ADR | Test de limite (échoue si la limite s'élargit) | Report PROMPTS et PRD | Détail soumis au porteur |
|---|---|---|---|---|---|
| AL-009 | Le prestataire écrit les identifiants d'un fournisseur SMS ; ADR-336 et OP-N287, OP-N307 sont modifiés | Risque : vol ou détournement des identifiants SMS par un `OPERATOR_ADMIN` ; raison : SPEC prime (ADR-411) ; levée : retour à l'ADR-336 | Le `PLATFORM_ADMIN` seul lit et écrit le compte ; l'`OPERATOR_ADMIN` écrit `sms_mode`, jamais d'identifiant en clair dans une réponse, un journal ni un audit | Mission d'alignement : lot L15 | Qui écrit les identifiants en mode `OWN` ? Un `ORGANIZER_ADMIN` voit-il le mode ? Double validation du passage en `OWN` ? Où est le secret (KMS) ? |
| AL-055 | Numéro de pièce complet conservé si `rules.kyc_storage` l'exige | Risque : donnée personnelle plus exposée ; levée : aucun pays ne l'exige | Test : avec le profil du Sénégal (sans exigence), toute colonne dépassant 4 caractères est refusée ; chiffrement et lecteur nommé quand le profil l'exige | L16 | Quel pays l'exige ? Durée de conservation ? Chiffrement (clé, qui lit) ? Avis du juriste avant le code |
| AL-062 | Guichet de recharge permis sur iOS | Risque : un appareil non NFC (iOS) tient un guichet ; levée : retour de la contrainte | Test : `personal_phone` toujours refusé pour `TOPUP_DESK` ; iOS jamais NFC ; borne sur les modes (`CASH` seulement ? `OTHER` ?) | L17 | Quels moyens sur iOS ? Aucune lecture de bracelet possible (iOS jamais NFC) : le parcours est-il utile ? |
| AL-074 | Le corps d'un webhook non authentifié est conservé | Risque : stockage de contenu d'un appelant non authentifié (déni de service, données piégées) ; levée : retour à l'empreinte seule | Test : taille bornée, durée de conservation bornée, jamais lu par `cashless_app`, `UNKNOWN_CONFIG` répond toujours 404 neutre | L18 | Taille maximale, durée (jours), qui le lit, purge, coût de stockage en cas d'attaque |
| AL-097 | Droit de terminer des sessions | Risque : couper les sessions d'autres rôles ; levée : retour au délai du rôle | Test : la fonction ne cible que les sessions du rôle applicatif ouvertes depuis plus de 60 s, jamais celles d'un autre rôle ni la sienne ; liste de rôles ciblés fixée | L19 | Quelle fonction (`SECURITY DEFINER`), quel propriétaire, quelle liste de rôles ; fichier à faire relire par une personne |

Pour AL-089 et AL-058 (renforcent) : le code d'abord, puis une consignation (OP ou ADR) ; si `security_invoker` est impossible sur
`vendor_public`, l'exception nommée par un ADR est un affaiblissement : elle revient au porteur avant d'être écrite.

Pour AL-046 et AL-057, **bornes à soumettre** (toutes proposées, aucune décidée) :

1. Qui valide : deux personnes distinctes ; rôles autorisés (`PLATFORM_ADMIN` seul, ou `OPERATOR_ADMIN` du prestataire) ; l'auteur ne valide pas.
2. Montant : jamais supérieur à l'écart réel de `S-ATTENTE` ou de l'anomalie visée ; plafond absolu par écriture et par jour.
3. Comptes : aucun transfert entre portefeuilles, aucune sortie d'UV ; aucun compte `WALLET_*` hors contre-passation motivée ; pas de compte d'une autre partie.
4. Statuts de l'événement : permis jusqu'où (pas après `LOCKED`) ; une seule écriture par anomalie.
5. Motif obligatoire (longueur), pièce jointe, journal d'audit ; fenêtre de ré-authentification (< 300 s, comme ADR-398).
6. Condition de levée de l'OP-N185 et mission qui la porte (ce plan : L20).

## 6. Lignes renvoyées (validées « sans lot »)

| Ligne | Décision adoptée | Où |
|---|---|---|
| AL-021 | Renvoi à la mission RV (ADR-392 encore « Proposée ») | RV |
| AL-040 | Renvoi à la mission MU (retrait de `event.issuer`) | MU |
| AL-052 | Laisser, consigner (montants lus en `Number`, sûr sous 9×10^15) | OP à ouvrir par L0 |
| AL-060 | Corrigé par WP02 (`f4237d225`) : vérifier à la revue de WP02 | WP02 |
| AL-090 | Application terminal : hors dépôt | équipe terminal |
| AL-095 | Durées à fixer par le juriste, puis purge | décision du juriste |
| AL-104 | Rappels du personnel : WP17 ; `ProblemCode` en cinq langues : à décider | WP17 / porteur |
| AL-106 | Sans effet avant 50 millions de lignes : revoir avec le banc de charge | mission CP |

AL-077 et AL-078 (écarts connus, ADR-315, OP-N237) restent hors plan : aucune mission ne les porte, le porteur les soumet quand il en nomme une.

## 7. Points à signaler au porteur

- **Contrat** : L4a, L8, L11, L15, L20b modifient le contrat partagé (ajouts rétrocompatibles et étiquettes). Aucun n'est codé sans son accord.
- **Fichiers à faire relire par une personne** : migrations de L2, L13, L19, L20a (droits, garde du grand livre) ; L14 (clés) ; `backoffice.ts` (L7, L20).
- **Questions ouvertes** : portée de L6 sur `LEGACY` ; reprise des vendeurs existants en L4 ; vrai but d'un guichet iOS sans NFC (L17) ; choix des
  premières issues du §2.
- **Estimation** : environ 27 lots (L0 à L3, L4a-c, L5 à L19, L20a-c), en majorité M ; deux L (L4a, L20b). L'ordre du §3 permet d'obtenir d'abord
  les lots sans contrat ni droits (L1, L9, L10, L5, L6, L7) avant les lots à décision.

## 8. Remise (T106)

L'orchestrateur relance `/spec-kitty.tasks` pour créer les lots de code (FR-003, SC-001) à partir des §3 et §4, et décide si L1 devient un
lot de RS (WP22, documents) ou rejoint la mission d'alignement.

## 9. Réserves de la relecture (21/12/2026), à appliquer à la création des lots

1. **LEGACY (ADR-412)** : L6 (AL-042) et L7 (AL-047) portent « PLATFORM seulement, LEGACY inchangé », comme L5.
   L'extension de L6 aux grands livres LEGACY reste une question au porteur.
2. **L0** cite aussi AL-052 (OP à ouvrir) et OP-N227 (levé par L7) ; ces consignations se font dans L0, pas dans WP20.
3. **Ordre** : L4a vient après L16 dans la chaîne `post-roles.sql` ; le schéma du §3 est à corriger en conséquence.
4. **L8** : borner `ttl_seconds` à 60 rétrécit le contrat (pas rétrocompatible) ; à présenter ainsi au porteur.
