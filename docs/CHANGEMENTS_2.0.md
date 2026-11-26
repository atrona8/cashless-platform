# Changements de la SPECIFICATION 2.0 par rapport à la 1.2

| | |
|---|---|
| Objet | Liste, section par section, des écarts entre `SPECIFICATION.md` 1.2 (2 octobre 2026) et 2.0, avec l'ADR qui justifie chacun. Sert aux missions Spec-kitty pour savoir ce qui change. Non normatif : la SPEC fait foi. |
| Référence | Dépôt `atrona8/cashless-platform`, `main@4ea39d7` (23/11/2026), plus les ADR-233 à 280 de la réconciliation (ADR-280 M1). |
| État | **Étape 1 sur 6 : §0 à §4** (24/11/2026). §5 à §17 : texte de la 1.2, à reprendre (ordre : §5-§6, §7, §8, §9, §10-§11, §12-§13, §14-§17). |
| Légende | **Dépôt** : déjà implémenté au commit de référence, la SPEC rattrape le code. **À servir** : décision prise, pas encore dans le code, le contrat ou le schéma. **Question** : contradiction posée au porteur (§6). |

## 1. En-tête et §0

| Section | Changement | Source | État |
|---|---|---|---|
| En-tête | Version 2.0 en cours ; langues d'interface : back-office fr/en, apps terminal et festivalier en cinq langues | ADR-239, ADR-266, ADR-280 | À servir |
| Journal | Ligne 2.0 | ADR-280 M1 | — |
| §0.2 | Fichiers décrits dans le dépôt, plus dans le kit. Ajouts : `migrations/` (le schéma en vigueur = référence + migrations), `post-roles.sql`, `tests/` (90 suites), générateurs de types `generate.mjs` et `generate-dart.sh`, `tools/contract-stability`, `DECISIONS_ADR.md`, `adr_renumbering.yaml`, `CHANGEMENTS_2.0.md`. Suite de référence : 403 assertions (400 en 1.2) ; scénario : 64 (inchangé). Banc NFC : mesure du coût de signature | ADR-81, ADR-84, ADR-111, ADR-118, ADR-215, ADR-252, ADR-280 K10, K11 | Dépôt (sauf banc NFC : à servir) |
| §0.3 | Niveau 2 : « schéma » = référence + migrations. Ajout du niveau 5 (documents de mission, `PRD.md`), comme `CLAUDE.md`. Règle de sécurité de `CLAUDE.md` rappelée. Règle 4 (ADR postérieures) adoptée | `CLAUDE.md` ; décision Q4 | Dépôt |
| §0.4 | Q1 à Q6 de la revue 2 : toutes tranchées. Aucun faux en production ; dette nommée. Questions de la 2.0 | ADR-72 à 77, ADR-88 ; `CLAUDE.md` règles 2 et 3 | Dépôt |

## 2. §1 Périmètre

| Section | Changement | Source | État |
|---|---|---|---|
| §1.1 | Affichage en UV pour le solde et les paiements, FCFA pour l'argent réel ; la base reste en XOF | ADR-48, ADR-265 | À servir (apps) |
| §1.2 | API : processus à droits séparés. Secrets Manager. **Serveur d'identité** ajouté comme composant. App terminal : guichet et **borne `SELF_TOPUP_KIOSK`** ; Android et iOS, iOS en QR seulement. App festivalier : une seule, habillée, publiée par la plateforme. Passerelle : « mêmes modules » | ADR-83, ADR-164, ADR-233, ADR-240, ADR-242, ADR-277 à 279, ADR-280 K3, K5 | Mixte |
| §1.3 | « Paiement NFC sur iOS » devient « fonctions NFC sur iOS » : pas de guichet ni de borne sur iOS, refus en base. Ajouts hors V1 : bornes à espèces, notifications de l'app festivalier, biométrie, app à la marque d'un prestataire, autres langues, OAuth de messagerie | ADR-106, ADR-222, ADR-233, ADR-235, ADR-236, ADR-239, ADR-242, ADR-257, ADR-262 (remplacée), ADR-266, ADR-277, ADR-280 K5 | À servir |

## 3. §2 Architecture

| Section | Changement | Source | État |
|---|---|---|---|
| §2.1 | Arborescence réelle : `packages/shared-rules`, `tools/contract-stability`, `tools/edge-admin`, `tools/dev-db` ; points d'entrée des processus ; borne dans `/apps/terminal` ; apps clientes « à créer » | Mission 8 ; ADR-160, ADR-215, ADR-242 | Dépôt |
| §2.2 r. 1-2 | Droits limités par `post-roles.sql` ; fonctions `SECURITY DEFINER` (`search_path`, `EXECUTE` rôle par rôle) | ADR-84, ADR-96, ADR-111 | Dépôt |
| §2.2 r. 3 | Rôle `cashless_platform`, second pool. Exception de découverte du tenant `resolve_claim_code` | ADR-80, ADR-234 | Dépôt ; `resolve_claim_code` à servir |
| §2.2 r. 5 | Types générés par les scripts du dépôt ; clients HTTP écrits par chaque app sur `ApiTransport` | ADR-250 (abandonnée), ADR-251, ADR-280 K11 | Dépôt (types) ; à servir (apps) |
| §2.2 r. 8 | Nouvelle règle : pile logicielle | ADR-78 | Dépôt |
| §2.3 | **Nouvelle section** : processus à droits séparés (remplace le tableau « Services techniques et droits KMS » de §3.2) : API publique, clés de bracelet, personnalisation, contrôle quotidien, contenu et signature des snapshots, `vendor-pin`, PSP, maintenance, passerelle, administration des clés, outils | ADR-83, ADR-84, ADR-121, ADR-137, ADR-138, ADR-198, ADR-199, ADR-217, ADR-228, ADR-267 | Dépôt (sauf code d'activation des vendeurs : à servir) |

## 4. §3 Acteurs et droits

| Section | Changement | Source | État |
|---|---|---|---|
| §3.1 | Commerçant rattaché à l'**organisateur** par `party.parent_id` (obligatoire pour tout `MERCHANT`) ; participation limitée aux événements de son organisateur ; interne et externe. Code public du prestataire : `operator_public_code`. Nouvelle ligne « Vendeur ». Deux comptes pour deux prestataires | ADR-234, ADR-267, ADR-274, ADR-280 K2, K9 | À servir (sauf `operator_public_code` : dépôt) |
| §3.2 | Tables `app_user`, `role_assignment`, `audit_log` (« à créer » supprimé). Colonne « Portée ». Rôle **`PERSONALIZER`**. `PLATFORM_ADMIN` : législation, serveur d'identité, SMS. `OPERATOR_ADMIN` : plus de code d'enrôlement ; messagerie et SMS. `ORGANIZER_ADMIN` : commerçants, codes d'enrôlement, caissiers, superviseurs. `SUPERVISOR` réécrit. `CASHIER` : perte et remise en stock ; pas de cumul avec `SUPERVISOR`. `MERCHANT_ADMIN` : vendeurs, invitations. Qui attribue quoi. Exigences du serveur d'identité | ADR-81, ADR-85, ADR-122, ADR-247, ADR-259, ADR-260, ADR-267, ADR-269 à 271, ADR-274 à 279, ADR-280 K3, K4, K8 ; Q1 et Q2 tranchées (A) | Mixte ; restriction du prestataire à servir |
| §3.3 | **Nouvelle section** : connexion du personnel (vendeur en ligne par `vendor-pin`, caissier par `createStaffSession`, superviseur par jeton, borne sans personnel), règles du PIN, `vendor_pin_mode`, premier accès des caissiers, blocage et déblocage, empreinte de session, retrait, vendeur sur les opérations, relève | ADR-113, ADR-121, ADR-217, ADR-254, ADR-255, ADR-267 à 269, ADR-276, ADR-280 K1, K3 | Ouverture de session des vendeurs : dépôt ; le reste : à servir |
| §3.4 | **Ex-partie de §3.2** (renvois de §8, §10 mis à jour). Ajouts à la liste : `PAYOUT_FAILED`, passage en `LIVE` et changements pendant `LIVE`, versions de contrat, profils de législation, travaux de clé, `SALE_REVERSAL`, `WALLET_UNBLOCK`, `CASH_DEPOSIT`, révocation KYC, cumul des espèces sorties, fermeture de caisse. Jeton sur place obtenu par `createApprovalToken` (l'API relaie, le serveur d'identité signe) ; nouvelles actions : annulation hors délai, fermeture de caisse, déblocages. Table des actions complétée : 27 actions du schéma (13 en 1.2), opérations réelles | ADR-74, ADR-80, ADR-81, ADR-82, ADR-102, ADR-122, ADR-129, ADR-133, ADR-190, ADR-204, ADR-211, ADR-214, ADR-227, ADR-255, ADR-269, ADR-276, ADR-280 K4 | Liste et table : dépôt ; jeton par l'API et nouvelles actions sur place : à servir |

## 5. §4 Configuration

| Section | Changement | Source | État |
|---|---|---|---|
| §4.1 | Immuabilité ; catalogue des réglages (`settings-catalog.ts`) ; un rôle par réglage ; dates d'effet ; deux personnes pendant `LIVE` ; attributs figés après `DRAFT` ; législation de niveau plateforme, valeurs provisoires signalées ; exceptions de `fee_rule_id` ; exception nommée de `vendor_pin_mode` (Q2) | ADR-81, ADR-82, ADR-267 | Dépôt ; exception : à servir |
| §4.2 | Colonne « Réglé par » ; niveaux et stockages réels ; `wallet_scope = ORGANIZER` pas encore servi ; `cash_refund_single_max_cap`. **Nouveaux réglages** : `vendor_pin_mode`, `cashier_access_method`, `enrollment_max_failures_per_hour`, `enrollment_alert_failures_per_hour`, `kiosk_auth_keys_per_minute`, `kiosk_auth_keys_per_hour_suspend`, `branding`, `app_listing`, `sms_operator_choice`, `sms_mode`. Réglages de terminal (`vendor_idle_minutes`, `kiosk_idle_seconds`, `staff_session_idle_minutes`, `staff_session_max_minutes`) renvoyés en §9.8, à écrire à l'étape §9 | ADR-82, ADR-233, ADR-234, ADR-246, ADR-267, ADR-268, ADR-275, ADR-276, ADR-278 ; Q2 et Q5 tranchées (A) | Nouveaux réglages : à servir |
| §4.3 | Qui écrit chaque contrat ; immuable pour tout rôle ; versions approuvées à deux | ADR-80, ADR-81, ADR-82 | Dépôt |
| §4.4 | `funds_holder_party_id` ; figé après `DRAFT` ; droit **disponible** (`party_position`). **Contradiction de la colonne « Qui peut initier un versement » avec ADR-204** | ADR-81, ADR-204 ; Q3 remplacée par ADR-282 à ADR-287 | Section à réécrire à l'étape §10-§11 |

## 6. Questions posées au porteur (une à la fois)

En attendant chaque décision, la SPEC applique le comportement du dépôt (§0.3). Les décisions prises sont consignées au registre : Q1, Q2, Q4 et Q5 dans ADR-281 ; celles qui remplacent Q3 dans ADR-282 à ADR-287 (encaissement des achats d'UV, moyen « Autre », deux détenteurs d'argent et compensation, versements programmés, validation et blocage, contestation vers le haut).

| # | Sujet | Sources en conflit | Options | Recommandation | Décision |
|---|---|---|---|---|---|
| Q1 | Droits du prestataire et portée « organisateur » pour le personnel des événements | ADR-270 (« ni le prestataire ne donne `SUPERVISOR` », portée `EVENT`), ADR-276 (caissiers : l'organisateur « et lui seul »), ADR-274 (commerçants créés par l'organisateur), ADR-267 (vendeurs gérés par le commerçant ou l'organisateur) **contre** le contrat du dépôt : `grantRole` (l'`OPERATOR_ADMIN` attribue `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` ; l'`ORGANIZER_ADMIN` attribue `SUPERVISOR` et `CASHIER` sur tout l'organisateur), `createMerchant` et `createVendor` (aussi `OPERATOR_ADMIN`) ; et ADR-280 (« aucune décision déjà codée n'est défaite ») | **A** organisateur seul pour superviseurs, caissiers et commerçants, vendeurs par le commerçant ou l'organisateur ; portée `EVENT` seule pour `SUPERVISOR` et `CASHIER`. **B** dépôt gardé, ADR-270 et 276 corrigées. **C** A pour `SUPERVISOR` et `CASHIER` (décisions explicites), dépôt gardé pour commerçants, vendeurs et la portée organisateur | A : suit les décisions et le rattachement du commerçant à l'organisateur, et réduit des droits (renforcement) | **A**, Fadel, 24/11/2026. SPEC §3.2 mise à jour ; contrat (`grantRole`, `createMerchant`, `createVendor`) et code à aligner |
| Q2 | `vendor_pin_mode` réglé par le `MERCHANT_ADMIN` pour sa participation | ADR-267 **contre** ADR-82 (un seul rôle par réglage ; le `MERCHANT_ADMIN` ne règle aucune configuration ; deux personnes pendant `LIVE`) | **A** exception nommée : le `MERCHANT_ADMIN` règle ce seul réglage au niveau participation, sans seconde personne (il ne vaut que pour les PIN suivants). **B** organisateur seul, au niveau événement. **C** le commerçant demande, l'organisateur valide | A : respecte ADR-267, le réglage ne touche pas l'argent | **A**, Fadel, 24/11/2026. SPEC §3.2, §4.1, §4.2 mises à jour |
| Q3 | Qui initie un versement | SPEC 1.2 §4.4 (selon le détenteur des fonds) **contre** ADR-204 et le code (selon le bénéficiaire) | **A** §4.4 alignée sur ADR-204 : le détenteur ne change que le titulaire des comptes `A-*`. **B** règle du détenteur rétablie, code à changer. **C** ADR-204, plus la validation de l'organisateur exigée pour tout versement d'un événement `THIRD_PARTY` | A : décision du porteur du 17/11/2026, déjà codée et testée | **Remplacée** par une décision plus large des 24 et 25/11/2026 (versements programmés, deux détenteurs d'argent, compensation) : consignées dans ADR-282 à ADR-287 (décisions V1 à V15 et E1 à E7 de `claude/reconciliation/DECISIONS_EN_COURS_versements_encaissements.md`, projet Cashless) ; à écrire en §1.3, §3.4, §4.4, §11 et §12 |
| Q4 | Effet d'une ADR acceptée après la SPEC | Pratique du dépôt (ADR-107, ADR-204 : « SPEC amendée », « à aligner à la prochaine révision ») **contre** §0.3 de la 1.2, qui ne cite pas les ADR | **A** règle 4 de §0.3 telle qu'écrite. **B** pas de règle : chaque ADR modifie la SPEC dans le même commit. **C** pas de règle, et une ADR ne vaut rien tant que la SPEC n'est pas modifiée | A : décrit ce qui se fait déjà, sans obliger à réviser la SPEC à chaque ADR | **A**, Fadel, 24/11/2026. Règle 4 de §0.3 adoptée |
| Q5 | Réglages du personnel sans bornes ni rôle | ADR-254, ADR-276 donnent `staff_session_idle_minutes` (10 min) et une session de 12 h au plus, sans bornes ; ADR-276 ne dit pas qui règle `cashier_access_method` ni son défaut | **A** `staff_session_idle_minutes` 1 à 30 min, `staff_session_max_minutes` 60 à 720 min (défaut 720), réglés par le prestataire ; `cashier_access_method` réglé par l'organisateur, défaut `IN_PERSON`. **B** valeurs fixes (10 min, 12 h), non réglables. **C** autres bornes | A : mêmes bornes que `vendor_idle_minutes`, 12 h comme les vendeurs | **A**, Fadel, 25/11/2026. SPEC §4.2 mise à jour ; §9.8 à écrire |

## 7. Opérations citées qui ne sont pas encore au contrat

À ajouter à `openapi.yaml` à l'étape du contrat : `activateVendor`, `changeVendorPin`, `unlockVendor` (ADR-267, ADR-269) ; `createStaffSession`, `resendCashierAccess`, `unlockCashier` (ADR-276) ; `createApprovalToken` (ADR-255) ; `listPublicEvents` (ADR-234). Les autres opérations des ADR-233 à 279 seront relevées aux étapes suivantes.
