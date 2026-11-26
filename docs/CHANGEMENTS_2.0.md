# Changements de la SPECIFICATION 2.0 par rapport à la 1.2

| | |
|---|---|
| Objet | Liste, section par section, des écarts entre `SPECIFICATION.md` 1.2 (2 octobre 2026) et 2.0, avec l'ADR qui justifie chacun. Sert aux missions Spec-kitty pour savoir ce qui change. Non normatif : la SPEC fait foi. |
| Référence | Dépôt `atrona8/cashless-platform`, `main@4ea39d7` (23/11/2026), plus les ADR-233 à 280 de la réconciliation (ADR-280 M1). |
| État | **Étapes 1 à 3 sur 7 : §0 à §4** (24/11/2026), **§5-§6 et §7** (26/11/2026). §8 à §17 : texte de la 1.2, à reprendre (ordre : §8, §9, §10-§11, §12-§13, §14-§17). |
| Légende | **Dépôt** : déjà implémenté au commit de référence, la SPEC rattrape le code. **À servir** : décision prise, pas encore dans le code, le contrat ou le schéma. **Question** : contradiction posée au porteur (§8). |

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

## 6. §5 Grand livre et §6 Portefeuilles

| Section | Changement | Source | État |
|---|---|---|---|
| §5.1 | Deux détenteurs dans un même pool ; invariant **G9** : position de chaque détenteur nulle et transit de compensation à zéro avant `CLOSED` | ADR-284, ADR-288 | À servir |
| §5.2 | `A-PSP-<canal>` : titulaire le prestataire (aujourd'hui `funds_holder_id`, migration `0037`), négatif permis (déjà posé par `0037`). Nouveaux comptes `A-AUTRE-<moyen>` (`OTHER_PAYMENT`) et `A-COMP-TRANSIT` (`COMPENSATION_TRANSIT`) ; `A-BANQUE` devient un compte par détenteur. Définition de « caisse » (poste du guichet) et de « point de vente » (stand d'un commerçant) | ADR-77, ADR-133, ADR-282, ADR-284, ADR-288 ; question Q6 | `A-PSP` négatif : dépôt. Le reste : à servir |
| §5.3 | `TOPUP` limité à l'app et à la borne ; `TOPUP_CASH` interdit hors ligne, jamais rejeté pour un plafond au rejeu de la passerelle ; **nouveaux types** `TOPUP_OTHER`, `HOLDER_COMPENSATION`, `HOLDER_COMPENSATION_CONFIRMED` ; `REVERSAL` admis pour un `WALLET_REFUND` `BACKOFFICE` et pour une compensation échouée ; `OPERATOR_FEE` : régularisation plafonnée ; `CASH_DEPOSIT` à deux ; `CHARGEBACK` et causes de blocage ; `WALLET_REFUND` : payeur selon le moyen, seuil sur le cumul des espèces, tardif sans frais ; `BREAKAGE` vers `OPERATOR` à 100 % ; comptes d'argent par titulaire dans `PSP_SETTLEMENT`, `CASH_DEPOSIT`, `PAYOUT_CONFIRMED` | ADR-133, ADR-134, ADR-137, ADR-163, ADR-189, ADR-190, ADR-205, ADR-206, ADR-220, ADR-282, ADR-284, ADR-288 ; questions Q7, Q8 | ADR-133 à 220 : dépôt. Nouveaux types et comptes : à servir |
| §5.4 | Étape 4 de `post_transaction` : `TOPUP_OTHER` dans `EVENT_CLOSING`, refusé hors `ONLINE` (`CL066`) | ADR-288 | À servir |
| §5.6 | `TOPUP_OTHER` dans l'assiette `TOPUP_AMOUNT` (recharge payée) ; frais PSP de portée `PSP_CONFIGURATION` ; `fee_rule_id` sur les lignes ; régularisation `NET_OF_REFUNDS` en une transaction, plafonnée aux frais bruts | ADR-82, ADR-133, ADR-205, ADR-220, ADR-288 | Dépôt ; `TOPUP_OTHER` : à servir |
| §5.7 | Table complétée de `CL025` à `CL065` (dépôt) et `CL066` réservé ; lien vers `sqlstate-map.ts` ; un SQLSTATE non traduit donne `500` | Migrations `0022` à `0097` ; ADR-123, ADR-134, ADR-137, ADR-226, ADR-288 | Dépôt ; `CL066` : à servir |
| §5.8 | Scénario de référence à étendre : achat « Autre », deux détenteurs, compensation dont une échouée | ADR-288 | À servir |
| §6.1 | Causes de blocage : `other_block`, déblocage après contestation à deux, refusé si autre cause | ADR-133, ADR-134 | Dépôt |
| §6.3 | `TOPUP_OTHER` dans les deux plafonds ; exception du rejeu de la passerelle (à signaler au juriste) ; `create_kyc_verification`, agent identifié par l'authentification, pièce expirée refusée, agent titulaire par égalité de numéro (deux cas non détectés). Point 5 déjà amendé le 23/11/2026 | ADR-163, ADR-226, ADR-227, ADR-231, ADR-288 | Dépôt ; `TOPUP_OTHER` : à servir |
| §6.5 | Point 7 : réversibilité avec deux détenteurs, point ouvert | ADR-11, ADR-284 | Point ouvert |

**Points ouverts relevés à l'étape §5-§6** (à poser aux étapes qui les traitent) :

1. ~~**Caution payée en « Autre ».**~~ **Réglé le 26/11/2026** (question Q9, ADR-289) : caution de mode D en espèces seulement, rendue en espèces.
2. **Remboursement par virement bancaire au back-office.** ADR-284 fixe le payeur pour le mobile money (prestataire) et les espèces (détenteur du guichet), pas pour le virement. La SPEC écrit « compte bancaire du payeur » sans le désigner. Étape §11.
3. **Réversibilité (§6.5 point 7).** L'argent de l'app et de la borne est chez le prestataire (ADR-282). Si le juriste refuse l'exemption, faut-il aussi pouvoir confier cet argent à un établissement agréé ? Avis du juriste.
4. **`CL058` non traduit.** L'inscription d'une passerelle sans grand livre unique renvoie `500` au lieu d'un code métier. À corriger dans `sqlstate-map.ts` (renforcement de lisibilité, sans changement de droit).
5. **Configurations PSP.** Le titulaire des configurations de l'app et de la borne devient le prestataire (ADR-282) ; `psp_configuration` et `event_psp_selection` sont à revoir à l'étape §11.

## 7. §7 Bracelets NFC

| Section | Changement | Source | État |
|---|---|---|---|
| §7.1 | Plates-formes : seuls les terminaux Android lisent la puce ; iOS en QR seulement, sans mot de passe ; app festivalier sans lecture ; borne par lecture NFC seulement | ADR-42, ADR-243, ADR-280 K5 | Refus iOS en base : dépôt ; apps : à servir |
| §7.3 | Travaux de clé approuvés à deux, insérés par des fonctions de la base, vérifiés par chaque exécutant avant le KMS | ADR-102 | Dépôt |
| §7.4 | Contrôle quotidien : compte rendu `MISMATCH` et audit, pas d'anomalie ; seuls les processus des clés lisent les chiffrés ; mot de passe chiffré en transport (ECDH P-256), DEK en mémoire 5 min au plus, personnalisation sans `kms:Decrypt`, tampons mis à zéro | ADR-84, ADR-86, ADR-92 | Dépôt |
| §7.5 | Rôle `PERSONALIZER` ; signature d'originalité vérifiée par le poste ; `registerPersonalizedMedia`, `associateClaimCode` | ADR-85 ; OP-N46 | Dépôt |
| §7.6 | Lecture complète (`TapInput`) embarquée dans `activateMedia` et `replaceMedia` ; recharge PSP de la borne avec `tap_id` (plus au guichet) ; `getMediaAuthKey` ; `consume_tap` refuse une lecture liée à une demande de rattachement | ADR-86, ADR-90, ADR-103, ADR-245, ADR-282 | Dépôt ; retrait du guichet : à servir |
| §7.7 | Lots par fonctions (`create_media_batch`, `update_media_batch`, `set_media_batch_status`) ; retrait de clé dédiée approuvé à deux ; preuve des tranches sur 5 000 bracelets en recette | ADR-98, ADR-102, ADR-216 | Dépôt ; preuve des tranches : à servir (mission 13) |
| §7.8 | Historique des statuts non modifiable par l'API ; `media_set_status` limité ; remise en stock `POOL` (`reassignPoolMedia`, identité tirée par le terminal et journalisée, renvoi idempotent, jamais hors ligne) ; espèces dues suivant le bracelet remplacé ; sortie de liste noire contrôlée par la base ; perte au guichet et dans l'app (sans réseau) ; route de recherche des bracelets au guichet ; prestataire retrouvé depuis le code (`resolveClaimCode`) ; empreinte à clé des codes, version du secret, rotation par réémission, numéro imprimé ; consultation anonyme réduite ; activation depuis l'app ; lecture de confirmation à usage unique | ADR-87, ADR-90, ADR-93, ADR-94, ADR-100, ADR-216, ADR-225, ADR-228, ADR-230, ADR-232, ADR-234, ADR-238, ADR-259, ADR-260, ADR-280 K6, K7 | Dépôt ; `resolveClaimCode`, route de recherche, `declared_on_device_at` : à servir |
| §7.9 | Caution de mode D **en espèces seulement**, rendue en espèces ; `TOPUP_OTHER` déclenche la prise d'une caution due ; guichet de retour en une transaction, seuil sur le cumul des espèces sorties | ADR-91, ADR-190, ADR-288, ADR-289 ; question Q9 | Dépôt ; `TOPUP_OTHER` : à servir |
| §7.10 | Terminal iOS sans mot de passe ; travaux de clé à deux ; fuite du secret des codes : rotation | ADR-102, ADR-228, ADR-280 K5 | Dépôt |
| §5.3 | `DEPOSIT_TAKEN` et `DEPOSIT_REFUNDED` en mode D : `A-CAISSE` seulement | ADR-289 | Dépôt |

## 8. Questions posées au porteur (une à la fois)

En attendant chaque décision, la SPEC applique le comportement du dépôt (§0.3). Les décisions prises sont consignées au registre : Q1, Q2, Q4 et Q5 dans ADR-281 ; celles qui remplacent Q3 dans ADR-282 à ADR-287 (encaissement des achats d'UV, moyen « Autre », deux détenteurs d'argent et compensation, versements programmés, validation et blocage, contestation vers le haut) ; Q6 à Q8 dans ADR-288 ; Q9 dans ADR-289.

| # | Sujet | Sources en conflit | Options | Recommandation | Décision |
|---|---|---|---|---|---|
| Q1 | Droits du prestataire et portée « organisateur » pour le personnel des événements | ADR-270 (« ni le prestataire ne donne `SUPERVISOR` », portée `EVENT`), ADR-276 (caissiers : l'organisateur « et lui seul »), ADR-274 (commerçants créés par l'organisateur), ADR-267 (vendeurs gérés par le commerçant ou l'organisateur) **contre** le contrat du dépôt : `grantRole` (l'`OPERATOR_ADMIN` attribue `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` ; l'`ORGANIZER_ADMIN` attribue `SUPERVISOR` et `CASHIER` sur tout l'organisateur), `createMerchant` et `createVendor` (aussi `OPERATOR_ADMIN`) ; et ADR-280 (« aucune décision déjà codée n'est défaite ») | **A** organisateur seul pour superviseurs, caissiers et commerçants, vendeurs par le commerçant ou l'organisateur ; portée `EVENT` seule pour `SUPERVISOR` et `CASHIER`. **B** dépôt gardé, ADR-270 et 276 corrigées. **C** A pour `SUPERVISOR` et `CASHIER` (décisions explicites), dépôt gardé pour commerçants, vendeurs et la portée organisateur | A : suit les décisions et le rattachement du commerçant à l'organisateur, et réduit des droits (renforcement) | **A**, Fadel, 24/11/2026. SPEC §3.2 mise à jour ; contrat (`grantRole`, `createMerchant`, `createVendor`) et code à aligner |
| Q2 | `vendor_pin_mode` réglé par le `MERCHANT_ADMIN` pour sa participation | ADR-267 **contre** ADR-82 (un seul rôle par réglage ; le `MERCHANT_ADMIN` ne règle aucune configuration ; deux personnes pendant `LIVE`) | **A** exception nommée : le `MERCHANT_ADMIN` règle ce seul réglage au niveau participation, sans seconde personne (il ne vaut que pour les PIN suivants). **B** organisateur seul, au niveau événement. **C** le commerçant demande, l'organisateur valide | A : respecte ADR-267, le réglage ne touche pas l'argent | **A**, Fadel, 24/11/2026. SPEC §3.2, §4.1, §4.2 mises à jour |
| Q3 | Qui initie un versement | SPEC 1.2 §4.4 (selon le détenteur des fonds) **contre** ADR-204 et le code (selon le bénéficiaire) | **A** §4.4 alignée sur ADR-204 : le détenteur ne change que le titulaire des comptes `A-*`. **B** règle du détenteur rétablie, code à changer. **C** ADR-204, plus la validation de l'organisateur exigée pour tout versement d'un événement `THIRD_PARTY` | A : décision du porteur du 17/11/2026, déjà codée et testée | **Remplacée** par une décision plus large des 24 et 25/11/2026 (versements programmés, deux détenteurs d'argent, compensation) : consignées dans ADR-282 à ADR-287 (décisions V1 à V15 et E1 à E7 de `claude/reconciliation/DECISIONS_EN_COURS_versements_encaissements.md`, projet Cashless) ; à écrire en §1.3, §3.4, §4.4, §11 et §12 |
| Q4 | Effet d'une ADR acceptée après la SPEC | Pratique du dépôt (ADR-107, ADR-204 : « SPEC amendée », « à aligner à la prochaine révision ») **contre** §0.3 de la 1.2, qui ne cite pas les ADR | **A** règle 4 de §0.3 telle qu'écrite. **B** pas de règle : chaque ADR modifie la SPEC dans le même commit. **C** pas de règle, et une ADR ne vaut rien tant que la SPEC n'est pas modifiée | A : décrit ce qui se fait déjà, sans obliger à réviser la SPEC à chaque ADR | **A**, Fadel, 24/11/2026. Règle 4 de §0.3 adoptée |
| Q5 | Réglages du personnel sans bornes ni rôle | ADR-254, ADR-276 donnent `staff_session_idle_minutes` (10 min) et une session de 12 h au plus, sans bornes ; ADR-276 ne dit pas qui règle `cashier_access_method` ni son défaut | **A** `staff_session_idle_minutes` 1 à 30 min, `staff_session_max_minutes` 60 à 720 min (défaut 720), réglés par le prestataire ; `cashier_access_method` réglé par l'organisateur, défaut `IN_PERSON`. **B** valeurs fixes (10 min, 12 h), non réglables. **C** autres bornes | A : mêmes bornes que `vendor_idle_minutes`, 12 h comme les vendeurs | **A**, Fadel, 25/11/2026. SPEC §4.2 mise à jour ; §9.8 à écrire |
| Q6 | Compte d'argent du moyen « Autre » | ADR-282 et ADR-283 (rapprochement avec le relevé, comptage par caissier) sans compte fixé | **A** un compte par moyen et par événement. **B** un compte par caisse du guichet. **C** un seul compte | A : le rapprochement, qui protège contre la fraude, porte sur des comptes qui correspondent au réel | **A**, Fadel, 26/11/2026. ADR-288 ; SPEC §5.2 |
| Q7 | Écriture d'un achat « Autre » | Règles des espèces (ADR-63, ADR-137, ADR-163) **contre** celles d'« Autre » (ADR-283 : en ligne seul, preuve, superviseur) | **A** nouveau type `TOPUP_OTHER`. **B** `TOPUP_CASH` avec un champ « moyen ». **C** type général `TOPUP_DESK` | A : la base garantit seule la différence, sans test de champ dans chaque règle | **A**, Fadel, 26/11/2026. ADR-288 ; SPEC §5.3, §5.4, §6.3 |
| Q8 | Écriture de la compensation entre détenteurs | ADR-284 (un seul virement) sans écriture fixée | **A** deux temps avec un compte de transit, position par détenteur contrôlée à la clôture. **B** une écriture à la confirmation. **C** hors grand livre | A : dit à tout moment où est l'argent, y compris en transit | **A**, Fadel, 26/11/2026. ADR-288 ; SPEC §5.1, §5.2, §5.3 |
| Q9 | Paiement d'une caution de mode D | SPEC 1.2 §7.9 (espèces ou mobile money, rendue par le même canal) **contre** le dépôt (espèces seulement, C-007) et ADR-282 (le guichet ne lance plus de PSP) | **A** espèces seulement, rendue en espèces. **B** espèces ou « Autre », rendue en espèces. **C** espèces, « Autre » ou app, rendue par le même canal | A : petit montant rendu au guichet de retour ; le mode C existe pour qui ne veut pas payer à part ; B reste possible plus tard | **A**, Fadel, 26/11/2026. ADR-289 ; SPEC §5.3, §7.9 |

## 9. Opérations citées qui ne sont pas encore au contrat

À ajouter à `openapi.yaml` à l'étape du contrat : `activateVendor`, `changeVendorPin`, `unlockVendor` (ADR-267, ADR-269) ; `createStaffSession`, `resendCashierAccess`, `unlockCashier` (ADR-276) ; `createApprovalToken` (ADR-255) ; `listPublicEvents`, `resolveClaimCode` (ADR-234) ; route de guichet de recherche des bracelets d'une personne, par code imprimé ou par numéro avec code à usage unique (ADR-259, ADR-280 K7, nom à fixer). Les autres opérations des ADR-233 à 279 seront relevées aux étapes suivantes.
