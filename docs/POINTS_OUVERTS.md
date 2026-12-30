# Points ouverts — système cashless multi-tenant

État au 2 octobre 2026 (après la revue de cohérence n° 2). Ce document liste ce qui n'est pas encore décidé. Chaque point indique s'il **bloque le code** et s'il **bloque la mise en production**, qui décide, et ce que l'agent code en attendant.

**Deux catégories :**

- **Bloque le code (OP-Bn).** Sans la réponse, l'agent ne peut pas écrire le module concerné correctement. Il code l'interface (port) et un faux pour les tests, puis s'arrête sur ce module.
- **Ne bloque pas le code (OP-Nn).** Une valeur par défaut sûre existe. L'agent la code, la rend paramétrable, et la décision la remplacera sans refonte. Beaucoup de ces points bloquent en revanche la **mise en production**.

Quand un point est tranché : on ajoute une fiche dans `DECISIONS_ADR.md`, on met à jour `SPECIFICATION.md` (§17 pour les valeurs par défaut) et on retire le point d'ici.

## Vue d'ensemble

> **Ce qui bloque vraiment le premier événement réel** : liste unique dans `audit-spec/18_D17_synthese/avant_premier_evenement_reel.md`
> (18/12/2026). Les 12 points de la passerelle (OP-N100 à N106, N108, N111, N113, N118, N122) ne bloquent que la V2. Les dettes « mission
> d'hébergement » sont portées par la mission HE, l'anonymisation par AF, la contestation tardive par CT, l'annulation par EA.

| Point | Sujet | Bloque le code | Bloque la production | Qui décide |
|---|---|---|---|---|
| OP-B3 | Régime réglementaire de l'argent (monnaie électronique) : specs en refonte, mission 11c en pause (30/11/2026) | Levé pour les missions A à I (décision du porteur du 01/12/2026) et J (03/12/2026) ; **Oui** hors de ces missions | **Oui** | Porteur du projet, avec le juriste |
| OP-N3 | Taxes, caution acquise, correspondance SYSCOHADA (la casse est tranchée : ADR-67) | Non | **Oui** | Expert-comptable |
| OP-N11 | Région d'hébergement AWS : Paris (`eu-west-3`) retenue à titre provisoire (ADR-65) | Non | **Oui** (confirmation) | Mesure de latence et juriste |
| OP-N12 | Durées de conservation des données | Non | **Oui** | Juriste |
| OP-N13 | Algorithme de signature des snapshots | Non | Non | Agent (vérification technique) |
| OP-N36 | Capture différée dans la cible V2 (reporté au cadrage V2) | Non | Non | Porteur du projet, avec le premier partenaire de caisse |
| OP-N37 | Outils de sécurité en CI : dépendances contrôlées depuis le 18/12/2026 (ADR-395) ; analyse statique reportée | Non | Non | Porteur du projet |
| OP-N41 | Service de clés des bracelets : faux seulement, adaptateur AWS KMS à écrire | Non | **Oui** | Mission 12b (déplacée de la mission 7 le 29/10/2026, ADR-138), après OP-N11. **Mission 12b-1 (27/11/2026, ADR-237) : levé côté code (`AwsKms`, cinq ports), en attente de l'essai réel** (`-- kms`, puis service `kms` dans `PRODUCTION_ENABLED_SERVICES`) |
| OP-N42 | Identité du terminal — **levé** le 21/10/2026 par la mission 5a (jeton lié, mTLS et signature de chaque requête, ADR-107 ; `device-auth-matrix.spec.ts`, `production-guard.spec.ts`) | Non | Non | — |
| OP-N43 | Identité du festivalier : **jeton d'accès réel disponible depuis le 10/11/2026** (`/customer-auth/*`, `TokenCustomerIdentity`, hors Spec Kitty, ADR-180) ; en production le jeton seul est cru (en-têtes `X-Test-*` ignorés), hors production les en-têtes restent admis en l'absence d'`Authorization`. KYC au guichet et OP-N47 **levés par la mission 10a le 20/11/2026** (ADR-226, ADR-228) ; reste l'envoi réel du code (OP-N120, mission 12b) | Non | **Oui** (tant qu'OP-N120 n'est pas levé : le faux envoyeur refuse le démarrage en production) | Mission 12b (la 10a a levé le reste, 20/11/2026) |
| OP-N44 | `EXECUTE` hérité de `PUBLIC` — **levé** le 21/10/2026 par la mission 5a (droits rôle par rôle, `tests_execute_grants.sql`) | Non | Non | — |
| OP-N45 | Aiguillage par chemin devant les processus de l'API | Non | **Oui** | Mission 13 (recette V1) (confirmé par le porteur le 15/10/2026) |
| OP-N46 | Signature d'originalité NXP vérifiée par le poste seulement | Non | Non | Mission 12 (app terminal), avec l'auditeur sécurité (confirmé par le porteur le 15/10/2026) |
| OP-N47 | Rotation du secret d'empreinte des codes de rattachement — **LEVÉ le 20/11/2026 par la mission 10a** : rotation immédiate, version du secret sur chaque empreinte, réémission par la commande `reissue-claim-codes` sous le rôle `cashless_claimadmin` (ADR-228 ; test de levée `media/claim-rotation.spec.ts`, `cli/reissue-claim-codes.spec.ts`, `tests_claim_key_version.sql`) | Non | Non | Levé (décision du porteur du 20/11/2026 : rotation immédiate, sans double empreinte ; ADR-104 réalisée par la mission 10a) |
| OP-N48 | Fichier de commande des codes de rattachement perdu en route : pas de nouvelle émission | Non | Non | Agent (choix laissé par le porteur) ; à revoir en exploitation |
| OP-N49 | Caution en espèces et espèces dues : aucune caisse avant la mission des caisses (`409`) — **levé** le 29/10/2026 par la mission 6 (migration `0036_cash_sessions.sql` ; `tests_cash_sessions.sql`, `deposit.spec.ts`, `cash-due.spec.ts`, `release.spec.ts`, `cash-desk-guard.spec.ts`, cas `SC-002 : OP-N49 levé` de `topup-journey.spec.ts`) | Non | Non | — |
| OP-N50 | Lecture liée à une demande de rattachement utilisable par `consume_tap` — **levé** le 21/10/2026 par la mission 5a (migrations 0024, 0026 ; `tests_consume_tap_claim.sql`, `tap-claim-race.spec.ts`) | Non | Non | — |
| OP-N51 | Guichet de retour : enchaînement des étapes servi par la mission 9 (décidé le 15/10/2026, ADR-91) — **levé** le 16/11/2026 par la mission 9a (`release-chaining.spec.ts`, `journey.spec.ts` SC-004) | Non | Non | — |
| OP-N52 | Sortie de liste noire : valideur non vérifié par la base — **levé** le 15/10/2026 (migration 0017, ADR-94), avec une limite résiduelle : OP-N56 | Non | Non | — |
| OP-N53 | Limite de la consultation anonyme par adresse sans réglage `trust proxy` — **levé** le 15/10/2026 (`TRUST_PROXY_HOPS`, ADR-95) | Non | Non | Exploitation (valeur du déploiement) |
| OP-N54 | Empreinte de requête sans clé au registre d'idempotence — **levé** le 21/10/2026 par la mission 5a (HMAC `IDEMPOTENCY_HMAC_KEY`, ADR-99 ; `request-hash.spec.ts`, `personalization.spec.ts`) ; consigne de déploiement à appliquer (purge des lignes antérieures) | Non | Non | Exploitation (consigne de déploiement) |
| OP-N55 | `replace_media` ne fait pas suivre les espèces dues au bracelet neuf (ADR-100) — **levé** le 16/11/2026 par la mission 9a (migration `0082_replace_media_cash_due.sql` ; `tests_replace_cash_due.sql`, `cash-due-after-replace.spec.ts`) | Non | Non | — |
| OP-N56 | Décision d'une demande d'approbation : la base ne vérifie pas l'identité de la personne qui décide (limite résiduelle d'ADR-94) | Non | Non (limite acceptée, ADR-94) | Mission 11 (back-office), avec le serveur d'identité réel |
| OP-N57 | `offline_snapshot` : une version très grande plantée par la connexion de l'API bloquait les snapshots suivants du grand livre — **levé** le 04/11/2026 par la mission 7 (migration `0044_offline_snapshots.sql`, `publish_offline_snapshot` calcule la version ; `post-roles.sql` ; `tests_offline_snapshots.sql`, `tests_offline_rights.sql`, `tests_definer_trigger_writers.sql` §3) | Non | Non | — |
| OP-N58 | `offline_policy_history` : trace des politiques hors ligne falsifiable — **levé** le 04/11/2026 par la mission 7 (migration `0043_offline_policy.sql`, `log_offline_policy` en SECURITY DEFINER, écritures par `set_offline_policy` et `clear_offline_policy` ; `tests_offline_policy.sql`, `tests_definer_trigger_writers.sql` §3 inversé, `tests_offline_rights.sql`) | Non | Non | — |
| OP-N59 | Fonctions SECURITY DEFINER sans `pg_temp` — **levé** le 21/10/2026 par la mission 5a (migration 0021 et `TEMPORARY` retiré ; `tests_definer_search_path.sql`, `tests_device_rights.sql` §5, `tests_definer_trigger_writers.sql` §4 à 0) | Non | Non | — |
| OP-N60 | **LEVÉ le 19/11/2026 par la mission 11a** : lots créés et modifiés par `create_media_batch` et `update_media_batch`, statut d'un bracelet par `media_set_status` (`SUSPENDED` et `BLACKLISTED` seulement) ; `INSERT` et `UPDATE` directs de `cashless_app` retirés (migration 0091, `post-roles.sql` §13 ; `tests_media_batch_functions.sql`, `tests_11a_rights.sql`, `blacklist.spec.ts` « OP-N60 levée » ; ADR-216) | Non | **Non** (levé ; ADR-97 le disait bloquant) | Levé |
| OP-N61 | Traitements par tranches (NFR-008) : clôture, rattrapage du préchargement et rechiffrement non prouvés sur un lot de 5 000 bracelets (ADR-98) | Non | **Oui** (preuve attendue de la recette, avant la production) | Mission 13 (recette V1), décision du porteur du 15/10/2026 |
| OP-N62 | Retrait d'une clé dédiée sans travail ; demande approuvée périmée — **levé** le 21/10/2026 par la mission 5a (migration 0025 ; `tests_tag_key_retire_guard.sql`) | Non | Non | — |
| OP-N63 | Clé d'accord d'un terminal réécrite par l'API — **levé** le 21/10/2026 par la mission 5a (clé écrite à l'enrôlement seulement, ADR-105 ; `tests_device_rights.sql` §1 et §2) | Non | Non | — |
| OP-N64 | **Côté serveur prêt, NON LEVÉ** (mission 11a, ADR-222) : clé App Attest gardée à l'enrôlement (`0095`), vérificateur d'assertions interne non branché, **borne iOS gardée** (`/media/auth-keys` refuse toujours iOS) ; reste : assertions envoyées par l'app, vérificateur branché, borne retirée, **vecteur réel d'Apple exigé avant la mission 12** ; clé de signature ECDSA non attestée jusque-là (ADR-106) | Non | Non (limite acceptée par le porteur le 19/10/2026) | Mission 12 (app terminal) |
| OP-N65 | Rafraîchissement d'un jeton d'appareil : une représentation du jeton consommé tolérée 60 s pour le même terminal (ADR-108) | Non | Non (limite acceptée par le porteur le 19/10/2026) | Mission 13 (recette V1) |
| OP-N66 | Import du fichier de l'imprimeur lent quand la table des bracelets est volumineuse (> 5 s avec ~100 000 bracelets) ; antérieur à la mission 5a | Non | À évaluer | Porteur du projet (point ouvert du 19/10/2026, hors mission 5a) |
| OP-N67 | Attestation Android : `attestationApplicationId` lu dans la liste logicielle de Key Attestation (seul champ ; écart accepté au plan, ADR-110) | Non | Non (limite acceptée par le porteur le 19/10/2026) | Mission 13 (recette V1) |
| OP-N68 | Fonction créée à la main, hors de `migrate.ts`, exécutable par `PUBLIC` — **levé** le 04/11/2026 par la mission 7 (`post-roles.sql` §8a : droit par défaut global, ADR-111 ; `tests_execute_grants.sql` §4 inversé, `migrate-rights.spec.ts`) | Non | Non | — |
| OP-N69 | `cashless_app` modifiait directement des colonnes de `device` — **levé** le 04/11/2026 par la mission 7 (migration `0048_offline_device_vendor.sql` et `post-roles.sql` : liste des colonnes modifiables VIDE, écritures par fonctions ; ADR-112 ; `tests_device_rights.sql` §1) | Non | Non | — |
| OP-N70 | Suites de la mission 4 sous le faux d'identité du terminal — **levé** le 21/10/2026 par WP18 de la mission 5a (chaque route de terminal en HTTPS réel, test de couverture : `device-auth-matrix.spec.ts`) | Non | Non | — |
| OP-N71 | Idempotence : rejeu sur une autre ressource et entre personnes — **levé** le 21/10/2026 par WP18 de la mission 5a (chemin concret et appelant dans l'empreinte, ADR-116 ; `admin.spec.ts`, `request-hash.spec.ts`) ; même consigne de déploiement qu'OP-N54 | Non | Non | Exploitation (consigne de déploiement) |
| OP-N72 | Enrôlement : chaque refus d'un code inconnu prend le verrou de la chaîne d'audit de la plateforme, et la limite par adresse (/64 en IPv6) ne borne pas un attaquant qui dispose de nombreuses adresses ; aucune limite en amont (répartiteur) sur `POST /v1/device-enrollments` (ADR-117) | Non | Non (limite résiduelle acceptée) | Mission 13 (recette V1) : proposée par l'agent, confirmée par le porteur le 21/10/2026 |
| OP-N73 | Autorité des terminaux (`DEVICE_CA`) et signataire des jetons d'appareil (`TOKEN_SIGNER`) : faux seulement, aucun adaptateur réel (C-004 de la mission 5a, ADR-119) | Non | **Oui** (démarrage refusé en production) | Mission 12b, avec OP-N41 (déplacée de la mission 7 le 29/10/2026, ADR-138). **Reste à la 12b** : la 12b-1 (OP-N41) ne livre pas l'autorité des terminaux ni le signataire des jetons d'appareil, toujours des faux refusés en production. **Mise à jour du 30/11/2026 (mission 12b-2, ADR-241) : levé côté code, en attente de l'essai réel** (`device-ca` et `device-token-signer` : adaptateurs sur AWS KMS écrits ; le point n'est retiré qu'après les deux essais réels et la PR relue qui ajoute les deux services à `PRODUCTION_ENABLED_SERVICES`). Écart accepté par le porteur : OP-N213 |
| OP-N74 | Enrôlement sur un code lié à un événement clos ou à un point de vente supprimé — **levé** le 26/10/2026 par la mission 5b (migration `0035_enrollment_event_state.sql` : `create_device_enrollment_code` et `enroll_device` refusent `CLOSED` pour tout mode et, dès `CLOSING`, `CATALOG_POS`/`KEYPAD_TPE`, et un point de vente absent de l'événement du code ; `tests_enrollment_event_state.sql`, ADR-120) | Non | Non | — |
| OP-N76 | **LEVÉ le 19/11/2026 par la mission 11a** : processus `vendor-pin` et rôle `cashless_pin`, seuls à lire l'empreinte et ouvrir la session ; `cashless_app` sans `EXECUTE` ; API sans `VENDOR_PIN_SECRET`, appel signé HMAC sans repli, anti-rejeu (`vendor-pin-process.spec.ts`, `vendor-sessions.spec.ts`, `tests_11a_rights.sql` ; ADR-217). Reste nommé : PIN en transit (OP-N151) | Non | Non (levé) | Levé |
| OP-N75 | Purges des nonces et des essais d'enrôlement exécutées par `cashless_app` — **levé** le 04/11/2026 par la mission 7 (rôle `cashless_maint` et processus `maintenance`, `post-roles.sql` §8g ; ADR-114 ; `tests_device_purge_window.sql`, `tests_execute_grants.sql`) | Non | Non | — |
| OP-N77 | Secrets de l'API (`IDEMPOTENCY_HMAC_KEY`, `ENROLLMENT_CODE_HMAC_KEY`, `VENDOR_PIN_SECRET`, `VENDOR_PIN_IDEMPOTENCY_SECRET` depuis le 26/10) exigés et reçus par tous les processus, y compris ceux qui ne s'en servent pas (clés, personnalisation) ; antérieur à la mission 5b (ADR-125) | Non | Non (exposition acceptée par le porteur le 23/10/2026) | Mission 13 (recette V1), proposée par l'agent |
| OP-N78 | `vendor_pin_check` (registre des essais de PIN des vendeurs) sans fonction de purge : la table grossit sans limite (relecture WP07 de la mission 5b ; ADR-127) | Non | Non (décision du porteur du 26/10/2026) | Mission 13 (recette V1) |
| OP-N79 | **LEVÉ le 18/11/2026 par la mission 11a** : clé étrangère `sale_attribution_session_vendor_fk` sur `(vendor_session_id, vendor_id)` (migration 0090 ; `tests_vendor_session_key.sql` ; ADR-216) | Non | Non (levé) | Levé |
| OP-N80 | Ouverture de session de vendeur : le verrou d'essai de PIN (`SessionLock`) tient une connexion du pool dédié pendant toute la requête (argon2 compris) ; au-delà de `poolSize` terminaux qui ouvrent une session en même temps, `pool.connect` attend 10 s puis rend `500` au lieu de `429` (relecture WP09 cycle 3, mission 5b) | Non | Non (dimensionnement, aucun droit élargi) | Mission 13 (recette V1) : mesure en charge, puis taille du pool ou `429` ; report accepté par le porteur le 26/10/2026 (ADR-130) |
| OP-N81 | Adaptateurs PSP réels (Wave, Orange Money, PayDunya, Stripe) et coffre des secrets AWS non livrés : la mission 6 ne livre que l'interface commune, un faux par fournisseur et un faux coffre, refusés au démarrage en production (ADR-131) | Non | **Oui** (aucune recharge en ligne en production) | Mission « Adaptateurs PSP réels », dès les accès de test obtenus (action 11) ; décision du porteur du 27/10/2026. **Mission 12b-1 (27/11/2026, ADR-237) : Wave, PayDunya, Stripe et coffre AWS des secrets des PSP levés côté code, en attente de l'essai réel ; Orange Money reste à la 12b** (D1) |
| OP-N82 | Paiement réussi chez le PSP mais non crédité (plafond, 3-D Secure, plafond de carte, grand livre fermé) : remboursement au payeur fait hors de la plateforme (tableau de bord du PSP), clôturé par résolution d'anomalie à deux ; aucun canal intégré | Non | Non (rien n'est crédité ; argent suivi par l'anomalie) | Mission « Adaptateurs PSP réels » (remboursement par l'adaptateur) ; **12b-1 : inchangé, remboursement au payeur hors plateforme (D5)**. **Partie rapprochement levée le 17/11/2026 par la mission 9b** (anomalies PSP prises en compte par le contrôle « grand livre = relevé », ADR-210) |
| OP-N83 | Cause d'un blocage de portefeuille : corrigée par la migration `0042` (WP14 cycle 2, décision du porteur du 29/10/2026) ; reste : un chemin qui écrit lui-même `ACTIVE` lève aussi la cause de contestation | Non | Non | Levé pour l'ordre des événements ; ADR-134 |
| OP-N84 | LEVÉ le 29/10/2026 (WP14 cycle 2) : `take_deposit`, `refund_deposit`, `refund_cash_due` ne sont plus accordées à `cashless_app` | Non | Non | Levé ; ADR-135 |
| OP-N85 | Caution due non prise si le processus s'arrête entre le COMMIT du crédit et l'appel qui la prend (fenêtre étroite, reprise au rejeu d'une autre notification seulement) | Non | Non | Mission 13 (recette V1) ou lot de reprise ; ADR-135 |
| OP-N86 | Droits de `cashless_app` plus larges que nécessaire : `psp_poll_candidates(int)` et `psp_events_to_retry(int)` (0038) voient les recharges et notifications de tous les partenaires ; le `psp-poller` tourne sous `cashless_app` sans rôle dédié ; INSERT direct sur `anomaly` gardé (5 sites de la mission 6) | Non | Non (limite connue, bornée par tests) | Mission 13 (recette V1) : rôle dédié au `psp-poller`, retrait des deux fonctions et de l'INSERT sur `anomaly` au profit d'une fonction de la base ; décision du porteur du 29/10/2026 (ADR-136) |
| OP-N87 | `posting_cash_desk_guard` (0036) lit `cash_desk` sous RLS forcée : la garde « aucune espèce sans session » ne vaut que si le propriétaire de la fonction contourne la RLS ; sinon elle laisse passer sans bruit | Non | Non (dépend du déploiement, borné par un test) | Mission 13 (déploiement) : rôle propriétaire contrôlé, ou garde qui refuse si la recherche est impossible ; décision du porteur du 29/10/2026 (ADR-136) |
| OP-N88 | Soldes lus sans verrou avant l'écriture : `CHARGEBACK` verrouille le solde payé en détournant `wallet_topup_headroom` (correctif de la PR #8) ; `PURCHASE` (mission 5b) lit encore les soldes promo et payé sans verrou | Non | Non (aucun argent créé : la base refuse le découvert ; refus à tort sous concurrence) | Mission 13 : fonction SQL dédiée qui verrouille les comptes de l'écriture dans l'ordre des identifiants avant la lecture, utilisée par `CHARGEBACK` et `PURCHASE` ; décision du porteur du 29/10/2026 |
| OP-N89 | Signature des snapshots hors ligne et clés de contenu par un faux KMS (`SignPort`, `DataKeyPort` simulés) : aucun snapshot servi en production avant la mission 12b (plan de la mission 7, ADR-138) | Non | **Oui** (démarrage refusé en production) | Mission 12b. **Mission 12b-1 (27/11/2026, ADR-237) : levé côté code (`SignPort`, `DataKeyPort`, `DecryptPort` sur `AwsKms`), en attente de l'essai réel** |
| OP-N90 | Rejet réessayable d'un lot (4e `CL007`) : un numéro sans résultat final admis à la clôture du lot sur une trace `offline_batch_retry` écrite par la base (écart à l'invariant I2, décision du porteur du 30/10/2026, ADR-139) | Non | Non (alerte à 24 h) | — (écart permanent, revu en mission 13) |
| OP-N91 | Droits ajoutés au contrat de la mission 7 : `cashless_snapsign` exécute `discard_offline_snapshot_draft` et `mark_offline_retry_alerted` ; `cashless_snapcontent` jette ses brouillons ; `cashless_app` lit les identifiants des imports de journal en cours de tous les partenaires (`device_journal_imports_processing`) (décisions du porteur du 30/10/2026, ADR-140) | Non | Non | — (écart permanent, revu en mission 13) |
| OP-N92 | Clés de signature des snapshots : `cashless_keyadmin` lit cinq colonnes de `snapshot_signing_key`, `cashless_snapsign` exécute `snapshot_public_keys`, rotation sans approbation à deux et acteur non vérifié (décisions du porteur des 30/10 et 02/11/2026, ADR-142 et ADR-143) | Non | Non (limite acceptée) | Mission 13 (recette V1), avec OP-N56 |
| OP-N93 | Snapshots hors ligne : limites des processus de contenu et de signature (clés publiques par partenaire, entrée sans mot de passe, clé d'emballage sans référence, verrou et délai d'orphelin, référence de clé erronée ; ADR-144) | Non | Non | Mission 13 (recette V1) ; clés par partenaire : mission 12b (confirmé par le porteur le 04/11/2026) |
| OP-N94 | Lots et import de journal : choix consignés (vente hors catalogue sans lignes, `config_id` inconnu, annulation du back-office sans réduction de l'anomalie, migration `0050`, acteurs non contrôlés par la base ; ADR-145 et ADR-146) | Non | Non | Mission 13 (recette V1) |
| OP-N95 | Limites de corps et de démarrage : `500` au lieu de `413` au-delà de 100 ko, corps d'import jusqu'à 21 037 056 octets, `DATABASE_URL_MAINT` vers le propriétaire ou un superutilisateur : refusé au démarrage en production, point (3) levé le 04/11/2026 (ADR-147) | Non | Non | Mission 13 (recette V1) pour (1), (2), (4) |
| OP-N96 | Remontée des terminaux d'un événement : migration `0051` hors plan, enveloppe `event_device_sync_status_api` (DEFINER, lecture seule) ouverte à `cashless_app` ; les fonctions sous-jacentes restent fermées (ADR-148) | Non | Non | Mission 13 (recette V1) |
| OP-N116 | **LEVÉ le 19/11/2026 par la mission 11a** : `register_edge_gateway` rend `(gateway_id, ledger_id)` (0094, `CL058`), `edge-admin register` refuse `--ledger` (`tests_edge_gateway.sql`, `register.spec.ts` ; ADR-221) | Non | Non (levé) | Levé |
| OP-N98 | NFR-005 : un changement ordinaire (non bloquant) est visible en 60 s plus la boucle, soit 60,9 à 62,2 s mesurés (`DELTA_AFTER_MS` = 60 s gardé ; les changements bloquants tiennent 5 s ; ADR-151) | Non | Non | Mission 13 (recette V1) |
| OP-N99 | FR-024 : le refus hors ligne `LEDGER_LOCKED` / `SYNC_DEADLINE_PASSED` est prouvé en unitaire (`period.spec.ts`) mais son câblage depuis le lecteur de conformité n'est pas prouvé en intégration (seul `PERIOD_CLOSED` l'est) ; la base refuse déjà un grand livre verrouillé (`CL003`) | Non | Non | Mission 13 (recette V1) |

**OP-N100 à OP-N113 : reclassés V2 (ADR-308, mission A).** La passerelle locale est reportée en V2 (ADR-304) : ces
points ne sont pas levés, leur levée passe à la V2 de la passerelle (« Qui décide » devient « V2 de la passerelle
(ADR-304) »).

| Point | Sujet | Bloque le code | Bloque la production | Qui décide |
|---|---|---|---|---|
| OP-N100 | Clés de la passerelle (stockage matériel, autorité des passerelles) simulées par des faux jusqu'à la mission 12b ; la passerelle n'est pas utilisable en production avant (mission 8, ADR-155) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N101 | Jetons d'appareil de la passerelle signés par une clé propre, valables sur elle seule (mission 8, décision 2, ADR-156) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N102 | Renouvellement du jeton d'appareil sans rotation du jeton de rafraîchissement sur la passerelle (mission 8, décision 11, ADR-157) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N103 | Jeton de personne expiré toléré au guichet de la passerelle, 12 h après la bascule, avec `exp >= activated_at` ajouté (mission 8, décision 3, ADR-158) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N104 | Ventes `EDGE_ONLINE` sans signature du terminal : perte maximale `min(soldes ; T × H × plafond horaire ; passages réels × plafond par vente)`, valeurs des plafonds à soumettre (mission 8, décision 13, ADR-159) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N105 | Inscription d'une passerelle par une seule personne, alerte et délai avant les mots de passe (mission 8, décision 16, ADR-160) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N106 | Purge des secrets du site : mini-PC volé avant la purge (mission 8, décision 17, ADR-161) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N107 | Passerelle perdue : pas de rejeu automatique des activations et cautions, anomalie `EDGE_REPLAY_FAILED`, résolution à deux (mission 8, décision 4, ADR-162) | Non | Non | V2 de la passerelle (ADR-304) |
| OP-N108 | Recharge espèces au rejeu : dépassement temporaire d'un plafond réglementaire, à signaler au juriste (mission 8, décision 14, ADR-163) | Non | **Oui** (avis du juriste) | V2 de la passerelle (ADR-304) |
| OP-N109 | « Même moteur » (SPECIFICATION §9) devient « mêmes modules » : base locale à schéma réduit (mission 8, décision 1, ADR-164) | Non | Non | V2 de la passerelle (ADR-304) |
| OP-N110 | `STALE` persisté seulement si l'époque est confirmée ou plausible (au plus +2) ; levée locale à deux (mission 8, décision 15, ADR-165) | Non | Non | V2 de la passerelle (ADR-304) |
| OP-N111 | Base locale de la passerelle : le rôle unique `edge_app` peut couper les déclencheurs ou supprimer les tables d'autorité, de file et d'audit (mission 8, décision 19, ADR-166) | Non | **Oui** | V2 de la passerelle (ADR-304) |
| OP-N112 | Ordres à deux personnes : une même personne détenant les deux clés de site n'est pas détectable (mission 8, décision 27, ADR-167) | Non | Non | V2 de la passerelle (ADR-304) |
| OP-N113 | Clé TLS client de la passerelle vers le central en fichier, jusqu'à la mission 12b (mission 8, décision 32, ADR-168) | Non | **Oui** | V2 de la passerelle (ADR-304) |

| Point | Sujet | Bloque le code | Bloque la production | Qui décide |
|---|---|---|---|---|
| OP-N114 | Retour de l'autorité au central : une seconde demande `CENTRAL` à autre clé abandonne le rendu en cours (mission 8, décision 34, ADR-170) | Non | Non | Porteur |
| OP-N115 | Colis de mots de passe : une page de 200 bracelets illisibles arrête le service de la passerelle (mission 8, WP15, ADR-184) | Non | Non | Mission 12b |
| OP-N137 | **LEVÉ le 19/11/2026 par la mission 11a** : crochet `guardDecision` (mauvais rôle `403`, refus par classe), audit `PAYOUT_CONFIRM_REPLAYED`, auto-approbation exactement `409 APPROVAL_INVALID` (`payout-guard-decision.spec.ts`, `payout-confirm.spec.ts`, `payout-batch.spec.ts` ; ADR-220) | Non | Non (levé) | Levé |
| OP-N117 | LEVÉ le 11/11/2026 (WP25 partie A, borne haute `completed_at` + 120 s) : reprise forcée, anomalies en trop après la fin de la reprise (mission 8, WP14) | Non | Non | Levé |
| OP-N118 | Purge des secrets de la passerelle : WAL et blocs libres non effacés, tables d'ajout seul non vidées, purge hors de la transaction de la file (mission 8, WP24, décision 49, ADR-186) | Non | **Oui** | Mission 12b |
| OP-N140 | **LEVÉ le 19/11/2026 par la mission 11a** : masque d'IBAN dans `redact.ts`, IBAN chiffré (AES-256-GCM) aux trois emplacements, `CHECK` en base (0093 ; `redact.spec.ts`, `iban-vault.spec.ts`, `tests_iban_sealed.sql`, `limits-9b.spec.ts` ; ADR-218). Écart accepté : clé dans le processus public (OP-N150) | Non | Non (levé) | Levé |
| OP-N122 | Ventes relayées par la passerelle : le central croit `pack_verified` sans pouvoir le vérifier, seule la passerelle détient la clé des colis (mission 8, revue post-fusion C1, décision du 12/11/2026, ADR-188) | Non | **Oui** | Mission 12b |
| OP-N123 | **LEVÉ le 17/11/2026 par la mission 9b** : création par le back-office d'une demande `BANK_TRANSFER` avec IBAN (`createRefundRequest`, `create-backoffice.spec.ts`, ADR-210) (avant : Demande de remboursement créée par le back-office) | Non | Non | Levé
| OP-N124 | **LEVÉ le 17/11/2026 par la mission 9b** : code consommé seulement si la décision est écrite (`journey-limits.spec.ts` OP-N124 inversé, `verify-then-consume.spec.ts`, ADR-210) (avant : Remboursement : le code du titulaire est consommé avant l'écriture de sa décision) | Non | Non | Levé
| OP-N125 | Remboursement : quota de codes par numéro commun à tous les usages ; alerte de `BLOCK` réduite à une ligne d'audit (mission 9a, décision 12b du 16/11/2026, ADR-193) | Non | Non | Sans objet (mission B : demande de remboursement et décision du titulaire supprimées ; le quota des codes de connexion `/customer-auth` est inchangé, ADR-309) |
| OP-N126 | **LEVÉ le 17/11/2026 par la mission 9b** : recrédit d'un `FAILED` borné par le rapprochement bancaire, verrou de `refund_request` en base (`failed-recredit-bound.spec.ts`, `concurrency.spec.ts` décision 14, `tests_statements.sql`, ADR-203, ADR-210) (avant : Remboursement : une seule personne habilitée recrédite un `FAILED` ; il faut un troisième administrateur sur l'événement) | Non | Non | Levé
| OP-N127 | Contradiction C-001 : FR-012 / scénario 5 « sans titulaire vérifié → REQUESTED » — **clos** le 16/11/2026 (décision 15 du porteur, ADR-194 : spec amendée, comportement strict gardé : `422 REFUND_NOT_ALLOWED`) | Non | Non | — |
| OP-N128 | **LEVÉ le 17/11/2026 par la mission 9b** : `approved_by` porté par l'écriture, cumul sous verrou du portefeuille (`journey.spec.ts` OP-N128 (a), `release-cumul-lock.spec.ts`, ADR-210) (avant : Guichet enchaîné : `approved_by` nul sur la caution seule au-dessus du seuil ; cumul lu sous le verrou du bracelet) | Non | Non | Levé
| OP-N129 | Décision du titulaire : lien du contrat (`otp_request_id`, `refund_request_id`) — **levé** le 16/11/2026 par la mission 9a (décision 14 : l'envoyeur de codes les reçoit ; `holder-link.spec.ts`, `journey.spec.ts`) | Non | Non | — |
| OP-N130 | **LEVÉ le 17/11/2026 par la mission 9b** : déclencheur `refund_request_transition_guard`, montant et frais figés après `PROCESSING` (`tests_refund_transitions.sql`, 169 assertions ; ADR-210) (avant : Remboursement : l'ordre des états d'une demande n'est gardé que par l'API ; la base laisse `cashless_app` modifier les colonnes de transition) | Non | Non | Levé
| OP-N131 | Copie externe des scellements simulée jusqu'à la 12b : un scellement et sa copie sont dans la même base (mission 9b, WP12, décision du porteur du 17/11/2026, ADR-197) | Non | Oui (le faux refuse le démarrage en production) | Mission 12b. **Mission 12b-1 (27/11/2026, ADR-237) : levé côté code (`S3SealCopy`, COMPLIANCE, 10 ans), en attente de l'essai réel** |
| OP-N132 | Alertes d'exploitation sans envoi à une personne : audit, `pg_notify` et journal seulement (mission 9b, WP12, C-010, ADR-198) | Non | Oui | Mission 12b |
| OP-N133 | Propriétaire des fonctions `ops_*` : superutilisateur ou `BYPASSRLS` exigé ; `pg_read_all_stats` à lui accorder (mission 9b, WP05 et WP06, ADR-199) | Non | Oui (réglage de déploiement) | Mission 12b |
| OP-N134 | Relevé importé : `closing_balance` déclaré jamais recoupé avec la somme des lignes (mission 9b, WP02, ADR-200) | Non | Non | À proposer au porteur |
| OP-N135 | Une transaction peut être rapprochée par plusieurs lignes de relevé (règlement PSP en plusieurs virements, non modélisé) (mission 9b, WP02) | Non | Non | À proposer au porteur |
| OP-N136 | `explained_by_anomalies` calculé en base mais absent d'`AccountReconciliation` ; deux lignes de relevé rapprochées à la même anomalie (mission 9b, WP09) | Non | Non | À proposer au porteur |
| OP-N137 | Versements : approbateur du mauvais rôle fait passer la demande en `FAILED` ; rejet sans rôle par classe ; `confirm` rejoué sans audit ; test d'auto-approbation `[403, 409]` (mission 9b, WP08, ADR-204) | Non | Non | Mission 11a |
| OP-N138 | Réclamation tardive en `CASH` inatteignable sur un grand livre `LOCKED` (mission 9b, WP10, ADR-206) | Non | Non | Sans objet (mission B : réclamation tardive supprimée, un grand livre `LOCKED` refuse toute écriture, ADR-309) |
| OP-N139 | Remboursement tardif en mobile money vers un autre numéro que celui du festivalier : accepté, sans code de vérification (mission 9b, WP10, décision 13 du 17/11/2026, ADR-207) | Non | Non | Sans objet (mission B : remboursement tardif supprimé, plus aucun paiement vers un numéro de festivalier, ADR-309) |
| OP-N140 | `errors/redact.ts` ne masque pas l'IBAN ; IBAN de `refund_request.iban` stocké en clair au repos (mission 9b, WP11, ADR-203) | Non | Oui (avant tout journal de corps de requête) | Sans objet pour `refund_request` (mission B : table supprimée, ADR-309) ; masque d'IBAN levé par OP-N156 ; volet `payout` : OP-N155 |
| OP-N141 | **LEVÉ le 18/11/2026 par la mission 11a** : l'écart de régularisation `OPERATOR_FEE` ne dépasse pas les frais bruts (`closing-variants.spec.ts` ; ADR-220) | Non | Non (levé) | Levé |
| OP-N142 | Relevés et export comptable : pagination par numéro d'écriture sur plusieurs grands livres ; relevé et CSV festivalier non tracés ; risque de double compte de l'export (mission 9b, WP13, ADR-209) | Non | Non | À proposer au porteur |
| OP-N143 | `closing_balance` non servi dans le relevé JSON (index couvrant `posting(account_id) INCLUDE (amount)` à proposer) (mission 9b, WP13, décision 16 du 17/11/2026, ADR-209) | Non | Non | Mission ultérieure, à proposer au porteur |
| OP-N144 | Recrédit d'un `FAILED` refusé `409` si une ligne de relevé est rapprochée : aucune voie de contournement (mission 9b, WP11, ADR-203) | Non | Non | Sans objet (mission B : demande de remboursement et recrédit d'un `FAILED` supprimés avec la table `refund_request`, ADR-309) |
| OP-N145 | **LEVÉ le 19/11/2026 par la mission 11a** : déclencheur `refund_request_insert_guard` (`CL057`), `INSERT` par colonne, `refund_deposit_for_session(uuid, uuid)` retirée (0092 ; `tests_refund_insert_guard.sql`, `limits-9b.spec.ts` ; ADR-219). `refund_deposit(uuid, uuid)` gardée (OP-N153) | Non | Non (levé) | Levé |
| OP-N147 | **LEVÉ le 17/11/2026 par la mission 9b (WP14)** : `approvalRequestDto` masque aussi `result` (`maskPaymentData`) ; plus aucun numéro en clair dans `GET /approval-requests` ni dans l'audit `APPROVAL_EXECUTED` (`invariants-cloture/payment-data-exposure.spec.ts`, ADR-211) | Non | Non | Levé |
| OP-N146 | Renforcements de la mission 9b, faits puis consignés (liste dans la fiche, ADR-200 à ADR-203, ADR-205, ADR-206, ADR-209) | Non | Non | — (clos) |
| OP-N148 | Ligne de relevé importée après le recrédit d'un `FAILED` : reste « non rapprochée », seule l'alerte générique `statement-unmatched` ; recrédit possible tant que la ligne n'est pas importée (mission 9b, reste d'OP-N126, ADR-212) | Non | Non | Sans objet (mission B : reste d'OP-N126, la demande de remboursement et son recrédit n'existent plus, ADR-309) |
| OP-N149 | Aucun balayage d'isolation entre organisateurs d'un même partenaire pour les 20 opérations de la 9b : `isolation-9b.spec.ts` ne prouve que l'isolation entre partenaires (trou dans la preuve, pas un défaut constaté ; mission 9b, relecture) | Non | Non | Mission 13 |
| OP-N150 | Clé de l'IBAN (`IBAN_KEYRING`) dans le processus public : une API compromise lit la clé (écart accepté par le porteur le 18/11/2026 ; mission 11a, ADR-218) | Non | Non (limite acceptée) | Mission 12b (vrai KMS, OP-N41) |
| OP-N151 | PIN en transit : l'API voit le PIN avant de l'envoyer au processus `vendor-pin` (limite acceptée, désormais nommée ; mission 11a, ADR-217) | Non | Non (limite acceptée) | Mission 12 et 12b (preuve du PIN, avec OP-N56) |
| OP-N152 | Compteur App Attest : `cashless_app` peut le faire avancer (déni de service, sans gain d'accès) ; seul `EXECUTE` nouveau accepté (décision du 18/11/2026 ; mission 11a, ADR-222) | Non | Non (limite acceptée) | Mission 12 (aucune levée demandée) |
| OP-N153 | `refund_deposit(uuid, uuid)` gardée, exécutable par personne : écart à FR-012 (décision du 18/11/2026 ; mission 11a, ADR-219) | Non | Non | Mission 13 (confirmée par le porteur le 19/11/2026 : retrait avec le remaniement du générateur et du schéma) |
| OP-N154 | Secret du PIN réutilisé dans un autre processus : non détecté (inhérent à la séparation d'OP-N76 ; mission 11a, ADR-224) | Non | Non | Mission 12b (coffre des secrets) |
| OP-N155 | `CHECK` d'IBAN `NOT VALID` (une ancienne ligne en clair ne change plus d'état) ; superutilisateurs hors de la garde d'insertion (mission 11a, ADR-224) | Non | Oui | Mission 12b (décision du porteur du 19/11/2026) : condition bloquante de passage en production ; purge ou chiffrement des lignes anciennes de `refund_request` et `payout`, puis `VALIDATE CONSTRAINT` des deux `CHECK`, avant la première donnée réelle ; statut des superutilisateurs réexaminé alors  **Mission B (02/12/2026) : volet `refund_request` levé (table supprimée par `0105`) ; reste le volet `payout` (`payout_iban_sealed` toujours `NOT VALID`) : condition bloquante inchangée pour `payout`** |
| OP-N156 | **LEVÉ le 19/11/2026 par renforcement** (mission 11a, décision du porteur, commit `3c112821`) : IBAN à tirets, espaces insécables, collés et `msisdn` masqués par `redact.ts` (`redact.spec.ts`) ; limites résiduelles dans la fiche (ADR-218, ADR-224) | Non | Non (levé) | Levé |
| OP-N157 | `cashless_pin` : `INSERT` sur `audit_log` non restreint aux actions `VENDOR_*` ; rôle sans mot de passe en production (mission 11a, ADR-224) | Non | Non | Mission 12b |
| OP-N158 | Session de vendeur ouverte hors de la transaction de l'API : renvoi après une API tombée compté ; `x-pin-ts` en millisecondes ; cache anti-rejeu borné à 20 000 (mission 11a, ADR-217) | Non | Non | Mission 13 |
| OP-N159 | Tests faibles et mineurs de `vendor-pin` : `23505` vers `409` non testé, route non marquée `401` ou `404`, module argon2 chargé dans l'API (mission 11a, relectures de WP06 et WP07) | Non | Non | Mission 13 |
| OP-N160 | Versements : export illisible `500` sans valeur, `canSee` montre un lot mixte en lecture, contradiction de signature de `guardDecision` tranchée par `interfaces.md` (mission 11a, ADR-220) | Non | Non | Mission 11 (écrans, pour `canSee` ; report dans `PROMPTS-A-ENVOYER.md` et `PRD.md`) |
| OP-N161 | Lots de bracelets : verrou consultatif pris avant la RLS, un partenaire peut retarder le `PATCH` d'un lot d'un autre sans accès aux données (mission 11a, ADR-216) | Non | Non | Mission 13 |
| OP-N162 | `edge-admin register` refuse `--ledger` : un script de site qui la passe casse volontairement ; 5 lignes de `commands-other.spec.ts` au lieu de 3 (mission 11a, ADR-221) | Non | Non | Sans objet (voulu) |
| OP-N163 | Identification au guichet : la règle de l'agent titulaire ne détecte ni un agent sans téléphone ni un agent au téléphone différent du numéro du compte (mission 10a, décision du porteur du 20/11/2026, ADR-227). **Levé à moitié par AL** : un agent sans téléphone ne peut plus identifier (`403`), et les comptes de démonstration ont un numéro fictif ; reste l'agent au numéro différent | Non | Non | Porteur du projet (lien agent ↔ compte festivalier, écarté au specify) |
| OP-N164 | Contradiction SPECIFICATION §6.3 point 5 (« un administrateur PEUT révoquer ») contre `openapi.yaml` (révocation par deux personnes) : le contrat prime (§0.3), **LEVÉ le 23/11/2026** : `SPECIFICATION.md` §6.3 point 5 amendé sur décision du porteur pour s'aligner sur le contrat (mission 10a, ADR-227) | Non | Non | Levé (décision du porteur du 23/11/2026) |
| OP-N165 | Identification et révocation : auteur de la révocation fixé par l'API et non contrôlé par la base, client sans portefeuille d'événement refusé en `403`, plafond non rejoué sur un second portefeuille après révocation (mission 10a, ADR-226) | Non | Non | Mission 11 (écrans) pour le message ; OP-N56 (preuve signée de la personne qui décide) pour l'auteur |
| OP-N166 | Chaîne d'envoi des codes : code gardé en mémoire du processus seulement (bascule perdue au redémarrage), chaîne arrêtée sans repli ni essai noté quand le plafond de 35 s tombe avant l'étape suivante, une instabilité d'intégration vue une fois sur 50 (mission 10a, ADR-229) | Non | Non | Mission 12b (fournisseurs réels, mesure des délais) |
| OP-N167 | Commande `reissue-claim-codes` : fichier de codes en clair (orphelin si le processus est tué entre le fichier et la base, conservé si l'issue du COMMIT est incertaine), disque plein et COMMIT d'issue incertaine sans test, spec d'intégration absent de la passe parallèle (mission 10a, ADR-228) | Non | Non | Mission 13 (recette : procédure jouée sur un lot réel) |
| OP-N168 | `pending_offline_notice` : approximation assumée (tous statuts de lot comptent, dernier lot du terminal sur le grand livre du portefeuille, grands livres ORGANIZER et OPERATOR_BILLING toujours faux) (mission 10a, ADR-230) | Non | Non | Mission 13 (recette) |
| OP-N169 | Mineurs de la 10a : course `CL065` non testée, personnalisation sans test du cas d'ancien code, `seed-demo` sans version de code, version du secret globale à la base (suite en série), compteurs d'adresse remis à zéro à la rotation, lignes de plus de 100 caractères (mission 10a, ADR-231) | Non | Non | Mission 13 |
| OP-N170 | **LEVÉ le 25/11/2026 par la mission 11b (constaté par l'audit).** Back-office : routes de lecture absentes du contrat (profil « qui suis-je » du personnel avec rôles et portées, liste des ventes et paiements, liste et résolution des anomalies, recherche de bracelet, portefeuille ou festivalier, modèles de téléphone et niveau NFC, extension `x-roles`) ; manques 1, 2, 3, 5, 6 et 8 de `docs/DOSSIER-DESIGN-BACKOFFICE.md` | Non | **Oui** (back-office inutilisable pour piloter un événement) | Mission 11b (décision du porteur du 23/11/2026) — **levé** le 25/11/2026 par la mission 11b (11 opérations, `x-roles`, ADR-235) |
| OP-N171 | Back-office : créer une personne exige son `issuer` et son `subject` OIDC, aucun parcours d'invitation (manque 7 de `docs/DOSSIER-DESIGN-BACKOFFICE.md`) | Non | Non | Mission 12b (lié au choix du serveur d'identité) |
| OP-N172 | Secret des codes de rattachement : rien ne vérifie qu'un changement de `CLAIM_CODE_HMAC_KEY` s'accompagne d'une hausse de `CLAIM_CODE_HMAC_KEY_VERSION` (seule une baisse de version est refusée au démarrage) ; un secret changé sans hausse rend inutilisables les codes émis, sans message clair (revue post-fusion de la 10a, M-5 ; consigné sur décision du porteur du 23/11/2026, ADR-232 ; numéros OP-N170 et OP-N171 réservés au dossier du back-office) | Non | Non | Mission 12b (secret porté par le KMS réel) |
| OP-N173 | Rendu partiel en espèces : un `REVERSAL` d'un rendu partiel n'est pas déduit du cumul du jour (choix prudent : le seuil de la seconde personne est atteint plus vite) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : rendu partiel en espèces retiré, plus de cumul du jour, ADR-309) |
| OP-N174 | Rendu partiel en espèces : les espèces dues (`L-ESP-A-RENDRE`) ne sont pas rendues par ce chemin (L2) ; `refundCashDue` reste la seule voie (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : les espèces dues n'existent plus (compte `L-ESP-A-RENDRE` et `refundCashDue` supprimés), ADR-309) |
| OP-N175 | Rendu partiel en espèces : le refus `operator.cash_partial_refund_allowed` n'a pas de message localisé propre (message de repli qui cite la règle) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : réglage `cash_partial_refund_allowed` retiré avec le rendu partiel, ADR-309) |
| OP-N176 | Rendu partiel en espèces : `422 WALLET_BLOCKED` n'est pas listé dans la description de `refundPartialCash` (code existant du catalogue, contrat gelé) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : opération `refundPartialCash` retirée du contrat, ADR-309) |
| OP-N177 | Rendu partiel en espèces : une `refund_policy` sans `channels` est refusée (renforcement par rapport au guichet de retour) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : réglage `refund_policy` retiré, plus de canaux de remboursement, ADR-309) |
| OP-N178 | Rendu partiel en espèces : pas de contrôle explicite du mode `TOPUP_DESK`, comme le guichet de retour (la session de caisse ouverte exigée n'existe que pour ce mode) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : rendu partiel retiré, le guichet de retour ne rend plus que la caution, ADR-309) |
| OP-N179 | Rendu partiel en espèces : les phases d'événement sont tenues par la matrice du moteur (`status-matrix.ts`), non par le code de l'opération : `WALLET_REFUND` `ONLINE` permis de `LIVE` à `CLOSED` non verrouillé, refusé en `DRAFT` (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : plus d'écriture `WALLET_REFUND`, refusée par `CL001` en toute phase, ADR-309) |
| OP-N180 | Rendu partiel en espèces : deux tests absents, « paiement suivant accepté » (US1) et `VENDOR` explicite (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : tests du rendu partiel supprimés avec le domaine, ADR-309) |
| OP-N181 | Rendu partiel en espèces : la mutation du verrou du solde payé n'est détectée qu'environ 4 fois sur 5 (test de concurrence probabiliste) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : verrou du solde payé du rendu partiel supprimé avec le domaine, ADR-309) |
| OP-N182 | Rendu partiel en espèces : le choix de l'index partiel `journal_transaction_partial_refund_idx` n'est pas mesuré à volume réel (sur 73 lignes le planificateur prend un autre index) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : index `journal_transaction_partial_refund_idx` supprimé par `0105`, ADR-309) |
| OP-N183 | Rendu partiel en espèces : le filtre `p.amount > 0` du cumul est défensif et n'est couvert par aucun test (sa mutation ne fait échouer aucun test) (mission 9c, ADR-234) | Non | Non | Sans objet (mission B : cumul du rendu partiel supprimé avec le domaine, ADR-309) |
| OP-N184 | Rendu partiel en espèces : des lignes de plus de 100 caractères (reformatage à la fusion) (mission 9c, ADR-234) — **levé le 30/11/2026** : `npm run format:check` passe sur `main` ; restent des commentaires et chaînes que Prettier ne coupe pas, laissés selon la recommandation du 16/10/2026 | Non | Non | Fusion de la mission (Prettier, décision du 14/10/2026) |
| OP-N185 | Résolutions d'anomalie qui écrivent de l'argent : seuls 10 types sont classables sans écriture ; les 13 autres (dont `PSP_TOPUP_NOT_CREDITED`, `CASH_TOPUP_OVER_LIMIT`, `OFFLINE_SHORTFALL`) ne se traitent pas depuis le back-office et leur classement est refusé (mission 11b, ADR-236). **Levé en partie par AL** (ADR-433) : écart hors ligne, vente tardive, opération non conforme ; restent neuf types | Non | **Oui** (confirmé par le porteur le 25/11/2026) | Mission 11c (résolutions d'anomalie, report type par type ; mission validée le 25/11/2026) |
| OP-N186 | Le modèle de téléphone est déclaré par le terminal et n'est pas vérifié : un terminal compromis peut se déclarer d'un modèle « recommandé » ; le niveau est informatif et ne refuse jamais rien (C-003) (mission 11b, ADR-236) | Non | Non | Mission 12 (si l'attestation du terminal porte le modèle) |
| OP-N187 | Matrice `x-roles` par échantillon (1 281 appels, 7 rôles du personnel) : un rôle oublié mais refusé à juste titre n'est pas détecté ; `initiatePspTopup`, `getPspTopup`, `cancelPspTopup` non jouées ; 99 opérations sans rôle déclaré abouti en 2xx ; `SUPERVISOR` d'`approveApprovalRequest` et `rejectApprovalRequest` déclaré par union d'actions ; `DEVICE`, `VENDOR`, `CUSTOMER`, `GATEWAY` non rejoués (mission 11b, ADR-236) | Non | Non | Mission 13 (recette) |
| OP-N188 | Huit opérations sans route dans `apps/api/src` restent sans `x-roles` (`createPaymentIntent`, `getPaymentIntent`, `capturePaymentIntent`, `cancelPaymentIntent`, `listDevicePaymentIntents`, `listWebhookEndpoints`, `createWebhookEndpoint`, `deleteWebhookEndpoint`) : liste `DOUBTS_ACCEPTED` (mission 11b, ADR-236) | Non | Non | Mission qui écrit ces routes (elle déclare leurs rôles et vide la liste) |
| OP-N189 | Recherche par numéro : la limite de débit est par personne, pas par numéro (plusieurs comptes complices contournent) ; l'audit ne garde pas le numéro, donc « qui a cherché ce numéro » ne se retrouve pas (mission 11b, ADR-236) | Non | Non | Décision du porteur (mission 12b si une empreinte devient acceptable) |
| OP-N190 | Niveau NFC calculé à la lecture, sans historique (un changement de la liste change le niveau de tous les terminaux, sans trace) ; `nfcLevelFor` est asynchrone et prend un client SQL, contre la signature de `interfaces.md` §4 (mission 11b, ADR-236) | Non | Non | Mission 11 (écran) |
| OP-N191 | Une personne de la plateforme reçoit le nom affiché fixe « Administration de la plateforme » (sa ligne `app_user` est invisible sous la RLS) (mission 11b, ADR-236 ; écart fonctionnel) | Non | Non | Mission 11 ou 12b |
| OP-N192 | Ventes sans `sale_attribution` (canal inconnu, ventes de back-office) : absentes de la liste et `GET /sales/{id}` en `404` ; elles restent invisibles du back-office (mission 11b, décision du porteur du 25/11/2026, ADR-236) | Non | Non | Mission 13 (recette) |
| OP-N193 | Liste des ventes : `SET LOCAL enable_sort = off` et chemin rapide « annulées » en deux temps dépendent du planificateur et des statistiques ; `REVERSED` combiné à `merchant_id`, `pos_id`, `vendor_id` ou `MERCHANT_ADMIN` reste sur la requête générale (non mesuré) ; le test de plan garde son propre SQL (mission 11b, ADR-236) | Non | Non | Mission 13 (volume de recette) |
| OP-N194 | **Levé le 25/11/2026** (correctif d'intégration avant la fusion, décision du porteur) : test à deux événements de `reversedQuery`, assertion « aucun identifiant de A » du `404` de la liste sans filtre, cas `PLATFORM_ADMIN` rattaché à un partenaire pour la recherche par numéro, garde de consignation étendu à OP-N185–OP-N198 (mission 11b, ADR-236) | Non | Non | — (levé) |
| OP-N195 | NFR-001 non mesuré pour `listAnomalies`, `getWalletOverview` et `searchCustomerByPhone` ; les chiffres de `searchMedia` et des ventes viennent de notes de lane, hors passe `SKIP_LATENCY` ; p95 `REVERSED` variable selon la charge de la machine (mission 11b, ADR-236) | Non | Non | Mission 13 |
| OP-N196 | `classify_anomaly` ne vérifie pas que `p_actor` appartient au partenaire : l'API passe toujours l'identité de la session, mais une application compromise pourrait écrire un autre auteur (mission 11b, ADR-236) | Non | Non | Mission 11c |
| OP-N197 | Écarts de forme et de documentation de la 11b (liste au §15) (mission 11b, ADR-236) | Non | Non | Mission 11 |
| OP-N198 | Lignes de plus de 100 caractères dans plusieurs fichiers de la 11b (WP07, WP08 ; reformatage à la fusion) (mission 11b, ADR-236) — **levé le 30/11/2026** : `npm run format:check` passe sur `main` ; restent des commentaires et chaînes que Prettier ne coupe pas, laissés selon la recommandation du 16/10/2026 | Non | Non | Fusion de la mission (Prettier, décision du 14/10/2026) |
| OP-N199 | PayDunya : la preuve d'origine d'une notification est une valeur fixe (`data[hash]` = SHA-512 de la clé maître), sans signature du contenu ni horodatage : qui connaît la valeur forge un signal ; effet borné à une relecture authentifiée (`checkout-invoice/confirm/{token}`), au plus une par recharge et par minute et par processus ; aucun crédit sur le signal (mission 12b-1, D2, ADR-238 ; **écart de sécurité décidé par le porteur le 26/11/2026**) | Non | Non (écart accepté ; PayDunya reste refusé en production jusqu'à l'essai : OP-N209) | Aucune mission tant que PayDunya ne signe pas son contenu ; réexamen à l'essai réel (porteur) |
| OP-N200 | PayDunya : une recharge par carte est reçue mais non créditée (la confirmation ne porte ni preuve 3-D Secure ni empreinte : `threeDs: 'NOT_PERFORMED'`, règle d'ADR-77 gardée) ; anomalie, remboursement au payeur hors plateforme (OP-N82) (mission 12b-1, D7, ADR-238) | Non | Non (conséquence fonctionnelle acceptée) | Porteur, après l'essai de PayDunya en bac à sable |
| OP-N201 | PayDunya : ni relevé, ni annulation, ni remboursement documentés ; `readStatement` rend une liste vide, `cancel` rend `cancelled: false` ; rapprochement des paiements PayDunya manuel (mission 12b-1, ADR-238) | Non | Non | Porteur ; levé si PayDunya publie un relevé (mission à ouvrir) |
| OP-N202 | Attestation Android : les certificats d'usine expirés sont acceptés sous la seule racine Google `f92009e853b6b045` (assouplissement décidé par le porteur le 26/11/2026) ; l'exclusion des chaînes RKP (extension `1.3.6.1.4.1.11129.2.1.30`) n'a **aucun test** (mutation survivante) (mission 12b-1, WP12, ADR-239) | Non | Non (**Décision du porteur : 27/11/2026** : ne bloque pas la production ; l'assouplissement est décidé le 26/11/2026) | Mission 12 (test RKP, OID à confirmer à l'essai) |
| OP-N203 | Attestation Apple (App Attest) : `apple_validation_category_01` et `apple_bundle_version_01` de `authData.extensions` ne sont pas contrôlés (étapes 10 et 11, assertion 7 et 8) : une attestation de catégorie invalide est acceptée aujourd'hui ; mineur : l'aaguid de production est admis en environnement `development` (mission 12b-1, WP12, ADR-239) | Non | Non (**Décision du porteur : 27/11/2026** : ne bloque pas la production ; écart ouvert jusqu'à la mission 12, décision du 26/11/2026 ; l'accès iOS à `/media/auth-keys` reste refusé : OP-N64) | Mission 12, avec un vecteur réel d'Apple |
| OP-N204 | Wave : aucune clé d'idempotence documentée pour la création d'une session ; sur délai ou 5xx/429, la reprise passe par la recherche `client_reference` (filtrée sur la référence, montant et devise égaux), jamais par une seconde création à l'aveugle (mission 12b-1, WP05, ADR-240) | Non | Non | Essai réel de Wave (porteur) ; levé si Wave documente une clé |
| OP-N205 | Relectures et `expires_at` Stripe tenus **en mémoire de chaque processus** : la borne « une relecture par recharge et par minute » est multipliée par le nombre d'instances ; perdue au redémarrage (filet : interrogation des recharges `PENDING` de plus de 2 min) ; mémoires bornées (10 000 et 5 000 entrées) (mission 12b-1, WP03, WP07, ADR-240) | Non | Non | Mesure à la recette avec plusieurs instances, puis décision du porteur (état partagé en base si nécessaire, décision du 27/11/2026) ; aucune mission affectée |
| OP-N206 | Points « à confirmer à l'essai » de la mission 12b-1 (liste au §16) : levés ou consignés par la commande d'essai de chaque service avant d'ajouter le service à `PRODUCTION_ENABLED_SERVICES` (mission 12b-1, ADR-240) | Non | **Oui** (par service, via la garde : OP-N209) | Essais réels du porteur, service par service |
| OP-N207 | Garde réseau des tests (`test/support/no-external-network.ts`) contournable par `http.request({ host: 'localhost', lookup: <personnalisé> })` ; rien dans la mission ne l'utilise (mission 12b-1, WP01, ADR-240) | Non | Non | Mission 13 (décision du porteur du 27/11/2026) ; durcissement proposé (en attente du porteur) : refuser `options.lookup` ou contrôler l'adresse résolue |
| OP-N208 | Litige Stripe rattaché par relecture : aucun test ne prouve l'absence de transaction ouverte pendant `resolvePaymentReference` ; la borne d'une résolution par minute peut coïncider avec la reprise des 24 h (litige rattachable devenu anomalie `UNMATCHED_EXPIRED` : échec sûr, à traiter à la main) ; mutation survivante sur le contrôle « déjà vu » de `expireUnmatchedDispute` (code antérieur) (mission 12b-1, WP03, ADR-240) | Non | Non | Mission 13 (décision du porteur du 27/11/2026) |
| OP-N209 | Aucun service réel de la 12b-1 ne tourne en production : `PRODUCTION_ENABLED_SERVICES` est vide (D3, D6) ; PSP et coffre : indisponibles (démarrage permis) ; KMS et copie des scellements : démarrage refusé. Les processus public et `tag-keys` refusent aussi de démarrer tant que le signataire des jetons d'appareil est un faux (OP-N73) ; **mise à jour du 30/11/2026 (mission 12b-2, ADR-241) : `device-ca` et `device-token-signer` s'ajoutent au périmètre de la garde par service (le réel non listé : `UntriedInProductionError` nommant le service ; le faux : `FakeInProductionError`) ; `tag-keys` démarre en production avec le seul JWKS, ce n'est pas un faux ; deux services de plus restent hors liste** ; limite : la preuve d'injection du test d'architecture des sites de construction ne porte que sur `S3SealCopy` (mission 12b-1, WP10, ADR-240) | Non | **Oui** | Essai réel de chaque service, puis PR relue qui l'ajoute à la liste (D6) |
| OP-N210 | Commande d'essai : sans `--retention-days`, l'objet S3 de test prend la rétention de la configuration (3 650 jours, COMPLIANCE, irrévocable) ; si la désactivation des clés KMS de test échoue, leurs références ne sont pas affichées (à retrouver dans la console AWS) ; le compte rendu `psp.paydunya.sandbox` ne vaut pas preuve du service réel (mission 12b-1, WP11, ADR-240) | Non | Non | Porteur, à l'essai |
| OP-N211 | Mineurs des relectures de la 12b-1, sans effet de sécurité connu (liste au §16) (mission 12b-1, ADR-240) | Non | Non | Mission 13 (décision du porteur du 27/11/2026) |
| OP-N212 | PayDunya : la page `developers.paydunya.com/doc/FR/http_json` publie une clé principale d'exemple et des hash d'exemple (réponse `confirm`, IPN) ; `sha512(clé)` ne redonne aucun des deux (vérifié localement le 27/11/2026, plusieurs variantes) ; l'adaptateur compare `data[hash]` au SHA-512 de la clé principale, selon le texte de la documentation : **à confirmer à l'essai réel** (mission 12b-1, recherche du 27/11/2026, ADR-238) | Non | **Oui, pour la mise en production de PayDunya** (PayDunya est déjà hors de `PRODUCTION_ENABLED_SERVICES`, OP-N209) ; décision du porteur du 27/11/2026 | Mission 12b (essai réel de `psp.paydunya`) |
| OP-N213 | Écart de sécurité accepté (C-006) : le processus public détient `kms:Sign` et `kms:GetPublicKey` sur les deux clés des terminaux (autorité et jetons, actives et retirées), et sur aucune autre ; une API publique compromise peut faire signer des certificats et des jetons tant qu'elle reste compromise, sans emporter les clés (mission 12b-2, ADR-241 ; **écart accepté par le porteur le 30/11/2026**, D3) | Non | Non (**décision du porteur du 01/12/2026**) | Réexamen à l'audit de sécurité externe (mission 13), **décision du porteur du 01/12/2026** |
| OP-N214 | Limites de preuve du test d'architecture de la mission 12b-2 : import pour effet, `import()` dynamique et accès calculé par chaîne non vus ; fabriques bornées par leur nom ; `DEVICE_CA_GUARD` sans test sur le graphe public (liste au §17) (mission 12b-2, ADR-242) | Non | Non (**décision du porteur du 01/12/2026**) | Mission 13 (**décision du porteur du 01/12/2026**) |
| OP-N215 | Démarrage dégradé, recouvrement et clés de la mission 12b-2 : `TAG_JOB_POLL_SECONDS=0` rend le `503` définitif, `AccessDenied` et limitation de débit dégradent au lieu de refuser, clé refusée en fond (500), région par défaut, déni de service par KMS bloqué (A6), clé retirée sans borne codée (A3, sortie en OP-N217), refus des clés privées limité aux formes connues, course de `create-token-key` (liste au §17) (mission 12b-2, ADR-242) | Non | Non (**décision du porteur du 01/12/2026**, hors point (6) : OP-N217) | Mission 13 (**décision du porteur du 01/12/2026** ; point (2) accepté, test à écrire en mission 13) |
| OP-N216 | Mineurs des relectures de la 12b-2, sans effet de sécurité connu (mutations survivantes, dossier d'essai, écart de forme du mode des deux fabriques, texte « MÊME clé » du contrat ; liste au §17) (mission 12b-2, ADR-242) | Non | Non (**décision du porteur du 01/12/2026**) | Mission 13 (**décision du porteur du 01/12/2026**) |
| OP-N217 | Clé retirée parce que compromise : le code n'impose aucune durée à une clé retirée, qui reste acceptée (certificats et jetons qu'elle a signés) tant qu'elle figure dans le faisceau ou le JWKS ; sortie d'OP-N215 (6) (mission 12b-2, ADR-242 ; **décision du porteur du 01/12/2026**) | Non | **Oui** (**décision du porteur du 01/12/2026**) | Mission 13 ; condition de levée : borne codée, **ou** procédure de retrait (`quickstart.md`, « Clé compromise ») jouée et testée en recette |
| OP-N218 | Interrupteur de test de la passerelle (`gateway_v2_switch`, par partenaire) ouvrable par le propriétaire de la base, donc par qui détient le compte propriétaire de la production : la base accepte alors l'inscription d'une passerelle, l'accord `EDGE` et un grand livre `EDGE` pour ce partenaire (mission A, ADR-308 ; **risque accepté par le porteur le 01/12/2026**, amendement « par partenaire » du 02/12/2026) | Non | Non (le processus `edge` de l'API et la passerelle refusent de démarrer en production) | Mission V2 de la passerelle |
| OP-N219 | Collision des SQLSTATE : `CL065` à `CL069` sont pris sur `main` (0097, 0101), `CL070` l'est par la mission A ; la SPEC 2.0 cible réserve `CL066`, `CL067` et `CL068` à d'autres refus (ADR-298, ADR-302, ADR-305) (mission A, ADR-308) | Non | Non | Missions B à H, avant leurs migrations ; **mission RS** (C, D, F, G) : numéros libres `CL082` et `CL093` à `CL102`, aucune collision |
| OP-N220 | Scan Trivy de l'image de la passerelle retiré de la CI avec le job `gateway-e2e` : l'image n'est pas livrée en V1 (mission A, ADR-308 ; **décision du porteur du 02/12/2026**) | Non | Non | Mission V2 de la passerelle |
| OP-N221 | Droit `INSERT` de `cashless_app` sur `ledger` (et sur d'autres tables du kit, `roles.sql`) : la garde de 0103 ne couvre que l'autorité de débit ; retrait à étudier hors mission (relecture de WP01, mission A, ADR-308) | Non | Non bloquant (décision du porteur du 02/12/2026) | Étude hors mission, puis mission dédiée |
| OP-N222 | Contestation carte reçue après le verrouillage : écrite nulle part jusqu'à la mission H (mission B, ADR-309) | Non | **Oui** (tant que H n'est pas livrée) | Mission H (grand livre de l'app) |
| OP-N223 | `edge_counter_op` (passerelle V2) refuse toute recharge en espèces `EDGE_SYNC` : `ACCOUNT_MISSING` (mission B, ADR-309) | Non | Non (passerelle désactivée, ADR-308) | V2 de la passerelle |
| OP-N224 | Anomalies historiques `CASH_TOPUP_OVER_LIMIT` ouvertes : plus de garde de fermeture, `release_media` les refuse (`CL020`) (mission B, ADR-309) | Non | Non (sans reprise de données, C-001) | Porteur, si une base avec données anciennes est reprise |
| OP-N225 | Casse au guichet de retour sans confirmation vérifiée par le serveur (mission B, ADR-309) — **levé** le 22/12/2026 par la mission RS (WP13, ADR-412 : `confirmed_breakage` comparé au solde réel sous verrou ; `release-confirmed-breakage.spec.ts`) | Non | Non | — |
| OP-N226 | Inventaire NFR-002 : ne détecte ni une route au nom neutre ni un type construit dynamiquement ; la garde réelle reste `CL001` (mission B, ADR-309) | Non | Non (limite acceptée) | Aucune levée demandée ; relecture humaine |
| OP-N227 | Commentaire de `closing/calculators/breakage.ts` contredisait le constructeur (`OPERATOR` : toute la casse à `OPE_CASSE`) ; antérieur à la mission, commentaire corrigé (mission B). Décision remplacée par ADR-438, **à lever par AL** | Non | Non | — (corrigé) |
| OP-N228 | `ledger/builders/closing/fees.ts` : variante `regularization` sans appelant (code mort gardé, mission B). Depuis AL, le serveur refuse toute règle que le moteur n'applique pas (`fee-rule-applied.ts`), dont `NET_OF_REFUNDS` ; voir OP-N422 | Non | Non | Mission qui retire `NET_OF_REFUNDS` du contrat (OP-N229) |
| OP-N229 | Restes du contrat non listés dans `api-changes.md` : étiquette « App client », texte de `personal_phone`, règle `PER_REFUND`, valeur `NET_OF_REFUNDS`, commentaires `REFUND_WINDOW` de `shared-rules` (mission B) | Non | Non | Porteur ; mission D pour `personal_phone` et « App client » |
| OP-N236 | Mission J : la plateforme détient l'argent de tous les événements, de tous les partenaires (concentration) ; séparation par grand livre d'événement et contrôle de couverture seulement, pas de compte cantonné (ADR-313) | Non | **Oui** (avec OP-B3 : avis écrit du juriste, compte cantonné à étudier) | Porteur, avec le juriste et la banque |
| OP-N237 | Mission J : aucun accès HTTP d'un `PLATFORM_ADMIN` aux partenaires (passage en créance, justificatif de versement, configuration PSP plateforme) : droit prévu, non servi (ADR-315). **Lecture de la dette du guichet ouverte le 11/12/2026 (ADR-350, `getOperatorDeskDebt`)** ; **versement et justificatif ouverts le 22/12/2026** par la mission RS (WP15, ADR-413 ; `payout-schedule.spec.ts`, `operator-payout.spec.ts`). **virement PSP → banque ouvert le 25/12/2026** par la mission MU (ADR-429 ; `psp-settlement.spec.ts`). **Reste** : passage en créance (`requestDeskDebtWriteoff`, 403) et configuration PSP au titulaire plateforme | Non | **Oui** (avec OP-B3, pour exploiter le modèle `PLATFORM`) ; décision du porteur du 04/12/2026 | Porteur ; mission d'accès de la plateforme aux partenaires |
| OP-N238 | Mission J : `/platform/cash-position` renvoie 409 s'il y a plusieurs devises, contre « une position par devise, aucun refus » (spec J) | Non | Non | Porteur (décision à demander) |
| OP-N239 | Mission J : l'export comptable ne traite pas la plateforme comme entité exportable (404) | Non | Non | Porteur ; mission des exports |
| OP-N240 | Mission J : le relevé CSV du festivalier ne montre qu'une ligne par recharge (les deux temps de la conversion sont dans les lignes du grand livre) | Non | Non | Porteur (décision à demander) |
| OP-N241 | Mission J : le purpose `CONVERSION` (compte `C-CONVERSION`) n'a pas de correspondance comptable (« non mappé ») | Non | Non | Mission des exports comptables |
| OP-N242 | ~~Mission J : un `ADJUSTMENT` à deux personnes peut créditer des UV sans conversion ; la plateforme le voit par `credited_other`, hors de l'écart~~ **Levé le 04/12/2026** (migration `0110`, ADR-316 : crédit refusé, `credited_other` dans l'écart) | Non | Non | — |
| OP-N243 | Mission J : `edge_ref_event` (`0063`) a une liste de colonnes figée sans `funds_model` ; la passerelle ne le reçoit pas | Non | Non | Mission V2 (passerelle) |
| OP-N244 | Mission J : `plateforme.demo` (`PLATFORM_ADMIN`) est dans le royaume Keycloak de démonstration ; **semée sur l'API partagée le 06/12/2026** (accord du porteur) ; reste à redéployer l'API partagée sur un `main` qui porte la mission J (lectures `/platform/*` en 404) | Non | Non | Porteur ; mission d'accès de la plateforme |
| OP-N245 | Mission J : `desk_debt_writeoff_open_at` en `SECURITY DEFINER` (migration `0109`, ADR-314) : un droit d'exécution de plus pour `cashless_app`, étroit (une date en lecture, `assert_tenant`) | Non | Non | Aucune (réexamen à tout ajout au corps de la fonction) |
| OP-N246 | Back-office 14b : clé des sessions dans la configuration du processus, adresse du client dépendante du proxy (`BO_TRUSTED_PROXY_HOPS` ≥ 1 en production), plafond global, identifications non listées (ADR-317 ; `readJsonBody` levé le 04/12/2026) | Non | **Oui** (clé, proxy et plafond global ; décision du porteur du 04/12/2026) | Mission d'hébergement (clé) et mission 13 (proxy, plafond global) |
| OP-N247 | Back-office 14c : captures de relecture produites le 06/12/2026 (32 écrans, `captures-14c/index.md`), **à relire par une personne** (NFR-001) ; 7 non résolues faute de données de démonstration | Non | Non | Orchestrateur (parcours `captures.spec.ts`, Docker, API partagée et Keycloak), puis relecture : décision du porteur |
| OP-N248 | Back-office 14c : thème Keycloak (WP10) essayé le 06/12/2026 sur l'instance jetable (`verifier-theme.sh` OK) ; **mis en conformité avec la maquette COM-01 (marque Xaamga, bascule FR/EN) et appliqué au Keycloak permanent le 06/12/2026 à la demande du porteur** (thème copié dans le conteneur, `loginTheme` du royaume, montage ajouté à `exports/keycloak`) ; reste : relecture humaine du thème (OP-N249) | Non | Non | Décision du porteur (essai par l'orchestrateur, application au Keycloak permanent par le porteur) |
| OP-N249 | Back-office 14c : fichiers à faire relire par une personne : `tools/keycloak/themes/cashless/login/template.ftl` et `tools/keycloak/realm-cashless.json` (règle 4 ; l'agent qui les a écrits ne vaut pas relecture indépendante) | Non | **Oui** (avant d'appliquer le thème au Keycloak partagé) | Décision du porteur |
| OP-N250 | Back-office 14c : pastilles de nombre des maquettes absentes de la barre et des onglets (aucune opération de compteur dans le contrat) | Non | Non | Décision du porteur (suppose une opération de compteur au contrat, aujourd'hui figé) |
| OP-N251 | Back-office 14c : contraste de `ink3` sur `sunk` de 4,44:1 (sous 4,5:1 du texte normal), jetons repris des maquettes | Non | Non | Décision du porteur (assombrir `ink3` ou garder les jetons des maquettes) |
| OP-N252 | Back-office 14c : lignes de plus de 100 caractères (commentaires, chaînes de classes) à reformater (Prettier, décision du 14/10/2026) | Non | Non | Fusion de la mission (reformatage global) : décision du porteur |
| OP-N253 | Back-office 14c : l'entrée « Ventes » du commerçant (MCH-02) mène à une impasse (`/sales` sans `eventId`, `listEvents` non permis au commerçant) | Non | Non | Décision du porteur (choix de l'événement du commerçant : route ou opération du contrat) |
| OP-N254 | Back-office 14c : entrées grisées dont l'écran attend une opération absente du contrat (opérations ou données absentes, liste dédoublonnée dans `docs/maquettes-backoffice-v2/carte-ecrans.md`) : PLT-01, OPE-01, MCH-01, SUP-01, PLT-06, COM-07, SUP-08 (aucune demande d'annulation de vente), ORG-13, OPE-06, OPE-07, OPE-09, ORG-04, ORG-18, ORG-19, SUP-06, SUP-09, MCH-07 | Non | Non | Décision du porteur (ajout au contrat, aujourd'hui figé : ajouts rétrocompatibles signalés avant) |
| OP-N255 | Back-office 14c : contradictions maquettes/contrat relevées par WP03, non tranchées : SUP-03 et SUP-04 (`listDevices` et `getDevice` non permis au superviseur) ; MCH-08 (`grantRole` et `revokeRole` non permises à `MERCHANT_ADMIN`) ; MCH-06 (`setCatalogPolicy` non permise à `MERCHANT_ADMIN`) ; SUP-08 (annulation de vente sans opération) ; PLT-07, PLT-08 et PLT-09 ; COM-06 ; OPE-11 et OPE-12 (sans opération) | Non | Non | Décision du porteur (le contrat gagne, §0.3 ; ajuster le contrat ou les maquettes) |
| OP-N256 | Back-office 14d : captures de relecture des écrans du partenaire et de la plateforme (`captures-14d/index.md`) produites le 06/12/2026 ; **à relire par une personne** ; PLT-01 à refaire après redéploiement de l'API partagée avec la mission J | Non | Non | Orchestrateur (parcours `captures.spec.ts`, API partagée et Keycloak), puis relecture : décision du porteur |
| OP-N257 | Back-office 14d : `TagKeyJob.last_error` (clés des bracelets) est affiché tel quel ; le contrat ne garantit pas qu'il ne contienne rien de sensible (le back-office n'expose rien de plus que l'API) | Non | Non | Décision du porteur (l'API précise la description du champ, ou le back-office tronque ou masque le champ) |
| OP-N258 | Back-office 14d : le bouton de retrait d'une clé est proposé sur une clé `SHARED` active, que l'API refuse (`409`) ; défaut de confort, l'API reste seule juge | Non | Non | Décision du porteur (masquer le bouton, ou le garder avec le message du refus) |
| OP-N259 | Back-office 14d : les dialogues de création d'un organisateur (`create-organizer-dialog.tsx`) et d'un partenaire (`create-operator-dialog.tsx`), écrits à la main (`interfaces.md` §0.3), ont le focus initial et la sortie par Échap mais **pas de piège de focus** (Tab sort du dialogue) ; défaut d'accessibilité, sans lien avec la sécurité | Non | Non | Décision du porteur (reprendre sur un composant de dialogue commun, hors du périmètre de la 14d) |
| OP-N260 | Back-office 14d : fichiers à faire relire par une personne (règle 4 ; l'agent qui les a écrits ne vaut pas relecture indépendante) : `apps/back-office/src/server/bff/operations.ts` et `validate.ts` (relais à 73 opérations, entier strict `key_index`), `apps/back-office/src/features/tag-keys/**` (en particulier `tag-key-requests.tsx`), `features/organizers/create-organizer-dialog.tsx`, `features/operators/create-operator-dialog.tsx` | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N261 | Back-office 14d : écrans de la carte restés sans page faute d'opération au contrat (OP-N254, OP-N255 inchangés) ; PLT-01 passe en `partiel` (position de trésorerie seule, agrégats de contrôles et de redevance absents) ; PLT-02 à PLT-06 et OPE-02 à OPE-05 et OPE-08 sont servis | Non | Non | Décision du porteur (ajout au contrat, aujourd'hui figé) |
| OP-N262 | Back-office 14d : refus `403` de l'API pour un rôle sans droit non montré en direct sur une écriture de la 14d (NFR-004 prouvée par le masquage et le relais seulement ; revue post-fusion, C2) | Non | Non | Orchestrateur ou porteur : vérification en direct sur l'API partagée |
| OP-N263 | Back-office 14e : captures de relecture des écrans de l'organisateur (`captures-14e/index.md`, ORG-01, ORG-03, ORG-04, ORG-20, ORG-05, ORG-17, compte `orga.demo`, lecture seule) **non encore produites** ; écrans vides probables faute de données de démonstration ; à relire par une personne | Non | Non | **Captures produites le 7 décembre 2026** (`05345252c`, écarts visibles notés dans `captures-14e/index.md`) ; reste la relecture par une personne |
| OP-N264 | Back-office 14e : fichiers à faire relire par une personne (règle 4 ; l'agent qui les a écrits ne vaut pas relecture indépendante) : `apps/back-office/src/server/api-client.ts` (méthodes amont `PATCH`/`PUT`), `src/server/bff/operations.ts` et `validate.ts` (relais à 87 opérations, `step` énuméré), `src/lib/names/use-object-name.ts`, `src/features/offline-policy/level-panel.tsx`, `src/features/closing/step-panel.tsx`, `status-transition.tsx` et `write-feedback.tsx` (`isDefinitiveRefusal`) | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N265 | Back-office 14e : noms d'objets. (a) les clés de cache (`['name', type, id]`, `['name','user','*list*']`) ne contiennent pas l'`operatorId` : sans risque aujourd'hui (profil fixe par session, cache détruit à la déconnexion), **renforcement de sécurité** à faire si un sélecteur de partenaire apparaît ; (b) le cast `as BffOperationId` de `readName` masquerait une opération sortie du relais (test à prévoir) ; (c) une personne absente des 5 premières pages de `listUsers` s'affiche sans nom ; (d) un terminal n'a pas de nom au contrat ; (e) un profil de législation s'affiche par son code pays | Non | Non | Mission qui introduit un sélecteur de partenaire (a), ajout au contrat (c, d, e) : décision du porteur ; (b) lot de test ultérieur |
| OP-N266 | Back-office 14e : restes de FR-013 (WP03) : identifiants d'utilisateur encore abrégés dans des textes interpolés (`who()` du talon d'approbation, `classified_by`, `actor_id`, `approved_by` de l'historique média) et `provided_by` des terminaux (type de partie non établi) ; les convertir demande des clés de texte nouvelles | Non | Non | Mission ultérieure sur les textes communs (décision du porteur) |
| OP-N267 | Back-office 14b et missions précédentes : après un refus 4xx définitif, la même clé d'idempotence est rejouée avec la saisie corrigée (`useWrite` la garde), et l'API répond `409` (`idempotency.interceptor.ts`, `onError`) ; **corrigé dans les écrans de la 14e** (nouvelle clé par remontage de `key={attempt}`), le défaut reste dans les formulaires de la 14b et des missions précédentes ; `useWrite` ne se modifie pas dans la 14e | Non | Non | **Levé le 7 décembre 2026** (décision du porteur) : `useWrite` renouvelle la clé après un refus définitif (`lib/api/refusal.ts`, même règle que les écrans de la 14e, même clé sur `IDEMPOTENCY_KEY_IN_PROGRESS`, 401, 408, 425, 429, 5xx et erreur réseau) ; tests `test/ui/socle/use-write.test.tsx`, `test/ui/api/refusal.test.ts` ; `use-write.ts` et `refusal.ts` à faire relire par une personne (OP-N264) |
| OP-N268 | Back-office 14e, politique hors ligne (WP07) : (a) l'état « hérite / surcharge » est déduit de la réponse (`version > 0` et une valeur non nulle), `OfflinePolicyLevelView` n'ayant pas d'indicateur ; (b) la garde `event_id === eventId` du sélecteur de terminal n'est qu'un affichage (`get/setDeviceOfflinePolicy` ne prennent que `device_id`, l'API juge) ; (c) un formulaire entièrement vidé n'envoie que `version` et efface le niveau (conforme au contrat) ; (d) tests à renforcer : absence de clés hors contrat dans le corps du `PUT`, corps du `PUT` d'un terminal | Non | Non | Décision du porteur (indicateur au contrat, confirmation avant effacement) ; tests : lot ultérieur |
| OP-N269 | Back-office 14e, création et vue d'ensemble (WP05) : (a) `useIsOrganizer()` (`features/events/event-overview.tsx`) double le critère d'`OrganizerOnly`, qui n'a pas de variante de masquage ; (b) `ConditionsCard` affiche « aucune condition » sur une réponse mal formée au lieu d'une erreur (affichage seulement, l'API juge la clôture) ; (c) ORG-02 en 2 étapes et ORG-03 sans graphique ni « À traiter » : plus simples que les PNG de référence | Non | Non | Décision du porteur (mutualiser le critère ; compléter les écrans) |
| OP-N270 | Back-office 14e, restes d'affichage : (a) réglages (WP06) : dates affichées par `slice(0,16)` et envoyées en `:00Z` (`field-view.tsx`), décalage possible si l'API renvoie un autre fuseau que `Z` ; (b) clôture (WP08) : l'attente d'approbation d'une étape (`202`) n'est gardée qu'en mémoire de l'écran, un rechargement puis un nouvel aperçu et « Exécuter » créent une seconde demande d'approbation (pas une seconde exécution) ; (c) liste des PSP (WP04) : l'identifiant de l'organisateur est placé dans un `<p>` (`psp-list.tsx`) au lieu d'un champ clé-valeur ; défaut de structure, sans lien avec la sécurité | Non | Non | Décision du porteur (fuseau du contrat, lecture des demandes en attente au chargement) |
| OP-N271 | Back-office 14f : mot de passe SMTP du partenaire scellé par l'anneau `SMTP_KEYRING` (AES-256-GCM, AAD par partenaire), **sans KMS** : les clés vivent dans l'environnement du processus public (écart accepté qui affaiblit la sécurité, DM `01M985VDHS3K4H731M0WV60XRA`, ADR-322) | Non | **Oui** | Mission d'hébergement (KMS réel, après OP-N11) : mot de passe rescellé sous une clé de données KMS, anneau retiré |
| OP-N272 | Back-office 14f : `customer_app_mode` réglable (OPE-06) mais **sans contrôle d'usage** : aucune lecture du mode ailleurs ; une valeur inconnue en production est refusée par `catalog.enum` et non par `APP_MODE_NOT_ALLOWED_IN_PRODUCTION` (ADR-324) | Non | Non tant que `NONE` seul en production | Mission H (contrôles d'usage du mode) |
| OP-N273 | Back-office 14f : OPE-12 partiel (grand livre de l'app sans liaisons ni remboursements, aucune action ; bandeau « mission H ») et OPE-11 limité à l'onglet E-mails (ADR-325) | Non | Non | Mission H (grand livre de l'app) |
| OP-N274 | Back-office 14f : ORG-12 (nouveau membre du personnel) sans code d'activation, absent du contrat ; texte d'aide « le code d'activation viendra avec la connexion du personnel » | Non | Non | Mission E (connexion du personnel) |
| OP-N275 | Back-office 14f : limite de 5 essais / 10 min / partenaire de l'e-mail d'essai comptée **en mémoire du processus** (plusieurs instances : limite multipliée ; redémarrage : remise à zéro) (écart accepté, ADR-323) | Non | Non | Mission d'hébergement (compteur partagé en base, test sur deux instances) |
| OP-N276 | Back-office 14f : alertes de retard de règlement absentes du tableau de bord du partenaire (alertes limitées à l'app à rembourser et aux événements terminés encore `LIVE`) | Non | Non | Mission G (clôture à deux et rappels) |
| OP-N277 | Back-office 14f : réauthentification récente exigée par l'API sur `setOperatorEmailSettings` et `sendOperatorTestEmail` (renforcement, ADR-321), puis par la 14i sur les écritures de la redevance (`validateRoyaltyLine`, `blockRoyaltyLine`, `unblockRoyaltyLine`, `confirmRoyaltyPayment`, `contestRoyaltyLine`, `setRoyaltyContestDelay`) et des jours fermés, puis par la mission RS sur `exportPayoutBatch` (ADR-424) (renforcement, NFR-003 de la 14i ; liste tenue par `consignation.spec.ts`) ; les **autres écritures du personnel** (`createUser`, `grantRole`, `revokeRole`, `setVendorPin`, `createDeviceEnrollmentCode`…) restent gardées par le relais seul : un jeton volé utilisé sur l'API les exécute sans réauthentification (écart accepté) | Non | Non | Mission E ou mission de durcissement décidée par le porteur : `@RequireRecentAuth()` sur chaque écriture du personnel, un test par opération |
| OP-N278 | Back-office 14f : garde anti-SSRF de l'e-mail d'essai **incomplète** : ni `::ffff:0:a.b.c.d` (SIIT), ni `64:ff9b:1::/48`, ni `fec0::/10` ; hôte IP littéral ou `localhost` accepté à l'enregistrement des réglages (refusé à l'essai) (écart accepté, ADR-323) | Non | **Oui** (avant d'activer `mail.smtp`) | Mission d'hébergement : plages ajoutées, un cas de test par plage |
| OP-N279 | Back-office 14f : service externe `mail.smtp` jamais essayé contre un vrai serveur ; hors `PRODUCTION_ENABLED_SERVICES` (liste vide, refus en production) ; `SMTP_KEYRING`, `SMTP_ACTIVE_KID`, `MAIL_SMTP_REAL` à poser (`docs/SERVICES-EXTERNES.md`) | Non | **Oui** | Porteur (essai réel, compte rendu sous `docs/essais/`), puis PR relue par une personne |
| OP-N280 | Back-office 14f : fichiers à faire relire par une personne (règle 4) : API `configuration/customer-app-mode.ts`, `organization/tenant/config-versions.service.ts`, `operator-console/operator-console.sql.ts` et `phone-mask.ts`, `operator-settings/smtp-vault.ts`, `packages/ledger-sql/migrations/0111_operator_email_settings.sql`, `packages/ledger-sql/post-roles.sql` (§19), parseur `SMTP_KEYRING` de `config/config.ts`, `operator-settings/mail/smtp-host-guard.ts` et `smtp-mail-sender.ts`, `identity/recent-auth.guard.ts` et `oidc-verifier.ts` ; contrat `tools/contract-stability/contract-baseline.json` ; back-office `src/server/bff/operations.ts` et `log.ts`, `test/server/bff/no-secret-body-log.test.ts`, `src/app/api/bff/[operation]/route.ts`, `features/enrollment/enrollment-dialog.tsx`, `features/staff/role-scope.ts`, `features/vendors/pin-dialog.tsx`, `features/payouts/batch-request-dialog.tsx`, `features/operator-preferences/email-settings-form.tsx`, `features/app-mode/app-mode-screen.tsx`, `features/event-settings/diff.ts` | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N281 | Back-office 14f : captures de relecture (`captures-14f/index.md`, comptes `orga.demo`, `presta.demo`, `superviseur.demo`, lecture seule) **écrites, non produites** (API partagée : lancement sur accord du porteur) ; aucun compte commerçant de démonstration (MCH-04 non capturé) ; conformité aux PNG non vérifiée par les relectures pour ORG-09 à ORG-13, MCH-04, MCH-05, COM-04, COM-05, OPE-01, OPE-06, OPE-07, OPE-11, OPE-12 | Non | Non | Porteur (accord, relecture à côté des PNG) |
| OP-N282 | Back-office 14f, restes d'écrans : ORG-06 sans décompte des points de vente (lien) ; ORG-07 sans commission ni e-mail d'administrateur (absents du contrat) ; ORG-18 sans Valider ni Bloquer ni onglets À valider / À payer / Payés (opérations absentes) ; COM-04 sans colonne Montant, filtres demandeur et événement locaux aux pages chargées ; COM-05 sans blocs « conditions au moment de la demande » et « ce qui se passera » ; « Mes demandes » : filtre du contrat par demandeur s'il existe ; OPE-06 ne lit que la première page des versions du niveau ; un compte organisateur et partenaire est traité en organisateur ; destinations de versement gardées en mémoire du dialogue tant qu'une erreur est affichée ; recherche d'une anomalie bornée à 500 ; clôture d'un lot (`closeMediaBatch`) hors périmètre ; pas de test de la reprise après réauthentification (enrôlement, PIN, réglages, mode de l'app : repose sur `useWrite`) ; aucune clé commune demandée par les lots | Non | Non | Missions suivantes de back-office (contrat étendu : E, F, H) |
| OP-N283 | Back-office 14f, restes de l'API : `topups_today` sans déduction des annulations (`REVERSAL`) ni des remboursements du PSP ; `to_validate` sur tous les événements ; `by_event` limité à 500 sans signal ; `ends_at` nul rendu à `now` ; `failure_reason` du grand livre = texte libre du PSP rendu tel quel ; mot de passe commençant par `enc:v1:` → 500 au lieu de 422 ; kid hors AAD ; `from_address` et `smtp_username` en clair dans l'audit ; pgTAP non lancé (`pg_prove` absent) ; mot de passe en chaîne JS pour nodemailer (non effaçable) (ADR-322, ADR-325) | Non | Non | Missions F et H ; mission d'hébergement (KMS) |
| OP-N284 | Back-office 14f, restes du contrat et des tests : rouge **pré-existant** de la matrice `x-roles` (`registerPersonalizedMedia`, `associateClaimCode` en 500), hors 14f ; noms Dart génériques des schémas en ligne (cosmétique) ; `media-isolation`, `payment-isolation` et `configuration-isolation` excluent les cinq opérations du partenaire (`OPERATOR_CONSOLE_OPERATIONS`) | Non | Non | Mission de correction des routes de personnalisation |
| OP-N285 | Back-office 14f : **levé le 07/12/2026 : `auth_time` vérifié en vrai, et enregistrement de bout en bout par le back-office fait**. Le relais juge la fraîcheur sur le jeton d'identité, l'API sur le jeton d'accès ; un jeton du flux direct (mot de passe) n'a `auth_time` ni dans l'un ni dans l'autre. Fait : `bash tools/keycloak/verifier-auth-time.sh presta.demo` (flux code + PKCE du client `cashless-back-office`, sans navigateur ni port 3100) : `auth_time` présent et identique dans les jetons d'identité et d'accès, rafraîchi par `prompt=login` (`1aa135cbf`). Puis essai de bout en bout fait le 07/12/2026 (accord du porteur, port 3100) : `apps/back-office/e2e/demo/op-n285.spec.ts`, Keycloak de démo réel, API et back-office de la branche sur une base de démo dédiée, aucune écriture en base ni recul d'horloge ; statuts du relais `[200, 401 REAUTH_REQUIRED, 200]` : enregistrement direct à la connexion, puis, après 5 min 10 s réelles, un seul refus, réauthentification `prompt=login&max_age=300`, mot de passe ressaisi (jamais conservé), un seul succès, sans boucle ; l'API a accepté le nouveau jeton d'accès (PUT 200). Limite connue : à l'essai, le relais refuse avant l'API (fraîcheur de session) ; la garde de l'API sur un jeton d'accès périmé reste prouvée par `recent-auth.spec.ts` | Non | Non (levé le 07/12/2026) | Fait |
| OP-N286 | Back-office 14h : le journal d'audit de la plateforme (`listAuditEvents`, `PLATFORM_ADMIN`) ne lit que les lignes sans partenaire (`operator_id IS NULL`) ; **pas de lecture croisée** des lignes des partenaires (ADR-327) | Non | Non | Mission P (lecture croisée de l'audit par la plateforme) |
| OP-N287 | Back-office 14h : le **compte SMS par partenaire n'existe pas** ; `getPlatformIdentitySettings` rend `per_operator_sms_account = false` et la chaîne de fournisseurs de SMS de la plateforme | Non | Non | Mission qui ajoutera un compte SMS par partenaire (décision du porteur) |
| OP-N288 | Back-office 14h : écrans MCH-06, MCH-08 et SUP-08 **non faits**, à reposer au porteur (besoin ou contrat absent) | Non | Non | Décision du porteur |
| OP-N289 | Back-office 14h : fichiers à faire relire par une personne (règle 4) : `tools/contract-stability/contract-baseline.json` ; API `devices/admin/device-admin.service.ts` (`deviceScope`, portée `EVENT` du superviseur), `vendors/blocked-vendors.service.ts` (vendeurs bloqués, vue `vendor_public`), `audit/audit-read.service.ts` (choix du rôle de base de l'audit) ; la liste sera complétée par les lots 2 à 4 | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N290 | Back-office 14i : **première écriture du `SUPERVISOR`** (`takeStandCall`, `closeStandCall`) sur les appels des stands de l'événement de son rattachement, refusée si l'événement est `CLOSED` ; le terminal lit le **nom** du superviseur qui a pris l'appel (ADR-328) | Non | Non | Aucune : écart accepté (test de borne : `stand-calls.cases.ts`, matrice `x-roles`) |
| OP-N291 | Back-office 14i : **droit de la plateforme sur `royalty_contest_delay`** (`setRoyaltyContestDelay`, `PLATFORM_ADMIN`, 1 à 90 jours, réauthentification, audit) (ADR-328) | Non | Non | Aucune : écart accepté (test de borne : matrice `x-roles`, pgTAP du lot 2) |
| OP-N292 | Back-office 14i : la **redevance n'écrit rien** au grand livre ; la créance `L-PLT-REDEV` / `PLT_TAX` reste ouverte et `royalty_line` suit un paiement hors système ; **risque de double paiement** ou d'états divergents avec le versement `payout` au bénéficiaire `PLATFORM` (ADR-328) | Non | Non | Mission F (rapprochement de la redevance avec le versement) |
| OP-N293 | Back-office 14i : `contract.platform_fee_mode` n'est lu par **aucune étape de clôture** (`PLATFORM_FEE` écrit quel que soit le mode) ; une ligne de redevance naît aussi pour un partenaire `INVOICED` (ADR-328) | Non | Non | Mission qui tient la clôture (G) ou F |
| OP-N294 | Back-office 14i : le **délai de contestation de 15 jours est provisoire** (valeur par défaut non confirmée, `confirm_by` : porteur du projet, comme la levée automatique d'ADR-297) ; la contestation suspend la validation (écart avec ADR-297) | Non | Non | Confirmation du porteur |
| OP-N295 | Back-office 14i : fichiers à faire relire par une personne (règle 4) : `tools/contract-stability/contract-baseline.json` et `x-roles/roles.json` ; migrations 0112 à 0114 et `packages/ledger-sql/post-roles.sql` (§ 20) ; API `stand-calls/` (périmètre du superviseur), `royalty/` (transitions, délai, rôle de base), `platform/closed-days/` ; la liste sera complétée par les lots 2 à 5 | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N296 | CI : job court (`leger`) au lieu de la CI complète quand tous les fichiers modifiés sont sous `apps/back-office/`, `docs/`, `kitty-specs/`, `tools/demo-back-office/` ou des `.md` de la racine (ADR-329) ; une dépendance indirecte d'une suite de l'API ou de la base vers ces fichiers ne serait vue qu'au push sur `main` | Non | Non | Aucune mission : revu au premier échec de `main` imputé à une PR passée en job court (`tools/ci/classer.test.mjs` fige la liste) |
| OP-N297 | Back-office 14k : **lectures élargies** : `listKycVerifications` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN` d'un événement de son organisateur ; 4 derniers caractères de la pièce seulement) et `listCashDeposits` (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`) ; `listPlatformAdmins` et `revokePlatformAdmin` (`PLATFORM_ADMIN`, retrait avec réauthentification, refus sur soi et sur le dernier) (ADR-330) | Non | Non | Aucune : écart accepté (tests de borne : isolement et `x-roles` des lots WP03 et WP04, base de stabilité du contrat) |
| OP-N298 | Back-office 14k : les traductions **es, it, pt** sont produites sans relecture native ; une relecture par une personne de langue maternelle est exigée **avant la production** (C-007) | Non | Non | Décision du porteur (relecture native avant la production) |
| OP-N299 | Back-office 14k : fichiers à faire relire par une personne (règle 4) : migration `0115_*` et `packages/ledger-sql/post-roles.sql` (§ 14k) ; API `identity/users/platform-admins.*`, services de liste des identifications et des dépôts ; `tools/contract-stability/contract-baseline.json` et `x-roles/roles.json` ; `apps/back-office/src/server/bff/operations.ts` | Non | Non | Décision du porteur (relecture avant la fusion de la PR) |
| OP-N300 | Back-office 14k : **plafond du relais relevé à 256 Kio pour la seule opération `importDeviceJournal`** (SUP-04, 16 Kio ailleurs) ; risque de déni de service sur le relais du back-office (ADR-331) | Non | Non | Mission de recette (13) ou mission du relais (à proposer) : import par flux ou dépôt direct |
| OP-N301 | Back-office 14k : **devise du plafond de remboursement en espèces au niveau partenaire** (WP12) : aucune source de devise au contrat à ce niveau ; le montant est saisi en unités mineures de la devise de chaque événement | Non | Non | Un champ de devise au contrat ou une règle explicite (décision du porteur) |
| OP-N302 | Back-office 14k (WP20) : **règles de l'API recopiées dans l'écran sans garde de dérive** (15 lignes « API » de `approvals/action-roles.ts`), droits à versement lus sur une page, `lotGate` sous filtre de statut, historique des attributions retirées non affiché ; l'API reste juge, aucun droit élargi | Non | Non | Test de dérive contre `apps/api` (source unique des règles, avec la source unique de la 14f) ; pagination complète |
| OP-N303 | Back-office 14m : **annulation hors délai décidée par un seul `SUPERVISOR` réauthentifié**, sans plafond ni seconde validation (SUP-08, ADR-333) | Non | Non | Aucune : écart accepté (tests de borne : intégration `sale-reversal-requests`, pgTAP) |
| OP-N304 | Back-office 14m : **déblocage d'un portefeuille réservé à deux `OPERATOR_ADMIN`**, `ORGANIZER_ADMIN` perd le droit (renforce) ; tests et écrans figés à adapter (OPE-14, ADR-334) | Non | Non | Sans objet (renforcement ; tests de borne : API, base, dérive WP14) |
| OP-N305 | Back-office 14m : **anneau de clés SMTP/SMS copié dans le processus `notifier`** : secret plus exposé (COM-08, ADR-335) | Non | Non | Mission à proposer : secrets d'envoi sous KMS (comme ADR-322) |
| OP-N306 | Back-office 14m : **secret SMS scellé par l'anneau SMTP**, sans KMS ; même dette qu'ADR-322 (PLT-09, ADR-336) | Non | Non | Mission à proposer : KMS pour les secrets d'envoi |
| OP-N307 | Back-office 14m : **compte SMS réglé par la plateforme** et non par le partenaire (écart à la SPEC 2.0, modifie ADR-288) (PLT-09, ADR-336). **Levé par AL** (ADR-434, `sms-operator.spec.ts`) : le partenaire règle son compte quand la plateforme l'autorise ; limites : OP-N428 | Non | Non | Décision du porteur (retour au partenaire) ; test de borne : seul `PLATFORM_ADMIN` écrit |
| OP-N308 | Back-office 14m : **SMS comme canal des rappels** (absent de la SPEC 2.0, modifie ADR-306) ; contenu minimal sans donnée de festivalier ; fournisseur réel à choisir (COM-08, ADR-335) | Non | Non | Choix du fournisseur par le porteur ; adaptateur réel (faux refusé en production) |
| OP-N309 | Back-office 14m : **lecture de l'audit d'un partenaire par la plateforme** (COM-06, ADR-337) ; la trace est imposée par le code, pas par la base | Non | Non | Aucune : écart accepté (tests : sans motif 422, sans réauthentification 401, jamais sans trace) |
| OP-N310 | Back-office 14m : **lectures élargies** : versements et administrateurs du commerçant, solde du compte d'attente, file SUP-08 lue par l'organisateur et le partenaire, agrégats de la plateforme (ADR-338) | Non | Non | Aucune : écart accepté (tests de borne : isolement par opération) |
| OP-N311 | Back-office 14m : **code d'activation du caissier** (secret d'authentification nouveau, empreinte HMAC à clé dédiée) ; activation, PIN et session à la mission E (ORG-12, ADR-339) | Non | Non | Mission E (activation) ; test : code absent des journaux, de l'audit et des réponses rejouées |
| OP-N312 | Back-office 14m : **livraison « au moins une fois »** des e-mails et SMS (doublon possible après un plantage entre envoi et marquage) ; limite sans affaiblissement de sécurité (COM-08, ADR-335) | Non | Non | Mission à proposer : envoi idempotent côté fournisseur |
| OP-N313 | Back-office 14m : **aucun adaptateur SMS réel** : en production, tout processus qui charge `SmsModule` (le `notifier` **et l'API publique**) refuse de démarrer tant qu'aucun adaptateur réel n'a d'essai consigné ; `sms.operator` hors `PRODUCTION_ENABLED_SERVICES` (règle 2 ; COM-08, PLT-09, ADR-340) | Non | **Oui** | Choix du fournisseur par le porteur, adaptateur réel essayé (compte rendu sous `docs/essais/`), puis ajout de `sms.operator` à `PRODUCTION_ENABLED_SERVICES` par une PR relue par une personne ; test : `apps/api/test/unit/notifier/notifier-production.spec.ts` |
| OP-N314 | Back-office 14m : **coffre SMS** (PLT-09, ADR-336, ADR-340) : (a) renforcement de WP02 **non applicable** : `cashless_platform` relit `secret_sealed` (l'essai ouvre le secret pour l'envoyer), le SELECT n'est pas restreint par colonnes ; parade : secret seulement scellé (`enc:v1:`), jamais rendu ; (b) l'essai SMS s'envoie **sous le verrou de ligne** du compte (verrou long avec un fournisseur lent) ; (c) `SmsVaultError` à l'ouverture remonte en 500 générique | Non | Non tant que le fournisseur réel n'existe pas | Avec l'adaptateur réel (OP-N313) : fonction `SECURITY DEFINER` d'ouverture ou d'envoi (restreint le SELECT), envoi hors verrou, code d'erreur dédié ; tests de borne : `consignation-14m.spec.ts` (bloc OP-N314), `sms-vault.spec.ts` |
| OP-N315 | Back-office 14m : **limites fonctionnelles du `notifier`** (COM-08, ADR-340) : le lien des messages mène à l'écran des notifications (`delivery_job` sans `event_id`, pas à l'écran de clôture) ; langue `fr` seule (aucune préférence en base) ; aucune sécurité affaiblie | Non | Non | Mission à proposer : `event_id` sur la livraison et préférence de langue par personne ; test de borne : `apps/api/test/unit/notifier/messages.spec.ts` et `consignation-14m.spec.ts` |
| OP-N316 | Mission W : **état de la chaîne du code en mémoire du processus** (ADR-229) : un accusé `delivered` ou `read` reçu par un AUTRE processus de l'API que celui qui a envoyé le code n'arrête pas la minuterie ; la bascule vers le SMS principal part à 10 s malgré un message remis (un code de plus, jamais un code perdu) ; aucune sécurité affaiblie (ADR-342) | Non | Non | Mission à proposer : accusés partagés (base ou bus) ; test de borne : `apps/api/test/integration/invariants-cloture/consignation-w.spec.ts` |
| OP-N317 | Mission W : **jeton d'accès WhatsApp de longue durée en variable d'environnement** (`WHATSAPP_ACCESS_TOKEN`, jeton d'utilisateur système), sans coffre ni rotation automatique ; secret plus exposé que dans un coffre (comme `SMTP_KEYRING`, ADR-322) ; jamais journalisé ni rendu (ADR-342) | Non | Non | Mission d'hébergement (coffre de secrets) ; tests : `whatsapp-production.spec.ts`, `whatsapp-adapter.spec.ts` |
| OP-N318 | Mission W : **numéro de test du compte développeur Meta** : destinataires à déclarer chez Meta, modèles à faire approuver, débit limité ; aucun message de production tant que `whatsapp` n'est pas dans `PRODUCTION_ENABLED_SERVICES` (aucun essai réel consigné) (ADR-342) | Non | **Oui** (WhatsApp réel) | Essai réel `npm run essai -w @cashless/api -- whatsapp` consigné sous `docs/essais/whatsapp.json`, puis ajout de `whatsapp` à la liste par une PR relue par une personne ; test : `production-enabled.spec.ts`, `whatsapp-production.spec.ts` |
| OP-N319 | Mission W : **livraison « au moins une fois » des notifications WhatsApp** et **corps bruts des statuts conservés 30 jours** (`whatsapp_webhook_receipt`, numéros de destinataires dans le corps, purge bornée à chaque réception) (ADR-343) | Non | Non | Mission à proposer : envoi idempotent ; purge planifiée ; test de borne : `webhook.spec.ts` (rétention), `consignation-w.spec.ts` |
| OP-N320 | Mission W : **OP-N313 N'EST PAS levé** : le SMS (principal, repli, SMS du partenaire) reste factice ; WhatsApp ne remplace le SMS qu'en tête de chaîne ; en production le SMS reste refusé (règle 2) (ADR-342) | Non | **Oui** | Fournisseur SMS choisi et essayé (OP-N313) ; test : `notifier-production.spec.ts`, `production-guard.spec.ts` |
| OP-N321 | Démo locale : **Stripe et Wave réels avec les clés de production de Xaamga Ticket** (coffre fichier `~/.cashless-secrets/coffre-psp`, hors dépôt) sur l'API de démo exposée par ngrok : un compte de démo peut aller jusqu'au paiement réel (ADR-345) | Non | **Oui** (écart de sécurité accepté le 10/12/2026) | Démo sur AWS avec des clés de test, ou fin de la démo locale ; tests : `provider-modes.spec.ts`, `psp-dev-simulation-real-adapter.spec.ts` |
| OP-N322 | Comptes du personnel créés par le back-office (ADR-346) : **compte de service Keycloak `manage-users` sur tout le royaume**, secret en variable d'environnement ; mot de passe provisoire montré une fois et remis à la main ; création sans plafond par les administrateurs d'organisateur ou de partenaire ; aucun essai réel consigné (`identity.keycloak-admin` refusé en production) | Non | **Oui** (écart de sécurité accepté le 10/12/2026) | Coffre et permissions fines limitées au groupe du personnel, invitation (mission E, hébergement) ; test : `staff-accounts.spec.ts` (unitaire et intégration) |
| OP-N323 | Identifiants PSP saisis dans le back-office et déposés par l'API dans le coffre (ADR-348) : **le secret transite par le navigateur et l'API**, l'API **gagne le droit de créer des secrets** (`CreateSecret` sur `psp/*`), secrets orphelins sans nettoyage, pas de réauthentification récente exigée | Non | **Oui** (écart de sécurité accepté le 11/12/2026) | Droit IAM restreint et audité, nettoyage des orphelins, réauthentification (hébergement, connexion du personnel) ; test : `psp-secret-store-write.spec.ts`, `psp-secrets.spec.ts` |
| OP-N324 | Mission C : **clé de chiffrement des photos de reçus « Autre » dans la configuration du processus public** (`RECEIPT_KEYRING`, ADR-352), comme les IBAN ; quiconque lit cette configuration et la base lit les photos | Non | **Oui** (écart de sécurité accepté le 11/12/2026) | Mission d'hébergement : clé tenue par le KMS ; tests de borne : lecture réservée à `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`, démarrage refusé en production sans anneau (`receipt-read.spec.ts`) ; anneau lu par le seul processus public, photos dans S3 (ADR-417) |
| OP-N325 | Mission C : **photo d'un achat « Autre » jamais rapproché ni passé en perte gardée sans limite** (la preuve d'un écart ouvert n'est pas effacée, ADR-352) ; **y compris un achat contre-passé** (ADR-416, accepté le 22/12/2026) | Non | **Oui** (donnée personnelle sans durée maximale) | Porteur, avec le juriste : durée maximale de garde ; puis borne codée |
| OP-N326 | Mission K : **clé de chiffrement des photos de profil dans la configuration du processus public** (`PROFILE_KEYRING`, ADR-354), comme les IBAN et les reçus ; quiconque lit cette configuration et la base lit les photos | Non | **Oui** (écart de sécurité accepté le 12/12/2026) | Mission d'hébergement : clé tenue par le KMS ; tests de borne : démarrage refusé en production sans anneau, photo d'un compte illisible avec l'enveloppe d'un autre, aucun octet de photo dans les journaux |
| OP-N327 | Mission K : **avis écrit du juriste** sur le profil (loi sénégalaise 2008-12, CDP) : sexe et photo, mineurs (aucune condition d'âge à la création), finalité de la ville et du quartier, durée de 395 jours (ADR-353) | Non | **Oui** | Porteur et juriste : avis écrit avant la production |
| OP-N328 | Mission K : **anonymisation du compte festivalier** (numéro, historique nominatif) à l'échéance de `rules.retention_days` : lacune antérieure à K, rendue visible par elle ; K n'anonymise que les champs du profil et laisse le téléphone au compte (ADR-353) | Non | **Oui** (données personnelles conservées sans fin) | Mission à fixer par le porteur ; test : anonymisation du numéro et de l'historique nominatif à l'échéance |
| OP-N329 | Mission K : **cinq routes du personnel hors de la garde d'idempotence RISK-2** (enregistrement d'idempotence hors de la transaction métier), écart accepté par le porteur le 13/12/2026 (ADR-356) | Non | Non | Mission à fixer par le porteur ; test : `RISK2_EXCEPTIONS` (liste fermée de 5) dans `idempotency-guard.spec.ts`, vide à la levée |
| OP-N330 | Mission K : **fonctions DEFINER du personnel (`staff_*`) et `customer_phone_apply` : la base croit l'API sur l'identité de l'appelant** (limite héritée des `ops_*`), consignée à la revue post-fusion le 13/12/2026 (ADR-357) | Non | Non | Mission à fixer par le porteur, avec les `ops_*` ; tests : `tests_execute_grants.sql`, `tests_user_profile_functions.sql` (EXECUTE à `cashless_app` seul) |
| OP-N331 | Mission E : **portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API, contrainte en base inchangée**, écart accepté par le porteur le 13/12/2026 (ADR-358) | Non | Non | Mission à fixer par le porteur ; condition : `role_assignment_role_scope` n'accepte plus `ORGANIZER` pour ces rôles. ; tests : pgTAP `tests_role_scope_bound.sql` (aucune ligne active `ORGANIZER` pour ces rôles ; liste des portées figée) ; Jest : `grantRole` portée `ORGANIZER` → `422`. |
| OP-N332 | Mission E : **compte de service Keycloak élargi à la désactivation, la réactivation et au PIN du personnel**, écart accepté par le porteur le 13/12/2026 (ADR-359) | Non | Non | Mission à fixer par le porteur ; condition : un compte de service par partenaire, ou opérations portées par Keycloak lui-même. ; tests : `staff-accounts.spec.ts` : liste fermée des chemins et méthodes ; essai du royaume : refus sur un compte hors du groupe du personnel. |
| OP-N333 | Mission E : **PIN des caissiers et superviseurs vérifié dans un royaume Keycloak dédié, par échange direct**, écart accepté par le porteur le 13/12/2026 (ADR-360) | Non | Non | Mission à fixer par le porteur ; condition : le terminal s'authentifie lui-même chez Keycloak ; tests : `terminal-realm.spec.ts` : `cashless-terminal-session` et `cashless-terminal-approval` seuls clients à *direct grant*, aucun autre flux ; Jest : essai compté avant l'appel, 0 dépassement sur 20 essais parallèles. |
| OP-N334 | Mission E : **jeton du caissier lié au terminal en base, et non par certificat (RFC 8705)**, écart accepté par le porteur le 13/12/2026 (ADR-361) | Non | Non | Mission à fixer par le porteur ; condition : jetons de personne émis avec `cnf.x5t#S256` et vérifiés. ; tests : Jest : jeton présenté par un autre terminal → `401` ; passerelle : idem sur `edge_staff_session`. |
| OP-N335 | Mission E : **jeton d'approbation signé par Keycloak, liaison à l'action tenue en base**, écart accepté par le porteur le 13/12/2026 (ADR-362) | Non | Non | Mission à fixer par le porteur ; condition : claims `act`/`act_hash` signés par le serveur d'identité. ; tests : Jest : jeton sans liaison, d'une autre action, d'un autre corps ou de la même personne → `403 APPROVAL_INVALID` ; pgTAP : écriture de `approval_token_grant` par fonction DEFINER seule. |
| OP-N336 | Mission E : **valideur sur terminal : `SUPERVISOR` seul** ; la SPEC 2.0 §3.4 admet aussi l'`ORGANIZER_ADMIN`, qui n'a pas de PIN ; écart de forme, sans affaiblissement, décidé par le porteur le 13/12/2026 (`DM-01M9R3YFDDBRMMWMZQAGHPH3SD`) | Non | Non | Mission à fixer par le porteur ; condition : PIN de l'`ORGANIZER_ADMIN` choisi au back-office ; test : `createApprovalToken` pour un `ORGANIZER_ADMIN` → `403` |
| OP-N337 | Mission E : **déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur** (pas de lien vendeur → événement en base), décidé par le porteur le 14/12/2026 (ADR-363) | Non | Non | Mission à fixer par le porteur ; condition : lien commerçant → événement en base ; tests pgTAP : superviseur d'un autre organisateur, partenaire, événement clos, ou personne bloquée elle-même → refus |
| OP-N338 | Mission E : **`staff_mirror_mark_synced` hors de la liste fermée E12**, EXECUTE à `cashless_maint` seul, accepté par le porteur le 14/12/2026 (ADR-364) | Non | Non | Pas de levée prévue ; test : `tests_execute_grants.sql` échoue si un autre rôle reçoit EXECUTE |
| OP-N339 | Mission E : **`staff_mirror_subject`** (sujet Keycloak du miroir lisible par l'API, partenaire de la session seul) hors de la liste fermée E12, accepté par le porteur le 14/12/2026 (ADR-365) | Non | Non | Pas de levée prévue ; tests : `tests_staff_login.sql` (autre partenaire → `NULL`), `tests_execute_grants.sql` |
| OP-N340 | Mission E : **code d'accès du caissier en personne seulement** ; `SMS` et `EMAIL` → `409` (ADR-366), décidé par le porteur le 14/12/2026 | Non | Non | WP14 ou mission W ; condition : `code` facultatif au contrat, file de notification ; test Jest : `SMS`/`EMAIL` → `409`, aucun code émis |
| OP-N341 | Mission E : **déblocage depuis un terminal sans session** (`unlockVendor`, `unlockCashier`) : reste le jeton du `SUPERVISOR` lié en base à l'action, au corps et au terminal, décidé par le porteur le 14/12/2026 (ADR-367) | Non | Non | Pas de levée prévue ; tests : `vendor-unlock.spec.ts`, `cashier-unlock.spec.ts` (jeton d'un autre terminal, d'une autre action → `403 APPROVAL_INVALID`) |
| OP-N342 | Mission E : **mode du PIN d'un vendeur à plusieurs participations** : `SELF_CHOSEN` si toutes les participations non closes le demandent, sinon `GENERATED`, décidé par le porteur le 14/12/2026 (ADR-368) | Non | Non | Pas de levée prévue ; test : `vendors.spec.ts` |
| OP-N343 | Mission E : **`staff_login_state`** (état de connexion du personnel, lecture seule, partenaire de la session) hors de la liste fermée E12, accepté par le porteur le 14/12/2026 (ADR-369) | Non | Non | Pas de levée prévue ; tests : `tests_staff_login.sql`, `tests_execute_grants.sql` |
| OP-N344 | Mission E : **réactivation d'une personne par un `PLATFORM_ADMIN`, bornée aux personnes dont il gère tous les rôles** (aujourd'hui `OPERATOR_ADMIN` seul) : droit ajouté à `user_reactivate`, décidé par le porteur le 15/12/2026 (ADR-371) | Non | Non | Pas de levée prévue ; tests : pgTAP `tests_platform_reactivate.sql` (toute autre cible → `CL001`, sans oracle), `staff-rights-matrix.spec.ts` **Revue post-fusion du 15/12/2026 (DRIFT-1)** : en base, sans session de partenaire (`app.operator_id` vide), `user_scope_check` donne `MANAGES` à un `PLATFORM_ADMIN` pour toute cible ayant un rôle `OPERATOR_ADMIN`, même avec d'autres rôles : la borne ne tient que par l'API, qui pose toujours le partenaire ; **levé le 16/12/2026 par la mission AU (WP02, migration `0134`, renforcement)** : la borne tient en base sans session de partenaire ; test `tests_au_corrections.sql`. |
| OP-N345 | Audit AU-1 : **règlement, clôture et plafonds hors ligne à deux : la règle est tenue par l'API, pas par la base** (comme `EVENT_GO_LIVE`) (ADR-373) | Non | Non | À accepter ou à renforcer par le porteur ; tests : `events/status.spec.ts`, `offline/policy.spec.ts` |
| OP-N346 | Audit AU-3 : **un administrateur d'organisateur peut désactiver définitivement son personnel**, sans seconde personne ni réactivation (ADR-374) | Non | Non | **Sans objet** : remplacé par `disableUser`/`enableUser` de la mission E (reprise de la PR #68, 15/12/2026) |
| OP-N347 | Audit AU-3 : **renvoi d'invitation sans limite de fréquence**, et envoi par e-mail à configurer dans Keycloak (ADR-375) | Non | Non | SMTP avant le premier événement ; limite à revoir ; test : `identity/users.spec.ts` |
| OP-N348 | Mission AU : **lecture des vendeurs par l'`ORGANIZER_ADMIN`** (`listVendors`, `getVendor`) pour les commerçants internes de son organisateur, décidée par le porteur le 15/12/2026 (ADR-377) | Non | Non | Pas de levée prévue ; tests : balayages `x-roles-cases`, `backoffice-isolation-cases`, `vendors.spec.ts` |
| OP-N349 | Mission AU : **recherche d'un compte par identifiant** ajoutée à la liste fermée du compte de service `cashless-terminal`, `bruteForceStatus` retiré (même nombre d'actions), décidée par le porteur le 15/12/2026 (ADR-378) | Non | Non | Pas de levée prévue ; tests : `terminal-admin-bounds.spec.ts` |
| OP-N350 | Mission AU : **`cashless_maint` enregistre un compte miroir retrouvé** (`staff_mirror_register_missing`, limité aux personnes de `staff_mirror_missing`), audit du rattrapage écrit par la base, décidé par le porteur le 16/12/2026 (ADR-379) | Non | Non | Pas de levée prévue ; tests : `tests_au_corrections.sql`, `tests_execute_grants.sql` |
| OP-N351 | Mission AU : **le `MERCHANT_ADMIN` invite, relance et retire les administrateurs de son commerçant** par des opérations dédiées `/merchants/{merchantId}/admins` (MCH-08), décidé par le porteur le 16/12/2026 (ADR-380) | Non | Non | Pas de levée prévue ; tests : balayages `x-roles-cases`, `backoffice-isolation-cases`, intégration de WP16 |
| OP-N352 | Mission AU : **un `MERCHANT_ADMIN` peut encore être attribué sur un commerçant interne par `grantRole`** (ni la base, `user_scope_check` de 0128, ni `grantRole` ne vérifient le type ; ADR-284 : pas d'administrateur propre) ; les opérations MCH-08 de WP16 refusent déjà ce cas (`404`), décision du porteur du 16/12/2026 | Non | Non | Levée par une mission ultérieure (refus dans `grantRole` et/ou garde en base) ; tests : intégration de WP16 (commerçant interne) |
| OP-N353 | Mission AU : **les caisses du superviseur (SUP-09, CU-19) restent à 3 clics** au lieu de deux (NFR-001, SC-003) : la barre ne les propose que depuis une page d'événement ; dette de navigation acceptée par le porteur le 16/12/2026, sans effet sur la sécurité | Non | Non | Mission ultérieure : la coque ou l'accueil SUP-01 connaît l'événement du superviseur ; test : `test/ui/nav/two-clicks.test.ts` (fige 3, échoue si l'écart change) |
| OP-N354 | **TRANCHÉ le 18/12/2026 (audit, D-014 : grand livre créé à l'acceptation du contrat, SPEC §4.4).** À coder par la mission v3. Revue de la spécification v3 : **grand livre créé avec l'événement**, alors que le détenteur des fonds n'est connu qu'à l'acceptation du contrat (`ledger.funds_holder_id` non nul, `Event.ledger_id` requis, `createEvent`) ; conseil : créer le grand livre à l'acceptation | Oui (schéma SQL, `createEvent`) | Oui | Porteur du projet |
| OP-N355 | **TRANCHÉ le 18/12/2026 (audit, D-015 : gardé si même pays et même détenteur du guichet, SPEC §4.2 et §4.4).** À coder par la mission v3. Revue v3 : **`wallet_scope = ORGANIZER`** (un grand livre pour plusieurs événements) face à un contrat, un détenteur et une devise par événement ; conseil : même pays et même détenteur pour tous les événements d'un grand livre d'organisateur | Oui (schéma SQL) | Oui | Porteur du projet |
| OP-N356 | Revue v3 : **pays de l'organisateur et pays de l'événement** (`party.country_code`, `event.country_code`) sans règle entre eux ; un partenaire peut-il opérer dans tous les pays ayant un profil ? | Non | Oui | Porteur du projet |
| OP-N357 | **TRANCHÉ le 18/12/2026 (audit, D-020 : retrait ou refus permis avant `LIVE` si toutes les écritures sont annulées, SPEC §4.3).** À coder par la mission v3. Revue v3 : **retrait ou refus d'un événement déjà accepté qui a des écritures** (préchargements après l'acceptation du contrat) ; jusqu'à quand le partenaire peut refuser (ADR-390) | Oui (`withdrawEventPublication`, `refuseEvent`) | Oui | Porteur du projet |
| OP-N358 | **En partie tranché (phase 3, C-D04-008) : avant `LIVE`, la loi l'emporte et le contrat se renégocie (SPEC §4.3) ; reste le cas d'un événement déjà `LIVE`, au juriste.** Revue v3 : **contrat accepté contredit par une nouvelle version du profil de législation** (ADR-388) | Non | Oui | Porteur du projet, avec le juriste |
| OP-N359 | **TRANCHÉ le 18/12/2026 (audit, D-016 : date annuelle, 31 janvier par défaut, SPEC §4.2 et §12.1).** À coder par la mission v3. Revue v3 : **nature de `uv_deadline`** : date fixe ou délai depuis l'émission (ADR-389) | Oui (réglage de la plateforme) | Oui | Porteur du projet |
| OP-N360 | Revue v3 : **taux UV/devise hors XOF** : 1 UV = 1 FCFA n'est posé que pour la base XOF ; plafonds du profil en UV (ADR-389) | Non | Oui (hors XOF) | Porteur du projet |
| OP-N361 | Revue v3 : **approbation à deux personnes (ADR-74) conservée sur les nouvelles versions de contrat** après un refus (`createEventContractVersion`, action `CONTRACT_VERSION`) ; la retirer affaiblirait un contrôle de sécurité : décision du porteur avant tout codage | Non | Non | Porteur du projet |
| OP-N362 | **TRANCHÉ le 18/12/2026 (audit, D-025 : plafonds en vigueur recopiés dans chaque événement non clos, ADR-393).** À coder par la mission v3. Revue v3 (ADR-393) : **migration des politiques hors ligne existantes** vers le plafond du partenaire par événement (le plafond posé aujourd'hui par partenaire, et le niveau `ORGANIZER` retiré) ; conseil : recopier le plafond du partenaire sur chaque événement existant, et la politique `ORGANIZER` dans chaque événement qui n'a pas sa propre valeur | Oui (migration) | Oui | Porteur du projet |
| OP-N363 | **TRANCHÉ le 18/12/2026 (audit, D-017 : fenêtre, terminal et vendeur contrôlés à la synchronisation, sync_protocol §7.2).** À coder par la mission v3. Revue des ventes : **annulation hors ligne**, le serveur doit-il contrôler la fenêtre de 15 min et le vendeur à la synchronisation ? (`sync_protocol.md` §5.4 et §7.2 ne contrôlent que l'existence de la vente visée ; en ligne la fenêtre est comptée depuis l'enregistrement par la base) | Oui (traitement des lots) | Oui | Porteur du projet |
| OP-N364 | **TRANCHÉ le 18/12/2026 (audit, D-018 : vente acceptée avec anomalie, SPEC §9.6).** À coder par la mission v3. Revue des ventes : **vente hors ligne dont les lignes de catalogue sont invalides** (prix ou taux périmé, somme différente du montant) : accepter avec anomalie, rejeter (`SALE_LINES_INVALID`, commerçant non garanti) ou accepter au montant seul | Oui (traitement des lots) | Oui | Porteur du projet |
| OP-N365 | **TRANCHÉ le 18/12/2026 (audit, déjà tranché par l'ADR-123 : 422 partout ; deux opérations du contrat à corriger).** À coder par la mission v3. Revue des ventes : **code HTTP de `REVERSAL_NOT_ALLOWED` (`CL036`)** : 422 dans le catalogue d'erreurs et `reversePayment`, 409 dans `createSaleReversalRequest` et `validateSaleReversalRequest` | Non | Non | Porteur du projet |
| OP-N366 | **TRANCHÉ le 18/12/2026 (audit, D-019 : en ligne, `LIVE` et `CLOSING` ; SPEC §3.4).** À coder par la mission v3. Revue des ventes : **statuts d'événement où une annulation de vente faite en ligne est refusée** (demande du terminal : `LIVE` seul ; validation : `LIVE` et `CLOSING` ; back-office à deux personnes : rien d'écrit ; §12.1 et `sync_protocol.md` §7.2 : refus dès `SETTLING`) | Oui (`reversePayment`, demandes d'annulation) | Non | Porteur du projet |
| OP-N367 | Revue post-fusion de AU : **recherche d'un bracelet sans lien vers sa fiche** (SUP-06, alors que le poste de supervision renvoie à la fiche pour la réintégration) et **message « Le solde est insuffisant. »** à la confirmation d'un versement sans consigne (défauts trouvés par WP19) | Non | Non | À rattacher à une mission par le porteur ; test à écrire avec la correction (scénarios CU-19 et CU-16) |
| OP-N368 | Revue post-fusion de AU : **le versement au partenaire solde exactement ses droits regroupés (un seul lot à la fois)** et **un lot en Wave est refusé à l'exécution si le grand livre n'a pas de compte Wave** (WP19) | Non | Non | À rattacher à la mission F (calendrier des versements) ou à une mission de finition ; test : scénario CU-16 |
| OP-N369 | Revue post-fusion de AU : **textes et règles à aligner** : clés brutes de la fiche d'un profil de législation, 27 codes d'audit sans libellé, pas d'état « invité » (CU-02), nom attendu absent (CU-06, CU-15), textes de scénario périmés (CU-05, CU-11) ; ADR-377 dit « au moins une participation `INTERNAL` » alors que le code n'exige que l'absence d'`EXTERNAL` pour les vendeurs ; idempotence de `vendor-pin` en mémoire du processus, sans ADR propre | Non | Non | Mission de finition ; corriger l'ADR-377 ou aligner le code avec le test pgTAP lecture contre écriture (ADR-377) |
| OP-N370 | Revue post-fusion de AU : **limites du banc d'audit** : CU-28 (`ISSUANCE_COVERAGE_GAP`, accepté 16/12/2026), CU-10, CU-13, CU-14, CU-29, CU-31 partiels ; écritures directes en base du banc (consignées) ; refus de production de `seed-activite.ts` sans test propre ; `a11y-PLT.json` non résumé | Non | Non | Pas de levée prévue pour CU-28 ; ajouter un test du refus de production du seed |
| OP-N371 | Audit (D-011, ADR-398) : **un seul `ORGANIZER_ADMIN` engage l'organisateur** en acceptant le contrat ; risque accepté par le porteur le 18/12/2026, réduit par la réauthentification récente et le journal | Non | Non | Mission v3 (tests de borne) ; aucune levée prévue |
| OP-N372 | Audit (D-012, ADR-398) : **un seul administrateur actif n'est pas bloqué avant `LIVE`**, seulement averti ; les actions à deux personnes peuvent rester bloquées au règlement ou à la clôture ; risque accepté le 18/12/2026 | Non | Non | Mission v3 (avertissement au back-office) |
| OP-N373 | Audit (D-022, ADR-399) : **événement annulé**, remboursement des soldes payés hors du système décidé, modalités ouvertes : statuts de départ, qui annule, qui paie, type d'écriture, crédits offerts, cautions, ventes déjà faites, bracelets anonymes | Oui (petite mission « annulation ») | Oui | Porteur du projet, avec le juriste |
| OP-N374 | Audit (D-031, ADR-401) : **non-remboursement annoncé par les conditions générales seulement** ; un festivalier anonyme au guichet n'accepte aucune condition ; conditions à rédiger | Non | Oui | Juriste, puis porteur du projet |
| OP-N375 | **Remplacé le 21/12/2026 (ADR-453)** : opérations de l'API pour la copie des données et la fermeture du compte, avec écran dans l'app ; la procédure du support reste pour les cas où l'app n'est pas utilisable. Reste à écrire : le contrat (mission v3) et la procédure de support | Non | Oui | Mission AF (outil), mission v3 (contrat), mission de l'app festivalier |
| OP-N376 | **Levé le 21/12/2026 (ADR-451)** : une recette identique à la production est ajoutée ; le premier essai en configuration réelle se fait en recette, plus en production | Non | Non | Mission d'hébergement : créer la recette |
| OP-N377 | Mission 14o (ADR-410) : **nom des vendeurs de commerçants externes visible par l'organisateur et le superviseur** dans les ventes de leurs événements ; fiche du vendeur toujours fermée (ADR-377) | Non | Oui | Juriste (données du personnel) ; mission **AF** pour l'affichage si l'avis l'exige |
| OP-N378 | Mission RS (ADR-413) : **versement unique préparé par le système et validé par une seule personne de la plateforme** (avant : préparé par une personne, validé par une seconde) ; montant relu et borné au justificatif à la validation ; résultat (payé, échec) toujours à deux personnes | Non | Non | Tests de borne : `tests_payout_schedule.sql`, `payout-schedule.spec.ts`. Mission **HE** (alertes et second facteur), ou demande du porteur : validation à deux remise. **Étendu le 30/12/2026 (ADR-479)** au versement final d'un événement en versement quotidien ; test de borne à écrire par VQ |
| OP-N379 | Mission RS (WP05, ADR-419) : **contre-passation partielle d'un achat « Autre » admise par la base** : elle sort l'achat des écarts et interdit d'en passer le reste en perte ; aucune route de l'API ne contre-passe un `TOPUP_OTHER` | Non | Non | Avant toute route qui contre-passe un achat « Autre » : la refuser, ou garder le reste en écart et borner la perte à ce reste ; un achat rapproché puis contre-passé serait en plus retiré deux fois du plafond de perte d'ADR-426 (refus à tort) ; test pgTAP `tests_receipts_gaps_loss.sql` |
| OP-N380 | Demande du porteur du 22/12/2026 : **archiver les photos de reçus dans un stockage objet qui nous appartient au lieu de les effacer à 90 jours, si la loi le permet** ; tant que l'avis manque, l'effacement à 90 jours reste la règle (ADR-352) | Non | Non | Juriste (finalité, durée maximale, information des personnes, pays d'hébergement), puis mission **AR** |
| OP-N381 | Mission RS (WP14) : **droit du partenaire qui change après la préparation du versement** (contestation, ajustement) : tombé à 0, le versement `PREPARED` reste sans issue ; redevenu positif après un versement `CONFIRMED`, un second est préparé, alors que la SPEC en dit un seul | Non | Non | Porteur : sortie d'un versement périmé et sort du résidu, avant le premier événement `PLATFORM` réel ; un versement ne dépasse jamais le justificatif relu |
| OP-N382 | Mission RS (WP17, ADR-420) : **le seuil d'essais d'un code d'enrôlement révèle qu'il est ouvert** quand le partenaire règle `enrollment_max_failures_per_hour` ailleurs qu'à 6 : code ouvert, 3 à 10 ; inconnu, utilisé ou expiré, 6 ; codes d'environ 60 bits, limite par adresse inchangée ; risque accepté le 22/12/2026 | Non | Non | Mission **HE** : seuil unique pour tous les codes, ou maintien décidé après l'essai d'intrusion |
| OP-N383 | Mission RS (WP17, ADR-420) : **rappels toujours envoyés en français** : aucune langue préférée n'est enregistrée pour le personnel ; les textes en, es, it et pt existent mais ne partent jamais (SPEC §12.1) | Non | Non | Mission suivante sur le compte du personnel : colonne, écriture au contrat, choix dans « Mon compte » |
| OP-N384 | Mission RS (WP10, ADR-420) : **argent reçu après une perte confirmée** : le rapprochement est refusé et signalé, mais la perte reste écrite, à la charge du payeur, faute d'annulation de perte | Non | Oui | Mission PE (annulation d'une perte à deux personnes), avant le premier événement `PLATFORM` réel ; **LEVÉ par la mission PE (ADR-477), dans `main` le 30/12/2026 (PR #94), après relecture confirmée par le porteur** |
| OP-N385 | Mission RS (WP19, ADR-422) : **comptage d'une caisse sans les preuves du terminal**, au back-office, quand le terminal est révoqué : seule la connexion du superviseur prouve la saisie. Bornes testées : terminal révoqué seulement, `SUPERVISOR` de l'événement, un autre superviseur ferme, montant attendu jamais montré, audit `terminal_revoked` ; accepté le 22/12/2026. Écran livré le 22/12/2026 (page de la session de caisse) | Non | Oui | Mission **HE**, à revoir après le premier événement réel (nombre de comptages de ce type au journal d'audit) |
| OP-N386 | Mission RS (ADR-426) : **perte confirmée avant le rapprochement des autres achats** de la même session et du même moyen, quand la fermeture avait un manque : le plafond ne connaît que les rapprochements déjà faits, le payeur peut être chargé en trop. **Tranché par le porteur le 23/12/2026 (ADR-427) : ces achats sont d'abord rapprochés.** À régler à la spécification : deux achats jamais reçus dans la même caisse ne doivent pas se bloquer l'un l'autre. Borne testée : jamais plus que le total déclaré (`tests_cash_close_by_method.sql`) | Non | Oui | Mission PE (avec OP-N384), avant le premier événement `PLATFORM` réel ; **LEVÉ par la mission PE (ADR-477), dans `main` le 30/12/2026 (PR #94), après relecture confirmée par le porteur** |
| OP-N387 | **Levé le 25/12/2026** (mission MU, WP08, WP10, WP11, WP14 ; `tests_psp_settlement.sql`, `psp-settlement.spec.ts`, `psp-settlement-journey.spec.ts`). Constat du 24/12/2026 (mission MU) : **aucune opération n'enregistre le virement d'un PSP vers la banque** (`PSP_SETTLEMENT`, SPEC §5.4). Seul l'outil d'activité simulée l'écrit, par accès direct au moteur. L'argent reçu par carte reste compté chez le PSP et ne peut pas être versé | Non | Non | Suites : OP-N395, OP-N397, OP-N398 |
| OP-N388 | **Levé le 26/12/2026** (tests de refus verts ; relecture par une personne déclarée par le porteur). Écart accepté le 24/12/2026 (mission MU, ADR-430) : un `PLATFORM_ADMIN` atteint une demande d'approbation rattachée à un partenaire, **pour la seule action `PSP_SETTLEMENT`**, avec connexion récente. Risque : un défaut du filtre ouvrirait d'autres demandes. Un test de refus par autre action borne l'écart et reste obligatoire | Non | Non | Mission **MU**, lot WP10. Levée : tests de refus verts et relecture par une personne. Preuves : `psp-settlement-access.spec.ts`, `docs/passation-MU/relecture-humaine.md` |
| OP-N407 | Mission AL : **écriture manuelle au grand livre sur anomalie**, deux `OPERATOR_ADMIN`, débit d'un portefeuille pour la seule vente tardive (droit plus large, ADR-433) | Non | **Oui**, jusqu'à la relecture de son code par une personne (porteur, 26/12/2026) | Porteur du projet (bornes fixées le 26/12/2026) |
| OP-N408 | Mission AL : **compte SMS écrit par le partenaire** quand la plateforme l'autorise, secret scellé sans KMS (droit plus large, ADR-434) | Non | **Oui**, jusqu'à la relecture de son code par une personne (porteur, 26/12/2026) | Porteur du projet (décidé le 26/12/2026) |
| OP-N409 | Mission AL : **contenu des notifications refusées conservé**, 64 Ko, 30 jours, plafonné (donnée plus exposée, ADR-435) | Non | **Oui**, jusqu'à la relecture de son code par une personne et l'avis du juriste (porteur, 26/12/2026) | Porteur du projet (décidé le 26/12/2026) ; juriste pour les données personnelles |
| OP-N410 | Mission AL : **la surveillance coupe des sessions d'autres rôles** applicatifs (droit plus large, ADR-436) | Non | **Oui**, jusqu'à la relecture de son code par une personne (porteur, 26/12/2026) | Porteur du projet (décidé le 26/12/2026) |
| OP-N411 | Montants relus de la base en `Number` (SPEC §5.5, AL-052) | Non | Non | — (consigné, aucune mission) |
| OP-N412 | Mission AL : **droit AWS `kms:DescribeKey`** pour la seule administration des clés (lecture en plus, ADR-440) | Non | **Oui**, jusqu'à la relecture de son code par une personne (règle d'OP-N407 à N410, étendue par l'agent) | Porteur du projet (accepté le 26/12/2026) |
| OP-N413 | **Frais d'activation non prélevés** : aucune opération du central n'écrit `ACTIVATION_FEE` ; toute règle de frais de portée `EVENT` était refusée (422) en attendant (mission AL, WP05). **Levé par la mission AL (WP20, ADR-441)** | Non | Non | Mission AL, lot WP20 (porteur, 26/12/2026 ; ADR-441 et ses précisions du même jour) |
| OP-N414 | Mission AL : **garde du profil de législation plus étroite que la SPEC §4.1**, le propriétaire des tables n'est pas visé (ADR-443) | Non | **Oui**, jusqu'à la relecture de `0153` par une personne | Porteur du projet (accepté le 26/12/2026) |
| OP-N415 | Mission AL : **sous l'autorité de la passerelle (V2)**, ni frais d'activation, ni caution, ni minimum ; passerelle refusée en production en V1 (ADR-304, ADR-441) | Non | Non (bloque la V2) | Mission de la passerelle V2 |
| OP-N416 | Mission AL : **double paiement possible** : un paiement PSP trop faible, rendu à la main sans fermer son anomalie, est crédité si le PSP le notifie de nouveau (ADR-441, point 6) | Non | Non | Porteur du projet (accepté le 27/12/2026) ; consigne d'exploitation : WP19 |
| OP-N417 | **Contre-passation aux lignes libres** : la base n'exige pas que l'annulation soit l'inverse exact de l'écriture annulée (antérieur à AL ; prouvé par la relecture de WP07, sous le rôle applicatif). **Corrigé par WP22** (`0163`, inverse exact et liste fermée, ADR-447) ; relecture par une personne due | Non | **Oui**, jusqu'à la relecture de `0163` par une personne | Mission AL, lot WP22 (porteur, 28/12/2026 ; ADR-447) |
| OP-N418 | Mission AL : **événement sans rien à verser au partenaire** : une vente tardive ou une indemnisation réglée en `SETTLING` n'est pas compensée (« jamais avant le versement », ADR-444) et `CLOSED` reste refusé (`CL019`) | Non | Non | Porteur du projet (accepté le 27/12/2026) ; consigne d'exploitation : WP19 |
| OP-N419 | Mission AL : **annulation d'une vente tardive déjà réglée** : refusée, la vente reste payée et une anomalie reste ouverte ; correction hors du système, au cas par cas (ADR-433) | Non | Non | Porteur du projet (accepté le 27/12/2026) ; avertissement à l'écran : WP09 ; consigne d'exploitation : WP19 |
| OP-N420 | **Écriture de versement sans ordre** : sous le rôle applicatif, un versement s'engage ou se défait par une écriture directe, sans seconde personne (antérieur à AL ; prouvé par la relecture de WP22). **Codé par WP23** (`0164`, ADR-448) ; relecture des fichiers P1, dont `0164`, déclarée faite par le porteur le 29/12/2026 ; levée du point à prononcer par le porteur | Non | **Oui**, jusqu'à la relecture de `0164` par une personne | Mission AL, lot WP23 (porteur, 28/12/2026 ; ADR-448) |
| OP-N421 | **Forme des autres écritures non contrôlée par la base** : une API compromise peut déplacer de l'argent sous un type mal formé (antérieur à AL ; ADR-449) | Non | **Oui** (porteur, 29/12/2026) | Mission FE (porteur, 28/12/2026) |
| OP-N422 | **Règles de frais : lecture et saisie** : le résolveur ignore le payeur, la version la plus basse l'emporte, des règles anciennes non appliquées restent sans voie de fermeture, le back-office propose des valeurs refusées | Non | Non | Porteur du projet (mission à désigner) |
| OP-N423 | **Clés de bracelets, destruction** : clé désactivée avant 0159 jamais programmée, report sans alerte, répliques `mrk-` ; 0161 s'arrête sur une base de démo déjà amorcée | Non | Non | Exploitation (procédure) ; porteur pour le reste |
| OP-N424 | **Écritures manuelles sur anomalie, limites** : pas d'aperçu, motifs incomplets, textes en français, net dû par le commerçant sans recouvrement, anomalie restée ouverte | Non | Non | Porteur du projet |
| OP-N425 | **Relevés, limites** : non paginés, bornes par processus, totaux différents entre deux relevés, pertes en « Autres mouvements », CSV incomplètement neutralisé | Non | Non | Porteur du projet (aucun seuil fixé) |
| OP-N426 | **Vendeurs et PIN, limites** : plafond de 100 non tenu dans tous les cas, retrait sans connexion récente, blocage possible d'un vendeur légitime (gardé) | Non | Non | Porteur du projet |
| OP-N427 | **Guichet et bracelets** : ordre des verrous au dépôt et à la restitution, refus sans liste noire, anomalie invisible à l'organisateur (antérieur à AL) | Non | Non | Porteur du projet |
| OP-N428 | **Compte SMS, limites** (ADR-434) : contrôles absents en SQL brut, SMS déjà pris au retrait, aucun compte réel de la plateforme, facturation non faite | Non | Non (aucun adaptateur réel) | Mission qui branche un fournisseur SMS réel |
| OP-N429 | **Contenus refusés, limites** (ADR-435) : part d'un compte consommable par un tiers, pas de limite de débit, masquage incomplet | Non | **Oui**, avec OP-N409 | Porteur du projet ; limite de débit avec le banc de charge |
| OP-N430 | **Voies de correction absentes** : recharge en espèces saisie par erreur (**levée par RE le 30/12/2026, PR #93**) ; retrait d'un événement accepté (reste ouvert) | Non | **Oui** (porteur, 29/12/2026) | Porteur du projet |
| OP-N431 | **Porteur des frais PSP** lu dans la cascade de configuration, la SPEC §4.2 et l'ADR-391 le placent au contrat | Non | Non | Mission du contrat v3 |
| OP-N432 | **Surveillance des transactions longues, limites** (ADR-436) : scellement sous `cashless_maint`, `application_name` recopié, transaction préparée ignorée, rôle hors préfixe | Non | Non | Porteur du projet |
| OP-N433 | **Back-office et contrat, limites d'écran** : débordement à 390 px, erreurs sans `request_id`, session fermée après 5 minutes sur deux lectures, essais au navigateur non faits | Non | Non | Porteur du projet |
| OP-N434 | **Base migrée par un propriétaire sans droits étendus** (ni superutilisateur ni `BYPASSRLS`) : une base neuve ne migre pas et l'API n'identifie personne (antérieur à AL ; constaté en local, à vérifier sur un vrai RDS) | Non | **Oui, bloque la mise en production** | Porteur du projet et équipe DevOps, avec OP-N133 |
| OP-N435 | **Fragilités des suites de test** : réglage de plafond commun à la base, réplication sensible aux transactions d'une autre base, file des refus qui suppose une base fraîche | Non | Non | Agent |
| OP-N436 | Annulation d'événement (ADR-456) : **délai pour rembourser un bracelet anonyme au guichet** après l'annulation, et preuve de remise du bracelet | Non | Oui | Mission d'annulation d'événement |
| OP-N437 | Remplacement payant d'un bracelet (ADR-458) : **aucun type d'écriture** pour un prix payé en espèces (`ACTIVATION_FEE` débite le portefeuille, `DEPOSIT_TAKEN` est une caution) | Non | Oui | SPEC §5.3 avant le code |
| OP-N438 | Aucune règle sur les mineurs ni sur l'alcool (ADR-458), pas même un affichage : **risque juridique** à connaître ; avis du juriste (`questions_juriste.md`) | Non | Non | Avant l'ouverture |
| OP-N439 | Solde au terminal du vendeur hors ligne (ADR-459) : **le snapshot doit porter le solde du bracelet** ; à vérifier dans `sync_protocol.md` | Non | Oui | Mission hors ligne |
| OP-N440 | Versement quotidien avec réserve de 10 %, décidé **dès le pilote** (ADR-460, ADR-472, porteur, 29/12/2026) contre le versement unique (§11.4, ADR-413) : règles d'argent acceptées le même jour (ADR-473). Reste à réécrire §11.4 et à coder ; d'ici là, versement unique | Non | Oui | Mission VQ, avant le pilote |
| OP-N441 | Pourboires et bonus de recharge (ADR-461) : **schémas d'écriture manquants** (bonus déjà dépensé quand la recharge est annulée, fractionnement pour atteindre un palier, plafond du pourboire, TVA selon le profil) | Non | Oui | Après la mission v3 |
| OP-N442 | Espèces détenues par l'organisateur avant leur dépôt, et compte de cantonnement (ADR-462, ADR-470) : **qui est le titulaire des fonds à chaque étape**, protection en cas de faillite, intérêts éventuels | Oui | Non | Avis du juriste avant l'argent réel |
| OP-N443 | Délai de 48 h avant que le partenaire force l'arrêt des ventes (ADR-463) : proposé, non confirmé | Non | Oui | Mission de clôture |
| OP-N444 | Frais du PSP (ADR-464) : le mode B (frais ajoutés au prix payé) diffère de `psp_fee_bearer = CUSTOMER` (frais retenus sur les UV reçues) : **à clarifier, puis corriger §5.3** | Non | Oui | SPEC §5.3 avant le code |
| OP-N445 | Numéro de pièce complet chiffré (ADR-464) : **avis du juriste**, index aveugle contre les doublons, durée de conservation ; affaiblit la minimisation (accepté par le porteur) | Oui | Non | Avant la production |
| OP-N446 | **Levé par la mission AL (29/12/2026)** : `ADJUSTMENT` n'est plus libre (cas fermés, montant calculé, deux personnes ; ADR-433, SPEC §3.4 et §5.3) | Non | Non | — |
| OP-N447 | Pilote avec un partenaire tiers (ADR-469) : **contrat, formation et astreinte** à préparer avant ; tous les moyens de paiement V1 actifs (écart avec la recommandation) | Non | Non | Avant le pilote |
| OP-N448 | Analyse du circuit de l'argent du 22/12/2026 : **constats ouverts** (création d'UV sans argent vérifié, crédits offerts non financés, versements sans preuve bancaire, perte après verrouillage, structuration) ; analyse détaillée tenue hors du dépôt, qui est public | Oui | Non | Décisions du porteur avant l'argent réel |
| OP-N449 | Priorité de la V2 : non fixée | Non | Non | À fixer par le porteur |
| OP-N450 | Horaires du support de niveau 2 pendant le pilote : non fixés | Non | Non | Avant le pilote |
| OP-N451 | Devise autre que celle du profil (ADR-457) : **reportée après la V1** (porteur, 29/12/2026) ; la V1 garde la devise du profil (§4.1). Sens du taux, écart de change et arrondi à écrire d'ici là | Non | Non | Après la V1 |
| OP-N452 | Annulation d'une recharge en espèces : **tranché le 29/12/2026**, caissier et superviseur (ADR-471), à la place du caissier seul. Codée par la mission RE ; **levée par RE le 30/12/2026, PR #93** (ADR-475) | Non | Oui, avec OP-N430 | Mission RE |
| OP-N453 | Écart de caisse écrit en dette du caissier ou du guichet, à deux personnes (ADR-462) : **§11.2 le passe au payeur du contrat dès la fermeture** ; compte de dette, recouvrement et droit du travail à préciser | Non | Oui | Décision du porteur, puis SPEC §11.2 avant le code |
| OP-N454 | **Achat « Autre » sans voie de correction** : aucune opération de l'API ne permet de corriger ou d'annuler une saisie fausse (hors de la mission RE, ADR-475) | Non | Non (à confirmer par le porteur) | Porteur du projet |
| OP-N455 | **Langue du festivalier inconnue** : le message de correction part en français ; l'envoi WhatsApp réel attend un modèle accepté par Meta (ADR-475) | Non | Non (à confirmer par le porteur) | Porteur du projet |
| OP-N456 | **Preuve du superviseur** : son PIN est vérifié hors de la base ; une API entièrement compromise pourrait fabriquer une validation de correction (ADR-475, comme ADR-362) | Non | Non (limite acceptée et consignée, porteur, 29/12/2026) | Porteur du projet (décidé le 29/12/2026) |
| OP-N457 | **Alerte sur le téléphone du festivalier** : aucun compte Firebase ni Apple, aucun essai réel ; alerte éteinte sans clés, la liste dans l'application marche (ADR-476). Durée de conservation des notifications (12 mois) provisoire | Oui | Non (la liste, WhatsApp ou le SMS préviennent déjà) | Porteur du projet (clés) ; juriste (durée, transfert à un tiers) |
| OP-N458 | **Passerelle (V2) et recharge annulée** : elle compte encore la recharge annulée dans le plafond mensuel | Non | Non (aucun effet en V1) | Mission de la passerelle V2 |
| OP-N459 | **Totaux de recharges des écrans** : écarts antérieurs en ligne, chiffre des espèces changé par RE, correction passée minuit | Non | Non (à confirmer par le porteur) | Porteur du projet |
| OP-N460 | **Achat « Autre » annulé gardé dans l'assiette des frais** (SPEC §5.6), exclu des écrans : question au porteur | Non | Non (à confirmer par le porteur) | Porteur du projet |
| OP-N461 | **Écran des corrections** : filtres incomplets sans le dire | Non | Non | Mission d'écrans |
| OP-N462 | **Superviseur rattaché à l'organisateur** : `404` sur les demandes d'annulation de vente (hors mission, à vérifier) | Non | Non (à confirmer par le porteur) | À désigner |
| OP-N463 | **Réponses du guichet** : codes et traces imparfaits de `correctDeskTopup`, solde de `createDeskTopup` avant la caution due | Non | Non (à confirmer par le porteur) | À désigner |
| OP-N464 | **Capacité de la correction** : attente du pool à 50 demandes simultanées, p95 (NFR-001) à mesurer | Non | Non (à confirmer par le porteur) | HE (banc de charge) |
| OP-N465 | **Envois au festivalier** : doublon possible avec deux instances, commande d'essai Firebase à écrire | Non | Non (à confirmer par le porteur) | HE |
| OP-N466 | **Compte du festivalier** : aucune fermeture n'existe, l'alerte suit le dernier compte connecté au téléphone | Non | Non (à confirmer par le porteur) | Mission de la fermeture de compte |
| OP-N467 | **Numéros du terminal non enregistrés par les routes de caisse** (antérieur à RE) : le guichet paraît « en retard » et retarde `SETTLING` | Non | Oui (avant le pilote) | Mission VQ (décision du porteur du 30/12/2026, ADR-479) |
| OP-N468 | Mission PE (ADR-477) : **achat « Autre » jamais reçu dont le reste imputable est nul** : le payeur a déjà tout supporté à la fermeture, aucune perte n'est à écrire, et l'achat reste dans la liste des écarts sans argent en jeu | Non | Non | Aucune. **TRANCHÉ le 30/12/2026 (ADR-479) : gardé ainsi** |
| OP-N469 | Mission PE (ADR-477) : **argent « Autre » arrivé après `RECONCILING`** : la perte ne s'annule plus, le payeur la garde dans les comptes | Non | Non (à confirmer par le porteur) | Mission VQ (décision du porteur du 30/12/2026, ADR-479) |
| OP-N470 | **Perte simple « Autre » : la base ne relit pas la demande approuvée** (antérieur à PE) : elle accepte la perte avec les deux personnes de l'écriture, sans relire la demande ni leurs rôles ; l'API le fait | Non | Oui (avant le pilote) | Mission VQ (décision du porteur du 30/12/2026, ADR-478) |
| OP-N471 | **TRANCHÉ le 30/12/2026 (ADR-478) : règle voulue, le total déclaré fait foi.** Mission PE : argent « Autre » arrivé au-delà du total déclaré au comptage, la charge écrite à la fermeture reste au payeur | Non | Non | Aucune |

Les points sont détaillés aux sections 2 (points non bloquants), 6 (reportés) et 9 (questions de la revue n° 2). OP-N21 à OP-N37 viennent de la revue de cohérence du 30 septembre 2026 (§8) : OP-N21 à OP-N35 sont tranchés, ainsi qu'OP-N38, né de la décision OP-N28 (§5) ; OP-N36 et OP-N37 sont reportés (§6). Aucun ne bloque le code. Q1 à Q6 viennent de la revue n° 2 du 2 octobre 2026 (§9) : toutes sont tranchées (ADR-72 à ADR-77).

---

## 1. Points qui bloquent le code

Aucun depuis le 2 octobre 2026 (OP-B1 : ADR-70 ; OP-B2 : ADR-66).

### OP-B3 — Régime réglementaire de l'argent : refonte des specs (ouvert le 30/11/2026)

- **Constat** : le modèle de crédits prépayés stockés repose sur l'exemption « réseau limité » (SPEC §6.5, ADR-48,
  acceptée **sous condition** d'avis juridique). Selon le porteur, ce modèle tombe sous la réglementation de la
  monnaie électronique (BCEAO) : les opérations ne peuvent pas se faire comme prévu. ADR-48 notait déjà que
  l'existence d'une exclusion « réseau limité » dans l'instruction BCEAO n° 001-01-2024 n'était pas établie.
- **Bloque le code** : oui, pour tout ce qui touche aux soldes, recharges, paiements, remboursements, casse,
  versements et clôture. Ne bloque pas les domaines indépendants (identité, rôles, bracelets, terminaux, passerelle
  hors écritures, audit, infrastructure), à confirmer par l'analyse d'impact.
- **Bloque la production** : oui.
- **Qui décide** : le porteur (refonte des specs), avec le juriste.
- **En attendant** : mission 11c (résolutions des anomalies d'argent) **en pause** (voir
  `docs/passation-11c/fiche-implementation.md`) ; aucune nouvelle mission sur l'argent avant les nouvelles specs.
  Analyse d'impact : `docs/ANALYSE-IMPACT-REGLEMENTAIRE.md`.
- **Levée** : nouvelles specs publiées, ADR qui remplace ou modifie ADR-48, puis mise à jour de `SPECIFICATION.md`,
  `PRD.md` et `PROMPTS-A-ENVOYER.md`.
- **État au 01/12/2026** : nouvelles specs reçues (SPEC 2.0, 30/11/2026), entrées comme cible sans valeur normative
  (`docs/archive/SPECIFICATION-2.0-CIBLE.md`, ADR-307) ; ADR-48 (réseau limité) gardé par la SPEC 2.0, sous la même condition
  d'avis juridique ; le portefeuille de l'app et tout mode de l'app autre que `NONE` restent fermés en production sans
  l'avis écrit du juriste. Missions de la refonte : A à I (`PROMPTS-A-ENVOYER.md`). La levée de « bloque le code »
  pour ces missions reste à confirmer par le porteur ; `ANALYSE-IMPACT-REGLEMENTAIRE.md` revalidé contre la SPEC
  2.0 le 01/12/2026 (§8).
- **Décision du porteur du 01/12/2026** : « bloque le code » **levé pour les missions A à I** de la refonte, qui suivent
  la SPEC 2.0 (`PROMPTS-A-ENVOYER.md`) ; **bloque la production : toujours Oui** jusqu'à l'avis écrit du juriste (seul
  le mode `NONE` de l'app en production d'ici là). Ordre retenu : A, puis B.
- **Décision du porteur du 03/12/2026** : la levée de « bloque le code » vaut aussi pour la **mission J** (conversion en
  UV, ADR-313) ; bloque la production : toujours Oui.

## 2. Points qui ne bloquent pas le code

### OP-N3 — Casse, taxes, caution acquise, correspondance SYSCOHADA

- **Questions.** La casse est-elle légale, après quel délai, et au profit de qui ? Taux et fait générateur des taxes sur frais et commissions ? Une caution acquise est-elle taxable ? La correspondance comptable indicative est-elle juste ?
- **Recommandation.** Coder avec les hypothèses actuelles, qui sont toutes paramétrables, puis faire valider par un expert-comptable SYSCOHADA avant la production. Questions détaillées : §3 (expert-comptable ; casse aussi au juriste).
- **Casse tranchée le 2 octobre 2026** (ADR-67) : réversible pendant 5 ans après le verrouillage ; reste à confirmer par l'expert-comptable et le juriste (si la date limite suffit : `late_claim_years = 0`).
- **Défaut codé.** TVA 18 % TTC ; casse à `refund_deadline`, partagée selon le contrat, réversible 5 ans ; caution acquise sans taxe ; `account_mapping` indicatif. **Bloque la production.**

### OP-N9 — Contestations de paiement par carte

- **Question.** Qui supporte une recharge par carte contestée quand le portefeuille est déjà dépensé ?
- **Options.** A : l'organisateur. B : le partenaire. C : selon le contrat. D : selon le contrat, avec une part au commerçant.
- **Recommandation.** C, l'organisateur par défaut, avec 3-D Secure obligatoire, un plafond de recharge par carte et par jour, et une alerte quand plusieurs cartes rechargent le même portefeuille. Le contrat doit porter la partie qui supporte les contestations.
- **Statut.** **Tranché le 2 octobre 2026** (ADR-77) : option C (selon le contrat, organisateur par défaut, avec 3-D Secure, plafond par carte et par jour, alerte multi-cartes) ; contestation tardive écrite dans le grand livre verrouillé.
- **Codé.** Le portefeuille est débité jusqu'à son solde et bloqué ; le reste va au compte de pertes de la partie désignée par `contract.chargeback_bearer`.

### OP-N11 — Région d'hébergement AWS

- **Préalables.** Mesurer la latence depuis Dakar vers Paris, l'Irlande, Milan et Le Cap, sur les réseaux Orange, Free et Expresso (protocole du banc). Obtenir l'avis d'un juriste sur la localisation des données (CDP, BCEAO).
- **Critère ajouté le 1er octobre 2026.** La région retenue DOIT proposer PostgreSQL 17 sur AWS RDS (ADR-55).
- **Statut.** Provisoire le 1er octobre 2026 : Paris (`eu-west-3`), ADR-65, à confirmer après ces deux préalables. La seconde région des sauvegardes reste à choisir.
- **Défaut codé.** Région paramétrable par partenaire, sauvegardes dans une seconde région. **Bloque la production.**

### OP-N12 — Durées de conservation des données

- **Question.** Combien de temps garder les historiques des festivaliers identifiés, pays par pays ?
- **Défaut codé.** Écritures comptables : 5 ans (à confirmer) ; données personnelles anonymisées 13 mois après la dernière activité. Paramètre `rules.retention_days`. **Bloque la production.**

### OP-N13 — Algorithme de signature des snapshots

- **Question.** Ed25519 si AWS KMS le propose dans la région retenue, sinon ECDSA P-256.
- **Défaut codé.** ECDSA P-256 (`ECC_NIST_P256`) ; l'algorithme et `key_id` sont dans l'en-tête, pour changer sans rupture. L'agent vérifie la disponibilité d'Ed25519 et ouvre une PR s'il est disponible.

### OP-N41 à OP-N47 — Dettes de sécurité de la mission des bracelets (13 octobre 2026)

Règle du projet (`CLAUDE.md`, « Écarts qui affaiblissent la sécurité ») : chaque écart accepté est nommé ici, avec son
risque, sa garde, ce qui le lève et la condition de levée. Les décisions correspondantes sont dans `DECISIONS_ADR.md`
(ADR-83 à ADR-92) : OP-N41, OP-N42, OP-N43 → ADR-88 ; OP-N44 → ADR-84 ; OP-N45 → ADR-83 ;
OP-N46 → ADR-85 ; OP-N47 → ADR-87.

Missions de levée d'OP-N41, OP-N44, OP-N45 et OP-N46 (15 octobre 2026, ADR-101) : proposées par
l'agent et
**confirmées par le porteur le 15/10/2026**, en remplacement de « porteur du projet » ou «
exploitation », qui ne sont pas des missions du découpage. Raisons :
- OP-N41 → mission 7 : première mission qui a besoin d'un vrai KMS pour autre chose que les bracelets (signature des
  snapshots, vérification d'Ed25519 dans KMS, OP-N13) ; l'adaptateur AWS des quatre ports s'y écrit avec celui de la
  signature, une fois la région arrêtée (OP-N11).
- OP-N44 → mission 5 : même correction de droits d'exécution sur les fonctions du schéma de référence que celle
  d'OP-N59 (`post-roles.sql`, générateur `gen_tests.py`), déjà confiée à la mission 5 (ADR-96).
- OP-N45 → mission 13 : l'aiguillage des routes relève du déploiement ; la recette V1 monte l'environnement proche de
  la production et y passe le test de cloisonnement sur toutes les routes.
- OP-N46 → mission 12 : elle ne part qu'après la validation de la puce sur de vrais bracelets (actions 1 et 2), qui
  fournit la clé publique NXP et des signatures réelles ; elle lit `READ_SIG` à chaque passage.

| Point | Dette | Risque si elle atteint la production | Garde en place | Levée par | Condition de levée |
|---|---|---|---|---|---|
| OP-N41 | Le service de clés est un faux (`apps/api/src/kms/fake-kms.ts`) : ses clés se dérivent d'une graine écrite dans le code | Tous les mots de passe de bracelets calculables par quiconque lit le code | Le faux refuse de se construire en production et la garde de démarrage refuse un processus qui le porte (`production-guard.spec.ts`) | **Mission 12b** (déplacée de la mission 7 le 29/10/2026, ADR-138) : adaptateur AWS KMS, une fois la région et les comptes arrêtés (OP-N11) (confirmé par le porteur le 15/10/2026 ; ADR-101) | Les ports `MacPort`, `DataKeyPort`, `DecryptPort`, `KeyAdminPort` ont une implémentation AWS, avec un rôle IAM par processus (§3.2) |
| OP-N42 | L'identité du terminal est un faux qui croit des en-têtes ; aucune requête de terminal n'est signée | Quiconque se dit terminal obtient le mot de passe d'un bracelet et enregistre des lectures ; rejeu et falsification d'une lecture | Même garde de production ; le terminal annoncé est toujours relu en base (statut, partenaire) | Mission 5 (terminaux) | `DeviceIdentityPort` vérifie le jeton d'appareil, le mTLS et la signature de chaque requête ; le faux n'est plus câblé hors des tests |
| OP-N43 | L'identité du festivalier est un faux qui croit des en-têtes (routes concernées complétées par le plan de la mission 5b, 22/10/2026 : `payPaymentRequest`, `createCustomerQrToken` ; 10/11/2026 : lectures `getMe`, `listMyWallets`, `listMyWalletTransactions`, `listMyMedia`, test `customer-app/me.spec.ts`) | Rattachement d'un bracelet à solde nul par un tiers qui connaît son code ; paiement QR depuis l'app impossible en production tant que le faux reste seul | Même garde de production ; le compte annoncé est relu en base ; un bracelet approvisionné exige toujours la confirmation au guichet | Mission 10 (app festivalier) | `CustomerIdentityPort` vérifie un jeton de compte festivalier ; le faux n'est plus câblé hors des tests | **Mise à jour du 10/11/2026 :** le jeton de compte est livré (`TokenCustomerIdentity`, ADR-180). En production l'identité par jeton ne croit plus les en-têtes (`production-guard.spec.ts`) ; hors production, les en-têtes ne sont admis que sans `Authorization` (un Bearer invalide donne 401, jamais de repli). Le démarrage en production reste refusé par le faux envoyeur de codes (OP-N120). **Mise à jour du 20/11/2026 (mission 10a) :** l'identification au guichet (ADR-227) et la rotation du secret des codes (OP-N47, ADR-228) sont livrées ; il reste l'envoi réel du code (OP-N120, mission 12b).
| OP-N44 | Les rôles `cashless_tagkeys`, `cashless_perso`, `cashless_tagcheck`, `cashless_keyadmin` héritent de `PUBLIC` le droit d'exécuter les fonctions d'API du schéma de référence (même limite que `cashless_platform`, ADR-80) | Un processus des clés compromis peut appeler ces fonctions pour un partenaire dont il pose l'identifiant — ni plus ni moins que le rôle de l'API publique | Aucun droit direct sur les tables du grand livre (`tests_media_roles.sql`) ; chaque fonction commence par `assert_tenant` | **Mission 5**, avec OP-N59 : modification du générateur de la suite de référence du kit (`gen_tests.py`) (confirmé par le porteur le 15/10/2026 ; ADR-101) | La suite de référence n'exige plus `EXECUTE` pour `PUBLIC` ; les droits d'exécution sont accordés rôle par rôle |
| OP-N45 | Les routes de la mission sont servies par trois processus (`x-process` du contrat) ; rien, dans le dépôt, n'aiguille une requête vers le bon | Une route de clés exposée par erreur sur l'API publique répondrait 404 (elle n'y est pas chargée) ; le risque est une indisponibilité, pas une fuite | Test d'isolation : chaque opération n'est servie que par son processus | **Mission 13** (recette V1) : aiguillage décrit et vérifié sur l'environnement de recette (confirmé par le porteur le 15/10/2026 ; ADR-101) | L'aiguillage par chemin est décrit et déployé ; `POST /media/auth-keys` et `/media-personalizations` n'atteignent que leur processus |
| OP-N46 | À la personnalisation, la signature d'originalité NXP est vérifiée par le poste, pas par le serveur, qui n'en garde que l'empreinte (comparée à chaque lecture) | Un poste compromis enregistre une puce contrefaite comme authentique | Rôle `PERSONALIZER` dédié ; toute personnalisation est tracée avec son auteur | **Mission 12** (app terminal), avec l'auditeur sécurité (ADR-44) (confirmé par le porteur le 15/10/2026 ; ADR-101) | Le kit fournit la clé publique NXP et des vecteurs de signature, et le serveur vérifie lui aussi |
| OP-N47 | Changer `CLAIM_CODE_HMAC_KEY` invalide toutes les empreintes de codes existantes ; aucune procédure de rotation | Une fuite de ce secret ne se répare qu'en réimprimant les codes | Le secret est hors de la base, obligatoire en production, 32 octets au moins | **Mission 10** (app festivalier) : proposée par l'agent le 16/10/2026, **à confirmer par le porteur** (ADR-104) ; elle reprend les flux qui lisent ces empreintes (rattachement, code de confirmation, consultation anonyme) | **Ancienne condition, écartée par la décision du porteur du 20/11/2026 :** une procédure de rotation (double empreinte pendant une période) est écrite et testée : un code émis sous l'ancien secret se rattache pendant la période, plus après. **LEVÉ le 20/11/2026 par la mission 10a, par une rotation immédiate (aucune période de double empreinte).** Mécanisme réel : `CLAIM_CODE_HMAC_KEY_VERSION` ; colonnes `media.claim_key_version`, `claim_code.key_version`, `media_claim.key_version` et signatures versionnées (migration `0097`) ; une empreinte d'une autre version compte comme absente ; démarrage de l'API refusé si la version est inférieure à `claim_key_version_max()` ; `reissue_claim_codes` et `reissuable_media` ; rôle `cashless_claimadmin` (`post-roles.sql` §14) ; commande `apps/api/src/cli/reissue-claim-codes.ts` ; procédure `docs/procedure-rotation-codes-rattachement.md`. **Test de levée :** `apps/api/test/integration/media/claim-rotation.spec.ts` (ancien code refusé comme inconnu, NFR-002), `apps/api/test/integration/cli/reissue-claim-codes.spec.ts` (« SC-003 »), `packages/ledger-sql/tests/tests_claim_key_version.sql`. **Test de borne inversé :** un ancien code ne se rattache plus après la rotation (l'ancienne condition exigeait qu'il se rattache pendant la période) ; ces mêmes tests échouent si une période de double empreinte réapparaît. **Mutations :** voir ADR-228 et `docs/passation-10a/preuves.md` (FR-007, FR-008). Limites : OP-N167 |
| OP-N81 | Les PSP et le coffre des secrets sont des faux (un par fournisseur, `apps/api/src/psp/`) : un faux PSP produit des notifications signées avec des secrets de test | Crédits de portefeuille fabriqués par quiconque connaît le faux ; secrets de test au lieu de secrets par détenteur des fonds | Chaque faux porte `isFake` ; `assertProcessIsSafe` refuse le démarrage en production (processus public et `psp-poller`), test `production-guard.spec.ts` | Mission « Adaptateurs PSP réels » | Adaptateurs essayés contre le bac à sable de chaque PSP, coffre AWS réel, faux retirés de la production (ADR-131). 12b-1 (ADR-237) : adaptateurs Wave, PayDunya, Stripe et coffre écrits, en attente de l'essai ; Orange Money reste à la 12b |
| OP-N83 | CORRIGÉ en cycle 2 de WP14 (migration `0042`) : `wallet.other_block` tenu par le déclencheur `wallet_block_cause_guard` ; le déblocage « contestation » refuse (CL029) dès qu'une autre cause est active, quel que soit l'ordre | Un chemin de blocage qui écrirait `ACTIVE` lui-même lève aussi la contestation (comportement voulu : une personne habilitée de l'autre cause) | `unblock_wallet` refuse si `other_block` ; `block_wallet_after_chargeback` ne marque pas si `other_block` ; `tests_psp_topups.sql` (perte puis contestation, contestation puis perte, cause tierce puis deux contestations) ; `wallet-unblock.spec.ts` | Mission 13 (revue) | Un futur chemin de blocage (perte, fraude) à relire : il doit écrire `BLOCKED` sans annoncer l'origine « contestation » |
| OP-N84 | LEVÉ le 29/10/2026 (WP14 cycle 2, décision du porteur) : `take_deposit(uuid,uuid)`, `refund_deposit(uuid,uuid)`, `refund_cash_due(...)` retirées de `post-roles.sql` (section 4) ; le moteur passe par `take_deposit_for_session`, `refund_deposit_for_session`, `refund_cash_due_for_session` et, sans compte désigné (mode `FROM_BALANCE`), par `take_deposit_from_balance` / `refund_deposit_from_balance` (0041) | Aucun : droit plus étroit que celui retiré | `tests_cash_psp_rights.sql` (`[A8-DETTE levée]` : EXECUTE refusé), `tests_execute_grants.sql`, `engine.spec.ts` (compte désigné refusé) | Levé | Aucune ; fonctions à faire relire par une personne |
| OP-N85 | Reprise de la caution due : faite à l'écriture d'un crédit suivant, jamais seule | Un bracelet crédité sans sa caution due prise tant qu'aucun autre crédit n'arrive | Le travailleur de reprise (WP12) rejoue l'événement ; la caution est idempotente | Mission 13 (recette V1) | Reprise des cautions `DUE` par le travailleur, avec un test qui tue le processus entre COMMIT et `afterCommit` |
| OP-N86 | `psp_poll_candidates` et `psp_events_to_retry` (toutes les recharges et notifications, tous partenaires) exécutables par `cashless_app` ; `psp-poller` sous `cashless_app` ; INSERT direct sur `anomaly` | Le processus public, si compromis, lit les recharges et notifications de tous les partenaires et écrit des anomalies arbitraires | `tests_cash_psp_rights.sql` (liste exacte des rôles qui exécutent les deux fonctions ; liste exacte des rôles ayant INSERT sur `anomaly`) | Mission 13 | Rôle dédié au `psp-poller` ; les deux fonctions et l'INSERT sur `anomaly` retirés à `cashless_app`, remplacés par une fonction de la base ; tests de borne inversés |
| OP-N87 | Garde « aucune espèce sans session » (`posting_cash_desk_guard`, 0036) : `IF NOT FOUND THEN RETURN NEW` si la lecture de `cash_desk` ne voit rien | Propriétaire de la fonction soumis à la RLS : la garde laisse passer une écriture en espèces sans session | `tests_cash_psp_rights.sql` (le propriétaire de la fonction est superutilisateur ou BYPASSRLS) | Mission 13 | Rôle propriétaire vérifié au déploiement, ou garde qui refuse quand la recherche est impossible ; fichier à faire relire par une personne |
| OP-N88 | Lecture des soldes avant `post_transaction` : `PURCHASE` sans verrou ; `CHARGEBACK` verrouillé par `wallet_topup_headroom` | Paiement par bracelet refusé à tort (« Solde interdit ») quand une dépense simultanée du même portefeuille passe entre la lecture et l'écriture ; interblocage possible, faible, pour la contestation (RETRY) | `chargeback-concurrency.spec.ts` (cas déterministe : contestation aboutie malgré une dépense validée entre lecture et écriture) ; aucun test pour `PURCHASE` | Mission 13 | Fonction SQL dédiée de verrouillage ordonné, test déterministe pour `PURCHASE` |
| OP-N89 | `SignPort` et `DataKeyPort` du processus des snapshots en faux (mission 7) | Snapshots signés par une clé dérivée d'une graine du code : faux snapshots acceptés par les terminaux | Faux refusé au démarrage en production (`createKms`, `assertProcessIsSafe`) ; `403 OFFLINE_NOT_ALLOWED` sans clé `ACTIVE` | Mission 12b | Adaptateur AWS KMS (`kms:Sign`, `GenerateDataKey`, `Decrypt`), rôle IAM par processus, garde levée pour ces ports seulement |
| OP-N90 | Numéro de lot laissé sans résultat final (`offline_batch_retry`) | Numéro jamais renvoyé : vente non écrite sans trou `SEQ_GAP` | Trace écrite par la base dans la transaction de l'opération ; clôture du lot refusée sans elle ; alerte à 24 h | Mission 13 (revue) | Aucune trace ouverte de plus de 24 h en recette ; test de borne inchangé |
| OP-N91 | Lecture inter-partenaires des imports en cours par `cashless_app` ; deux `EXECUTE` de plus pour le signataire | Fuite de l'existence d'un import d'un autre partenaire si l'API était compromise ; signataire qui jette un brouillon valide | Fonction qui ne rend que `(import_id, operator_id)` ; traitement ensuite sous RLS ; jeter n'efface rien de publié et le brouillon est reconstruit | Mission 13 (revue) | Listes d'`EXECUTE` figées inchangées ; colonnes rendues inchangées |
| OP-N100 | Clés de la passerelle (stockage matériel, autorité des passerelles) simulées par des faux jusqu'à la mission 12b ; la passerelle n'est pas utilisable en production avant | Faux de développement des ports `HARDWARE_KEYSTORE` et `EDGE_CA` : clé de signature et clé d'accord lisibles sur le disque ou en mémoire | Faux refusé au démarrage en production, un test par faux (`NestFactory` réel) | V2 de la passerelle (ADR-304) | Adaptateurs réels essayés ; faux retirés ; preuves NFR-009 refaites |
| OP-N101 | Jetons d'appareil de la passerelle signés par une clé propre, valables sur elle seule | Secret de signature de jetons sur un mini-PC de site, hors du KMS central | Jeton refusé au central (`kid`, `aud`) ; clé qui ne signe que l'audience de la passerelle | V2 de la passerelle (ADR-304) | Clé dans un module matériel non exportable ; rotation de `kid` éprouvée |
| OP-N102 | Renouvellement du jeton d'appareil sans rotation du jeton de rafraîchissement sur la passerelle | Pendant `EDGE`, un jeton de rafraîchissement volé n'est pas détecté ; empreintes de jetons de rafraîchissement stockées sur le site | Empreinte vérifiée avec le certificat et la preuve de possession ; aucun nouveau jeton de rafraîchissement ; rotation forcée au retour | V2 de la passerelle (ADR-304) | Renouvellement avec rotation et canal d'inscription du nouveau jeton au central |
| OP-N103 | Jeton de personne expiré toléré au guichet de la passerelle, 12 h après la bascule, avec `exp >= activated_at` ajouté | Compte révoqué pendant la coupure qui agit jusqu'à 12 h ; horloge reculée pendant un arrêt | Un test par condition de la tolérance ; refus à 12 h + 1 s ; audit versé au central | V2 de la passerelle (ADR-304) | Jeton de coupure délivré par le central à l'ouverture de session |
| OP-N104 | Ventes `EDGE_ONLINE` sans signature du terminal : perte maximale `min(soldes ; T × H × plafond horaire ; passages réels × plafond par vente)`, valeurs des plafonds à soumettre | Passerelle compromise qui rejoue de vraies lectures de bracelet sous les plafonds | Preuve du bracelet, plafonds, rognage au solde central, alerte ; scénario de passerelle hostile | V2 de la passerelle (ADR-304) | Signature du terminal relayée, ou plafonds validés et mesurés |
| OP-N105 | Inscription d'une passerelle par une seule personne, alerte et délai avant les mots de passe | Une personne inscrit une passerelle à sa clé d'accord et obtient les mots de passe de l'événement | Alerte immédiate ; délai ; rien pour une `STANDBY` non promue | V2 de la passerelle (ADR-304) | Approbation à deux à l'inscription |
| OP-N106 | Purge des secrets du site : mini-PC volé avant la purge | Machine volée avant la clôture ou avant l'ordre de purge : secrets lisibles | Purge automatique à la clôture et manuelle à deux ; test de canari sous toutes ses représentations | V2 de la passerelle (ADR-304) | Données au repos chiffrées sous une clé matérielle détruite à la révocation |
| OP-N107 | Passerelle perdue : pas de rejeu automatique des activations et cautions, anomalie `EDGE_REPLAY_FAILED`, résolution à deux | Activations et cautions non reversées après reprise forcée, rétablissement manuel | Anomalie sur toute référence inconnue ; opérations rejouées reconnues par la clé du terminal | V2 de la passerelle (ADR-304) | Procédure de rétablissement éprouvée |
| OP-N108 | Recharge espèces au rejeu : dépassement temporaire d'un plafond réglementaire, à signaler au juriste | Solde local au-dessus d'un plafond réglementaire entre la recharge locale et son rejeu | Jamais de rejet pour un plafond : deux parts, anomalie `CASH_TOPUP_OVER_LIMIT` | V2 de la passerelle (ADR-304) | Avis écrit du juriste |
| OP-N109 | « Même moteur » (SPECIFICATION §9) devient « mêmes modules » : base locale à schéma réduit | Deux implémentations de calcul si le paquet partagé est contourné ; texte de la spécification en retard | Test d'architecture de `shared-rules` ; mêmes scénarios de référence | V2 de la passerelle (ADR-304) | Texte de §9 aligné |
| OP-N110 | `STALE` persisté seulement si l'époque est confirmée ou plausible (au plus +2) ; levée locale à deux | Une époque forgée à `epoch + 1` ou `+ 2` arrête les débits jusqu'à la levée locale (disponibilité) | En-tête forgé à 9999 sans arrêt ; levée à deux personnes distinctes auditée | V2 de la passerelle (ADR-304) | Époque signée par le central dans la requête, ou canal de contrôle toujours disponible |
| OP-N111 | Base locale de la passerelle : le rôle unique `edge_app` peut couper les déclencheurs ou supprimer les tables d'autorité, de file et d'audit | Un code compromis ou un accès au rôle sur le mini-PC efface l'audit ou fausse l'époque d'autorité sans trace locale | Déclencheur `BEFORE TRUNCATE` (TRUNCATE refusé, testé) ; test qui liste les droits DDL d'`edge_app` et échoue si un autre rôle les reçoit | V2 de la passerelle (ADR-304) | Propriétaire des migrations distinct du rôle d'exécution, sans droit DDL |
| OP-N112 | Ordres à deux personnes : une même personne détenant les deux clés de site n'est pas détectable | Levée locale de `STALE` ou purge faite par une seule personne | Outil d'enrôlement : deux titulaires nominatifs distincts exigés ; procédure d'exploitation | V2 de la passerelle (ADR-304) | Clés sur supports personnels avec identification forte, hors mission 8 |
| OP-N113 | Clé TLS client de la passerelle vers le central en fichier, jusqu'à la mission 12b | Une copie du disque du mini-PC permet d'usurper la passerelle auprès du central jusqu'à la révocation de son certificat | Démarrage refusé si le fichier ou son répertoire sont plus larges que 0600 ou si c'est un lien symbolique ; clé distincte de la clé `batch` ; jamais journalisée | V2 de la passerelle (ADR-304) | Poignée de main signée par le composant matériel (fournisseur OpenSSL/PKCS#11 ou proxy mTLS) ; fichier refusé |
| OP-N114 | Retour de l'autorité au central : une seconde demande `CENTRAL` à autre clé abandonne le rendu en cours | Un double clic ou un `OPERATOR_ADMIN` malveillant arrête le retour (disponibilité ; le grand livre reste `EDGE`, aucune double dépense) | Abandon audité ; réservé à `OPERATOR_ADMIN` ; test du comportement | Back-office (hors mission) | Confirmation explicite côté interface, ou champ dédié au contrat |
| OP-N115 | Travailleur des colis de mots de passe (WP15) : `edge_media_to_pack` rend au plus 200 bracelets par page, sans curseur ; les bracelets illisibles sont écartés et journalisés une fois, mais une page de 200 illisibles arrête le service de la passerelle | Bracelets lisibles au-delà de ces 200 jamais servis à la passerelle (disponibilité : ventes refusées sur ces bracelets en mode `EDGE`), sans alerte du colis manqué | Message de journal « page entièrement illisible » ; bracelet illisible = défaut de personnalisation, rare | Mission 12b | Curseur dans `edge_media_to_pack` (migration correctrice) et alerte au central ; test d'une page de 200 illisibles suivie de bracelets lisibles |
| OP-N116 | **LEVÉ le 19/11/2026 (mission 11a)** : Outil d'inscription des passerelles (WP15) : `register --ledger` n'est pas vérifié contre l'événement (aucune fonction de lecture pour `cashless_edgeadmin`) | Grand livre erroné écrit dans le fichier d'enrôlement : la passerelle ne se synchronise pas (disponibilité, aucune fuite) | Échec visible à la première synchronisation ; procédure de site | Mission 11a | Contrôle du grand livre par l'outil (lecture étroite) ou grand livre rendu par l'inscription |
| OP-N117 | LEVÉ le 11/11/2026 (WP25 partie A) : reprise forcée (WP14, R-23) : seule la borne basse de la période de reprise est contrôlée ; une `ONLINE_REF` inconnue postérieure à la fin de la reprise ouvre aussi une anomalie `EDGE_REPLAY_FAILED` | Bruit d'anomalies à résoudre à deux (aucune perte, aucune écriture comptable) | Borne haute `completed_at` + 120 s contrôlée (`forced-takeover.ts`) ; test `apps/api/test/integration/edge/journal/online-ref-unknown.spec.ts` | Levé | Aucune |
| OP-N118 | Purge des secrets de la passerelle (WP24) : (1) le WAL de PostgreSQL et les blocs libres du disque ne sont pas effacés ; (2) les tables d'ajout seul (audit local, ordres locaux) ne sont pas vidées ; (3) la purge n'est pas dans la même transaction que la file des décisions | Copie du disque après la purge : secrets ou données lisibles dans le WAL ou les blocs libres si le disque n'est pas chiffré ; données d'audit locales conservées ; arrêt entre la file et la purge : purge partielle à reprendre | Disque chiffré exigé par la procédure de site ; canari de purge sur les tables ; purge manuelle versée au central avant destruction (décision 48) | Mission 12b | Données au repos chiffrées sous une clé matérielle détruite à la révocation (même levée qu'OP-N106) ; purge reprise au démarrage si interrompue |
| OP-N119 | LEVÉ le 11/11/2026 (WP25 partie A) : purge manuelle (WP24, décision 48) : `/edge/sync-batches` exige au moins une opération et la purge exige une file vide ; l'ordre de purge ne peut pas partir seul, la passerelle purge après 30 s sans accusé avec la trace `CENTRAL_UNCONFIRMED` | Ordre de purge jamais vu du central si l'audit local est perdu avec le disque ; versé sinon avec le premier lot suivant | Lot sans opération portant des `local_orders` accepté sous `/edge/*` (`0069`, `edge-0009`) ; avec lien, purge seulement après l'accusé ; tests `sync-empty-batch.spec.ts`, `orders-only.spec.ts`, `purge-with-link.spec.ts` | Levé | Aucune ; trace `CENTRAL_UNCONFIRMED` gardée pour la purge sans lien |
| OP-N122 | Ventes relayées par la passerelle : le central croit `pack_verified` sans pouvoir le vérifier | Passerelle compromise qui affirme `pack_verified: true` sans avoir lu le bracelet ; perte bornée par les plafonds de rejeu | `pack_verified` repris seulement pour une opération de la voie `/edge/*` et seulement s'il vaut `true` ; plafonds d'ADR-159 ; test `sync-pack-verified-bound.spec.ts` | Mission 12b | Preuve signée du terminal relayée et vérifiée par le central (même levée qu'OP-N104) |
| OP-N124 | Code du titulaire consommé avant l'écriture de sa décision | Décision perdue (panne, `409`) : pas de nouvel essai avec ce code ; un `BLOCK` perdu laisse la demande passer `REQUESTED` à l'échéance (jamais payée sans deux administrateurs) | Circuit à deux ; test `journey-limits.spec.ts` (OP-N124) | Mission 9b (confirmé par le porteur le 16/11/2026) | Consommation et décision dans une même transaction, essais faux comptés à part |
| OP-N125 | Quota de codes (3 par 15 min) et blocage de 30 min communs à tous les usages ; alerte de `BLOCK` = une ligne d'audit | Un tiers épuise le quota d'un numéro : `429` à la création ou titulaire sans code (disponibilité) ; `BLOCK` sans alerte livrée | Limite par numéro ; test `journey-limits.spec.ts` (OP-N125) | Mission 12b (confirmé par le porteur le 16/11/2026) | Quotas séparés par usage ; alerte livrée à une personne du partenaire |
| OP-N126 | Une seule personne habilitée, étrangère au remboursement, recrédite un `FAILED` | Recrédit sans échec réel du paiement (double versement), visible seulement au rapprochement | `FAILED` refusé au proposant et à l'exécutant ; audit ; test `journey-limits.spec.ts` (OP-N126) | Mission 9b (à confirmer par le porteur) | Rapprochement avec les relevés Wave/Orange Money, ou second valideur au contrat |
| OP-N128 | Guichet enchaîné : `approved_by` nul sur `DEPOSIT_REFUNDED` seule ; cumul lu sous le verrou du bracelet | Trace de la seconde personne moins directe ; dépassement rare du seuil cumulé par un événement concurrent, borné par `refund_cash_due` | Jeton d'approbation dans l'audit ; test `journey.spec.ts` (OP-N128 (a)) | Mission 9b (confirmé par le porteur le 16/11/2026) | `approved_by` porté par l'écriture ; cumul relu sous verrou du portefeuille |
| OP-N130 | Ordre des états d'une demande de remboursement gardé par l'API seule (`UPDATE` des colonnes de transition accordé à `cashless_app`) | Un défaut de l'API ou un accès au rôle ramène une demande `PAID`/`FAILED` à `REQUESTED` ou change son montant après approbation : seconde approbation possible, bornée par le solde payé restant du grand livre (pas de découvert) | Droits par colonne (identité de la demande non modifiable), CHECK jumelés, une demande ouverte par portefeuille, contrôle à deux de chaque `WALLET_REFUND` ; test `tests_refund_requests.sql` (liste exacte des colonnes modifiables : échoue si elle s'élargit) | Mission 9b | Déclencheur de base qui refuse toute transition hors du graphe de `data-model.md` (et `estimated_amount`/`fee` figés après `REQUESTED`) |
| OP-N131 | Copie externe des scellements simulée (`FakeSealCopy`) | Une compromission de la base permet de réécrire un scellement et sa copie ensemble : la chaîne d'audit n'est pas défendue contre un administrateur de la base | Le faux refuse le démarrage en production ; la vérification quotidienne contrôle la chaîne locale | `unit/production-guard.spec.ts` (« faux de la copie externe des scellements »), `integration/maintenance/process-guard.spec.ts`, `invariants-cloture/consignation.spec.ts` | Mission 12b | Copie réelle vers un stockage à verrou d'objet sous un compte distinct |
| OP-N132 | Alertes d'exploitation sans envoi à une personne | Une alerte (somme non nulle, scellement, versement vieilli, transaction longue) n'atteint personne sans lecteur du journal ou de `ops_alert` | Une alerte = une ligne d'audit `OPS_ALERT`, `pg_notify`, journal `ALERT` écrit avant la base ; dédoublonnage 1 h | `integration/controls/controls-alerts.spec.ts` ; `invariants-cloture/consignation.spec.ts` (aucun envoi dans le code des alertes : échoue aussi à la levée, à mettre à jour) | Mission 12b | Notificateur réel branché sur `ops_alert` |
| OP-N133 | `ops_*` : le propriétaire des fonctions doit être superutilisateur ou `BYPASSRLS` ; sans `pg_read_all_stats`, `ops_long_transactions` rend la ligne `?config` | Propriétaire ordinaire : chaîne d'audit de la plateforme invisible, `ops_ledgers_to_seal` en échec ; sans le droit de lecture : alerte de configuration 11 | Test de droits par rôle ; alerte de configuration | `tests_9b_rights.sql` (liste des droits, ligne `?config`), `tests_ops_functions.sql` | Mission 12b (lecture partenaire par partenaire) | `GRANT pg_read_all_stats` au propriétaire dans la procédure de déploiement ; fonctions par partenaire |
| OP-N134 | `closing_balance` déclaré jamais recoupé avec la somme des lignes importées | Un solde faux avec des lignes justes rend un compte « rapproché » si le solde du grand livre concorde | L'écran montre lignes et solde ; rapproché = lignes toutes rapprochées ET solde = grand livre | `tests_statements.sql` | À proposer au porteur | Contrôle somme des lignes = variation de solde entre deux relevés |
| OP-N135 | Une transaction rapprochée par plusieurs lignes d'un même compte | Règlement PSP en plusieurs virements : la somme des lignes peut dépasser le montant de la transaction sans refus | Rapprochement automatique seulement si le net ou le brut égale la ligne ; manuel libre | `tests_statements.sql` §3b, §3c, `match-statement-line.spec.ts` | À proposer au porteur | Règle « somme des lignes rapprochées <= montant de la transaction sur ce compte » |
| OP-N136 | `explained_by_anomalies` absent du contrat ; deux lignes sur la même anomalie | Un écart peut paraître expliqué deux fois | `explained_by_anomalies` additionne les deux ; rapproché seulement si le solde concorde | `reconciliation-state.spec.ts` (OP-N82) | À proposer au porteur | Une ligne par anomalie, ou champ exposé au contrat |
| OP-N137 | **LEVÉ le 19/11/2026 (mission 11a)** : Mineurs de la relecture de WP08 (liste en détail) | Nuisance (demande `FAILED`), absence d'audit sur un rejeu identique | Aucune écriture dans ces cas | `payouts/payout-batch.spec.ts`, `payout-confirm.spec.ts` | Mission 11a | Voir détail |
| OP-N138 | Réclamation tardive en `CASH` inatteignable sur un grand livre `LOCKED` | Un remboursement tardif en espèces est refusé `422 REFUND_NOT_ALLOWED` quand aucune session de caisse n'est ouverte ; `LEGAL` non exprimable | Règle voulue : session de caisse ouverte par l'auteur exigée | `late-claims/money-account.spec.ts` (« CASH sans session de caisse ouverte par l'auteur ») | — (règle voulue, consignée) | Sans objet |
| OP-N139 | Remboursement tardif en mobile money vers un autre numéro, sans code de vérification | Un remboursement tardif part vers un numéro que le festivalier n'a pas vérifié | Réclamation à deux personnes, preuve (`proof`), bornes de `check_late_claim`, destination absente de l'audit | `late-claims/late-claim.spec.ts` (« deux personnes : l'auteur ne valide pas sa demande ») ; `consignation.spec.ts` | Mission 12b (code envoyé au nouveau numéro) | Code à usage unique au numéro de destination |
| OP-N140 | **LEVÉ le 19/11/2026 (mission 11a)** : IBAN non masqué par `redact.ts` ; IBAN en clair dans `refund_request.iban` | Un journal de corps de requête ou une lecture directe de la table exposerait l'IBAN | Aucun journal de corps aujourd'hui ; audit et `approval_request` exposé masquent l'IBAN (`maskPaymentData`) | `late-claims/late-claim.spec.ts` (FR-024), `payouts/payout-export.spec.ts` | Mission 11a | Masque dans `redact.ts` avant tout journal de corps ; chiffrement au repos |
| OP-N141 | **LEVÉ le 18/11/2026 (mission 11a)** : Écart explicite de la régularisation `OPERATOR_FEE` non plafonné | Une valeur interne fausse écrirait un écart trop grand ; l'écart est fixé par le seul calculateur | Étape à deux niveaux (aperçu = écriture), `requirePositive` | `closing/closing-variants.spec.ts`, tests des constructeurs | Mission 11a | Plafond = frais bruts |
| OP-N142 | Relevés et export comptable : pagination multi-grands livres, relevé et CSV non tracés, double compte possible de l'export | Une écriture validée tard manquée entre deux pages (théorique) ; lecture du relevé non tracée ; un consommateur qui additionne les deux comptes légaux d'une écriture compte deux fois | Pagination par numéro d'écriture ; chaque écriture porte ses deux comptes (`sens`) | `statements/accounting-export.spec.ts`, `party-statement.spec.ts` | À proposer au porteur | Pagination stable, traçage de la lecture, note aux équipes clientes sur le double compte |
| OP-N143 | `closing_balance` non servi dans le relevé JSON | Le champ facultatif du `PartyStatement` manque ; le CSV porte le solde courant | Somme O(n) évitée (p95 2,2 s sans index couvrant) ; NFR-004 tenu sans lui | `statements/party-statement.spec.ts`, `statement-latency.spec.ts` | Mission ultérieure, à proposer au porteur | Index `posting(account_id) INCLUDE (amount)` |
| OP-N144 | Recrédit d'un `FAILED` sans voie de contournement quand une ligne de relevé est rapprochée | Une ligne rapprochée à tort bloque le recrédit ; aucun second valideur ne peut le débloquer | `409`, aucune écriture, la demande reste confirmable `PAID` | `refunds/failed-recredit-bound.spec.ts` ; `invariants-cloture/concurrency.spec.ts` (décision 14) | À proposer au porteur | Défaire un rapprochement à deux personnes (pas en 9b) |
| OP-N145 | **LEVÉ le 19/11/2026 (mission 11a)** : `refund_request` : `INSERT` direct en `PAID` possible sous les CHECK ; anciennes signatures de `refund_deposit` conservées | Un défaut du rôle applicatif écrirait une demande déjà `PAID` sans passer par les deux personnes | `INSERT` réservé à `cashless_app` (droits de table et de colonne), aucun `DELETE`, `UPDATE` borné aux colonnes de transition | `invariants-cloture/limits-9b.spec.ts` (`has_column_privilege` par rôle `cashless_*` et par colonne ; mutation `GRANT INSERT (status)` : échoue) | Mission 11a | Garde d'insertion et retrait des anciennes signatures |
| OP-N146 | Renforcements de la mission 9b, faits puis consignés | Aucun : aucun n'affaiblit la sécurité | Liste dans la fiche (ADR-200 à ADR-203, ADR-205, ADR-206, ADR-209) | Voir la fiche | — (clos) | Sans objet |
| OP-N147 | LEVÉ le 17/11/2026 : numéro de paiement en clair dans le résultat d'une approbation `WALLET_REFUND` | Numéro de mobile money lisible dans `GET /approval-requests` et l'audit (FR-024) | `approvalRequestDto` masque `result` (`maskPaymentData`) | `invariants-cloture/payment-data-exposure.spec.ts` (ADR-211) | Levé | Sans objet |
| OP-N148 | Ligne de relevé importée après le recrédit d'un `FAILED` reste « non rapprochée » ; pas d'alerte dédiée | Un paiement réellement parti, vu à la banque après le recrédit, n'est signalé que par l'alerte générique `statement-unmatched` (double versement possible, non expliqué) | Le recrédit est refusé si la ligne est déjà rapprochée (verrou, ADR-203) ; alerte générique | `tests_statements.sql` (section 4b : ligne laissée non rapprochée) | Mission 12b (alertes) | Alerte dédiée « paiement vu à la banque après recrédit » |
| OP-N149 | Aucun balayage d'isolation entre organisateurs d'un même partenaire pour les 20 opérations de la 9b | Trou dans la preuve (pas un défaut constaté) : une mutation qui retire un contrôle applicatif reste verte | Isolation entre partenaires prouvée (RLS) | `invariants-cloture/isolation-9b.spec.ts` (partenaires seulement) | Mission 13 | Balayage des 20 opérations avec deux organisateurs du même partenaire, et mutation qui le fait échouer |

**Levés le 21/10/2026 par la mission 5a (identite-enrolement-terminaux).**
- **OP-N42** : `DeviceIdentityPort` vérifie ensemble le jeton d'appareil lié, le certificat client (mTLS) et la
  signature de chaque requête (ADR-107) ; le faux n'est plus câblé hors des tests (`DEVICE_IDENTITY_FAKE=1`, refusé en
  production). Tests : `apps/api/test/integration/end-to-end/device-auth-matrix.spec.ts` (chaque route de terminal du
  contrat, refusée pour chaque preuve absente, fausse, expirée, d'un autre terminal, rejouée ou d'une autre autorité),
  `apps/api/test/unit/production-guard.spec.ts` (« terminal : identité réelle par défaut… »),
  `device-latency.spec.ts` (garde de production, un test par faux). L'autorité des terminaux et le signataire des
  jetons restent des faux, refusés en production : dette OP-N73 (mission 7).
- **OP-N44** : `post-roles.sql` retire `EXECUTE` à `PUBLIC` et l'accorde rôle par rôle ; la suite de référence
  (`gen_tests.py`) ne l'exige plus pour `PUBLIC`. Test : `packages/ledger-sql/tests/tests_execute_grants.sql` (listes
  figées par rôle, refus à l'appel). Limite résiduelle séparée : OP-N68 (ADR-111).

### OP-N48 — Fichier de commande des codes de rattachement perdu en route (13 octobre 2026)

Le fichier de commande d'un lot (`issueClaimCodeOrder`) n'est remis qu'une fois et n'est conservé nulle part : c'est
voulu (ADR-56, NFR-002). Conséquence : si la réponse se perd après la validation en base (coupure réseau, navigateur
fermé), les codes du lot existent sous forme d'empreintes mais plus personne ne les connaît, et aucune route ne permet
d'en tirer d'autres. Sortie actuelle : clore le lot (ses codes jamais associés sont invalidés) et en commander un
nouveau. Le porteur a laissé le choix à l'agent (13 octobre 2026) : **pas de route de nouvelle émission dans cette mission** ;
la sortie reste de clore le lot et d'en commander un autre. À revoir si le cas se présente en exploitation (une
nouvelle émission, permise tant qu'aucun code du lot n'est associé à une puce, ne conserverait toujours rien).
Limites posées dans le même lot, à confirmer : import du fichier de l'imprimeur par envois de 10 000 lignes et 1 Mo
au plus.

### OP-N49 — Caution en espèces et espèces dues : pas de caisse avant la mission des caisses (13 octobre 2026)

Une caution payée à part en espèces, et le rendu des espèces dues, s'écrivent sur le compte de caisse du terminal
(`A-CAISSE-<n° de série>`). Ces comptes et leurs sessions (ouverture, comptage, fermeture) sont livrés par la mission
« Recharges, caisses et PSP ». **Décision du porteur n° 10 (13 octobre 2026, option A)** : la mission des bracelets
ne crée aucun compte de caisse. Les routes sont livrées et testées (compte posé par les tests) ; en usage réel elles
répondent `409` « aucune caisse ouverte pour ce terminal » tant que la mission des caisses n'a pas ouvert le compte.
Aucun argent liquide n'entre donc sans session de caisse. À la charge de la mission des caisses : créer le compte à
l'ouverture d'une session, sous ce code, ou adapter la recherche du compte (`counter-access.ts`). Décision : ADR-89.

**Levé le 29/10/2026 par la mission 6 (lots WP02 et WP09).** Une session de caisse (migration `0036_cash_sessions.sql`)
crée `A-CAISSE-<série>` à la première ouverture et la base refuse toute écriture sur une caisse sans session ouverte ;
`takeDeposit`, `refundDeposit`, `refundCashDue`, `releaseMedia` et `createCashTopup` répondent `409` sans session et
servent `cash_session_id`. Preuves : `tests_cash_sessions.sql`, `deposit.spec.ts`, `cash-due.spec.ts`,
`release.spec.ts`, `cash-desk-guard.spec.ts`, cas `SC-002 : OP-N49 levé` (étape 2 de `topup-journey.spec.ts`).

### OP-N50 — Rattachement par code : trois décisions et une limite (14 octobre 2026)

Décisions du porteur prises pendant le lot 17 (rattachement par code imprimé), consignées dans l'ADR-90 :

- **n° 11 — Consultation anonyme réduite** : `lookupBalanceByClaimCode` ne rend que ce que rend
  `public_balance_lookup` (devise, solde disponible, statut, et pour chacun des 10 derniers mouvements : date, type,
  montant). Le contrat demandait aussi la répartition payé/offert et l'identifiant, la source et le libellé de chaque
  écriture ; il est réduit (`openapi.yaml`). Renforcement : moins de données sur une route sans authentification.
- **n° 12 — Lecture consommée par la demande confirmée** (migration 0016) : `consume_tap` exige une écriture
  comptable et un rattachement n'en fait aucune. `consume_tap_for_claim` lie la lecture à la demande : une lecture
  récente, du bracelet de la demande, jamais déjà consommée, ne confirme qu'une demande.
  **Limite** : `consume_tap` (schéma de référence, non modifiable) ignore ce lien ; une lecture qui a confirmé une
  demande peut encore servir à une écriture pendant la fenêtre de l'événement (120 s par défaut). Risque faible :
  une même présentation du bracelet sert à un rattachement puis à une opération du même bracelet. Test qui échoue si
  la limite s'élargit : `tests/tests_media_claim_tap.sql`. **Levée par la mission 5** (confirmé par le porteur le
  15/10/2026 ; ADR-101) : c'est elle qui sert le paiement par `register_tap`,
  `post_transaction` et `consume_tap` et touche donc ce chemin. **Condition de levée** : `consume_tap` refuse une
  lecture liée à une demande de rattachement (migration, ou évolution du schéma de référence par son générateur) ;
  test pgTAP : lecture qui a confirmé une demande refusée par `consume_tap`. Fichier SQL à faire relire par une
  personne.
- **n° 13 — Activation depuis l'app (`SELF_APP`)** : un code valide d'un bracelet jamais activé l'active sur un
  portefeuille du festivalier si l'événement autorise `SELF_APP`, que le lot sert un seul événement et qu'il n'a pas
  de caution payée à part ; sinon refus, essai compté.
- **Limite du n° 12 levée le 21/10/2026 par la mission 5a** (WP05, migrations 0024 et 0026) : `consume_tap` refuse une
  lecture liée à une demande de rattachement, en ligne comme hors ligne, et la lecture d'une demande ne s'écrit plus
  directement. Tests : `packages/ledger-sql/tests/tests_consume_tap_claim.sql` (sections 1 à 7, chaque refus avec son
  témoin) ; course entre une écriture et une demande sur la même lecture (verrou `media-tap-use:`) :
  `apps/api/test/integration/media/tap-claim-race.spec.ts`. ADR-90 et ADR-101 complétés.

### OP-N51 — Guichet de retour : enchaînement des étapes, rattaché à la mission 9 (14 octobre 2026, décidé le 15)

`openapi.yaml` (`releaseMedia` avec `settle_balance`, `refund_deposit_by`) décrit un enchaînement complet du guichet de
retour par le serveur ; le plan de la mission des bracelets le renvoie à la mission 9. Provisoire : la restitution est
servie sans enchaînement, ces champs sont refusés en `422` (règle `release.no_chaining`).
**Décision du porteur du 15/10/2026 (ADR-91, acceptée)** : la mission 9 sert l'enchaînement, le contrat reste
inchangé. Point encore ouvert, rattaché à la mission 9 ; il ne bloque pas la mission des bracelets.

**Levé le 16/11/2026 par la mission 9a (ADR-91 annotée).** `settle_balance` et `refund_deposit_by` sont servis en une transaction ; le refus `release.no_chaining` a disparu. Preuves : `apps/api/test/integration/media/release-chaining.spec.ts` (FR-015 à FR-017, SC-004, seuil sur le cumul), `apps/api/test/integration/refunds/journey.spec.ts` (SC-004 de bout en bout).

### OP-N52 à OP-N55 — Constats des relectures indépendantes de la mission des bracelets (14 octobre 2026)

Relevés par les relectures indépendantes des lots 16 à 19 ; corrigé dans la mission tout ce qui renforçait la sécurité
sans décision (voir le compte rendu du lot 20). OP-N52 et OP-N53 sont levés le 15/10/2026 (décision du porteur,
lot 20, cycle 3) ; OP-N54 et OP-N55 restent ouverts ; leur fiche est complétée le 15/10/2026 sous le tableau (ADR, mission, condition de levée).

| Point | Constat | Risque | En place | Proposition |
|---|---|---|---|---|
| OP-N52 (**levé** le 15/10/2026, avec une limite résiduelle : OP-N56 ; migration `0017_media_reinstate_approval.sql`, ADR-94 ; tests `tests/tests_media_reinstate.sql`, `blacklist.spec.ts`) | La base ne vérifiait pas le valideur d'une sortie de liste noire : `reinstate_media` croit le valideur qu'on lui passe, et `check_media_transition` compare deux réglages de session posés par l'appelant ; `cashless_app` a `UPDATE (status)` sur `media` | Avec la connexion de l'API (défaut d'une autre route, injection), une seule personne sort un bracelet de liste noire en inventant un valideur | L'API n'appelle `reinstate_media` que depuis l'action approuvée `REINSTATE_MEDIA` (lien à l'épisode de liste noire, une seule demande en attente) ; réglages de session remis à vide après l'appel | Migration : `reinstate_media` exige une `approval_request` `REINSTATE_MEDIA` approuvée pour ce bracelet (auteur et valideur concordants) et le déclencheur refuse `BLACKLISTED → ACTIVE` hors de ce chemin ; ou retirer `UPDATE (status)` au profit de fonctions dédiées. Fichiers à relire : `schema_grand_livre_cashless.sql` (`reinstate_media`, `check_media_transition`), `post-roles.sql` |
| OP-N53 (**levé** le 15/10/2026 : `TRUST_PROXY_HOPS`, obligatoire en production, ADR-95 ; tests `claims-address-limit.spec.ts`, `config.spec.ts`, `processes.spec.ts`) | La limite de la consultation anonyme par adresse (60 par heure) reposait sur `req.ip`, sans réglage `trust proxy` | Derrière un répartiteur : toutes les adresses se confondent (limite globale, déni de service facile) ; `trust proxy` sans borne : `X-Forwarded-For` falsifiable, limite contournée | Limite par code (20 par heure) ; empreinte d'adresse à clé | Fixer explicitement la source de l'adresse (`trust proxy` limité au nombre de sauts du déploiement), et un test « 61ᵉ consultation de la même adresse → 429 » |
| OP-N54 | Le registre d'idempotence garde l'empreinte `request_hash` (SHA-256 sans clé) de la requête, qui contient le code imprimé (50 bits) | Une fuite de la base permet de retrouver un code par essais hors ligne (calcul lourd mais faisable) | Le code lui-même n'est jamais conservé ; les codes de confirmation ne sont plus conservés (route `transient`) | Empreinte de requête à clé (HMAC) dans le registre (mission 1), ou exclusion du code de l'empreinte pour ces routes |
| OP-N55 | `replace_media` ne fait pas suivre au bracelet neuf les espèces dues (anomalies `CASH_TOPUP_OVER_LIMIT`) de l'ancien | Des espèces dues sur un bracelet remplacé ne peuvent plus être rendues au guichet (bracelet `REPLACED`, rendu refusé) | Aucune perte comptable : la dette reste au grand livre (`L-ESP-A-RENDRE`) | Faire suivre les anomalies au remplacement (migration), ou un rendu au back-office sur décision de deux personnes (mission 9) |

**OP-N54 — fiche complétée le 15/10/2026 (ADR-99).**
- **Mission qui le lève : mission 5** (terminaux et paiement en ligne), confirmé par le porteur le 15/10/2026. Raison : c'est la prochaine mission de paiement ; elle ajoute des routes au registre d'idempotence
  (`POST /payments`, etc.) et touche donc `api_idempotency` et l'intercepteur qui calcule `request_hash`.
- **Condition de levée.** `request_hash` est une empreinte à clé (HMAC, secret hors de la base, comme
  `CLAIM_CODE_HMAC_KEY`), ou les champs secrets (code imprimé, code de confirmation) sont exclus de l'empreinte des
  routes qui les portent ; test : l'empreinte d'une requête de rattachement ne se recalcule pas à partir du code seul.
- **Test qui échoue si la limite s'élargit** : `apps/api/test/integration/end-to-end/media-secrets.spec.ts` (aucun code
  imprimé ni code de confirmation, en clair, hexadécimal ou base64, dans aucune colonne de la base, `api_idempotency`
  compris). Il ne fige pas l'empreinte elle-même : l'empreinte sans clé est le manque, pas un droit qui pourrait
  s'élargir.

**OP-N54 — levé le 21/10/2026 par la mission 5a (WP13, WP18 ; ADR-99).** `request_hash` est un HMAC sous
`IDEMPOTENCY_HMAC_KEY` (secret hors de la base, obligatoire en production), sans préfixe ; l'empreinte de
personnalisation (`personalizationHash`) aussi. Tests : `apps/api/test/unit/idempotency/request-hash.spec.ts`
(« requestHash (OP-N54) »), `apps/api/test/unit/media/personalization-hash.spec.ts`,
`apps/api/test/integration/media/personalization.spec.ts` (« registre d'idempotence : empreinte à clé liée à la
personne, jamais un SHA-256 sans clé (OP-N54) »), `media-secrets.spec.ts`, `device-secrets.spec.ts`.
**Consigne de déploiement (décision du porteur du 21/10/2026, option a)** : les lignes `api_idempotency` écrites
avant la mise en service (empreinte sans clé, ou modèle de route : OP-N71) sont purgées par le propriétaire de la base
à T + `IDEMPOTENCY_TTL_HOURS` (720 h), T étant l'heure du déploiement :
`DELETE FROM api_idempotency WHERE created_at < T` ; vérifier ensuite que ce compte est nul. D'ici là, un rejeu en vol
d'une requête antérieure reçoit `409 IDEMPOTENCY_KEY_REUSED` au lieu de la réponse enregistrée.

**OP-N55 — fiche complétée le 15/10/2026 (ADR-100).**
- **Mission qui le lève : mission 9** (remboursements, versements et clôture), déjà retenue au checkout principal ;
  report fait aussi dans `PROMPTS-A-ENVOYER.md` et `PRD.md` de cette branche. Raison : elle sert les remboursements
  et le guichet de retour, dont le rendu des espèces dues.
- **Condition de levée.** Les espèces dues d'un bracelet remplacé se rendent : soit `replace_media` fait suivre les
  anomalies `CASH_TOPUP_OVER_LIMIT` au bracelet neuf (migration), soit un rendu au back-office sur décision de deux
  personnes ; test : espèces dues d'un bracelet `REPLACED` rendues une fois, et une seule.
- **Test.** Aucun test ne fige ce manque : ce n'est pas un droit qui peut s'élargir mais une opération absente ; la
  dette reste au grand livre (`L-ESP-A-RENDRE`), dont les soldes sont vérifiés par les suites pgTAP du kit.
- **Levé le 16/11/2026 par la mission 9a (ADR-100 annotée).** `replace_media` fait suivre les anomalies `CASH_TOPUP_OVER_LIMIT` ouvertes au bracelet neuf (migration `0082_replace_media_cash_due.sql`) ; espèces dues rendues une fois et une seule. Preuves : `packages/ledger-sql/tests/tests_replace_cash_due.sql`, `apps/api/test/integration/media/cash-due-after-replace.spec.ts`.

### OP-N56 — Décision d'une demande d'approbation : la personne qui décide n'est pas authentifiée par la base (15 octobre 2026)

Limite résiduelle d'ADR-94 (levée d'OP-N52), consignée à la relecture du lot 20, cycle 3 (règle 3 de `CLAUDE.md`).

- **Risque.** `decide_approval_request(id, decided_by, approve, ...)` croit l'identifiant de valideur qu'on lui passe :
  la base ne sait pas authentifier une personne. Une session de l'API compromise (défaut d'une autre route, injection)
  peut donc créer une demande `REINSTATE_MEDIA` au nom d'un superviseur réel, la faire décider au nom d'un second
  superviseur réel du même partenaire, puis appeler `reinstate_media` : un bracelet sort de liste noire sans que
  deux personnes l'aient voulu. Même limite pour toute autre action à deux décidée par `approval_request`.
- **En place.** L'API ne décide une demande que pour la personne authentifiée par le serveur d'identité (jeton court,
  rôle relu en base, valideur ≠ auteur). La base exige, depuis la migration 0017 : une demande `REINSTATE_MEDIA`
  APPROVED du même partenaire, pour ce bracelet et l'épisode de liste noire en cours ; auteur et valideur distincts,
  personnes ACTIVE du partenaire ; valideur `SUPERVISOR` non révoqué ; demande née `PENDING`. Un valideur inventé ou
  non habilité est refusé. Depuis le lot 20, cycle 4 : les règles de passage (`media_transition`) ne sont plus modifiables
  par `cashless_app` (aucun contournement par un autre état). Depuis le cycle 5 (migration 0018) : l'historique des
  statuts (`media_status_history`, `media_batch_status_history`) n'est écrit que par ses déclencheurs, SECURITY
  DEFINER ; `cashless_app` n'y a ni `INSERT`, ni `UPDATE`, ni `DELETE`. Une session de l'API ne peut donc ni masquer
  l'épisode en cours ni planter une fausse mise en liste noire pour figer « l'épisode en cours » : la demande d'un
  épisode passé ne redevient pas concordante. Même fermeture sur `media_assignment` (clés d'idempotence du
  préchargement et des cautions, portefeuille débité) et `device_config_served` (configuration servie en cours). Chaque décision est journalisée
  (`audit_log`, chaîné et scellé).
- **Mission qui le lève.** Mission 11 (back-office web), où se prennent les décisions, avec le serveur d'identité réel
  (produit à choisir, PRD §4) : la décision porte une preuve signée par le serveur d'identité (jeton d'approbation
  d'ADR-74 : `sub` = valideur, `act`, `act_hash`, `jti` à usage unique) ou une signature de la décision par le
  valideur, vérifiée hors de la session de l'API et conservée avec la décision.
- **Condition de levée.** Une décision de demande d'approbation n'est enregistrée qu'avec une preuve que la session de
  l'API ne peut pas fabriquer seule (signature du serveur d'identité ou du valideur, vérifiée par une clé publique que
  l'API ne détient pas en écriture), et un test montre qu'une décision sans preuve, ou avec la preuve d'une autre
  personne ou d'une autre demande, est refusée.
- **Tests qui bornent la limite aujourd'hui** (ils échouent si elle s'élargit) : `tests/tests_media_reinstate.sql`
  (valideur inventé, valideur caissier, auteur et valideur inversés, épisode passé, historique masqué, ligne plantée
  dans l'historique puis réutilisation au nouvel épisode, détour par un autre état : refusés ; droits de `cashless_app`
  sur les historiques et les règles de passage ; droits d'écriture de tous les rôles de l'application sur les
  historiques de statut, `media_assignment` et `device_config_served`), `blacklist.spec.ts`.
- **Attribution de l'historique** (remarque 2 de la relecture du cycle 5, préexistante). L'auteur, le valideur et le
  motif portés par `media_status_history` et `media_batch_status_history` (`actor_id`, `approved_by`, `reason`) sont
  lus dans des réglages de session (`app.user_id`, `app.approved_by`, `app.reason`) que l'appelant fixe : une session
  de l'API compromise peut donc attribuer un passage réel à un valideur inventé ou à une autre personne. Cela ne
  débloque aucune règle (la sortie de liste noire exige une demande approuvée concordante, migration 0017) ; la trace
  n'est pas une preuve d'identité, au même titre que la décision elle-même. Levée avec ce point (mission 11).

- **Même limite à l'enrôlement des terminaux (revue post-fusion de la mission 5a, SEC-2, 21/10/2026).**
  `enroll_device` (migration 0022) croit l'auteur (`p_actor`) et accepte tels que l'API les donne les clés publiques,
  l'empreinte du certificat et le type d'attestation : la base ne prouve ni l'attestation ni l'auteur. Une session de
  l'API compromise pourrait créer un terminal aux clés choisies ; il resterait inutilisable sans certificat de
  l'autorité des terminaux ni jeton du signataire, deux clés hors de la base (barrière réelle, OP-N73 pour leurs
  adaptateurs). Renforcement décidé le même jour : retirer à `cashless_app` la lecture de
  `device_enrollment_code.code_hash` (correctif post-fusion de la mission 5a). **Fait le 22/10/2026** (`814710c`,
  aussi pour `device_enrollment_attempt.code_hash` ; test `tests_device_rights.sql` §1 bis) : une session compromise
  ne lit plus d'empreinte de code. La confiance dans l'auteur et les preuves reste, avec ce point (mission 11).

### OP-N57 — `offline_snapshot` : version plantée, déni de service hors ligne (15 octobre 2026)

Faiblesse du kit, antérieure à la mission 4, relevée à la relecture du lot 20, cycle 5 (remarque 1) ; consignée au
cycle 6 sans changement de comportement (décision de l'orchestrateur : les tables appartiennent à la mission 7).

- **Risque.** `cashless_app` est l'écrivain légitime de `offline_snapshot` (`INSERT` donné par `roles.sql`) et choisit
  la version. `check_offline_snapshot` n'exige qu'une version strictement croissante par grand livre : une session de
  l'API compromise (défaut d'une autre route, injection) qui insère un snapshot d'une version très grande (jusqu'à la
  borne de `bigint`) bloque toute version suivante de ce grand livre. Les terminaux ne reçoivent plus de snapshot à
  jour : déni de service du paiement hors ligne pour l'événement, et snapshots périmés gardés plus longtemps.
- **En place.** Lignes immuables (`offline_snapshot_immutable` : ni `UPDATE` ni `DELETE`), `DELETE`/`TRUNCATE` retirés à
  tous les rôles de l'application ; le déclencheur exige aussi le partenaire du grand livre, une clé de signature
  `ACTIVE` du central, l'époque d'autorité courante et un en-tête signé égal aux colonnes ; RLS `tenant_isolation`. Seul
  `cashless_app` y écrit (`INSERT`, et `UPDATE` refusé par le déclencheur). Aucun code de l'API n'écrit encore cette
  table (mission 7).
- **Mission qui le lève.** Mission 7 (hors ligne, snapshots et lots).
- **Condition de levée.** Un snapshot ne s'inscrit que par une fonction (SECURITY DEFINER, ou rôle dédié) qui calcule
  elle-même la version (dernière version + 1) ; `INSERT` direct retiré à `cashless_app` (ou borné par une politique
  restrictive équivalente) ; un test montre qu'une version choisie par l'appelant (très grande ou non contiguë) est
  refusée et que le snapshot suivant reste possible.
- **Test qui borne la limite aujourd'hui** (il échoue si elle s'élargit) : `tests/tests_definer_trigger_writers.sql`
  (liste exacte des droits d'écriture des rôles `cashless_*` sur `offline_snapshot` : `INSERT` et `UPDATE` de
  `cashless_app` seulement ; aucune suppression ; déclencheurs de contrôle et d'immuabilité présents).

**Levé le 04/11/2026 par la mission 7 (lots WP03 et WP08 ; constaté par WP21).** Un snapshot ne
s'inscrit plus que par `publish_offline_snapshot` (migration `0044`, SECURITY DEFINER, exécutée par
`cashless_snapsign` seul) qui calcule elle-même la version (dernière + 1) ; `INSERT` direct retiré à
`cashless_app` (`post-roles.sql`). Version plantée : refusée (`CL048`) et le snapshot suivant reste
possible.

Preuves, rejouées sur `cashless_wp21c` (`pg_prove`, PASS) : `tests_offline_snapshots.sql` (145
assertions ; §5 « version plantée à 2^62 : la publication refuse »), `tests_offline_rights.sql` (197
; « OP-N57 : première publication = version 1 (max + 1) », « version déjà publiée (plantée en
avance) refusée (CL048) », `INSERT` direct refusé) et `tests_definer_trigger_writers.sql` §3 (aucun
rôle `cashless_*` n'écrit `offline_snapshot` : la suite échoue si un droit d'écriture réapparaît).

### OP-N58 — `offline_policy_history` : trace falsifiable (15 octobre 2026)

Même origine qu'OP-N57 (kit, antérieure à la mission 4 ; relecture du lot 20, cycle 5, remarque 1 ; consignée au
cycle 6 sans changement de comportement).

- **Risque.** `log_offline_policy` écrit l'historique des politiques hors ligne avec les droits de l'appelant : le rôle
  qui modifie `offline_policy` doit donc avoir `INSERT` sur `offline_policy_history`, et peut y écrire n'importe quelle
  ligne de son partenaire. Une session de l'API compromise peut y planter une fausse version d'une politique (plafonds,
  auteur, date de début) : la trace des plafonds hors ligne devient falsifiable, et une version plantée en avance
  (`UNIQUE (policy_id, version)`) fait échouer la modification légitime suivante de cette politique.
- **En place.** Lignes immuables (`offline_policy_history_immutable`) ; `DELETE`/`TRUNCATE` retirés à tous les rôles de
  l'application ; RLS `tenant_isolation`. Aucune règle de la base ne lit cette table : le contrôle « plafonds en
  vigueur » (`policy_in_force`) lit la configuration servie (`device_config_served`, écrite par `record_config_served`
  seule, fermée en écriture à `cashless_app` au lot 20, cycle 5). Aucun code de l'API n'écrit encore les politiques
  hors ligne (mission 7).
- **Mission qui le lève.** Mission 7 (hors ligne), qui sert les politiques hors ligne.
- **Condition de levée.** `log_offline_policy` passe en SECURITY DEFINER (`search_path` fixé, comme `log_media_status`
  en migration 0018) et `INSERT` sur `offline_policy_history` est retiré à `cashless_app` ; un test montre qu'une ligne
  insérée directement est refusée et qu'une modification de politique écrit toujours son historique.
- **Test qui borne la limite aujourd'hui** : `tests/tests_definer_trigger_writers.sql` (liste exacte des droits
  d'écriture des rôles `cashless_*` sur `offline_policy_history` : `INSERT` et `UPDATE` de `cashless_app` seulement ;
  aucune suppression ; `log_offline_policy` aux droits de l'appelant, comportement inchangé dans la mission 4).
- **Bloque la production : oui** (décision du porteur du 15/10/2026, relecture du lot 20, cycle 6, remarque 1). Comme
  OP-N57, une version plantée en avance est un déni de service (la modification légitime suivante de la politique
  échoue) ; il est levé avant la production, avec la mission 7.

**Levé le 04/11/2026 par la mission 7 (lots WP02 et WP08 ; constaté par WP21).**
`log_offline_policy` est SECURITY DEFINER (migration `0043`, `search_path` fixé), les politiques ne
s'écrivent que par `set_offline_policy` et `clear_offline_policy`, et `cashless_app` n'a plus aucun
droit d'écriture sur `offline_policy` ni sur `offline_policy_history`. Une modification de politique
écrit toujours son historique.

Preuves, rejouées sur `cashless_wp21c` (PASS) : `tests_offline_policy.sql` (82 assertions ;
versions, ligne `deleted`, une ligne d'historique par modification),
`tests_definer_trigger_writers.sql` (24 ; §3 inversé : « OP-N58 levée : log_offline_policy est
SECURITY DEFINER », aucun rôle n'écrit l'historique) et `tests_offline_rights.sql` (197). La suite
échoue si un droit d'écriture direct réapparaît.

### OP-N59 — Fonctions SECURITY DEFINER : tables masquées par une table temporaire de l'appelant (15 octobre 2026)

Relevé au lot 20, cycle 7, en passant `register_personalized_media` en SECURITY DEFINER. Antérieur à la mission 4 :
toutes les fonctions SECURITY DEFINER du schéma de référence et des migrations fixent `SET search_path = public`.
**Tranché par le porteur le 15/10/2026 (ADR-96) ; aucun changement de comportement hors du lot 20.**

- **Risque.** Quand `pg_temp` n'est pas nommé dans `search_path`, PostgreSQL cherche les tables **d'abord** dans le
  schéma temporaire de la session. Tous les rôles `cashless_*` ont le droit `TEMP` sur la base (accordé à `PUBLIC` par
  défaut). Une session compromise crée une table temporaire du même nom qu'une table lue ou écrite par une fonction
  SECURITY DEFINER, et la fonction lit ou écrit la table temporaire avec les droits du propriétaire. Démontré en base
  (`scratchpad/wp20c7/pgtemp2.sql`, transaction annulée) : `cashless_app` crée `pg_temp.media_status_history`, puis
  `UPDATE media SET status = 'BLACKLISTED'` ; la ligne d'historique part dans la table temporaire, l'historique réel
  n'a pas la mise en liste noire (avant la migration 0019). Même chose pour un contrôle qui lit une table (lot, clé,
  grand livre) : la fonction voit les lignes choisies par l'appelant.
- **Conséquence probable : contournement du cloisonnement entre partenaires** (relecture du cycle 7, constat 2).
  `tenant_of_ledger`, `tenant_of_media`, `tenant_of_wallet`, `tenant_of_batch`, `tenant_of_event`, `tenant_of_device`
  et `tenant_of_gateway` sont SECURITY DEFINER, sans `pg_temp`, et lisent une table pour trouver le partenaire d'un
  objet. Elles alimentent `assert_tenant` (SECURITY INVOKER) dans les fonctions qui déplacent de l'argent ou changent
  un bracelet, par exemple `post_transaction` (`assert_tenant(tenant_of_ledger(p_ledger))`). Une table temporaire
  `ledger` de l'appelant ferait rendre le partenaire de la session pour un grand livre d'un autre partenaire, et le
  contrôle passerait. **Non démontré de bout en bout** : risque probable, écrit comme tel.
- **En place.** Migration 0019 : `register_personalized_media`, `associate_claim_code`, `log_media_status` et
  `log_batch_status` ont `search_path = public, pg_temp` (test : `tests/tests_personalization_definer.sql`, tables
  temporaires `media_batch` et `tag_data_key` ignorées). Les **77** autres fonctions SECURITY DEFINER du schéma
  `public` (81 au total au 15/10/2026) ne l'ont pas, dont les `tenant_of_*` ci-dessus, `post_transaction`,
  `activate_media`, `retire_dedicated_key`, les fonctions d'identité et d'audit. `assert_tenant` n'en fait pas partie
  (SECURITY INVOKER).
- **Options.** (A) retirer `TEMPORARY` sur la base à `PUBLIC` et aux rôles `cashless_*` dans `post-roles.sql` (une
  ligne ; vérifier qu'aucun rôle applicatif n'utilise de table temporaire) ; (B) migration qui passe toutes les
  fonctions SECURITY DEFINER du schéma `public` à `search_path = public, pg_temp`, avec un test qui liste celles qui
  ne l'ont pas ; (C) les deux.
- **Décision du porteur (15/10/2026, ADR-96).** Défaut consigné, non corrigé dans la mission 4 ; **levé par la
  mission 5** (prochaine mission qui touche la base) ; **bloque la production : oui**.
- **Mission qui le lève.** Mission 5 (terminaux et paiement en ligne) : retirer `TEMPORARY` aux rôles applicatifs
  (option A) ou passer toutes ces fonctions à `search_path = public, pg_temp` (option B), ou les deux.
- **Condition de levée.** Option retenue appliquée, et un test pgTAP : table temporaire de l'appelant sans effet sur
  une fonction SECURITY DEFINER prise au hasard (un `tenant_of_*` au moins), ou création de table temporaire refusée à
  chaque rôle `cashless_*` ; avec l'option B, le compte du test ci-dessous tombe à 0 et devient une égalité.
- **Test qui borne la limite aujourd'hui** (il échoue si elle s'élargit) : `tests/tests_definer_trigger_writers.sql`,
  section 4 : au plus 77 fonctions SECURITY DEFINER du schéma `public` sans `pg_temp` dans leur `search_path`.
- **Levé le 21/10/2026 par la mission 5a (options A et B ; WP02, WP07).** Migration 0021 : toute fonction SECURITY
  DEFINER du schéma `public` finit son `search_path` par `pg_temp` ; `post-roles.sql` retire `TEMPORARY` à `PUBLIC` et
  aux rôles `cashless_*`. Tests : `tests/tests_definer_search_path.sql` (table temporaire de l'appelant sans effet sur
  chaque `tenant_of_*`, témoin aux réglages d'avant 0021), `tests/tests_device_rights.sql` §5 (tables temporaires
  refusées à chaque rôle `cashless_*`), `tests/tests_definer_trigger_writers.sql` §4 (borne passée de 77 à une égalité
  à 0).

### OP-N60 — `cashless_app` contourne par accès direct des contrôles de fonctions INVOKER (15 octobre 2026)

- **LEVÉ le 19/11/2026 (mission 11a)**, ADR-216. **Mécanisme.** Migration
  `0091_media_batch_functions.sql` : `create_media_batch` (12 arguments, lot né `ORDERED`, auteur
  obligatoire) et `update_media_batch` (liste blanche de champs, `CL056`) ;
  `set_media_batch_status`, `media_set_status` et `issue_claim_codes` passent `SECURITY DEFINER`
  (corps identique) ; `media_set_status` limité à `SUSPENDED` et `BLACKLISTED` (renforcement).
  `post-roles.sql` §13 retire à `cashless_app` `INSERT`/`UPDATE` de `media_batch` et `UPDATE
  (status)` de `media` ; l'API (`media/batches/batches.service.ts`) appelle les fonctions, verrou
  `pg_advisory_xact_lock`.
- **Test de levée.** `packages/ledger-sql/tests/tests_media_batch_functions.sql` (79 tests : lot
  `ACTIVE` ou `CLOSED` refusé, champ hors liste refusé, `RETIRED` refusé) ; `tests_11a_rights.sql`
  (69 tests, `has_*_privilege` par rôle) ; `apps/api/test/integration/media/blacklist.spec.ts` («
  OP-N60 levée : sous cashless_app, aucune écriture directe de lot ni de statut », 42501).
- **Test de borne inversé.** Les anciens tests qui comptaient l'écriture directe comme permise sont
  inversés : `tests_media_api.sql` test 1 (8 devient 6 droits), `tests_media_claims.sql` test 9 (5
  devient 4), `tests_media_reinstate.sql` (`→ORDERED` exige un acteur), `batches.spec.ts` (l'auteur
  du lot est tracé).
- **Mutations vérifiées** (notes de WP01, WP05, WP03). Limite `p_to` de `media_set_status` retirée :
  `RETIRED` passe, le test `CL020` échoue. `GRANT UPDATE (status) ON media` puis `GRANT INSERT ON
  media_batch` : le test « OP-N60 levée » échoue (42501 attendu, aucune erreur reçue). Verrou du lot
  neutralisé (`if (false && lock)`) : le test des deux `PATCH` échoue. Quatre mutations de droits de
  WP03 détectées.
- **Limite restante.** Le verrou consultatif est pris avant le contrôle RLS (OP-N161).

Relevé au lot 20, cycle 7 (recherche demandée par le porteur : « les autres fonctions qui contrôlent ce qu'un rôle de
processus pourrait aussi faire par un accès direct à la table »). Les rôles des processus des clés n'ont plus de cas
(voir ADR-94, complément du cycle 7) ; restent ceux du rôle de l'API. **Tranché par le porteur le 15/10/2026 (ADR-97) ; non corrigé ici**, la
correction change des routes de l'API hors du lot 20.

- **Risque.** `roles.sql` rend `INSERT` et `UPDATE` sur toutes les tables à `cashless_app` ; `post-roles.sql` ne les
  borne pas sur `media_batch` (toutes les colonnes). Une session de l'API compromise peut : insérer un lot directement
  au statut `ACTIVE` ou `CLOSED`, sans passer par `ORDERED → PERSONALIZED → DELIVERED` (vérifié par la relecture du
  cycle 7 : `INSERT 0 1` dans les deux cas) ; passer un lot à `CLOSED` directement (le passage est permis par
  `media_batch_transition`) sans `close_batch`, donc sans acquérir les cautions ni retirer les bracelets, alors que
  `set_media_batch_status` refuse `CLOSED` ; changer `quantity`, `key_index`, `organizer_id` ou `event_id` d'un lot ;
  et changer le statut d'un bracelet sans motif (`media_set_status` exige un motif ; l'historique garde un motif
  vide). Vérifié en base (`scratchpad/wp20c7/opn60.sql`, transaction annulée) : `UPDATE media_batch SET quantity =
  500` et `SET status = 'CLOSED'` passent depuis `cashless_app`, alors que `set_media_batch_status(…, 'CLOSED', …)` est
  refusé ; `UPDATE media SET status = 'BLACKLISTED'` passe et l'historique garde un motif nul. Une quantité relevée
  par l'API laisse aussi la personnalisation enregistrer au-delà de la commande (la fonction lit la quantité du lot).
  La RLS borne tout cela au partenaire de la session ; les passages de statut restent ceux des tables de passage.
- **En place.** RLS `tenant_isolation` ; déclencheurs de passage (`check_media_transition`, `check_batch_transition`,
  `check_media_batch_key`) ; historiques écrits par leurs seuls déclencheurs (0018). L'API crée un lot par `INSERT`
  direct (`apps/api/src/media/batches/batches.service.ts:68`) et change son statut par `set_media_batch_status` et
  `close_batch` : un droit `INSERT` ne peut donc pas être retiré sans changer la création.
- **Options.** Borner `UPDATE` de `media_batch` par colonne (`status` seul, ou aucun avec une fonction SECURITY
  DEFINER pour chaque passage) et refuser `CLOSED` hors de `close_batch` par une politique restrictive ou un
  déclencheur ; passer `media_set_status` en SECURITY DEFINER et retirer `UPDATE (status)` de `media` à l'API.
- **Décision du porteur (15/10/2026, ADR-97).** Défaut consigné, non corrigé dans la mission 4 ; **levé par la
  mission 11** (back-office) ; **bloque la production : oui**.
- **Condition de levée.** Option retenue appliquée (création d'un lot par une fonction qui impose le statut `ORDERED`,
  ou politique restrictive sur l'`INSERT`) ; test pgTAP depuis `cashless_app` : lot inséré directement en `ACTIVE` ou
  en `CLOSED` refusé, `UPDATE media_batch SET status = 'CLOSED'` et `SET quantity = …` refusés, statut de bracelet
  sans motif refusé.
- **Test qui borne la limite aujourd'hui** (il échoue si elle s'élargit) : `tests/tests_definer_trigger_writers.sql`,
  section 4 : droits de `cashless_app` sur `media_batch` figés colonne par colonne (`INSERT`, `SELECT`, `UPDATE` ;
  aucune suppression).

### OP-N61 — Traitements par tranches (NFR-008) : preuve sur 5 000 bracelets manquante (15 octobre 2026)

Relevé par la vérification d'acceptation de la mission 4 (`acceptance-matrix.json`, 45 critères sur 46 en `pass`,
NFR-008 en échec). **Écart consigné par décision du porteur du 15/10/2026 (ADR-98).**

- **Exigence.** NFR-008 : la clôture d'un lot, le rattrapage du préchargement et le rechiffrement traitent au plus 500
  bracelets par tranche, peuvent être relancés sans double effet, et vont au bout sur un lot de 5 000 bracelets.
- **Ce qui est prouvé.** Tranches de 500 (`FORFEIT_SLICE`, `PRELOAD_SLICE`, `batches.service.ts`) et relance sans
  double effet : clôture sur 600 cautions, deux relances (`apps/api/test/integration/media/batches.spec.ts`) ;
  rechiffrement de 1 200 bracelets en 3 tranches, avec reprise après interruption
  (`apps/api/test/integration/media/data-keys.spec.ts`).
- **Ce qui manque.** Aucun test sur un lot de 5 000 bracelets ; le rattrapage du préchargement n'est testé que sur 3
  bracelets, sans atteindre une tranche (`PRELOAD_SLICE` jamais atteint).
- **Risque.** Une clôture, un rattrapage ou un rechiffrement qui n'irait pas au bout sur un gros lot (durée,
  `transaction_timeout` de 60 s, verrous) en exploitation : lot bloqué à mi-chemin, cautions non acquises ou bracelets
  sous l'ancienne clé de données. Le découpage en tranches et la reprise limitent ce risque sans le mesurer.
- **Mission qui le lève : mission 13** (recette V1), décision du porteur. **Condition de levée** : test sur un lot de
  5 000 bracelets pour les trois traitements (clôture, rattrapage du préchargement au-delà d'une tranche,
  rechiffrement), chacun allant au bout, avec au moins une relance sans double effet ; durées consignées dans le
  rapport de recette.
- **Bloque la production : oui** (la preuve est attendue de la recette, qui précède la production).
- **Pas de test qui fige la limite.** La limite est un manque de preuve, pas un droit ni un contrôle retiré : rien ne
  peut « s'élargir » qu'un test puisse borner. Les tests existants (`batches.spec.ts`, `data-keys.spec.ts`) échouent
  déjà si le découpage ou la reprise régressent.

### OP-N62 — Retrait d'une clé dédiée par la personnalisation sans travail (16 octobre 2026)

Limite résiduelle de la correction de SEC-1 (revue post-fusion de la mission 4, correctif
post-fusion n° 1, ADR-102), consignée selon la règle 3 de `CLAUDE.md`.

- **Risque.** `retire_dedicated_key` (schéma de référence, SECURITY DEFINER) retire une clé dédiée
  dont tous les lots sont clos : clé et clés de données retirées, mots de passe effacés, bracelets
  en fin de vie. Elle ne vérifie pas qu'un travail `RETIRE_KEY` approuvé est en cours. Depuis la
  migration 0020, seul `cashless_perso` peut l'appeler (l'API et `PUBLIC` ne le peuvent plus) : un
  processus de personnalisation compromis retirerait une clé dédiée sans décision à deux. Le modèle
  de menace retenu par la mission (connexion de l'API compromise) n'est plus concerné.
- **En place.** `EXECUTE` retiré à `PUBLIC` et à `cashless_app` ; la personnalisation n'exécute
  `RETIRE_KEY` qu'après la revérification de la demande (`TagKeyJobGate`) ; la désactivation dans le
  KMS qui suit n'est acceptée que pour une clé `RETIRED` après un retrait approuvé.
- **Mission qui le lève : mission 5**, avec OP-N44 (droits d'exécution des fonctions du schéma
  accordés rôle par rôle) — **confirmé par le porteur le 16/10/2026**. Condition de levée
  : `retire_dedicated_key` n'est plus appelable que par une fonction qui exige un travail
  `RETIRE_KEY` `RUNNING` de la même clé, issu d'une demande exécutée (ou la vérification est ajoutée
  par migration à une fonction de remplacement) ; test : appel sans travail refusé.
- **Test qui échoue si la limite s'élargit** : `tests/tests_tag_key_job_approval.sql` (droit
  d'exécution de `retire_dedicated_key` : personnalisation seulement ; refusé à `PUBLIC`, à l'API, à
  la plateforme, aux clés de bracelet et à la commande d'administration).
- **Seconde limite, délai d'une demande approuvée (confirmée par le porteur le 16/10/2026,
  mission 5, ADR-102 complété).** `enqueue_tag_key_job` ne lit pas `expires_at` : une demande
  `APPROVED` jamais exécutée sert encore plus tard, une seule fois (index uniques). La mission 5
  la fait refuser une fois `expires_at` dépassé. Test qui documente le comportement actuel :
  `tests/tests_tag_key_job_approval.sql`, section 6 (à inverser à la levée).
- **Levé le 21/10/2026 par la mission 5a (WP06, migration 0025, puis droits de WP07 ; ADR-102).** Le retrait d'une
  clé dédiée exige le travail `RETIRE_KEY` `RUNNING` de la même clé, et une demande approuvée périmée est refusée
  (`CL023`). Test : `tests/tests_tag_key_retire_guard.sql` (sections 2 à 4 : demande périmée refusée, retrait par le
  travail en cours, refus sans travail).

### OP-N63 — Clé d'accord d'un terminal réécrite par l'API (16 octobre 2026)

Signalé par le correctif post-fusion n° 1 en cherchant les autres entrées qu'un processus des clés
consomme après qu'une autre connexion les a déposées (consigne 6). **Écart accepté, bloque la
production : oui, levé par la mission 5 (enrôlement réel des terminaux) ; confirmé par le porteur
le 16/10/2026 ; ADR-105.**

- **Constat.** `roles.sql` (kit) accorde à `cashless_app` `UPDATE (agreement_public_key)` sur
  `device`. Le processus des clés de bracelet (`POST /media/auth-keys`) chiffre le mot de passe d'un
  bracelet pour cette clé (ECDH-ES P-256).
- **Risque.** Une session de l'API compromise remplace la clé d'accord d'un terminal par la sienne ;
  la réponse suivante de `POST /media/auth-keys` pour ce terminal devient lisible par elle si elle
  intercepte cette réponse. Aujourd'hui l'identité du terminal est un faux qui croit des en-têtes
  (OP-N42, bloque la production) : le risque est couvert par ce point jusqu'à la mission 5.
- **Décision.** Avec l'enrôlement réel (mission 5) : clé d'accord écrite à l'enrôlement
  seulement, par une fonction qui vérifie le code d'enrôlement, et `UPDATE (agreement_public_key)`
  retiré à `cashless_app` ; test : réécriture directe refusée. Fichier concerné :
  `packages/ledger-sql/roles.sql` (kit), corrigé par `post-roles.sql`.
- **Test qui échoue si la limite s'élargit** : `tests/tests_tag_key_job_approval.sql`, section 7
  (liste exacte des colonnes de `device` que `cashless_app` peut mettre à jour, `INSERT`,
  `REFERENCES`, `DELETE`, `TRUNCATE`).
- **Levé le 21/10/2026 par la mission 5a (WP03, WP07 ; ADR-105).** La clé d'accord n'est écrite qu'à l'enrôlement,
  par la fonction qui consomme le code d'enrôlement ; `UPDATE (agreement_public_key)` et `INSERT` sur `device` sont
  retirés à `cashless_app`. Tests : `tests/tests_device_rights.sql` §1 (liste exacte des colonnes modifiables) et §2
  (réécriture directe de chaque colonne protégée refusée). Les colonnes encore modifiables relèvent d'OP-N69.

### OP-N64 — Terminal iOS : clé de signature non attestée (19 octobre 2026)

- **CÔTÉ SERVEUR PRÊT, NON LEVÉ (mission 11a, WP02 et WP13, ADR-222).** Le serveur garde la clé App
  Attest à l'enrôlement (migration `0095_device_app_attest_key.sql` : table `device_app_attest_key`,
  `enroll_device` à 15 arguments, `advance_app_attest_counter(uuid, bytea, bigint)`, `CL059`) et
  sait vérifier une assertion (`attestation/ios-app-attest-assertion.ts`,
  `IosAppAttestAssertionVerifier`, **aucun appelant en production**, voulu et gardé par
  `test/unit/attestation/assertion-architecture.spec.ts`).
- **La borne iOS reste en place** : `POST /media/auth-keys` refuse toujours un terminal iOS
  (`device-auth-matrix.spec.ts` et `media-port-swap.spec.ts` inchangés).
- **Reste pour la mission 12** : envoyer les assertions App Attest, brancher le vérificateur,
  **puis** retirer la borne iOS. **Limite en toutes lettres : un vecteur d'assertion réel d'Apple
  est exigé avant la mission 12.** Les vecteurs de test sont générés localement (R1) : une erreur de
  double hachage ECDSA y serait invisible. Relecture du 19/11/2026 : code conforme à la procédure
  Apple, lu contre la spécification, jamais exercé sur un appareil. Compteur et déni de service :
  OP-N152.
- **Test.** `tests_device_app_attest.sql`, `app-attest-enrollment.spec.ts`,
  `app-attest-assertion.spec.ts`, `ios-assertion.spec.ts` ; mutations de WP13 : `rpIdHash` retiré,
  compteur `>=`, clé non passée à `enroll_device`, hachage triple, retour d'`advance` ignoré :
  toutes détectées.
- **Fichier à faire relire par une personne.** `attestation/ios-app-attest-assertion.ts`
  (cryptographie) et `advance_app_attest_counter` (`0095`).

Signalé au plan de la mission 5a. **Écart accepté, bloque la production : non ; réexaminé par la mission 12 (app
terminal) ; décision du porteur du 19/10/2026 ; ADR-106.**

- **Constat.** App Attest atteste sa propre clé et l'intégrité de l'app, pas la clé de signature ECDSA P-256 du
  terminal (requêtes signées, CSR, certificat mTLS).
- **Risque.** Une app iOS dont la clé de signature serait extraite de l'appareil pourrait signer hors de lui. Borné :
  un iPhone encaisse en QR seulement et ne reçoit jamais le mot de passe d'un bracelet.
- **Ce qui est fait en attendant.** Le défi d'enrôlement couvre le code, le `serial` et les deux clés publiques ; le
  jeton, le certificat et la signature restent exigés ensemble ; révocation immédiate.
- **Condition de levée.** Requêtes iOS signées par assertion App Attest (ou preuve équivalente).
- **Test qui échoue si la limite s'élargit** : `POST /media/auth-keys` refuse un terminal `os = IOS`.
- **Vérifié le 21/10/2026 (WP18)** : bornes « borne iOS (OP-N64) » de
  `apps/api/test/integration/end-to-end/device-auth-matrix.spec.ts` (seule `/media/auth-keys` refuse un terminal iOS)
  et de `media-port-swap.spec.ts`. Pour la mission 12 : le `keyId` App Attest (credentialId) devra être renvoyé par le
  port et stocké (assertions), et l'app passe `iosClientDataHash` tel quel à `attestKey`.

### OP-N65 — Rafraîchissement : grâce de 60 s pour le même terminal (19 octobre 2026)

Signalé par la relecture contradictoire du plan de la mission 5a. **Écart accepté, bloque la production : non ;
réexaminé par la mission 13 (recette V1) ; décision du porteur du 19/10/2026 ; ADR-108.**

- **Constat.** Une réponse de rafraîchissement perdue fait réessayer le terminal avec un jeton déjà consommé.
- **Risque.** Un jeton consommé volé, représenté dans les 60 s, donnerait une paire neuve, à condition d'avoir aussi la
  clé de signature et le certificat du terminal (mTLS et preuve de possession exigés).
- **Test qui échoue si la limite s'élargit** : seconde représentation, plus de 60 s ou autre certificat → famille
  révoquée, jeton d'appareil de la famille refusé.
- **Vérifié le 21/10/2026 (WP18)** : « borne d'OP-N65 » (trois tests) de
  `apps/api/test/integration/devices/refresh.spec.ts` et `packages/ledger-sql/tests/tests_device_tokens.sql` §2.

### OP-N67 — Attestation Android : identité de l'app lue dans la liste logicielle (19 octobre 2026)

Signalé par l'implémentation de WP10 (mission 5a). **Écart accepté, affaiblit le plan, bloque la production : non ;
réexaminé par la mission 13 (recette V1) ; décision du porteur du 19/10/2026 ; ADR-110.**

- **Constat.** `research.md` R-05 voulait lire `attestationApplicationId` (paquet et empreintes de signature de l'app)
  dans la liste matérielle de Key Attestation. Sur les vrais appareils, ce champ est écrit par le service Keystore du
  système, donc placé dans `softwareEnforced` : la lecture stricte refuserait tout terminal Android.
- **Risque.** Un système d'exploitation compromis peut mentir sur l'app qui a créé la clé. Borné : la clé reste
  générée dans le TEE ou StrongBox (`origin = GENERATED`, chaîne signée par le matériel) ; `verifiedBootState =
  Verified`, `deviceLocked` et les niveaux de correctif restent lus dans la liste matérielle, et chaque certificat de
  la chaîne est contrôlé contre la liste de révocation de Google ; un système modifié ne passe pas le démarrage vérifié
  sans casser le TEE.
- **Ce qui est fait.** Seul ce champ est lu dans `softwareEnforced` ; s'il est aussi dans la liste matérielle, cette
  valeur prime et les deux doivent concorder.
- **Condition de levée.** Lecture dans la liste matérielle si les appareils cibles l'y placent, ou preuve d'intégrité
  de l'app complémentaire (Play Integrity) décidée en recette.
- **Test qui échoue si la limite s'élargit** : analyse du source qui échoue si un autre champ que
  `attestationApplicationId` est lu dans `softwareEnforced`, et tests de comportement : un autre contrôle
  (`rootOfTrust`, `origin`…) présent seulement dans `softwareEnforced` → refus ; valeurs différentes entre les deux
  listes → refus (`apps/api/test/unit/attestation/android.spec.ts`).

### OP-N68 — Fonction créée hors de `migrate.ts` : exécutable par PUBLIC jusqu'au rejeu des droits (20 octobre 2026)

Signalé par l'implémentation de WP07 (mission 5a). **Écart au plan accepté (contrôle non tenu) ; levé par la
mission 7 ; décisions du porteur du 20/10/2026 (option « une seule transaction », puis mission 7) ; ADR-111.**

- **Constat.** Le plan de WP07 demandait `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM
  PUBLIC`. Cette forme est sans effet dans PostgreSQL : un défaut posé par schéma ne retire pas le défaut global. La
  forme globale retire aussi `EXECUTE` à pgTAP et aux fonctions `pg_temp` des suites, qui cassent toutes.
- **Ce qui est fait.** `post-roles.sql` retire `EXECUTE` à `PUBLIC` sur toutes les fonctions de `public`, et
  `migrate.ts` applique la série de migrations et le rejeu de `roles.sql` et `post-roles.sql` dans une seule
  transaction (avec un verrou consultatif) : une fonction livrée par une migration n'est jamais exécutable par
  `PUBLIC`, même un instant.
- **Risque.** Une fonction créée à la main par le propriétaire (correctif d'urgence en psql, script d'exploitation)
  reçoit `EXECUTE` pour `PUBLIC` : tout rôle connecté, dont `cashless_app` et les processus des clés, peut l'appeler
  jusqu'au prochain passage de `migrate.ts`. Si elle est `SECURITY DEFINER`, elle s'exécute avec les droits du
  propriétaire, qui ignore la RLS.
- **Garde.** Règle d'exploitation : aucune fonction créée hors d'une migration ; après un correctif manuel, relancer
  `migrate.ts`.
- **Condition de levée.** Droit par défaut global (`ALTER DEFAULT PRIVILEGES FOR ROLE <propriétaire> REVOKE EXECUTE ON
  FUNCTIONS FROM PUBLIC`) une fois que les suites pgTAP n'en dépendent plus (pgTAP installé avec des droits
  explicites, ou droit rendu dans la transaction de chaque suite) ; la première assertion de la §4 de
  `tests_execute_grants.sql` s'inverse alors.
- **Tests qui bornent la limite** : `packages/ledger-sql/tests/tests_execute_grants.sql` §4 (« LIMITE RESTANTE : fonction
  créée à la main hors de migrate.ts exécutable par PUBLIC jusqu'au rejeu », puis fermeture au rejeu) ;
  `apps/api/test/integration/transverse/migrate-rights.spec.ts` (série et droits dans une même transaction ; échoue si
  le rejeu sort de la transaction ou si `post-roles.sql` cesse de retirer `PUBLIC`).

**Levé le 04/11/2026 par la mission 7 (lot WP08 ; constaté par WP21).** `post-roles.sql` §8a pose le
droit par défaut global `ALTER DEFAULT PRIVILEGES FOR ROLE <propriétaire> REVOKE EXECUTE ON
FUNCTIONS FROM PUBLIC` ; `_grants_for_tests.sql` le rouvre seulement le temps d'installer pgTAP. Une
fonction créée à la main n'est plus exécutable ni par `PUBLIC` ni par un rôle.

Preuves, rejouées sur `cashless_wp21c` (PASS) : `tests_execute_grants.sql` (79 assertions ; §4
inversé : « OP-N68 levée : fonction créée à la main par le propriétaire, exécutable ni par PUBLIC ni
par un rôle » et « défaut global (sans IN SCHEMA) posé pour le propriétaire courant ») ;
`transverse/migrate-rights.spec.ts` (série et droits dans une même transaction).

### OP-N69 — Terminal : numérotation, présence et affectation écrites directement par l'API (20 octobre 2026)

Relevé par la relecture indépendante de WP07 (mission 5a). **Défaut antérieur à la mission, ni créé ni aggravé par
WP07 ; consigné, levé par la mission 7 ; décision du porteur du 20/10/2026 ; ADR-112.**

- **Constat.** Après WP07, `cashless_app` n'insère plus dans `device` et ne touche plus au statut ni aux clés, mais
  garde `UPDATE` sur neuf colonnes : `app_mode`, `nfc_enabled`, `event_id`, `pos_id`, `station_name`,
  `last_snapshot_version`, `last_seen_at`, `next_seq_floor`, `personal_phone` (`post-roles.sql`, section 5).
- **Réduit le 26/10/2026 (mission 5b, WP07 ; constaté à la revue post-fusion du 27/10/2026).** `post-roles.sql`
  (section 6) ne laisse plus à `cashless_app` que `UPDATE (station_name, last_snapshot_version, last_seen_at,
  next_seq_floor)`. `event_id`, `pos_id`, `app_mode`, `nfc_enabled` et `personal_phone` ne sont plus modifiables
  directement : le déplacement d'un terminal et le contournement de la règle du téléphone personnel décrits
  ci-dessous sont fermés (renforcement). Preuve : `tests_device_rights.sql` §1. Restent ouverts : le plancher de
  numérotation et la dernière présence (condition de levée inchangée, mission 7).
- **Risque.** Une session de l'API compromise peut déplacer un terminal vers un autre événement ou point de vente
  (`event_id`, `pos_id`), abaisser ou relever le plancher de ses numéros de séquence (`next_seq_floor` : rejeu ou refus
  de lots hors ligne), ou falsifier sa dernière présence. Elle peut aussi réécrire `personal_phone` et `app_mode`, et
  contourner ainsi la règle du téléphone personnel (mode `KEYPAD_TPE` seulement ; revue post-fusion de la mission 5a,
  SEC-3). Le statut, les clés, l'empreinte du certificat et le partenaire restent protégés ; chaque requête relit le
  statut et le partenaire en base.
- **Condition de levée.** Ces écritures passent par des fonctions de la base qui contrôlent la transition (affectation
  dans le périmètre de l'organisateur, plancher qui ne descend jamais, présence posée par l'heure de la base), et les
  `UPDATE` directs correspondants sont retirés à `cashless_app`.
- **Test qui échoue si la limite s'élargit** : `packages/ledger-sql/tests/tests_device_rights.sql` §1 (« cashless_app :
  colonnes de device modifiables, liste exacte »).

**Levé le 04/11/2026 par la mission 7 (lots WP07 et WP08 ; constaté par WP21).** `cashless_app` n'a
plus aucun `UPDATE` direct sur `device`, `station_name` compris : la présence, la version de
snapshot acquittée, le nom de station et le plancher de numérotation passent par des fonctions de la
base (`record_device_heartbeat`, `ack_offline_snapshot`, `set_device_station_name`, migrations
`0022` et `0048`).

Preuve, rejouée sur `cashless_wp21c` (PASS) : `tests_device_rights.sql` (89 assertions ; §1 «
colonnes de device modifiables, liste VIDE (OP-N69 levée) » et §2 « OP-N69 levée : station_name
n'est plus modifiable en direct »). La suite échoue si une colonne redevient modifiable.

### OP-N70 — Suites de la mission 4 encore sous le faux d'identité du terminal (20 octobre 2026)

Signalé par l'implémentation de WP12 (mission 5a). **Écart à la définition de fin de WP12, accepté ; levé par WP18 de
la même mission ; décision du porteur du 20/10/2026 ; ADR-113.**

- **Constat.** La définition de fin de WP12 voulait toute la suite de la mission 4 avec l'identité réelle. Ces suites
  sont servies en clair par supertest, donc sans certificat client : elles tournent sous `DEVICE_IDENTITY_FAKE=1`
  (posé par `apps/api/test/support/app.ts`). L'identité réelle est prouvée en HTTPS mTLS par `media-port-swap.spec.ts`
  (`POST /v1/taps`, `POST /v1/media/auth-keys`, matrice des preuves NFR-002, rejeu, révocation, suspension).
- **Risque.** Une route de terminal de la mission 4 dont le comportement dépendrait de l'identité réelle (par exemple
  un champ lu autrement que par le faux) ne serait pas couverte. Le faux est refusé en production
  (`production-guard.spec.ts`).
- **Condition de levée (WP18).** Au moins une route de chaque contrôleur de terminal de la mission 4 servie en HTTPS
  réel avec le terminal de test ; un test échoue si une route de terminal n'est couverte par aucun test en identité
  réelle.
- **Levé le 21/10/2026 par WP18.** `apps/api/test/integration/end-to-end/device-auth-matrix.spec.ts` croise les
  routes de terminal du contrat (`security` avec `deviceSignature`) et celles que les processus servent sous
  `DeviceGuard` : une route sans cas fait échouer la suite ; chaque route est servie en HTTPS mTLS avec le terminal de
  test (acceptée avec les trois preuves, refusée pour chacune). Les autres suites de la mission 4 restent sous le faux,
  refusé en production.

### OP-N71 — Idempotence : rejeu sur une autre ressource et entre personnes (21 octobre 2026)

Signalé par la relecture de WP16 (mission 5a), défaut antérieur (mission 1, `contracts/idempotency.md` règle 3).
**Correction transverse décidée par le porteur le 21/10/2026 ; confiée à WP18 de la mission 5a ; ADR-116.**

- **Constat.** `requestHash` (`apps/api/src/idempotency/request-hash.ts`) prend le modèle de route, pas le chemin
  concret, et `api_idempotency` rangeait la clé sous (partenaire, portée, clé). `POST /v1/devices/A/revoke` puis
  `POST /v1/devices/B/revoke` avec la même `Idempotency-Key` et le même motif : le second rejoue le 200 du premier, B
  reste actif. Toutes les routes `/:id` idempotentes sont concernées (partenaire, personnes, événements, approbations,
  médias, terminaux).
- **Risque.** Action de sécurité (révocation, suspension) crue faite et non faite ; réponse d'une ressource rendue à
  une personne du même partenaire qui n'y a pas droit, si elle connaît la clé.
- **Condition de levée (WP18).** Empreinte sur le chemin concret et clé liée à l'appelant (ADR-116), règle 3 du contrat
  mise à jour ; tests : même clé sur deux `:id` → `409 IDEMPOTENCY_KEY_REUSED` (statut de `openapi.yaml` et du code ;
  « 422 » corrigé, décision du porteur du 21/10/2026), même clé par deux personnes → aucune réponse de l'autre, rejeu
  légitime inchangé ; consigne de déploiement pour les lignes antérieures.
- **Levé le 21/10/2026 par WP18 (ADR-116).** Empreinte sur le chemin concret (sans la chaîne de requête) et liée à
  l'appelant (personne, terminal ou festivalier, posés par les gardes) ; règle 3 de `kitty-specs/fondations-grand-livre-01M4AY8M/contracts/
  idempotency.md` mise à jour. Tests : `apps/api/test/integration/devices/admin.spec.ts` (« ADR-116 : même clé sur deux
  `:id` → 409… ; B traité par sa clé », « ADR-116 : même clé par une autre personne du partenaire → aucune réponse de
  l'autre »), `integration/transverse/idempotency.spec.ts` (chaîne de requête hors de l'empreinte : rejeu),
  `unit/idempotency/request-hash.spec.ts`, `integration/media/personalization.spec.ts` (autre personne : 409).
  Consigne de déploiement : celle d'OP-N54 ci-dessus. Effet : sur une route de guichet, une autre personne qui reprend
  la même clé reçoit `409`.

### OP-N72 — Enrôlement : limite en amont absente, chaîne d'audit de la plateforme sollicitée (21 octobre 2026)

Limite résiduelle de la correction d'ADR-117 (relecture de WP14, cycle 2 ; mise en œuvre par WP18, migration 0030).
**Proposé par l'agent le 21/10/2026, confirmé par le porteur le même jour ; bloque la production : non ; levé par la
mission 13 (recette V1).**

- **Constat.** `POST /v1/device-enrollments` est une route sans compte. La migration 0030 rend les limites atomiques
  (verrous de l'adresse puis du code pris avant le contrôle, dans la même transaction), agrège l'adresse par /64 en
  IPv6 (IPv4 encapsulée ramenée à IPv4) et nomme la limite franchie (`limit: code|address`). Restent : chaque refus d'un
  code inconnu écrit dans la chaîne d'audit de la plateforme et en prend le verrou ; un attaquant qui dispose de
  nombreuses adresses (/64 différents) n'est borné que par adresse.
- **Risque.** Déni de service : une rafale de refus depuis de nombreuses adresses sérialise les écritures de la chaîne
  d'audit de la plateforme et ralentit les autres refus d'enrôlement. Pas de fuite ni d'enrôlement indu (60 bits
  d'entropie par code, 10 essais par code et par heure).
- **En place.** Limites par code et par adresse, atomiques ; au-delà, une seule trace `RATE_LIMITED` par fenêtre, les
  `429` suivants n'écrivent rien.
- **Condition de levée.** Limite de débit en amont (répartiteur ou passerelle) sur `POST /v1/device-enrollments`,
  décrite et vérifiée sur l'environnement de recette.
- **Test qui échoue si la limite s'élargit** : `packages/ledger-sql/tests/tests_enrollment_limits.sql` §3 (limite par
  /64) et §5 (rafale qui a passé le contrôle préalable : écritures bornées) ;
  `apps/api/test/integration/devices/enrollment-limits.spec.ts` (requêtes simultanées, IPv6).

### OP-N73 — Autorité des terminaux et signataire des jetons d'appareil : faux seulement (21 octobre 2026)

Signalé par la relecture de WP18 (mission 5a, constat M1) ; prévu par la contrainte C-004 de la mission (« pas
d'adaptateur AWS »), jamais nommé en dette. **Bloque la production : oui ; levé par la mission
12b, avec OP-N41 (déplacé de la mission 7 le 29/10/2026, ADR-138) ; décision du porteur du
21/10/2026 ; ADR-119.**

- **Constat.** `DeviceCaPort` et `TokenSignerPort` n'ont que des faux (`apps/api/src/device-ca/fake-device-ca.ts`,
  `apps/api/src/device-tokens/fake-token-signer.ts`) ; l'adaptateur réel (KMS ou HSM) attend la région (OP-N11).
- **Risque.** Aucun en production tant que la garde tient : le démarrage est refusé ; la dette bloque la mise en
  service. Un faux câblé en production rendrait les certificats et les jetons d'appareil forgeables par qui lit le
  code.
- **En place.** Les deux faux refusent de se construire en production et la garde de démarrage refuse un processus qui
  en porte un.
- **Condition de levée.** Adaptateurs réels des deux ports (clé de l'autorité et clé de signature des jetons hors du
  code et de l'environnement, SPEC §13.2), garde levée pour ces deux ports seulement.
- **Test qui échoue si la limite s'élargit** : `apps/api/test/integration/end-to-end/device-latency.spec.ts` (« faux de
  … seul : démarrage refusé », pour l'autorité et pour le signataire), `apps/api/test/unit/production-guard.spec.ts`.

- **Mise à jour du 30/11/2026 (mission 12b-2, ADR-241) : levé côté code, en attente de l'essai
  réel.** Les deux adaptateurs réels existent (`apps/api/src/device-ca/kms-device-ca.ts`,
  `apps/api/src/device-tokens/kms-token-signer.ts`), clés P-256 dans AWS KMS ; ils restent refusés
  en production tant que `device-ca` et `device-token-signer` ne sont pas dans
  `PRODUCTION_ENABLED_SERVICES` (vide). Le point n'est retiré qu'après les deux essais réels (`npm
  run essai -w @cashless/api -- device-ca`, `-- device-token-signer`) et la PR relue qui lève la
  garde ; **aucun essai n'a eu lieu contre AWS**. Écart accepté en échange : OP-N213 (§17). Le texte
  d'origine ci-dessus est conservé.

### OP-N74 — Enrôlement sur un événement clos ou un point de vente supprimé (21 octobre 2026)

Relevé par la revue post-fusion de la mission 5a (DRIFT-1). **Écart à la spécification, consigné ; bloque la production :
non ; décision du porteur du 21/10/2026 ; ADR-120. LEVÉ le 26/10/2026 par la mission 5b (WP06, vérifié par WP14).**

- **Levée.** Migration `0035_enrollment_event_state.sql` (décision du porteur `DM-01M5HKDXSTFR5JS88GZ4B2EA5J`) :
  `create_device_enrollment_code` relit l'événement sous `FOR SHARE` et refuse (`CL031`) `CLOSED` pour tout mode et,
  dès `CLOSING`, les modes `CATALOG_POS` et `KEYPAD_TPE` (`TOPUP_DESK` permis jusqu'avant `CLOSED`) ; `enroll_device`
  refuse de même d'après l'événement du code et contrôle que le point de vente existe, appartient au partenaire et à
  l'événement du code (« supprimé » = absent, aucune suppression n'existe en base). Aucun terminal, code, jeton ni
  historique écrit sur un refus ; l'essai `EVENT_CLOSED` et l'audit sont écrits hors de la transaction annulée (ADR-117).
  Preuves : `packages/ledger-sql/tests/tests_enrollment_event_state.sql` (matrice états × modes : « émission : aucun
  code écrit pour les 16 refus », « émission : les 12 codes permis sont écrits », « enrôlement : aucun code refusé
  consommé, aucun terminal créé », « point de vente rattaché à un autre événement que celui du code : CL031 »,
  verrou `FOR SHARE` prouvé par `pgrowlocks`).
- **Historique du constat (21/10/2026).** Ce qui suit décrit l'écart tel qu'il était avant la levée.

- **Constat.** La spécification de la mission 5a (cas limites) exige le refus d'un enrôlement dont le code vise un
  événement clos ou annulé, ou un point de vente supprimé entre l'émission et l'enrôlement.
  `create_device_enrollment_code`, `check_device_enrollment_code` et `enroll_device` (migration 0022) ne lisent ni
  l'état de l'événement ni celui du point de vente. L'état « annulé » n'existe pas dans `event_status` (le plus proche
  est `CLOSED`).
- **Risque.** Un code encore valide (24 h par défaut, 7 jours au plus) enrôle un terminal affecté à un événement clos.
  Faible en 5a : le terminal n'encaisse rien tant que la mission 5b n'a pas livré le paiement ; il grandit avec elle.
- **En place.** Le code est à usage unique, borné dans le temps, révocable avec le terminal ; l'enrôlement est audité.
- **Condition de levée.** `create_device_enrollment_code` et `enroll_device` refusent un événement `CLOSED` (et les
  états de clôture que la mission 5b jugera bloquants) et un point de vente supprimé ; test pgTAP par refus, aucune
  ligne écrite.
- **Test.** Aucun test ne fige ce manque : c'est un contrôle absent, pas un droit qui peut s'élargir (même cas
  qu'OP-N55).

### OP-N75 — Purges des nonces et des essais d'enrôlement exécutées par l'API publique (21 octobre 2026)

Fiche de la limite acceptée par ADR-114 (décision du porteur du 20/10/2026), complétée après la revue post-fusion de
la mission 5a (SEC-1). **Bloque la production : non ; levée par la mission 7 ; décision du porteur du 21/10/2026.**

- **Constat.** `post-roles.sql` (section 4a) accorde à `cashless_app` `EXECUTE` sur `purge_device_request_nonces` et
  `purge_device_enrollment_attempts` (SECURITY DEFINER), appelées par le travailleur `device-purge` de l'API publique.
- **Risque.** Droit plus large que le plan : une session de l'API compromise peut lancer les purges à volonté. Chaque
  purge ne retire que des lignes hors de leur fenêtre, à l'heure de la base.
- **Condition de levée.** Rôle et connexion de maintenance dédiés (mission 7, qui revoit déjà les droits de la base :
  OP-N68, OP-N69), `EXECUTE` retiré à `cashless_app`.
- **Test qui échoue si la limite s'élargit** : `packages/ledger-sql/tests/tests_device_purge_window.sql` (aucune purge
  ne retire un nonce encore dans sa fenêtre ni un essai de moins de 24 h) et les listes figées de
  `tests_execute_grants.sql`.

**Levé le 04/11/2026 par la mission 7 (lots WP08 et WP10 ; constaté par WP21).** Le rôle
`cashless_maint` et le processus `maintenance` (`DATABASE_URL_MAINT`) exécutent seuls
`purge_device_request_nonces` et `purge_device_enrollment_attempts` (`post-roles.sql` §8g) ;
`EXECUTE` retiré à `cashless_app` et refusé à `cashless_tagkeys`.

Preuves, rejouées sur `cashless_wp21c` (PASS) : `tests_device_purge_window.sql` (9 assertions,
appelée sous `cashless_maint` : « cashless_app n'exécute plus purge_device_request_nonces (OP-N75)
», aucune purge ne retire une ligne encore dans sa fenêtre) et `tests_execute_grants.sql` (liste
figée des fonctions de `cashless_maint`). Le refus d'un `DATABASE_URL_MAINT` propriétaire ou superutilisateur en production est
levé (OP-N95 point 3, 04/11/2026).

### OP-N77 — Secrets de l'API exigés par tous les processus (23 octobre 2026)

Constaté par la relecture de WP08 de la mission 5b (constat 2) ; défaut antérieur à la mission. ADR-125.
**Bloque la production : non ; levée : mission 13 (recette V1).**

- **Constat.** `loadConfig` est commun à tous les processus ; en production, les trois secrets HMAC de l'API sont
  obligatoires dans l'environnement des processus des clés, d'administration des clés et de personnalisation.
- **Risque.** Un processus compromis qui n'a pas besoin de ces secrets les obtient quand même (empreintes des PIN,
  codes d'enrôlement, registre d'idempotence) : surface d'exposition plus large que nécessaire.
- **Condition de levée.** Chaque processus n'exige et ne reçoit que ses propres secrets ; test qui le prouve par
  processus.
- **Test qui échoue si la limite s'élargit** : `apps/api/test/unit/config.spec.ts` (liste fermée des secrets
  obligatoires en production).

### OP-N78 — Registre des essais de PIN sans purge (26 octobre 2026)

Constaté par la relecture de WP07 de la mission 5b. ADR-127. **Bloque la production : non ; levée : mission 13
(recette V1), décision du porteur du 26/10/2026.**

- **Constat.** `vendor_pin_check` (migration `0031_vendors.sql`) garde chaque essai de PIN ; aucune fonction ni aucun
  travailleur ne retire les lignes hors de leur fenêtre (contrairement aux nonces et aux essais d'enrôlement,
  OP-N75).
- **Risque.** Croissance sans limite de la table (volume, durée des sauvegardes, coût des requêtes de comptage des
  essais) ; aucune donnée secrète n'y est stockée (pas de PIN), donc pas de risque de confidentialité.
- **Condition de levée.** Fonction de purge bornée à la fenêtre de comptage des essais (aucun essai encore compté ne
  disparaît), exécutée par un rôle dédié (même décision qu'OP-N75) ; test pgTAP qui le prouve.

### OP-N79 — Session de vendeur : `vendor_id` hors de la clé composite (26 octobre 2026)

- **LEVÉ le 18/11/2026 (mission 11a)**, ADR-216. **Mécanisme.** Migration
  `0090_sale_attribution_vendor_key.sql` : clé `(id, vendor_id)` sur `vendor_session` et clé
  étrangère `sale_attribution_session_vendor_fk`, qui refuse une attribution dont le vendeur n'est
  pas celui de la session.
- **Test de levée.** `packages/ledger-sql/tests/tests_vendor_session_key.sql` (11 tests :
  attribution (session A, vendeur B) refusée en `23503`). **Test de borne inversé.** La seconde
  barrière ne manque plus ; `tests_payment_rights.sql` et `tests_11a_rights.sql` figent les droits
  qui laissaient seule la première barrière.
- **Mutation vérifiée** (WP01, rejouée en relecture). `DROP CONSTRAINT
  sale_attribution_session_vendor_fk` : le cas (session A, vendeur B) passe, le test `23503` échoue.

Proposé par la relecture de WP07 de la mission 5b. ADR-127. **Bloque la production : non ; durcissement reporté par le
porteur le 26/10/2026 ; levée proposée : mission 11, avec OP-N76.**

- **Constat.** La référence de `sale_attribution` vers `vendor_session` ne porte pas `vendor_id` : le schéma n'impose
  pas que le vendeur d'une vente soit celui de la session désignée. Seule la fonction d'écriture le garantit.
- **Risque.** Une écriture directe dans `sale_attribution` pourrait attribuer une vente à un autre vendeur que celui
  de la session. Ce chemin est fermé depuis WP07 (`REVOKE INSERT, UPDATE ON sale_attribution FROM cashless_app`) ;
  il reste une seule barrière au lieu de deux.
- **Condition de levée.** Clé composite `(vendor_session_id, vendor_id)` référencée par `sale_attribution` (retouche de
  `0033_payments.sql` ou nouvelle migration), avec test pgTAP d'une attribution incohérente refusée.
- **Test qui échoue si la limite s'élargit** : `packages/ledger-sql/tests/tests_payment_rights.sql` (WP07 :
  `cashless_app` n'a ni `INSERT` ni `UPDATE` sur `sale_attribution`).

### OP-N80 — Pool du verrou d'essai de PIN : dimensionnement non mesuré (26 octobre 2026)

Report de la relecture WP09 cycle 3 (mission 5b), traité par WP14 : **consigné, non mesuré en charge** ; report à la
mission 13 accepté par le porteur le 26/10/2026 (ADR-130). **Bloque la production : non** (disponibilité, aucun droit élargi).

- **Constat.** `SessionLock` tient une connexion de son pool dédié pendant toute la requête d'ouverture de session
  (vérification argon2 comprise, ~60 ms). Si plus de `poolSize` ouvertures arrivent ensemble, `pool.connect` attend
  10 s puis la requête échoue en `500` (pas de `429`).
- **Risque.** Un pic d'ouvertures de session (ouverture de l'événement : tous les terminaux ensemble) dégrade
  l'ouverture ; aucune écriture partielle (rien n'est consommé avant le verrou).
- **Condition de levée.** Mesure en charge à la recette V1 (mission 13), puis taille du pool ajustée ou refus `429`
  immédiat à la saturation ; test qui échoue si la saturation rend un `500`.
- **Test.** Aucun à ce jour : le comportement n'a pas été mesuré par la mission 5b (preuve de la concurrence des
  essais : `vendor-sessions.spec.ts`, « essais simultanés depuis 5 terminaux »).


### OP-N81 — Adaptateurs PSP réels et coffre des secrets reportés (27 octobre 2026)

Décision du porteur au cadrage de la mission 6 (`recharges-caisses-psp-01M5YEBA`, DM `01M5YF39MKBNF9VHJ7JM49B0SE` et
`01M5YF3D9YZZPHP1FGEWH3E4ME`) : faux gardés plus longtemps que prévu (règle 1 de `CLAUDE.md`) ; ADR-131.
**Bloque la production : oui** pour les recharges en ligne.

- **Constat.** Aucun accès de test PSP n'existe (action 11). La mission 6 livre le port `PspAdapter` (initier,
  vérifier une notification, interroger un statut, lire un relevé), un faux par fournisseur et le port
  `PspSecretStore` avec un faux coffre ; pas d'adaptateur Wave, Orange Money, PayDunya ni Stripe, ni d'adaptateur AWS
  Secrets Manager.
- **Risque.** Aucun en production tant que la garde tient : les faux refusent le démarrage ; les recharges en ligne
  ne sont simplement pas servies. Risque résiduel : un adaptateur réel écrit plus tard sans vecteurs du PSP
  (vérification de signature non éprouvée).
- **Condition de levée.** Accès de test obtenus ; adaptateurs écrits et essayés contre le bac à sable de chaque PSP
  (vecteurs de signature réels) ; adaptateur AWS Secrets Manager (dépendance vérifiée et épinglée, région OP-N11) ;
  faux retirés des processus de production.
- **Test.** `apps/api/test/unit/production-guard.spec.ts` : chaque faux PSP et le faux coffre refusés en production.

### OP-N82 — Remboursement au payeur d'un paiement non crédité (27 octobre 2026)

Plan de la mission 6 (R-11, R-17). **Bloque la production : non.**

- **Constat.** Un paiement réussi chez le PSP mais non créditable (plafond réglementaire, 3-D Secure non attesté,
  plafond de carte du jour, grand livre au-delà de `CLOSING`) n'écrit rien au grand livre (un succès notifié après une
  annulation confirmée est crédité s'il est recevable : R-20, décision du porteur du 29/10/2026) ;
  une anomalie (`PSP_TOPUP_OVER_LIMIT` ou `PSP_TOPUP_NOT_CREDITED`) porte le montant à rendre. La plateforme n'a aucun
  canal de remboursement PSP (« pas de remboursement par carte en V1 »).
- **Risque.** Argent du payeur détenu sans écriture jusqu'au remboursement manuel ; suivi par l'anomalie et, au
  rapprochement (mission 9), par l'écart entre relevé et grand livre.
- **Condition de levée.** Remboursement par l'adaptateur (mission des adaptateurs réels), écriture et clôture de
  l'anomalie dans la même transaction.
- **Test.** Tests de la mission 6 : aucune écriture et une anomalie avec montant pour chaque cas non créditable.
- **Complété le 29/10/2026 (WP14).** Écart ATTENDU au contrôle « grand livre = relevé du PSP » (mission 9) : un paiement
  non crédité est dans le relevé du PSP et pas au grand livre ; les anomalies `PSP_TOPUP_OVER_LIMIT` et
  `PSP_TOPUP_NOT_CREDITED` (et `PSP_MISMATCH` d'une notification ou d'une contestation introuvable après 24 h) sont à
  exclure du rapprochement ou à représenter (constat A16, report mission 9). Preuves : `psp-process.spec.ts`,
  `psp-card.spec.ts`, `topup-journey.spec.ts` (étape 5).

### OP-N83 — Cause d'un blocage de portefeuille (29 octobre 2026) — CORRIGÉ en cycle 2 de WP14

Défaut de la migration `0038`, corrigé en deux temps : `0039` (cause autre PUIS contestation) puis `0042`
(WP14 cycle 2, décision du porteur du 29/10/2026 : toutes causes, quel que soit l'ordre). **Bloque la production : non.**

- **Constat.** `block_wallet_after_chargeback` posait le marqueur sur un portefeuille déjà `BLOCKED` pour une autre
  cause (0039 l'évite). Dans l'ordre inverse (contestation PUIS perte), l'autre cause ne laissait aucune trace et le
  déblocage « contestation » remettait `ACTIVE` un portefeuille encore bloqué. `0039` n'avait pas couvert ce cas ; la
  limite n'avait pas été validée par le porteur (ADR-134 corrigé).
- **Correction (`0042`).** `wallet.other_block` ; le déclencheur `wallet_block_cause_guard` le pose à toute écriture de
  `BLOCKED` qui n'annonce pas l'origine « contestation » (même sur un portefeuille déjà `BLOCKED`), l'efface au retour
  à `ACTIVE` ; `unblock_wallet` refuse (CL029) si `other_block` ; la demande API refuse d'emblée (409). `cashless_app`
  n'écrit pas la colonne (`post-roles.sql`, 7b-bis). Tests : `tests_psp_topups.sql` (perte puis contestation,
  contestation puis perte, cause tierce puis deux contestations), `wallet-unblock.spec.ts`.
- **Limite restante.** Un chemin qui écrit lui-même `ACTIVE` lève aussi l'état de contestation (c'est la personne
  habilitée de l'autre cause qui débloque). Un futur chemin de blocage doit écrire `BLOCKED` sans annoncer l'origine
  « contestation » : seul `block_wallet_after_chargeback` le fait. **Fonctions à faire relire par une personne** :
  `block_wallet_after_chargeback`, `unblock_wallet`, `wallet_block_cause_guard`.

### OP-N84 — Octroi provisoire des anciennes signatures de caisse à `cashless_app` (29 octobre 2026) — LEVÉ

`[A8-DETTE]` de WP05, levé le 29/10/2026 en cycle 2 de WP14 (décision du porteur ; ADR-135). **Bloque la production : non.**

- **Fait.** `take_deposit`, `refund_deposit`, `refund_cash_due` retirées de `post-roles.sql` (section 4). Le moteur
  passe par `take_deposit_for_session`, `refund_deposit_for_session`, `refund_cash_due_for_session` (0036) et, pour la
  caution prélevée sur le solde ou une caution due (aucun compte désigné), par `take_deposit_from_balance` et
  `refund_deposit_from_balance` (0041, plus étroites que le droit retiré). Test `[A8-DETTE]` inversé.
- **Conséquence fonctionnelle (signalée au porteur).** Le moteur refuse une commande de caution qui désigne un compte
  d'argent (`moneyAccount`, ex. banque) : aucun appelant de production n'en avait (le guichet exige espèces ET session).
  Une caution payée à part sur un compte autre qu'une caisse exigerait une fonction à compte libre : non créée.

### OP-N85 — Reprise de la caution due après un arrêt entre COMMIT et `afterCommit` (29 octobre 2026)

Relevé par la relecture de WP12 (affaiblit légèrement A33, fenêtre étroite). **Bloque la production : non.**

- **Constat.** La caution due est prise après le COMMIT du crédit (transaction distincte). Si le processus s'arrête
  entre les deux, elle n'est reprise qu'au rejeu d'une autre notification ou d'un autre crédit du même bracelet.
- **Risque.** Bracelet crédité dont la caution due n'est pas prise ; l'argent n'est pas perdu (suivi par le
  portefeuille), la caution reste `DUE`.
- **Condition de levée.** Reprise des cautions `DUE` par le travailleur, test qui tue le processus entre COMMIT et
  `afterCommit`.

### OP-N86 — Droits de `cashless_app` plus larges que nécessaire (29 octobre 2026)

Constat 1 de la revue post-fusion de la mission 6 ; consigné sur décision du porteur du 29/10/2026 (ADR-136).
**Bloque la production : non.**

- **Constat.** (1) `psp_poll_candidates(int)` et `psp_events_to_retry(int)` (0038, `post-roles.sql`) voient les
  recharges et notifications de tous les partenaires ; `cashless_app`, donc le processus public, peut les appeler.
  (2) Le `psp-poller` tourne sous `cashless_app` (`apps/api/src/db/psp-poller-db.module.ts`), sans rôle dédié.
  (3) `cashless_app` garde un INSERT direct sur `anomaly` (droit antérieur à la mission), utilisé par 5 sites de la
  mission 6 (`psp-payment-processor.ts`, `event-dispatcher.ts`, `chargeback.service.ts`).
- **Raison.** Le retrait exige un rôle de base dédié et une fonction d'ouverture d'anomalie : hors du périmètre de la
  mission 6, reporté à la recette.
- **Risque.** Une connexion `cashless_app` compromise lit des données de tous les partenaires (identifiants de
  recharge, notifications) et écrit des anomalies arbitraires.
- **Mission qui lève.** Mission 13.
- **Condition de levée.** Rôle dédié au `psp-poller` ; les deux fonctions et l'INSERT sur `anomaly` retirés à
  `cashless_app` au profit d'une fonction de la base ; tests de borne inversés.
- **Test qui échoue si la limite s'élargit.** `tests_cash_psp_rights.sql` : liste exacte des rôles `cashless_*` qui
  exécutent les deux fonctions, liste exacte de ceux qui ont INSERT sur `anomaly`.

**Complément du 04/11/2026 (mission 7, WP08 ; ADR-141).** Le plan de la mission 7 retirait
l'`INSERT` direct sur `anomaly` à `cashless_app` ; décision du porteur du 30/10/2026 : il est GARDÉ
(sept appelants de l'API dont `psp-payment-processor.ts` ×2, `event-dispatcher.ts` ×2,
`chargeback.service.ts`, `reversal.service.ts`), statu quo d'OP-N86, levé en mission 13. La mission
7 ajoute `open_offline_anomaly` (écriture des anomalies hors ligne par fonction) sans rien retirer.
Test de borne inchangé : `tests_cash_psp_rights.sql` (liste exacte des rôles `cashless_*` qui ont
`INSERT` sur `anomaly`).

### OP-N87 — Garde « aucune espèce sans session » : dépend du propriétaire de la fonction (29 octobre 2026)

Constat 2 (majeur) de la revue post-fusion de la mission 6 ; consigné sur décision du porteur du 29/10/2026
(ADR-136). **Bloque la production : non, sous réserve du rôle propriétaire.**

- **Constat.** `posting_cash_desk_guard` (0036, `SECURITY DEFINER`) fait `PERFORM 1 FROM cash_desk ...` puis
  `IF NOT FOUND THEN RETURN NEW`. La RLS de `cash_desk` est forcée : si le propriétaire de la fonction ne la contourne
  pas (ni superutilisateur ni BYPASSRLS), la recherche ne trouve rien et la garde laisse passer sans bruit.
- **Raison.** Sûr avec le propriétaire des migrations actuel ; changer la garde modifie une migration fusionnée.
- **Risque.** Écriture en espèces sans session de caisse si le déploiement change de rôle propriétaire.
- **Mission qui lève.** Mission 13 (déploiement).
- **Condition de levée.** Rôle propriétaire vérifié au déploiement, ou garde qui refuse si la recherche est
  impossible.
- **Test qui échoue si la limite s'élargit.** `tests_cash_psp_rights.sql` : le propriétaire de
  `posting_cash_desk_guard()` est `rolsuper` ou `rolbypassrls`.

### OP-N88 — Soldes lus sans verrou avant l'écriture (29 octobre 2026)

Défaut trouvé par la CI de la PR #8 (mission 6) ; décision du porteur du 29/10/2026 : garder le correctif et reporter.
**Bloque la production : non** (aucune garantie affaiblie : la base refuse tout découvert).

- **Constat.** Le moteur répartit certaines écritures d'après des soldes lus avant que `post_transaction` ne verrouille
  les comptes. Pour `CHARGEBACK`, une dépense concurrente faisait refuser l'écriture (RETRY) : corrigé par
  `lockWalletPaidBalance` (`apps/api/src/ledger/db/ledger-queries.ts`), qui appelle `wallet_topup_headroom` pour son
  verrou `FOR UPDATE` sur le solde payé (`959b4cdd`). `PURCHASE` (mission 5b, `enrich` de
  `ledger-engine.service.ts`) lit toujours les soldes promo et payé sans verrou.
- **Raison.** Correctif minimal sans migration ni droit nouveau pour fusionner la PR #8.
- **Risque.** Paiement par bracelet refusé à tort sous concurrence sur un même portefeuille ; interblocage possible,
  faible, entre une contestation et une écriture qui tient d'abord un compte d'identifiant plus petit (RETRY).
- **Mission qui lève.** Mission 13.
- **Condition de levée.** Fonction SQL dédiée (`SECURITY DEFINER`) qui verrouille tous les comptes de l'écriture dans
  l'ordre des identifiants avant la lecture des soldes, utilisée par `CHARGEBACK` et `PURCHASE` ; test déterministe
  pour `PURCHASE`.
- **Test.** `chargeback-concurrency.spec.ts` (cas déterministe, mutation vérifiée) ; `PURCHASE` : aucun à ce jour.

### OP-N89 — Snapshots hors ligne signés par un faux KMS (30 octobre 2026)

Plan de la mission 7 ; décision du porteur du 29/10/2026 (services externes simulés jusqu'à la mission 12b) ; ADR-138.
**Bloque la production : oui** (démarrage refusé, donc aucun hors ligne en production avant 12b).

- **Constat.** Les processus `snapshot-content` (`DecryptPort`, `DataKeyPort`) et `snapshot-signer` (`SignPort`)
  n'ont que le faux KMS (`apps/api/src/kms/fake-kms.ts`), dont les clés se dérivent d'une graine du code.
- **Raison.** Aucun accès AWS avant la mission 12b (feuille de route révisée du 29/10/2026).
- **Risque.** En production, de faux snapshots (bracelet bloqué présenté comme actif) seraient signés et acceptés.
- **Mission qui lève.** Mission 12b (avec OP-N41 et OP-N73).
- **Condition de levée.** Adaptateur AWS des trois ports, un rôle IAM par processus, garde de production levée pour ces
  ports seulement, vérification d'Ed25519 (OP-N13).
- **Test qui échoue si la limite s'élargit.** `test/unit/production-guard.spec.ts` : chacun des deux processus refuse
  de démarrer en production avec le faux ; `GET /offline-snapshots/current` répond `403 OFFLINE_NOT_ALLOWED`
  (`SNAPSHOTS_UNAVAILABLE`) sans clé `ACTIVE`.

### OP-N90 — Rejet réessayable : numéro sans résultat final admis à la clôture (30 octobre 2026)

Plan de la mission 7 (passe contradictoire A24) ; décision du porteur du 30/10/2026 (DM `01M664S4Y4FW6W6TMP76BQGWV7`) ;
ADR-139. **Bloque la production : non.**

- **Constat.** `sync_protocol.md` §7.1-9 : au quatrième `CL007`, rien n'est écrit au registre pour que le terminal
  renvoie l'opération ; `complete_offline_batch` (schéma) refusait de clore un lot dont un numéro n'a pas de ligne.
- **Décision.** `record_offline_retry` écrit `offline_batch_retry` dans la transaction de l'opération ;
  `complete_offline_batch` (remplacée) n'admet un numéro sans ligne que sur cette trace ; trace close au résultat final.
- **Risque.** Un numéro jamais renvoyé reste sans résultat final ni anomalie `SEQ_GAP` (le trou n'apparaît qu'au lot
  suivant).
- **Garde.** Alerte du travailleur `seq-gap-age` si une trace reste ouverte plus de 24 h.
- **Test qui échoue si la limite s'élargit.** `tests_offline_batches.sql` : clôture refusée pour un numéro sans ligne
  ni trace ; trace écrite par la seule fonction (`cashless_app` sans `INSERT`).

### OP-N91 — Droits ajoutés au contrat de la mission 7 (30 octobre 2026)

Tâches de la mission 7 (contradictions relevées par les rédacteurs des lots) ; décisions du porteur du 30/10/2026
(DM `01M667XBV66NBKA5DEFFXY15HM`, `01M667Y1J4DT3HY96ZBCXXMXBT`) ; ADR-140. **Bloque la production : non.**

- **Constat.** `contracts/database-rights.md` ne donnait au signataire ni le rejet d'un brouillon altéré ni la marque
  d'alerte des numéros `RETRY`, et retirait à `cashless_app` toute lecture de `device_journal_import`, dont le
  travailleur d'import a besoin pour trouver les imports en cours.
- **Décision.** `cashless_snapsign` : `EXECUTE` de `discard_offline_snapshot_draft` et `mark_offline_retry_alerted`
  (nouvelle). `cashless_snapcontent` : `append_…_entries`, `seal_…`, `discard_…` de ses brouillons. `cashless_app` :
  `device_journal_imports_processing()` (DEFINER, identifiants seuls). L'audit `SNAPSHOT_PUBLISHED` est écrit par
  `publish_offline_snapshot`, sans droit d'audit pour le signataire.
- **Risque.** API compromise : elle apprend qu'un autre partenaire a un import en cours (identifiants seuls).
  Signataire compromis : il jette des brouillons (déni de publication, rien de publié n'est touché).
- **Test qui échoue si la limite s'élargit.** `tests_execute_grants.sql` (listes figées par rôle) ;
  `tests_offline_batches.sql` : colonnes rendues par `device_journal_imports_processing` figées.

### OP-N92 — Clés de signature des snapshots : lectures et rotation (4 novembre 2026)

Décisions du porteur des 30/10 et 02/11/2026 (WP09, WP13) ; consignées par WP21 ; ADR-142 et
ADR-143. **Bloque la production : non.**

- **Constat.** (1) `cashless_keyadmin` lit cinq colonnes de `snapshot_signing_key` (`key_id`,
  `kms_key_ref`, `operator_id`, `owner`, `status`), jamais `public_key`. (2) `cashless_snapsign`
  exécute `snapshot_public_keys(uuid)` (décision du porteur du 02/11) : le signataire vérifie sa
  signature contre la clé publique du `key_id` de l'en-tête et refuse de publier sinon. (3)
  `KeyAdminPort` gagne `publicKey(ref)`, en lecture seule ; `key-admin` ne reçoit toujours pas
  `sign` (30/10). (4) La rotation est un passage explicite `--once` avec
  `SNAPSHOT_KEY_ROTATE_ACTOR=<uuid>`, sans approbation à deux personnes ; l'acteur est un uuid
  valide non vérifié comme personne existante (aucune table de personnes) ; un arrêt entre la
  création de la clé dans le KMS et la ligne d'audit laisse une clé orpheline (une seule est adoptée
  à la reprise).
- **Raison.** Vérifier avant de publier (défense en profondeur) ; reprendre une rotation sans table
  de travaux ; pas de back-office d'approbation avant la mission 11.
- **Risque.** `cashless_keyadmin` compromis : connaît les références KMS des clés de signature, sans
  clé privée ni écriture. `cashless_snapsign` compromis : lit des clés publiques, sans droit de
  table. Qui lance la rotation peut le faire sous un acteur arbitraire (audit trompeur) et retirer
  la plus ancienne clé. Clé KMS orpheline : coût, aucune exposition.
- **En place.** Les actions `SNAPSHOT_SIGNING_KEY_*` ne s'écrivent que sous `cashless_keyadmin`
  (politique RESTRICTIVE de `0049`, renforcement) ; deux clés valides au plus (`CL054`) ; clé
  publique validée P-256 SPKI par l'API ; aucune écriture directe sur la table.
- **Mission qui le lève.** Mission 13 (recette V1) pour la rotation à deux personnes et l'acteur
  vérifié (avec OP-N56) ; les deux lectures sont une limite acceptée.
- **Condition de levée.** Rotation soumise à une demande approuvée à deux (modèle d'ADR-102), acteur
  contrôlé comme membre, nettoyage des clés KMS orphelines.
- **Tests qui bornent la limite** (ils échouent si elle s'élargit) : `tests_offline_rights.sql` («
  cashless_keyadmin : colonnes lisibles de snapshot_signing_key », liste exacte ; aucune écriture
  directe ; `cashless_snapsign` sans droit de table et `snapshot_public_keys` exécutable) ;
  `snapshot-keys/rotation.spec.ts` (« une troisième clé valide insérée hors rotation : CL054 », «
  audite l'acteur réel, sans clé privée », clé qui n'est pas P-256 SPKI refusée).

### OP-N93 — Snapshots hors ligne : limites du contenu et de la signature (4 novembre 2026)

Relevées aux relectures de WP04, WP11, WP12 et WP13 ; consignées par WP21 ; ADR-144. **Bloque la
production : non.**

- **Constat.** (a) `snapshot_public_keys` rend les clés du partenaire s'il a sa propre clé
  `CENTRAL` `ACTIVE`, sinon celles de la plateforme : les snapshots déjà signés par la plateforme ne
  sont plus vérifiables ensuite. (b) Une entrée est publiée SANS mot de passe quand son
  `pwd_pack_enc` ne s'ouvre pas (`PWD_DEK_RETIRED`, `PWD_DEK_MISSING`, `PWD_OPEN_FAILED`,
  `PWD_INCOMPLETE_ROW`) ; elle n'est pas rejouée par un `DELTA` (le `FULL` suivant, dans l'heure, la
  corrige) ; seul un journal `ERROR` le signale. (c) `content_key_wrapped` ne porte pas la référence
  de la clé d'emballage (sa rotation rend les anciennes versions inouvrables) ; une clé d'accord
  invalide en tête de `offline_snapshot_keys_to_wrap`, au-delà de 500, affame les suivantes ;
  `DekCache` garde les clés de données jusqu'à `tagDekCacheSeconds`. (d) Verrou consultatif de
  session par grand livre (`apps/api/src/db/advisory-session.ts`) et délai d'orphelin
  `SNAPSHOT_ORPHAN_DISCARD_SECONDS` = 600 s (la configuration refuse 300 s ou moins) ; au démarrage,
  le balayage jette un brouillon `READY` tout juste scellé par l'instance précédente (le signataire
  l'écarte par `DRAFT_NOT_READY`, le producteur le régénère). (e) Une `SNAPSHOT_SIGNING_KEY_REF`
  erronée fait jeter chaque brouillon `READY` (alarme 3) ; `publish_offline_snapshot` ne recompare
  que les comptes, l'immuabilité d'un brouillon `READY` repose sur `0044` et les droits de WP08.
- **Raison.** (b) Échec fermé : le terminal refuse un bracelet dont le mot de passe est absent
  (`sync_protocol.md` §6, contrôle 3), alors qu'échouer toute la version retarderait les blocages
  (§4.2-1). Les autres : choix de simplicité des lots, sans droit de base ajouté.
- **Risque.** Disponibilité du hors ligne (bracelet refusé jusqu'à une heure, snapshots retardés) ou
  vérification impossible d'un ancien snapshot ; jamais un droit élargi ni un faux snapshot accepté.
- **Mission qui le lève.** Mission 13 (recette V1) pour (b) à (e), avec alarme chiffrée sur les
  entrées sautées ; (a) : mission des clés de signature par partenaire, 12b (confirmé par le
  porteur le 04/11/2026).
- **Condition de levée.** (a) Servir la clé plateforme tant qu'un snapshot qu'elle a signé est
  servable ; (b) alarme et seuil sur les entrées sautées ; (c) référence de la clé d'emballage dans
  l'enveloppe et pagination par terminal ; (d) reprise du brouillon scellé au démarrage ; (e)
  comparaison du contenu à la publication.
- **Tests qui bornent la limite.** `unit/snapshots-content/orphan-config.spec.ts` (600 s par défaut,
  301 s accepté) ; `unit/snapshots-content/crypto-encryptor.spec.ts` (« clé de données RETIRED :
  entrée sans mot de passe, erreur nommée, aucun clair ») ;
  `integration/snapshots-signer/key-missing.spec.ts` et `draft-tamper.spec.ts` ;
  `integration/snapshots-content/cadence.spec.ts`. Ajoutés par WP21 (part E), dans
  `apps/api/test/integration/end-to-end/offline-bounds.spec.ts` : (a) « OP-N93(a) : clés publiques servies, celles du partenaire OU celles de la
  plateforme » (cas « partenaire avec clé CENTRAL ACTIVE propre : aucune clé de la plateforme n'est
  rendue ») ; famine de (c) « OP-N93(c) : famine au-delà de 500 enveloppes » (cas « 500 terminaux à
  clé d'accord invalide en tête de file : le terminal valide suivant n'est pas servi »).

### OP-N94 — Lots et import de journal : choix consignés (4 novembre 2026)

Écarts relevés aux relectures de WP05, WP08, WP19 et WP20, classés par le porteur les 03/11/2026 ;
consignés par WP21 ; ADR-145 et ADR-146. **Bloque la production : non.**

- **Constat.** (1) Une vente hors catalogue (`CL034`) est écrite sans lignes (`lines_status =
  CATALOG_MISMATCH`). (2) Un `config_id` inconnu donne `OFFLINE_NOT_ALLOWED` avec
  `POLICY_LIMIT_EXCEEDED` en détail (`sync_protocol.md` §7.2 à mettre en accord). (3) L'annulation
  faite depuis le back-office (`sale-reversal-action.ts`) n'appelle pas `reduce_offline_shortfall` :
  la perte hors ligne reste surestimée. (4) Une annulation hors ligne se fait sans tap re-présenté,
  en devise du grand livre, sur une vente du même terminal (exemple de `openapi.yaml`, décision du
  porteur du 03/11). (5) Migration `0050` hors du plan (`0043` à `0049`) :
  `cancel_device_journal_import` (DEFINER, `EXECUTE` à `cashless_app`) passe un import `PENDING` à
  `REJECTED` (et non `FAILED` : garde de `0046` et contrainte `device_journal_import_approved`),
  refuse tant que la demande est valable (`CL001`) ou si l'import n'est pas `PENDING` (`CL053`). (6)
  La base ne vérifie pas que `p_actor` et `p_approver` sont membres du partenaire : l'API le fait
  (même classe qu'OP-N56 et OP-N76). (7) `lock_device(uuid, text)` (DEFINER, `0049`) est appelée par
  cinq services et n'est pas dans `interfaces.md`.
- **Risque.** (1) à (3) : comptabilité des ventes hors ligne et perte mal estimée, jamais
  sous-estimée. (5) API compromise : annule un import `PENDING` de son partenaire (déni, bornée par
  `assert_tenant` et par la demande valable). (6) API compromise : désigne un approbateur d'un autre
  partenaire.
- **Mission qui le lève.** Mission 13 (recette V1) pour (3) et (6) ; (1), (2), (4), (5) et (7) sont
  des choix permanents revus en mission 13.
- **Condition de levée.** (3) `reduce_offline_shortfall` appelée par l'annulation du back-office ;
  (6) contrôle d'appartenance en base ; (7) et (5) reportés au contrat.
- **Tests qui bornent la limite.** `tests_device_journal_import_cancel.sql` (pgTAP) et
  `tests_execute_grants.sql` (5) ; `integration/offline/journal-import-cycle2.spec.ts` (rejet
  `REJECTED`, demande échue, `assertApprover`, SUPERVISOR d'un autre événement : 403) (5, 6) ;
  `integration/offline/processing.spec.ts` (« configuration inconnue : refusée », 2). Ajoutés
  par WP21 (part E), dans `apps/api/test/integration/end-to-end/offline-bounds.spec.ts` : (1) « OP-N94(1) : vente hors catalogue écrite sans lignes »
  (cas « lignes hors catalogue : vente ACCEPTED, metadata.lines_status CATALOG_MISMATCH, aucune
  ligne ») ; (3) « OP-N94(3) : annulation du back-office sans reduce_offline_shortfall » (cas « vente
  hors ligne avec manque, annulée au back-office : soldes rendus, anomalie inchangée (3000, OPEN) »).
  Sans test de borne : (7).

### OP-N95 — Limites de corps et de démarrage des processus de la mission 7 (4 novembre 2026)

Relevées aux relectures de WP10, WP18 et WP20 ; consignées par WP21 ; ADR-147. **Bloque la
production : non** (le point 3, qui pouvait la bloquer, est levé le 04/11/2026).

- **Constat.** (1) Hors `POST /offline-batches` et import de journal, un corps de plus de 100 ko
  donne `500 INTERNAL_ERROR` au lieu de `413` (défaut antérieur à la mission). (2) Le corps de
  l'import est lu jusqu'à 21 037 056 octets (20 lots de 1 Mio plus 64 Kio) puis `413`, seulement
  avec un en-tête `Authorization` et après le jeton et le rôle (`body-gate.ts`). (3) LEVÉ le
  04/11/2026 (décision du porteur) : en production, `assertMaintenanceRole`
  (`apps/api/src/db/maintenance-role-guard.ts`, appelé par `maintenance-db.module.ts`) refuse de
  démarrer si la connexion de `DATABASE_URL_MAINT` est superutilisateur, `BYPASSRLS`, propriétaire de
  la base ou non membre de `cashless_maint`. (4) `gatedBody` lit sans filtre si
  l'identité n'a pas de `preAuthenticate`.
- **Risque.** (1) et (2) : consommation de mémoire par un porteur de jeton valide, `500` trompeur.
  (3) Mauvaise configuration de déploiement qui élargit un droit sans alarme.
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** (1) `413` sur la limite globale ; (4) filtre exigé (refus de démarrer sans
  `preAuthenticate`).
- **Tests qui bornent la limite.** (2) `integration/offline/journal-import-cycle2.spec.ts` (« corps
  de 150 Kio avec jeton invalide 401, avec jeton de CASHIER 403 », « le corps n'est pas lu ») et
  `batches-intake.spec.ts` (`413 BATCH_TOO_LARGE`). Ajoutés par
  WP21 (part E), dans `apps/api/test/integration/end-to-end/offline-bounds.spec.ts` : (1) « OP-N95(1) : corps de plus de 100 ko hors lots et import »
  (cas « refusé, jamais traité, aucune écriture ; le statut est 500 et non 413 (limite connue) ») ;
  (3) « OP-N95(3) : DATABASE_URL_MAINT refusé en production s'il n'est pas cashless_maint » (cas
  « production + propriétaire… : refus nommé », « production + cashless_maint : démarre »,
  « MaintenanceDbModule : production + propriétaire ne compile pas… ») ; (4) « OP-N95(4) :
  gatedBody sans preAuthenticate » (cas « sans filtre, le corps est lu sans contrôle d'identité
  (limite figée) », « configuration réelle : le filtre des terminaux et celui des personnes sont
  présents »).

### OP-N96 — Remontée des terminaux d'un événement : enveloppe de lecture ouverte à l'API (4 novembre 2026)

Décision du porteur du 04/11/2026 (option (a)) ; consignée par WP21 (partie D) ; ADR-148. **Bloque la production : non.**

- **Constat.** `GET /events/{event_id}/device-sync-status` exigeait `event_device_sync_status` et `event_sync_deadline`,
  fermées à `cashless_app` (R-30.12). Migration `0051` hors du plan (`0043` à `0049`) :
  `event_device_sync_status_api(uuid)` (DEFINER, STABLE, lecture seule, bornée au partenaire de session,
  mêmes colonnes que la réponse du contrat), `EXECUTE` à `cashless_app` sur elle seule.
- **Risque.** Lecture, par une API compromise, de l'état de remontée des terminaux de son propre partenaire (déjà
  lisible par RLS) ; aucune écriture ; aucun autre partenaire. Une faute dans la fonction DEFINER élargirait la
  lecture.
- **Mission qui le relit.** Mission 13 (recette V1). Droit permanent, pas de levée prévue.
- **Condition de levée.** Sans objet ; à revoir si une seconde route a besoin de la même lecture ou si le contrat
  change la réponse.
- **Test de borne.** `tests_offline_rights.sql` (6 quater) et `tests_execute_grants.sql` (liste exacte) : échouent si le
  droit ou les colonnes s'élargissent. `offline-sync-status.spec.ts` côté API.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission 13, relecture des droits ajoutés (`0050`, `0051`).

### OP-N97 — Garde des noms secrets de l'API publique : exemption de `pwd_pack_enc` (4 novembre 2026)

Décision du porteur du 04/11/2026 ; consignée par WP21 (partie E) ; ADR-150. **Bloque la production : non.**

- **Constat.** `architecture.spec.ts` interdit aux fichiers de l'API publique de nommer des colonnes secrètes.
  `offline/snapshots/offline-snapshots.service.ts` nomme `pwd_pack_enc` pour mettre en forme l'enveloppe servie au
  terminal. Exemption : ce nom, dans ce fichier, rien d'autre ; liste constante figée par un test.
- **Risque.** Un usage abusif de `pwd_pack_enc` dans ce fichier ne serait plus détecté par la garde. Le blob est
  chiffré sous K_v (l'API ne la détient pas) ; `pwd_pack_dek_id`, `encrypted_dek`, `offline_snapshot_rows` et
  `SELECT * FROM media` restent interdits partout.
- **Mission qui le relit.** Mission 13 (recette V1).
- **Condition de levée.** Mettre en forme l'entrée sans nommer la colonne dans le service, puis retirer l'exemption.
- **Test de borne.** `architecture.spec.ts` : « exemption des noms secrets : liste figée » et « (contrôle) » :
  échouent si la liste grandit ou si le nom est toléré ailleurs.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission 13, à côté d'OP-N96.

### OP-N98 — NFR-005 : un changement ordinaire est visible en un peu plus de 60 s (4 novembre 2026)

Décision du porteur du 04/11/2026 ; consignée par WP21 (partie G) ; ADR-151. **Bloque la production : non.**

- **Constat.** NFR-005 demande qu'un changement non bloquant (nouveau bracelet actif…) soit visible dans une version
  publiée en 60 s au plus. La cadence R-30.5 attend `DELTA_AFTER_MS` = 60 s après la dernière version avant de produire
  un DELTA ordinaire (`snapshot-cadence.ts`), puis il faut la boucle du travailleur (1 s), le chiffrement, l'écriture, la
  signature et la publication. Mesuré par WP21 (partie A) : 60,9 à 62,2 s. Le porteur garde 60 s pour le délai.
- **Risque.** Un changement non bloquant arrive au terminal environ 1 à 2 s plus tard que la cible. Aucun effet sur la
  sécurité : les changements bloquants (blocage, retrait, lot non actif, portefeuille bloqué) partent sans attendre et
  tiennent 5 s (corrigé par la partie G, tranches rendant la main à la boucle).
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** Ramener `DELTA_AFTER_MS` à 55 s au plus (marge pour la production et la signature), ou faire
  reformuler NFR-005 par le porteur (« 60 s après le délai de cadence »), puis retirer l'écart connu du test.
- **Test de borne.** `test/unit/snapshots-content/cadence-bounds.spec.ts` : `DELTA_AFTER_MS` ne dépasse pas 60 000 ms.
  `snapshot-latency.spec.ts` : le cas « autre changement … 60 s » échoue au-delà de 62,5 s (60 s plus la marge
  documentée de 2,5 s) ; le cas strict « ≤ 60 s » est marqué `it.failing` (écart connu OP-N98) et fait échouer la suite
  dès que la mesure passe sous 60 s, pour que l'écart soit retiré avec la dette.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission 13, à côté d'OP-N96 et OP-N97.

### OP-N99 — FR-024 : câblage de deux refus de période non prouvé en intégration (5 novembre 2026)

Relevé par la relecture de WP21 (cycle 1) et la revue post-fusion de la mission 7. **Bloque la production : non.**

- **Constat.** FR-024 refuse une opération hors ligne quand le grand livre est verrouillé (`LEDGER_LOCKED`) ou que la
  date limite de synchronisation est passée (`SYNC_DEADLINE_PASSED`). La règle est prouvée par
  `test/unit/offline/period.spec.ts` (fonction pure) ; en intégration, `processing.spec.ts` ne couvre que
  `PERIOD_CLOSED`. Le passage de ces deux cas depuis `compliance-input.reader.ts` jusqu'au résultat de l'opération
  n'est donc pas prouvé de bout en bout.
- **Risque.** Faible : un défaut de câblage laisserait passer jusqu'à l'écriture une opération sur un grand livre
  verrouillé, que la base refuse alors (`CL003`, l'opération est rejetée sans écriture). Pour une date limite passée,
  la base ne vérifie pas la date à l'écriture (`event_sync_deadline` ne sert qu'aux transitions de cycle de vie,
  `0008`, vérifié le 05/11) : l'opération serait écrite au lieu d'être refusée.
- **Mission qui le lève.** Mission 13 (recette V1), ou plus tôt à la première retouche du traitement des lots.
- **Condition de levée.** Deux cas d'intégration dans `test/integration/offline/processing*.spec.ts` (grand livre
  verrouillé ; date limite passée), chacun refusé avec son code et sans écriture.
- **Test de borne.** `period.spec.ts` (la règle) ; la matrice d'acceptation porte la réserve (FR-024).
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` : mission 13, à côté d'OP-N98.

### OP-N100 — Clés de la passerelle simulées jusqu'à la mission 12b (5 novembre 2026)

Mission 8 (passerelle locale), Décision du porteur (contrainte C-007) ; ADR-155. **Bloque la production : oui.**

- **Constat.** Le port `HARDWARE_KEYSTORE` (signature, accord ECDH, clé publique, jamais d'export) et le port `EDGE_CA` ont chacun un faux de développement.
- **Risque.** Clé de signature des lots et des snapshots, clé de jetons et clé d'accord lisibles par quiconque accède au disque ou à la mémoire du faux. La passerelle n'est pas utilisable en production.
- **Mission qui le lève.** Mission 12b.
- **Condition de levée.** Adaptateurs réels essayés contre le matériel, faux retirés des processus de production, preuves NFR-009 refaites.
- **Test de borne.** Démarrage réel refusé en production avec chaque faux (`apps/gateway/test/...` par réglage).
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N101 — Jetons d'appareil de la passerelle : clé propre (5 novembre 2026)

Mission 8 (passerelle locale), Décision 2 du porteur ; ADR-156. **Bloque la production : oui.**

- **Constat.** La passerelle signe des jetons d'accès (ES256, `aud` de la passerelle) avec une clé propre ; ils ne valent que sur elle et sont refusés au central.
- **Risque.** Secret de signature de jetons sur un mini-PC de site, hors du KMS central.
- **Mission qui le lève.** Mission 12b.
- **Condition de levée.** Clé dans un module matériel non exportable, rotation de `kid` éprouvée.
- **Test de borne.** Jeton de la passerelle refusé par le vérificateur central (`kid`, audience) ; la clé ne signe que l'audience de la passerelle.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N102 — Jeton d'appareil renouvelé sans rotation sur la passerelle (5 novembre 2026)

Mission 8 (passerelle locale), Décision 11 du porteur (passe contradictoire A01) ; ADR-157. **Bloque la production : oui.**

- **Constat.** La passerelle reçoit l'empreinte du jeton de rafraîchissement courant et le certificat de chaque terminal, vérifie la preuve de possession, émet un jeton court et ne fait pas tourner le jeton de rafraîchissement ; rotation forcée au retour.
- **Risque.** Pendant `EDGE`, plus de détection de réutilisation d'un jeton de rafraîchissement volé ; empreintes de jetons de rafraîchissement stockées sur le site.
- **Mission qui le lève.** À fixer par le porteur (changement de contrat pour la rotation).
- **Condition de levée.** Renouvellement avec rotation et canal d'inscription du nouveau jeton au central.
- **Test de borne.** Empreinte différente refusée ; aucun nouveau jeton de rafraîchissement ; empreinte servie à la `PRIMARY` seule ; réutilisation après le retour : famille révoquée.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N103 — Jeton de personne expiré toléré au guichet (5 novembre 2026)

Mission 8 (passerelle locale), Décision 3 du porteur, renforcée (A15), audit versé (décision 18) ; ADR-158. **Bloque la production : oui.**

- **Constat.** Tolérance d'un jeton expiré sur la passerelle seulement, même personne, même terminal, session ouverte, `exp >= activated_at`, 12 h au plus après la bascule, chaque usage audité et versé au central.
- **Risque.** Un compte révoqué pendant la coupure agit jusqu'à 12 h ; une horloge reculée pendant un arrêt fait perdre la durée de l'arrêt.
- **Mission qui le lève.** À fixer par le porteur (proposition : exploitation de la 12b).
- **Condition de levée.** Jeton de coupure délivré par le central à l'ouverture de session.
- **Test de borne.** Un test par condition ; refus à 12 h + 1 s ; redémarrage à horloge reculée de 2 h et de 13 h.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N104 — Ventes `EDGE_ONLINE` : perte maximale chiffrée (5 novembre 2026)

Mission 8 (passerelle locale), Décision 13 du porteur (passe contradictoire A07) ; ADR-159. **Bloque la production : oui.**

- **Constat.** Au rejeu : preuve du bracelet, plafond par vente et par terminal et par heure, rognage au solde central sous verrou, alerte. Aucun changement de contrat.
- **Risque.** Perte maximale par cycle `EDGE` : `min(somme des soldes ; T × H × plafond horaire ; passages réels × plafond par vente)`. Valeurs des plafonds : À SOUMETTRE AU PORTEUR.
- **Mission qui le lève.** Mission 13 (recette V1), ou plus tôt si la signature du terminal est relayée.
- **Condition de levée.** Signature relayée et vérifiée, ou plafonds validés et mesurés.
- **Test de borne.** Vente sans preuve valide ou au-delà du plafond refusée ou rognée avec alerte ; passerelle hostile (2 000 ventes fictives) sous la formule.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N105 — Inscription d'une passerelle par une seule personne (5 novembre 2026)

Mission 8 (passerelle locale), Décision 16 du porteur (contre la recommandation de A16) ; ADR-160. **Bloque la production : oui.**

- **Constat.** Alerte immédiate, délai avant l'envoi des mots de passe (durée À SOUMETTRE AU PORTEUR), rien pour une `STANDBY` non promue.
- **Risque.** Une personne inscrit une passerelle à sa clé d'accord et obtient les mots de passe si l'alerte n'est pas traitée.
  L'option `--by` de l'outil d'inscription (`tools/edge-admin/src/commands.ts`, en tête) n'authentifie pas la personne : c'est
  une étiquette déclarative, non une identité vérifiée (revue post-fusion de la mission 8).
- **Mission qui le lève.** Mission 12b ou 13.
- **Condition de levée.** Approbation à deux à l'inscription.
- **Test de borne.** Alerte levée, aucun colis avant le délai, aucun colis à une `STANDBY`.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N106 — Purge des secrets : mini-PC volé avant la purge (5 novembre 2026)

Mission 8 (passerelle locale), Décision 17 du porteur (passe contradictoire A21) ; ADR-161. **Bloque la production : oui.**

- **Constat.** Purge automatique à la clôture de l'événement et manuelle à deux personnes : clés détruites, colis, empreintes et tables répliquées supprimés.
- **Risque.** Une machine volée avant la purge garde ses secrets ; la révocation à distance ne joint pas une machine débranchée.
- **Mission qui le lève.** Mission 12b (chiffrement au repos sous clé matérielle).
- **Condition de levée.** Données au repos chiffrées sous une clé matérielle détruite à la révocation.
- **Test de borne.** Après la purge, aucun canari sous aucune représentation, aucune clé utilisable ; purge manuelle refusée si la file n'est pas acquittée.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N107 — Passerelle perdue sans rejeu automatique (5 novembre 2026)

Mission 8 (passerelle locale), Décision 4 du porteur ; ADR-162. **Bloque la production : non.**

- **Constat.** Une `ONLINE_REF` inconnue ouvre `EDGE_REPLAY_FAILED` ; un `TOPUP_CASH` suit le refus existant avec une anomalie portant le montant ; résolution à deux.
- **Risque.** Activations et cautions non reversées après reprise forcée, rétablissement manuel ; aucune perte silencieuse.
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** Procédure de rétablissement éprouvée.
- **Test de borne.** Reprise forcée avec journal : anomalies pour les seules opérations non rejouées.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N108 — Dépassement temporaire d'un plafond réglementaire au rejeu d'une recharge espèces (5 novembre 2026)

Mission 8 (passerelle locale), Décision 14 du porteur (passe contradictoire A09) ; à signaler au juriste ; ADR-163. **Bloque la production : oui.**

- **Constat.** Une recharge espèces n'est jamais rejetée pour un plafond au rejeu : deux parts, anomalie `CASH_TOPUP_OVER_LIMIT` résolue à deux.
- **Risque.** Entre la recharge locale et son rejeu, le solde sur la passerelle peut dépasser un plafond réglementaire ; le solde local peut dépasser le solde central de la somme des recharges non rejouées.
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** Avis écrit du juriste.
- **Test de borne.** Recharge dépassant la marge au rejeu : jamais `REJECTED`, deux parts, anomalie avec `media_id` et montant.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N109 — « Même moteur » devient « mêmes modules » (5 novembre 2026)

Mission 8 (passerelle locale), Décision 1 du porteur ; ADR-164. **Bloque la production : non.**

- **Constat.** Base PostgreSQL locale au schéma réduit, règles pures partagées en TypeScript (`@cashless/shared-rules`), mêmes scénarios de référence, le central seul tient la comptabilité.
- **Risque.** Deux implémentations de calcul si le paquet partagé est contourné ; §9 de `SPECIFICATION.md` en retard.
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** Texte de §9 aligné.
- **Test de borne.** Test d'architecture de `packages/shared-rules` ; scénarios de référence lus par les tests de la passerelle.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N110 — `STALE` persisté seulement si confirmé ou plausible (5 novembre 2026)

Mission 8 (passerelle locale), Décision 15 du porteur (passe contradictoire A12) ; ADR-165. **Bloque la production : non.**

- **Constat.** Une époque supérieure vue dans une requête de terminal ne persiste `STALE` que si elle est confirmée par le central ou au plus égale à l'époque détenue + 2 ; levée locale à deux personnes.
- **Risque.** Une époque forgée à `epoch + 1` ou `+ 2` arrête les débits jusqu'à la levée locale (disponibilité, pas argent).
- **Mission qui le lève.** Mission 13 (recette V1).
- **Condition de levée.** Époque signée par le central dans la requête, ou canal de contrôle toujours disponible.
- **Test de borne.** En-tête forgé à 9999 sans arrêt ; à `epoch + 1` arrêt puis levée à deux personnes distinctes.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N111 — Base locale de la passerelle : rôle unique propriétaire des tables (9 novembre 2026)

Mission 8 (passerelle locale), Décision 19 du porteur (relectures de WP16 et WP17) ; ADR-166. **Bloque la production : oui.**

- **Constat.** `edge_app` possède toutes les tables locales (plan : rôle unique). Il peut `DISABLE TRIGGER` ou `DROP` sur `edge_op`, `edge_audit`, `edge_authority`. `TRUNCATE` est refusé par un déclencheur (correction de la décision 19, WP20).
- **Risque.** Un code compromis ou un accès au rôle sur le mini-PC efface l'audit local ou remet l'époque d'autorité à zéro sans trace locale ; les transitions `STALE` → `GRANTED_PENDING` → `ACTIVE` restent des `UPDATE` directs (la base ne prouve pas l'accusé).
- **Mission qui le lève.** Mission 13 (recette V1), ou WP25 si le temps le permet.
- **Condition de levée.** Propriétaire des migrations distinct du rôle d'exécution, sans droit DDL ni `TRIGGER`.
- **Test de borne.** `TRUNCATE` refusé sur les trois tables ; test qui liste les rôles disposant de droits DDL et échoue si un autre rôle qu'`edge_app` les reçoit.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N112 — Ordres à deux personnes : détention des deux clés par une seule personne (9 novembre 2026)

Mission 8 (passerelle locale), Décision 27 du porteur (relecture de WP17) ; ADR-167. **Bloque la production : non.**

- **Constat.** Les deux clés de site sont enregistrées au nom de deux titulaires distincts (exigé par l'outil d'enrôlement) ; rien ne détecte qu'une même personne les détient.
- **Risque.** Levée locale de `STALE` ou purge manuelle décidée par une seule personne.
- **Mission qui le lève.** Hors mission 8 (porteur).
- **Condition de levée.** Clés sur supports personnels avec identification forte, ou procédure d'exploitation vérifiée en recette.
- **Test de borne.** Outil d'enrôlement : deux titulaires identiques ou deux clés identiques refusés.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N113 — Clé TLS client de la passerelle en fichier jusqu'à la mission 12b (9 novembre 2026)

Mission 8 (passerelle locale), Décision 32 du porteur (WP20) ; ADR-168. **Bloque la production : oui (avec OP-N100).**

- **Constat.** Node ne permet pas de signer la poignée de main TLS par une clé non exportable sans module natif ; la connexion mTLS vers le central utilise une clé privée en fichier (`GATEWAY_CENTRAL_CLIENT_KEY_FILE`).
- **Risque.** Une copie du disque du mini-PC permet d'usurper la passerelle auprès du central jusqu'à la révocation de son certificat ; les lots restent signés par la clé `batch` du port, donc une usurpation ne suffit pas à faire accepter des ventes.
- **Mission qui le lève.** Mission 12b (adaptateurs matériels réels).
- **Condition de levée.** Poignée de main signée par le composant matériel (fournisseur OpenSSL/PKCS#11 ou proxy mTLS local) ; fichier refusé au démarrage en production.
- **Test de borne.** Démarrage refusé si le fichier ou son répertoire sont plus larges que 0600, si c'est un lien symbolique, ou si la clé égale la clé `batch` ; canari de clé absent des journaux.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 12b) et `PRD.md` §2.6.

### OP-N114 — Abandon du retour de l'autorité par une seconde demande (9 novembre 2026)

Mission 8 (passerelle locale), Décision 34 du porteur (relecture de WP11) ; ADR-170. **Bloque la production : non.**

- **Constat.** Une seconde demande `CENTRAL` envoyée avec une autre clé d'idempotence abandonne le rendu en cours (`fail_edge_release`), y compris en `RELEASING`.
- **Risque.** Un double clic ou un acte malveillant d'un `OPERATOR_ADMIN` arrête le retour au central ; le grand livre reste `EDGE`, aucune double dépense ; l'abandon est audité.
- **Mission qui le lève.** Back-office (hors mission 8).
- **Condition de levée.** Confirmation explicite avant l'abandon côté interface, ou champ dédié au contrat.
- **Test de borne.** Seconde demande à autre clé : rendu abandonné, audit `EDGE_AUTHORITY_ABANDONED`, autorité inchangée.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N118 — Purge des secrets de la passerelle : effacement incomplet (11 novembre 2026)

Mission 8 (passerelle locale), WP24, décision 49 du porteur ; ADR-186. **Bloque la production : oui** (avec OP-N106).

- **Constat.** La purge détruit les clés et vide les tables répliquées, mais (1) le WAL de PostgreSQL et les blocs
  libres du disque ne sont pas effacés ; (2) les tables d'ajout seul (audit local, ordres locaux) ne sont pas vidées ;
  (3) la purge ne s'exécute pas dans la même transaction que la file des décisions.
- **Risque.** Une copie du disque faite après la purge peut contenir des secrets ou des données dans le WAL ou les
  blocs libres si le disque n'est pas chiffré ; l'audit local reste lisible ; un arrêt entre la file et la purge
  laisse une purge partielle.
- **Mission qui le lève.** Mission 12b (chiffrement au repos sous clé matérielle, levée commune avec OP-N106).
- **Condition de levée.** Données au repos chiffrées sous une clé matérielle détruite à la révocation ; purge
  interrompue reprise au démarrage.
- **Test de borne.** Canari de purge (`apps/gateway/test/purge/purge-canary.spec.ts`) ; test qui liste les tables
  non vidées par la purge et échoue si la liste s'allonge (à ajouter en WP24 ou WP25).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 12b) et `PRD.md` §2.6.


### OP-N119 — Purge manuelle forcée sans accusé du central (11 novembre 2026)

Mission 8 (passerelle locale), WP24, décision 50 du porteur ; ADR-187. **LEVÉ le 11/11/2026** par WP25 (partie A) ;
ne bloque plus la production.

- **Constat.** `POST /edge/sync-batches` exige au moins une opération ; la purge manuelle exige une file vide.
  L'ordre de purge ne peut donc pas partir seul : la passerelle attend 30 s puis purge avec la trace
  `CENTRAL_UNCONFIRMED`.
- **Risque.** Si l'audit local est perdu avec le disque, le central ne voit jamais l'ordre de purge.
- **Mission qui le lève.** WP25 de la mission 8.
- **Condition de levée.** Lot sans opération accepté s'il porte des `local_orders` (ajout rétrocompatible sous
  `/edge/*`) ; avec lien, purge seulement après l'accusé.
- **Test de borne.** `apps/gateway/test/purge/purge-manual.spec.ts` (rien n'est détruit avant l'accusé ; purge
  forcée tracée sans lien).
- **Levée.** `0069_edge_spend_order_empty_batch.sql` et `edge-0009_orders_only_batch.sql` : lot sans opération
  accepté s'il porte des `local_orders` (`EMPTY_BATCH_WITHOUT_LOCAL_ORDERS` sinon), `edge_seq` et chaîne inchangés ;
  preuves `apps/api/test/integration/edge/sync/sync-empty-batch.spec.ts`, `apps/gateway/test/queue/orders-only.spec.ts`,
  `apps/gateway/test/purge/purge-with-link.spec.ts`, `apps/gateway/test/e2e/purge-end-to-end.spec.ts`. Reste : sans
  lien, la purge forcée tracée `CENTRAL_UNCONFIRMED` (ordre versé avec le premier lot suivant).
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.
### OP-N122 — Ventes relayées : `pack_verified` cru sans vérification possible (12 novembre 2026)

Mission 8 (passerelle locale), revue post-fusion (constat C1), décision du porteur du 12/11/2026 (« consigner en dette ») ; ADR-188.
**Bloque la production : oui.**

- **Constat.** Pour une vente relayée par la passerelle, le central reprend `tap.pack_verified` (« la passerelle a lu le colis de
  mots de passe du bracelet ») sans pouvoir le vérifier : seule la passerelle détient la clé des colis, par conception.
  Code : `apps/api/src/edge/sync/edge-sync.writer.ts` (`pack_verified: t.pack_verified === true`) ; gardes SQL
  `0070_edge_origin_key_padding.sql` (`TAP_PACK_NOT_VERIFIED`), `0061`, `0064`. Signalé en WP13, jamais consigné avant ce jour.
- **Risque.** Une passerelle compromise affirme `pack_verified: true` sans avoir lu le bracelet. Perte bornée par les plafonds de
  rejeu (ADR-159, OP-N104) : même enveloppe qu'OP-N104, pas de perte supplémentaire.
- **Mission qui le lève.** Mission 12b (preuve signée du terminal relayée et vérifiée par le central, même levée qu'OP-N104).
- **Condition de levée.** Preuve signée du terminal relayée avec la vente et vérifiée par le central.
- **Test de borne.** `apps/api/test/integration/edge/sync/sync-pack-verified-bound.spec.ts` : seul le booléen `true` d'une
  opération reçue d'une passerelle authentifiée est repris ; une vente ainsi crue reste sous les plafonds d'ADR-159 ; tout
  élargissement de la confiance rend le test rouge.
- **Report.** `PROMPTS-A-ENVOYER.md` et `PRD.md` §2.6.

### OP-N123 — Demande de remboursement créée par le back-office (virement bancaire), reportée (13 novembre 2026)

Mission 9a (remboursements), specify ; décision du porteur du 13/11/2026 (« reporter, consigné »).
**Bloque le code : non. Bloque la production : non** (le canal virement reste inutilisable d'ici là).

- **Constat.** SPECIFICATION §8.5 réserve le virement bancaire aux demandes créées par le back-office ; le contrat
  `openapi.yaml` (description de `createMyRefundRequest`) déclare cette opération « à ajouter, non décrite ici ». La 9a
  sert le contrat tel quel : demandes de l'app (Wave, Orange Money), approbation, confirmation, refus, guichet de retour.
- **Conséquence.** D'ici la 9b, un gros montant se rembourse par Wave ou Orange Money (circuit à deux, vérification
  d'identité au-delà de `refund_new_number_max` pour un autre numéro) ou en espèces au guichet de retour.
- **Mission qui le lève.** Mission 9b : ajout rétrocompatible au contrat (création par le back-office, `BANK_TRANSFER`
  avec IBAN), annoncé à l'équipe back-office, même circuit à deux.
- **Condition de levée.** Opération au contrat, servie et testée (demande `BANK_TRANSFER` créée par le back-office,
  approuvée à deux, confirmée).
- **Ce que la 9a sert (confirmé le 16/11/2026).** `BANK_TRANSFER` à la création répond `422 REFUND_NOT_ALLOWED` (`create-refund-request.spec.ts`, « BANK_TRANSFER et autre numéro sans code »). Texte vérifié, inchangé ; test de levée inchangé.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 9b) et `PRD.md`.
### OP-N120 — Code à usage unique rendu en en-tête de réponse par le faux envoyeur (10 novembre 2026)

Décision du porteur du 10/11/2026 (authentification des festivaliers servie en avance sur la mission 10a, hors Spec Kitty) ;
ADR-180. **Bloque la production : oui (le faux envoyeur refuse le démarrage en production).**

- **Constat.** Le vrai envoi du code (SMS, WhatsApp, repli) arrive avec la mission 12b. D'ici là, l'envoyeur est un faux
  (`apps/api/src/customer-auth/otp-sender.ts`) : il n'envoie rien, n'écrit jamais le code dans les journaux, et la route
  `POST /customer-auth/otp` rend le code dans l'en-tête de réponse `X-Test-Otp-Code` tant que l'envoyeur est un faux.
- **Renforcement fait (10/11/2026, revue).** Essais faux cumulés par numéro sur 30 min glissantes, tous défis confondus :
  le 5ᵉ faux cumulé bloque le numéro 30 min (ADR-180). Limite restante, inhérente : un tiers peut bloquer un numéro
  qu'il connaît en échouant volontairement.
- **Risque.** Quiconque connaît l'URL d'une API de développement ou d'intégration, et le `operator_code` du partenaire,
  se connecte sur n'importe quel numéro (la vérification du numéro est inopérante) : lecture des soldes et de
  l'historique, déclaration de perte de bracelet. Sans effet en production, où le démarrage est refusé.
- **Garde en place.** `createOtpSender` lève `FakeInProductionError` en production et la garde de démarrage nomme
  « l'envoi des codes à usage unique » (libellé d'origine ; depuis la 10a, trois libellés : voir la mise à jour du 20/11/2026 ci-dessous) ; l'en-tête n'est posé que si `isFake` (jamais avec un envoyeur réel). Les limites
  (3 envois par numéro sur 15 min, 10 par adresse et par heure, 5 essais puis blocage 30 min) s'appliquent aussi au faux.
- **Mission qui le lève.** Mission 12b (vrai fournisseur d'envoi, avec le service de clés réel).
- **Condition de levée.** `OtpSender` réel branché ; `FakeOtpSender` et l'en-tête `X-Test-Otp-Code` retirés du code de
  production (le faux ne reste que dans les tests).
- **Test de borne.** `test/unit/production-guard.spec.ts` (envoyeur refusé en production, garde de démarrage) et
  `test/integration/customer-auth/otp.spec.ts` (aucun en-tête avec un envoyeur qui n'est pas un faux) : échouent si
  l'en-tête peut sortir en production.
- **Report.** `PROMPTS-A-ENVOYER.md` (missions 10a et 12b) et `PRD.md`. Fichiers à faire relire par une personne :
  `0080_customer_auth.sql`, section 10 de `post-roles.sql`, `customer-auth.service.ts` (empreintes, blocage, rotation).
- **Mise à jour du 20/11/2026 (mission 10a, ADR-229).** L'envoyeur unique devient une chaîne : `ChainedOtpSender`
  (`customer-auth/otp-chain.ts`) devant trois fournisseurs (`OtpProvider`, `customer-auth/otp-providers.ts`), tous des
  faux jusqu'à la 12b : `FakeWhatsAppProvider`, `FakeSmsPrimaryProvider`, `FakeSmsFallbackProvider`. **Les trois
  refusent le démarrage en production**, chacun avec son libellé dans `processes/bootstrap.ts` : « l'envoi des codes
  par WhatsApp », « l'envoi des codes par SMS (principal) », « l'envoi des codes par SMS (repli) » (au lieu d'un seul
  « l'envoi des codes à usage unique »). Tests de borne : `apps/api/test/unit/customer-auth/otp-chain.spec.ts`
  (section 11 : les trois faux refusent), `apps/gateway/test/e2e/production-refusals.spec.ts` (trois entrées,
  35/35 à la relecture de WP10), `test/unit/production-guard.spec.ts`. L'en-tête `X-Test-Otp-Code` reste tant qu'un
  fournisseur est un faux (`integration/customer-auth/otp-chain.spec.ts` : « un fournisseur non factice : aucun
  en-tête »). **Condition de levée complétée :** les trois fournisseurs réels branchés derrière `OtpProvider` (accusés de
  livraison par `deliveryRef`, lien du titulaire), `X-Test-Otp-Code` retiré, les trois libellés de `bootstrap.ts` et
  `COVERAGE` retirés avec les faux. Limites propres à la chaîne : OP-N166.

### OP-N121 — Secrets PSP de démo et route de simulation du paiement, hors production (10 novembre 2026)

Décision du porteur du 10/11/2026 (recharge PSP testable de bout en bout sur l'API de développement, hors Spec Kitty) ;
ADR-181. **Bloque la production : non (module absent en production, aucun faux n'y est construit).**

- **Constat.** Sans configuration PSP pour l'événement de démo, `POST /topups/psp` répondait `409 PSP_NOT_CONFIGURED`, et
  le faux coffre était vide dans un processus réel. Deux ajouts, hors production seulement : (1) le faux coffre
  (`FakePspSecretStore`) sert, pour les seules références `psp/<titulaire>/demo-wave|demo-om|demo-card`, des secrets
  dérivés (HMAC-SHA256) d'un secret de test PUBLIC du dépôt ; le contrôle titulaire / référence reste en place, toute
  autre référence reste `NOT_FOUND` ; (2) la route `POST /v1/__dev/psp-topups/{topup_id}/outcome`
  (`{ "outcome": "SUCCEEDED" | "FAILED" }`, hors contrat) fabrique la notification du PSP, signée, et la remet au vrai
  chemin de réception (`WebhookIntake`). Pour `FAILED`, la notification est sans effet (R-20) : la route appelle ensuite
  `settleUnpaid`, la finalisation de l'interrogation planifiée. Aucune écriture directe au grand livre.
- **Risque.** Quiconque connaît l'URL d'une API de développement et possède un compte de démo (ou en crée un par
  OP-N120) crédite SON portefeuille de démo sans payer, dans les plafonds de la juridiction. Les secrets de démo sont
  publics : une notification signée avec eux est acceptée pour une configuration `demo-*`. Sans effet en production.
- **Garde en place.** `devPspSimulationImports` ne charge le module que pour `NODE_ENV` = `development` ou `test` ;
  `createDevNotificationFabricator` lève `FakeInProductionError` en production ; le faux coffre reste refusé par la garde
  de démarrage. Seul le festivalier titulaire (`@CustomerAuth()`) peut simuler sa recharge (404 identique sinon),
  recharge `PENDING` seulement, idempotent (identifiant d'événement déterministe).
- **Mission qui le lève.** Mission 12b (adaptateurs PSP réels et vrai coffre, ex-6b).
- **Condition de levée.** Adaptateurs réels branchés ; `DevPspSimulationModule`, les secrets `demo-*` du faux coffre et
  les configurations `demo-*` du script de démo retirés du code livré.
- **Test de borne.** `test/unit/psp-dev-simulation.spec.ts` (coffre : `demo-*` seulement, titulaire contrôlé ; fabricant
  refusé en production ; module absent d'`AppModule` en production ; route 404) et
  `test/integration/topups/dev-simulation.spec.ts` (parcours, titulaire, idempotence, plafond).
- **Report.** `PROMPTS-A-ENVOYER.md` (missions 10a et 12b) et `PRD.md`. Fichiers à faire relire par une personne :
  `fake-psp-secret-store.ts` (dérivation), `psp-simulation.service.ts` et `psp-simulation.module.ts` (gardes).

### OP-N76 — PIN des vendeurs : la base croit l'API pour la vérification (22 octobre 2026)

- **LEVÉ le 19/11/2026 (mission 11a)**, ADR-217. **Mécanisme.** Rôle `cashless_pin`
  (`post-roles.sql` §13a) et processus `vendor-pin` (`main.vendor-pin.ts`, `vendor-pin/`, écoute
  127.0.0.1:3003) : seul lecteur de l'empreinte (`begin_vendor_pin_check`) et seul ouvreur de
  session (`open_vendor_session`) ; `cashless_app` n'a plus `EXECUTE` sur ces deux fonctions (§13b).
  Appel interne de l'API signé HMAC (`vendor-pin-call-signature.ts`, `x-pin-ts` en millisecondes,
  fenêtre de 30 s, **sans repli**) ; `VENDOR_PIN_SECRET` n'est lu que par le processus (`config.ts`
  : `vendorPinSettings`) ; le dérivé d'idempotence reste dans l'API. Décision du porteur du
  19/11/2026 : cache de signatures vues (rejeu refusé en 401, 20 000 entrées, plein = 401), corps
  sans `rawBody` refusé.
- **Test de levée.** `tests_11a_rights.sql` (`cashless_app` sans `EXECUTE`) ;
  `integration/vendor-pin/vendor-pin-process.spec.ts` (« seul EXECUTE de begin_vendor_pin_check et
  open_vendor_session », refus uniforme 401, parcours PIN, compteur) ;
  `integration/vendors/vendor-sessions.spec.ts` (aucun repli : 5 cas) ;
  `vendor-pin-call-replay.spec.ts` ; `test/unit/architecture.spec.ts` (« le secret des PIN n'est lu
  que par le processus vendor-pin ») ; `config.spec.ts` (production refusée sans
  `VENDOR_PIN_CALL_KEY`).
- **Test de borne inversé.** Les tests qui ouvraient une session par `POST /vendor-sessions` sans
  processus (`payments-*`, `payment-journey`, `payment-isolation`, `offline-secrets`,
  `device-auth-matrix`) démarrent maintenant un vrai processus (`test/support/app.ts`,
  `startVendorPinServer`) ; l'exemption nommée de `config.ts` dans le test d'architecture est levée.
- **Mutations vérifiées.** Repli (`catch` qui ouvre la session) : 5 cas FR-006 échouent (7 en
  relecture) ; garde HMAC et fenêtre : 2 et 1 échecs ; `VENDOR_PIN_SECRET` lu dans
  `errors/problem.ts` : 2 échecs d'architecture ; sans cache anti-rejeu : 2 échecs ; sans refus de
  `rawBody` : 1 échec. Latence NFR-001 : p50 163 ms, p95 211 ms, p99 249 ms sur 200 ouvertures
  (seuils 300 et 600 ms).
- **Limites restantes nommées.** PIN en transit (OP-N151) ; secret du PIN réutilisable ailleurs
  (OP-N154) ; atomicité et mineurs (OP-N158, OP-N159).
- **Fichiers à faire relire par une personne.** `main.vendor-pin.ts`,
  `vendor-pin/vendor-pin-call-signature.ts`, `vendor-pin/vendor-pin-call.guard.ts`,
  `vendor-pin/vendor-pin.digester.ts`, `vendors/vendor-pin.client.ts`.

Limite acceptée par le porteur au plan de la mission 5b (`DM-01M5HRNFEFWDG47YEGE5N3C3GN`, passe contradictoire A15) ;
ADR-121. **Bloque la production : non ; levée avec OP-N56 (mission 11).** Code livré par la mission 5b (WP07, migration
`0031_vendors.sql`) ; borne vérifiée par WP14.

- **Constat.** argon2id se calcule dans l'API : `begin_vendor_pin_check` rend l'empreinte du PIN à `cashless_app`, et
  `open_vendor_session` ouvre la session sur la foi de la transaction de l'API (la base ne refait pas la vérification).
- **Risque.** Une connexion `cashless_app` compromise lit les empreintes (inutiles sans `VENDOR_PIN_SECRET`, gardé hors
  base) et ouvre une session pour n'importe quel vendeur sans PIN (en consommant un essai, audité). Même classe
  qu'OP-N56 : une telle connexion peut déjà écrire des ventes au nom d'un terminal du partenaire.
- **Condition de levée.** Vérification du PIN par un processus séparé, seul détenteur de `VENDOR_PIN_SECRET` et d'un
  rôle de base propre, qui seul exécute ces deux fonctions (sur le modèle des processus de clés de la mission 4) ; ou
  preuve que l'API ne peut fabriquer, comme prévu pour OP-N56.
- **Test qui échoue si la limite s'élargit** : liste figée de `tests_execute_grants.sql` (aucun autre rôle que
  `cashless_app` n'exécute `begin_vendor_pin_check` ni `open_vendor_session`) ; `tests_vendors.sql` (aucune session sans
  essai compté, non expiré, non utilisé) ; audit de chaque ouverture (`VENDOR_SESSION_OPENED`).

### OP-N66 — Import du fichier de l'imprimeur lent quand la table des bracelets est volumineuse (19 octobre 2026)

Constaté pendant la mission 5a (vérification de WP09), défaut antérieur à cette mission (mission 4). **Hors
mission 5a, bloque la production : à évaluer ; décision du porteur du 19/10/2026 : point ouvert, pas de correctif dans
la mission 5a.**

- **Constat.** Le test « associe les lignes justes, refuse les autres… » de
  `apps/api/test/integration/media/claim-code-order.spec.ts` (import `POST …/claim-code-associations`) dépasse son
  délai Jest de 5 s dès que `test/integration/end-to-end/media-latency.spec.ts` a créé ~100 000 bracelets dans un lot.
  Reproduit sur `feat/identite-enrolement-terminaux` sans le code de la mission 5a ; vert seul après `reset-db`. Il est
  apparu quand l'ajout de suites a changé l'ordre d'exécution de Jest.
- **Risque.** Probable recherche sans index adapté dans le chemin d'import (ou dans `associate_claim_code`), dont le
  coût croît avec la table `media` : un import réel sur un partenaire à fort volume serait lent ; et la CI peut
  devenir instable selon l'ordre des suites.
- **Pistes.** `EXPLAIN ANALYZE` des requêtes de l'import sur une base peuplée ; index manquant ; ou isoler la suite de
  latence (lot dédié nettoyé, ou exécution en fin de batterie).
- **Condition de levée.** L'import de 7 lignes reste sous 1 s avec 100 000 bracelets en base, prouvé par un test.

## 3. Relectures d'experts

| Expert | Objet | Points | Documents à fournir |
|---|---|---|---|
| Juriste (BCEAO, CDP) | Statut réglementaire, plafonds, casse, stockage des pièces KYC, conservation, localisation des données | Condition d'ADR-48 (ex-OP-N2), OP-N3 (casse), ADR-38 (stockage KYC), OP-N11, OP-N12 | SPECIFICATION §4.4, §6.3, §6.5, §13.5 ; DECISIONS_ADR |
| Expert-comptable SYSCOHADA | Plan de comptes, taxes, casse, caution, correspondance légale | OP-N3, écart de taxe par période (ADR-09) | SPECIFICATION §5.2, §5.3, §12.3 ; classeur ; scénario de référence |
| Auditeur sécurité | Cloisonnement, clés, bracelets, API, hors ligne, passerelle | ADR-44 (revue de conception, puis test d'intrusion avant le pilote) | Documents du kit : SPECIFICATION, DECISIONS_ADR, `sync_protocol.md`, `openapi.yaml`, schéma de référence et tests |

### Questions au juriste (condition d'ADR-48, ADR-38, OP-N12)

**Juriste pas encore choisi (D-038) : action la plus urgente avant tout argent réel.** La liste à jour des 19 questions, à joindre
à la demande de devis, est dans `audit-spec/11_D10_vie-privee-legal/questions_juriste.md`. Elle remplace celle du 30/09/2026, qui
décrivait un modèle abandonné (solde remboursé, organisateur émetteur). Aucune mission ne doit figer davantage le modèle d'argent
avant l'avis, hors ce qui est déjà en service.

### Questions à l'expert-comptable (OP-N3)

Réécrites le 21/12/2026 sur le modèle en service : la plateforme émet les UV et tient l'argent en ligne ; elle verse une somme par
événement au partenaire, qui paie l'organisateur et les commerçants (SPECIFICATION §4.4, §5.2, §11.4, §12.3).

1. Casse : les UV non dépensées sont perdues au règlement de l'événement, ou à la remise à zéro annuelle. Chez qui sont-elles un
   produit (organisateur, partenaire, compte légal), et à quelle date ?
2. Comment la plateforme comptabilise-t-elle l'argent reçu des festivaliers et les UV dues ? Et le partenaire, l'argent qu'il reçoit
   pour l'organisateur et les commerçants ?
3. Taxes sur les frais et commissions : quel taux, et quel fait générateur (vente, encaissement, clôture) ?
4. Écart de taxe par période (ADR-09) : la taxe est extraite par transaction ; son total peut différer de quelques unités d'une taxe
   calculée sur la période. Est-ce acceptable, faut-il une régularisation ?
5. Caution acquise (bracelet non rendu ou caution jamais rendue) : taxable, à quel taux et à quelle date ?
6. Espèces du guichet, dues à la plateforme : comment les écrire chez le partenaire ou l'organisateur qui les tient ?
7. La correspondance SYSCOHADA indicative (SPECIFICATION §12.3) suppose un organisateur émetteur et détenteur des fonds : quels
   comptes pour la plateforme, le partenaire et l'organisateur dans le modèle actuel ?

## 4. Ordre de décision conseillé

Remplacé par l'ordre de travail validé par le porteur le 18/12/2026 (D-046) : `audit-spec/18_D17_synthese/ordre_de_travail.md`.
À lancer tout de suite par le porteur : juriste, expert-comptable, auditeur de sécurité, accès Wave, Orange Money et SMS, mesure de
latence depuis Dakar.

## 5. Points tranchés

| Point | Décision | Date | Fiche |
|---|---|---|---|
| OP-N42 Identité du terminal | Levé par la mission 5a : jeton lié, mTLS et signature de chaque requête exigés ensemble ; faux refusé en production (`device-auth-matrix.spec.ts`, `production-guard.spec.ts`) | 21 octobre 2026 | ADR-88, ADR-107 |
| OP-N44 `EXECUTE` hérité de `PUBLIC` | Levé par la mission 5a : droits d'exécution rôle par rôle (`tests_execute_grants.sql`) | 21 octobre 2026 | ADR-84, ADR-101 |
| OP-N50 Lecture d'une demande et `consume_tap` | Levé par la mission 5a : migrations 0024 et 0026 (`tests_consume_tap_claim.sql`, `tap-claim-race.spec.ts`) | 21 octobre 2026 | ADR-90, ADR-101 |
| OP-N54 Empreinte sans clé au registre d'idempotence | Levé par la mission 5a : HMAC sous `IDEMPOTENCY_HMAC_KEY` (`request-hash.spec.ts`, `personalization.spec.ts`) ; purge des lignes antérieures à T + 720 h | 21 octobre 2026 | ADR-99 |
| OP-N59 SECURITY DEFINER sans `pg_temp` | Levé par la mission 5a : migration 0021 et `TEMPORARY` retiré (`tests_definer_search_path.sql`, `tests_device_rights.sql` §5) | 21 octobre 2026 | ADR-96 |
| OP-N62 Retrait d'une clé dédiée sans travail | Levé par la mission 5a : migration 0025 (`tests_tag_key_retire_guard.sql`) | 21 octobre 2026 | ADR-102 |
| OP-N63 Clé d'accord réécrite par l'API | Levé par la mission 5a : écrite à l'enrôlement seulement (`tests_device_rights.sql` §1, §2) | 21 octobre 2026 | ADR-105 |
| OP-N70 Suites de la mission 4 sous le faux | Levé par WP18 de la mission 5a : chaque route de terminal en HTTPS réel, test de couverture (`device-auth-matrix.spec.ts`) | 21 octobre 2026 | ADR-113 |
| OP-N71 Idempotence par chemin concret et appelant | Levé par WP18 de la mission 5a (`admin.spec.ts`, `idempotency.spec.ts`, `request-hash.spec.ts`) | 21 octobre 2026 | ADR-116 |
| OP-N57 `offline_snapshot` : version plantée | Levé par la mission 7 : version calculée par `publish_offline_snapshot`, `INSERT` direct retiré (`tests_offline_snapshots.sql`, `tests_offline_rights.sql`, `tests_definer_trigger_writers.sql` §3) | 4 novembre 2026 | ADR-137 |
| OP-N58 `offline_policy_history` falsifiable | Levé par la mission 7 : `log_offline_policy` en DEFINER, écritures par fonctions (`tests_offline_policy.sql`, `tests_definer_trigger_writers.sql` §3) | 4 novembre 2026 | ADR-137 |
| OP-N68 Fonction créée à la main exécutable par `PUBLIC` | Levé par la mission 7 : droit par défaut global (`tests_execute_grants.sql` §4 inversé) | 4 novembre 2026 | ADR-111 |
| OP-N69 Colonnes de `device` écrites par l'API | Levé par la mission 7 : liste vide, écritures par fonctions (`tests_device_rights.sql` §1) | 4 novembre 2026 | ADR-112 |
| OP-N75 Purges exécutées par `cashless_app` | Levé par la mission 7 : rôle `cashless_maint` (`tests_device_purge_window.sql`, `tests_execute_grants.sql`) | 4 novembre 2026 | ADR-114 |
| OP-N40 Conservation des clés d'idempotence | 30 jours par défaut (720 h, `IDEMPOTENCY_TTL_HOURS`), conforme au contrat ; terminaux : pour toujours (clé du grand livre) | 9 octobre 2026 | ADR-79 |
| OP-N39 Pile logicielle | L'existant prime : PostgreSQL 17, RFC 9457, curseur, idempotence en base, sans ORM, Express, jose 6 ; le reste du document du porteur devient la cible (`08-pile-logicielle.md`) | 9 octobre 2026 | ADR-78 |
| OP-N1 Catalogue | Option B : prix TTC fixe, catégories, un taux de taxe par article ; ni variantes, ni remises, ni stock en V1 | 30 septembre 2026 | ADR-35 |
| OP-B1 Paiements | Comptes marchands au détenteur des fonds (A) ; Wave et Orange Money en direct (M3) ; carte configurée par organisateur : agrégateur local (PayDunya) ou PSP international (Stripe) | 2 octobre 2026 | ADR-70 |
| OP-B2 Codes à usage unique | WhatsApp d'abord, SMS en repli avec deux fournisseurs SMS (options C et D combinées) ; fournisseurs à choisir sur devis | 2 octobre 2026 | ADR-66 |
| OP-N3 (casse) | Casse réversible : enregistrée à la date limite, remboursement possible pendant 5 ans par annulation de casse en back-office (C) | 2 octobre 2026 | ADR-67 |
| OP-N6 Assiette des frais du partenaire | Au choix dans chaque contrat, brut par défaut (C) | 2 octobre 2026 | ADR-68 |
| OP-N7 Gestion des terminaux | Pas de MDM ; un téléphone personnel n'a jamais le hors ligne | 2 octobre 2026 | ADR-69 |
| OP-N2 Statut réglementaire | Option B : instrument à usage limité (réseau limité), règles de périmètre dans SPEC §6.5 ; plafonds paramétrables, valeurs de 2015 provisoires. **Sous condition** d'un avis écrit du juriste avant le premier événement réel ; sinon adossement à un établissement agréé | 30 septembre 2026 | ADR-48 |
| OP-N4 Code imprimé | Option B : QR code imprimé + code de 10 caractères en clair dessous | 30 septembre 2026 | ADR-36 |
| OP-N5 Capture différée | Option A : capture automatique seulement en V1 ; si un client hôtelier le demande, réservation dans le grand livre (option C) | 30 septembre 2026 | ADR-37 |
| OP-N8 Identification | Option D : vérification au guichet en V1, vérification en ligne plus tard sur le même modèle de données. Stockage minimal de la pièce à confirmer par le juriste | 30 septembre 2026 | ADR-38 |
| OP-N10 Validation terrain NFC | Téléphones : ceux déjà disponibles (option C). Critères : deux niveaux, « recommandé » (300 ms, 2 %) et « toléré » (500 ms, 5 %). Calendrier : dès maintenant, par le porteur du projet, avant le code de l'app terminal | 30 septembre 2026 | ADR-39 |
| OP-N14 Droit de place supérieur aux ventes | Option D : mode choisi par l'organisateur pour chaque commerçant (déduction avec reste dû, paiement d'avance, déduction plafonnée), défaut « déduction avec reste dû » | 30 septembre 2026 | ADR-40 |
| OP-N15 Import des billets | Sans objet : les bracelets-billets et le contrôle d'accès sont abandonnés ; les bracelets servent exclusivement au cashless | 30 septembre 2026 | ADR-41 |
| OP-N16 App festivalier | Compte par téléphone vérifié seulement (A) ; perte : suspension immédiate et paiement par QR en attendant (B) ; sans compte : consultation du solde en lecture seule par le code imprimé (B) | 30 septembre 2026 | ADR-42 |
| OP-N17 Premier partenaire de caisse tierce | Option C : caisses tierces reportées après la V1 (intentions de paiement, TPE associé, webhooks sortants, SDK) ; contrat conservé, marqué V2 | 30 septembre 2026 | ADR-43 |
| OP-N18 Audit de sécurité | Revue de conception et test d'intrusion (B) ; revue de conception dès maintenant sur les documents, test d'intrusion avant le pilote (A) ; pas d'outils de sécurité imposés dans la CI pour l'instant (B) | 30 septembre 2026 | ADR-44 |
| OP-N19 Charge et chaînage | Charge cible B (200 terminaux, 50 ventes/s sur le site, 20/s sur un stand), démontrée à deux fois ; scellement périodique du journal toutes les 5 minutes, copié hors de la base (C) | 30 septembre 2026 | ADR-45, ADR-46 |
| OP-N20 Compléments de schéma | Option C : les éléments critiques (S6 à S10, S12, S13, S25 et les colonnes associées de S4) sont écrits dans le schéma de référence avec leurs tests ; l'agent conçoit les éléments courants, et le porteur du projet relit sa première migration | 30 septembre 2026 | ADR-47 |
| OP-N21 Fin d'événement | Synchronisations tardives : écrites jusqu'à la fin de `RECONCILING`, ensuite rejet `SYNC_DEADLINE_PASSED`, anomalie et écriture par le back-office, commerçant garanti (C) ; `PROMO_EXPIRY` et `CHARGEBACK` acceptés pendant toute la clôture (A) ; clôture possible avec soldes restants listés si la casse est `NONE` ou `LEGAL_ACCOUNT`, grand livre verrouillé quand ils sont nuls (A) | 1er octobre 2026 | ADR-49 |
| OP-N22 Remboursements | Wave, Orange Money, virement bancaire au back-office, espèces au guichet ; pas de carte en V1 (B) ; espèces : une personne jusqu'à 50 000 XOF (réglable par événement), deux au-delà (B) ; bracelets anonymes remboursables en espèces sur présentation du bracelet (A) | 1er octobre 2026 | ADR-53 |
| OP-N23 Niveau d'identification | Porté par le client et calculé à chaque usage (identification non révoquée, pièce non expirée) ; table `kyc_verification` écrite dans le schéma de référence (A) | 1er octobre 2026 | ADR-54 |
| OP-N24 Renvoi d'une lecture | Le serveur reconnaît le renvoi (même terminal, bracelet, compteur, UID) dans un délai réglable par événement, 120 s par défaut, de 0 à 600 s (B) ; une opération de lot qui cite la lecture enregistrée en ligne la réutilise, quel que soit le délai (A) | 1er octobre 2026 | ADR-50 |
| OP-N25 Durée des transactions | PostgreSQL 17, `transaction_timeout = 60s` sur le rôle applicatif, plus une tâche de surveillance en filet (A + B) | 1er octobre 2026 | ADR-55 |
| OP-N26 Statut événement et grand livre | Fonction SQL unique `set_event_status` : passage contrôlé, conditions de clôture calculables vérifiées par la base, statut des grands livres, scellement final, historique (A) | 1er octobre 2026 | ADR-51 |
| OP-N27 Passerelle pendant une coupure | Passerelle intermédiaire : ventes, annulations, recharges espèces, activation sans frais sur solde, caution en espèces ; refus des autres prélèvements sur solde, des remboursements et des restitutions (B) | 1er octobre 2026 | ADR-52 |
| OP-N28 Code imprimé | Tous les lots `PUBLIC`, pas les lots `STAFF` ni `VIP` (A) ; code généré à la commande, associé à la puce à la personnalisation par scan du QR ou fichier du fournisseur (A) | 1er octobre 2026 | ADR-56 |
| OP-N29 Perte d'un terminal non conforme | Selon qui a fourni le terminal : plateforme ou partenaire → partenaire ; organisateur → organisateur ; commerçant → commerçant, sauf défaut du logiciel établi (B) | 1er octobre 2026 | ADR-58 |
| OP-N30 Chemin NFC de paiement | `READ_SIG` à chaque paiement, vérifiée par le terminal et comparée par le serveur à la signature de la personnalisation ; pas de `GET_VERSION` (B) | 1er octobre 2026 | ADR-59 |
| OP-N31 Latence | Bout en bout p95 ≤ 1,2 s, p99 ≤ 2 s ; NFC p95 ≤ 300 ms ; réseau + serveur p95 ≤ 800 ms, p99 ≤ 1,5 s ; serveur seul p95 ≤ 200 ms, p99 ≤ 500 ms (A) | 1er octobre 2026 | ADR-60 |
| OP-N32 Réglages des terminaux | Réglables par événement dans des bornes fixées par la base, par le partenaire (fenêtre d'annulation : organisateur), envoyés dans `DeviceConfig` (A) | 1er octobre 2026 | ADR-61 |
| OP-N33 Compte commerçant chaud | Tout compte commerçant est chaud par défaut (A) | 1er octobre 2026 | ADR-62 |
| OP-N34 Espèces encaissées au-delà d'un plafond | Recharge écrite en deux parts : marge au portefeuille, reste en `L-ESP-A-RENDRE`, rendu au guichet sur présentation du bracelet (B) | 1er octobre 2026 | ADR-63 |
| OP-N35 Paiement par QR | Deux sens toujours autorisés, sans réglage (C) ; pas de jeton préchargé, réseau obligatoire sur le téléphone ; sinon paiement par bracelet (A) | 1er octobre 2026 | ADR-64 |
| OP-N38 Rattachement d'un bracelet approvisionné | Libre si le solde est nul ; sinon demande en attente confirmée au guichet (lecture du bracelet et code de confirmation) ; consultation anonyme par un tiers acceptée (A) | 1er octobre 2026 | ADR-57 |
| OP-N150 Clé de l'IBAN | Clé de chiffrement de l'IBAN lue en configuration de l'API, aux trois emplacements (limite : clé dans le processus public, levée avec le vrai KMS en 12b) | 18 novembre 2026 | ADR-218, ADR-223 |
| OP-N153 `refund_deposit(uuid, uuid)` | Gardée interne, exécutable par personne (écart à FR-012, neutre) | 18 novembre 2026 | ADR-219, ADR-223 |
| OP-N152 Compteur App Attest | Un seul `EXECUTE` nouveau pour `cashless_app` hors OP-N60 : `advance_app_attest_counter` | 18 novembre 2026 | ADR-222, ADR-223 |
| OP-N76 Rejeu de l'appel vendor-pin | Cache de signatures vues, rejeu refusé en 401 ; test d'ouverture de l'enveloppe à l'exécution des versements | 19 novembre 2026 | ADR-217, ADR-220 |
| OP-N79, N141 | Levés par la mission 11a | 18 novembre 2026 | ADR-216, ADR-220 |
| OP-N60, N76, N116, N137, N140, N145 | Levés par la mission 11a ; OP-N64 « côté serveur prêt », non levé | 19 novembre 2026 | ADR-216 à ADR-222 |
| OP-N156 Masque en texte libre | Levé par renforcement : `msisdn` et IBAN libres (tirets, espaces insécables, collés) masqués, sur décision du porteur | 19 novembre 2026 | ADR-218, ADR-223 |
| Relance de Colima | Colima et le conteneur de test `cashless-platform-pg17` relancés ; `cashless-api-db-1` (5434, API partagée) laissé arrêté, à relancer par le porteur | 19 novembre 2026 | ADR-223 |
| Tests de borne avant la fusion | Les tests de borne des écarts acceptés sont écrits avant la fusion (règle 3), dans la lane n | 19 novembre 2026 | ADR-223, ADR-224 |
| Périmètre de la 10a | KYC au guichet, OP-N47, `printed_number` et `pending_offline_notice`, chaîne d'envoi des codes | 20 novembre 2026 | ADR-231 |
| OP-N163 Agent titulaire | Détecté par l'égalité du numéro vérifié du compte et de `app_user.phone` de l'agent ; limite : agent à autre numéro non détecté (le cas sans numéro est fermé par AL) | 20 novembre 2026 | ADR-227, ADR-231 |
| OP-N47 Rotation du secret des codes | Rotation **immédiate**, sans double empreinte ; version du secret sur chaque empreinte ; réémission par commande d'exploitation sous le rôle `cashless_claimadmin` (jamais `cashless_app`) | 20 novembre 2026 | ADR-228, ADR-231 |
| Code OTP en mémoire | Code gardé en mémoire du processus seulement pendant la chaîne, 35 s au plus, jamais en base ni dans un journal | 20 novembre 2026 | ADR-229, ADR-231 |
| `printed_number` | Troisième colonne facultative du fichier de l'imprimeur ; description du corps `text/csv` et deux motifs de ligne ajoutés au contrat | 20 novembre 2026 | ADR-225 |
| Fichier de réémission | Cinq colonnes `rank,code,url,uid,printed_number` : chaque ligne nomme son bracelet ; plus d'import après réémission (`reissuable_media` rend `nfc_uid` et `printed_number`) | 20 novembre 2026 (soir) | ADR-228, ADR-231 |
| Réponse `422` de `revokeKycVerification` | Déclarée au contrat (motif absent ou de moins de 10 caractères, `VALIDATION_FAILED`), ajout rétrocompatible inscrit dans `contract-baseline.json` | 20 novembre 2026 (soir) | ADR-225 |
| Contradiction §6.3 point 5 | Le contrat (révocation par deux personnes) prime (20/11/2026) ; **spécification amendée le 23/11/2026, décision du porteur : OP-N164 levé** | 20 et 23 novembre 2026 | ADR-227 |
| Réponse `422` de `revokeKycVerification` dans ADR-225 | Validé par le porteur : la décision reste dans ADR-225 | 23 novembre 2026 | ADR-225 |

## 6. Points reportés

| Point | Statut | En attendant |
|---|---|---|
| OP-N3 : casse, taxes, caution acquise, SYSCOHADA | Regroupé dans les questions à l'expert-comptable (§3), et, pour la casse, dans les questions au juriste (§3) ; envoi : action 9 | Hypothèses actuelles paramétrables ; `account_mapping` indicatif |
| OP-N9 : contestations de paiement par carte | **Tranché le 2 octobre 2026** (ADR-77) : payeur selon le contrat (`chargeback_bearer`, organisateur par défaut), 3-D Secure, plafond par carte et par jour, alerte multi-cartes ; contestation tardive écrite dans le grand livre verrouillé | ADR-77 |
| OP-N11 : région AWS | Provisoire le 1er octobre 2026 : Paris (`eu-west-3`), ADR-65. À confirmer après la mesure de latence (action 3, §7) et l'avis du juriste | Développement, tests et pilote préparés en `eu-west-3` ; région paramétrable |
| OP-N12 : durées de conservation | Regroupé dans les questions au juriste (§3, question 9) | 5 ans pour les écritures ; données personnelles anonymisées 13 mois après la dernière activité |
| OP-N13 : algorithme de signature des snapshots | Vérification technique confiée à l'agent | ECDSA P-256 |
| OP-N37 : outils de sécurité en CI (dépendances vulnérables, analyse statique, détection de secrets) | Reporté le 30 septembre 2026 (ADR-44 : « reste à décider » ; question B17 de la revue de cohérence) | Aucun outil imposé en CI ; le test de cloisonnement sur toutes les routes reste un critère d'acceptation |
| OP-N36 : capture différée dans la cible V2 | Reporté le 1er octobre 2026 au cadrage de la V2, avec le premier partenaire de caisse (option A) | `capturePaymentIntent` reste marquée V2, sans engagement |

## 7. Actions à mener

| # | Action | Responsable | Échéance | Débloque |
|---|---|---|---|---|
| 1 | Validation de la puce sur de vrais bracelets (demi-journée, §5.0 du protocole) : `GET_VERSION`, `READ` sur page protégée, reprise après NAK, compteur 2, protection de `INCR_CNT` | Porteur du projet | Avant le code de l'app terminal | Code de lecture NFC |
| 2 | Campagne de mesure complète sur les téléphones disponibles, classés par profil ; rapport selon le gabarit du protocole | Porteur du projet | Avant le code de l'app terminal | Liste des téléphones recommandés et tolérés |
| 3 | Mesure de latence réseau depuis Dakar (Orange, Free, Expresso) vers les régions candidates | Porteur du projet, pendant la campagne | Avant le code de l'app terminal | OP-N11 (région) |
| 4 | Demander au fournisseur de bracelets le surcoût d'un QR différent par bracelet | Porteur du projet | Avant la première commande | ADR-36 |
| 5 | Préciser la taille du plus grand événement visé la première année (festivaliers, points de vente), pour confirmer la cible de charge | Porteur du projet | Avant le test de charge | ADR-45 |
| 6 | Choisir un auditeur de sécurité et lui confier la revue de conception (documents du kit) | Porteur du projet | Maintenant | ADR-44 |
| 7 | Test d'intrusion du système complet | Auditeur | Avant le premier événement pilote | Mise en production |
| 8 | Choisir un juriste (droit bancaire UEMOA) et lui envoyer ses questions (§3 : condition d'ADR-48, stockage des pièces KYC, durées de conservation) | Porteur du projet | Maintenant ; réponse écrite avant le premier événement réel | Mise en production (régime et plafonds) ; ADR-38 (stockage KYC) ; OP-N12 |
| 9 | Envoyer les questions à l'expert-comptable SYSCOHADA (§3) avec le classeur et le scénario de référence | Porteur du projet | Maintenant ; réponse avant la production | OP-N3 (casse, taxes, caution acquise, correspondance comptable) |
| 10 | Codes à usage unique (ADR-66) : demander les devis (SMS principal local couvrant Orange, Free et Expresso ; SMS de repli international ; fournisseur WhatsApp agréé Meta) et lancer la validation du nom d'expéditeur SMS (RCCM, 5 à 10 jours) et du modèle WhatsApp | Porteur du projet | Avant le pilote | Envoi réel des codes |
| 11 | Paiements (ADR-70) : ouvrir un compte Wave Business et un compte marchand Orange Money (accès de test et documentation des API) ; obtenir les accès de test PayDunya et Stripe ; vérifier pour Stripe l'ouverture de compte et le versement en XOF pour un marchand établi au Sénégal | Porteur du projet | Maintenant (validation Orange Money : plusieurs semaines) | Adaptateurs PSP réels |

## 8. Questions issues de la revue de cohérence n° 1 (30 septembre 2026)

Questions de la partie B de `REVUE_COHERENCE.md` (archivée). Toutes ont été traitées le 1er octobre 2026 : tranchées, ou reportées (§6). Le tableau est gardé pour la correspondance des numéros.

| Point | Revue | Question | Recommandation |
|---|---|---|---|
| ~~OP-N21~~ | B1 | Tranché le 1er octobre 2026 : voir §5 et ADR-49 | — |
| ~~OP-N22~~ | B2 | Tranché le 1er octobre 2026 : voir §5 et ADR-53 | — |
| ~~OP-N23~~ | B3 | Tranché le 1er octobre 2026 : voir §5 et ADR-54 | — |
| ~~OP-N24~~ | B4 | Tranché le 1er octobre 2026 : voir §5 et ADR-50 | — |
| ~~OP-N25~~ | B5 | Tranché le 1er octobre 2026 : voir §5 et ADR-55 | — |
| ~~OP-N26~~ | B6 | Tranché le 1er octobre 2026 : voir §5 et ADR-51 | — |
| ~~OP-N27~~ | B7 | Tranché le 1er octobre 2026 : voir §5 et ADR-52 | — |
| ~~OP-N28~~ | B8 | Tranché le 1er octobre 2026 : voir §5 et ADR-56 | — |
| ~~OP-N38~~ | — | Tranché le 1er octobre 2026 : voir §5 et ADR-57 | — |
| ~~OP-N29~~ | B9 | Tranché le 1er octobre 2026 : voir §5 et ADR-58 | — |
| ~~OP-N30~~ | B10 | Tranché le 1er octobre 2026 : voir §5 et ADR-59 | — |
| ~~OP-N31~~ | B11 | Tranché le 1er octobre 2026 : voir §5 et ADR-60 | — |
| ~~OP-N32~~ | B12 | Tranché le 1er octobre 2026 : voir §5 et ADR-61 | — |
| ~~OP-N33~~ | B13 | Tranché le 1er octobre 2026 : voir §5 et ADR-62 | — |
| ~~OP-N34~~ | B14 | Tranché le 1er octobre 2026 : voir §5 et ADR-63 | — |
| ~~OP-N35~~ | B15 | Tranché le 1er octobre 2026 : voir §5 et ADR-64 | — |
| ~~OP-N36~~ | B16 | Reporté le 1er octobre 2026 au cadrage V2 : voir §6 | — |
| OP-N37 | B17 | Outils de sécurité en CI : ADR-44 dit « reste à décider », sans point de suivi | Reporté (§6) |

## 9. Questions de la revue de cohérence n° 2 (2 octobre 2026)

Questions de la partie B de `REVUE_COHERENCE_2.md`. Statut : **à trancher**. Elles seront posées une par une. En attendant, l'agent ne choisit pas : il code ce qui n'en dépend pas et signale le reste. La SPEC écrit « en attente de Qx (revue 2) » aux endroits concernés.

| Point | Question | Recommandation de la revue | Statut | En attendant (texte actuel) |
|---|---|---|---|---|
| Q1 | La configuration PSP (S26) est rattachée à l'organisateur, alors que le détenteur des fonds est choisi par événement. Faut-il rattacher S26 à l'événement ? | Configuration par organisateur, avec choix par événement parmi ses configurations | **Tranché le 2 octobre 2026 : option C** (ADR-72) | S26 + S26b (SPEC §11.1, §14.2) |
| Q2 | Date limite de synchronisation : non définie, citée sur deux transitions (`CLOSING` → `RECONCILING` et `RECONCILING` → `SETTLING`) | `event.sync_deadline` = fin de l'événement + 72 h, contrôlée au passage à `SETTLING` | **Tranché le 2 octobre 2026 : option B, 72 h** (ADR-73) | `event.sync_deadline_hours`, contrôle dans `set_event_status` (SPEC §12.1) |
| Q3 | Comment fonctionne la double validation par l'API ? Aujourd'hui `approved_by` est envoyé dans le corps de la requête : une seule personne peut se valider elle-même (API-B1) | Demande, puis approbation par une seconde personne connectée, avec expiration après 24 h | **Tranché le 2 octobre 2026 : option C** (ADR-74) | Guichet : jeton d'approbation sur place (`X-Approval-Token`, 5 min) ; back-office : demande puis approbation (`approval_request`, `/approval-requests`, 24 h) ; `approved_by` du corps ignoré (SPEC §3.2) |
| Q4 | Faut-il une limite au montant et au périmètre des réclamations tardives (comptes, montant, `ADJUSTMENT` libre, `BREAKAGE_REVERSAL` accepté sur un grand livre `OPEN`) ? (DB-I6) | Limite = casse initiale du support ; double validation ; seulement par le back-office | **Tranché le 2 octobre 2026 : option A** (ADR-75) | `check_late_claim` dans `post_transaction`, `CL024` (SPEC §5.3, §12.1) |
| Q5 | Le numéro pour un remboursement mobile peut-il être différent du numéro vérifié ? | Oui, mais seulement après un code à usage unique envoyé au nouveau numéro | **Tranché le 2 octobre 2026 : option C, 50 000 et 48 h** (ADR-76) | SPEC §8.5 ; `event.refund_new_number_max`, `event.refund_new_number_hold_hours` |
| Q6 (= OP-N9) | Qui paie les contestations carte, et comment traiter une contestation reçue après `CLOSED` (flux `LATE_CHARGEBACK`) ? | Toujours ouvert ; à reposer avec le flux `LATE_CHARGEBACK` | **Tranché le 2 octobre 2026 : partie 1 option C, partie 2 option B** (ADR-77) | `contract.chargeback_bearer` ; contestation tardive par demande d'approbation (SPEC §5.3, §12.1) |

### OP-N124 — Remboursement : code du titulaire consommé avant l'écriture de sa décision (16 novembre 2026)

Mission 9a, relecture de WP03 ; décision du porteur n° 12a du 16/11/2026 ; ADR-192. **Bloque la production : non.**

- **Constat.** `decideRefundRequestAsHolder` vérifie et consomme le code dans une transaction propre (pour que les essais faux restent comptés), puis écrit la décision. Si l'écriture échoue (panne, `409` d'une demande échue), le code est perdu.
- **Risque.** Pas de nouvel essai avec ce code ; un `BLOCK` perdu laisse la demande passer `REQUESTED` à l'échéance (approuvable). Aucun paiement sans deux administrateurs.
- **Mission qui le lève.** Mission 9b (confirmé par le porteur le 16/11/2026). **Condition de levée.** Code consommé seulement si la décision est écrite, code faux toujours compté.
- **Test de borne.** `apps/api/test/integration/refunds/journey-limits.spec.ts` (OP-N124). Une levée le fait aussi échouer : à mettre à jour avec la consignation.
- **Report.** `PROMPTS-A-ENVOYER.md` (9a, 9b) et `PRD.md`.

### OP-N125 — Remboursement : quota de codes commun à tous les usages, alerte de `BLOCK` en ligne d'audit (16 novembre 2026)

**Sans objet (mission B, ADR-309) : domaine retiré.** Demande de remboursement et décision du titulaire supprimées ; le quota des codes de connexion `/customer-auth` est inchangé.

Mission 9a, relecture de WP03 ; décision du porteur n° 12b du 16/11/2026 ; ADR-193. **Bloque la production : non.**

- **Constat.** Le quota (3 envois par numéro sur 15 min) et le blocage de 30 min sont par numéro, tous usages confondus (R-05). L'alerte du `BLOCK` du titulaire est réduite à une ligne d'audit (`REFUND_HOLDER_DECIDED`, sans code ni numéro), sans envoi au partenaire.
- **Risque.** Un tiers qui connaît un numéro et un code public épuise le quota par des demandes de connexion : `429` à `createMyRefundRequest` (autre numéro) ou titulaire sans code pour `BLOCK`. Disponibilité et alerte, aucune perte de fonds.
- **Mission qui le lève.** Mission 12b (vrai envoi, quotas par usage), confirmé par le porteur le 16/11/2026. **Condition de levée.** Quotas séparés ; alerte de `BLOCK` livrée.
- **Test de borne.** `journey-limits.spec.ts` (OP-N125).
- **Report.** `PROMPTS-A-ENVOYER.md` (9a, 9b) et `PRD.md`.

### OP-N126 — Remboursement : une seule personne habilitée recrédite un `FAILED` (16 novembre 2026)

Mission 9a, relecture de WP05 ; décision du porteur n° 13 du 16/11/2026 ; ADR-191. **Bloque la production : non.**

- **Constat.** `FAILED` est refusé (`403`) au proposant et à l'exécutant (renforcement) ; une seule autre personne habilitée suffit à recréditer, le valideur du `REVERSAL` restant nominal. **Il faut un troisième administrateur sur l'événement** : avec deux, personne ne peut confirmer `FAILED`.
- **Risque.** Recrédit sans échec réel du paiement hors système, détectable au rapprochement seulement.
- **Mission qui le lève.** Mission 9b (rapprochements Wave/Orange Money), proposition à confirmer par le porteur. **Condition de levée.** `FAILED` sans paiement correspondant signalé au rapprochement, ou second valideur au contrat.
- **Test de borne.** `journey-limits.spec.ts` (OP-N126), `confirm-refund.spec.ts` (décision 13).
- **Report.** `PROMPTS-A-ENVOYER.md` (9b) et `PRD.md`.

### OP-N127 — Contradiction C-001 : FR-012 « sans titulaire vérifié → REQUESTED » (16 novembre 2026) — CLOS

Mission 9a, relecture de WP04 ; **décision du porteur n° 15 du 16/11/2026, ADR-194 (acceptée).**

- **Constat.** Par `/me`, toute identité est créée avec le numéro : la branche « sans titulaire vérifié → `REQUESTED` » de FR-012 et du scénario 5 était inatteignable.
- **Décision.** `spec.md` amendée (branche retirée), comportement strict gardé : un compte sans identité vérifiée reçoit `422 REFUND_NOT_ALLOWED`. Plus aucune limite à borner.
- **Test.** `journey-limits.spec.ts` (comportement strict).

### OP-N128 — Guichet enchaîné : limites relevées en relecture de WP06 (16 novembre 2026)

Mission 9a ; ADR-195 (acceptée, confirmé par le porteur le 16/11/2026) ; ADR-190 pour le seuil sur le cumul. **Bloque la production : non.**

- **(a)** Caution seule au-dessus du seuil avec jeton : `DEPOSIT_REFUNDED` sans `approved_by` ; approbateur dans l'audit du jeton seulement. Test : `journey.spec.ts` (OP-N128 (a)).
- **(b)** Cumul lu sous le verrou du bracelet, non du portefeuille : des espèces dues apparues avant l'étape 5 ne sont contrôlées que par le seuil propre de `refund_cash_due`. Non testé (fenêtre de course).
- **Mission qui le lève.** Mission 9b (confirmé par le porteur le 16/11/2026).

### OP-N129 — Décision du titulaire : lien du contrat (16 novembre 2026) — LEVÉ

Constat de WP07 ; **décision du porteur n° 14 du 16/11/2026 : corrigé en 9a** (WP03 rouvert).

- **Constat initial.** `holder-decision` exige `otp_request_id` et `code`, mais l'identifiant n'était rendu par aucune route.
- **Levée.** Pour l'usage « titulaire », l'envoyeur de codes (`OtpSender.send(phone, code, channel, link?)`) reçoit aussi `refund_request_id` et `otp_request_id` pour construire le lien. Aucune route ni champ ajouté à `openapi.yaml` ; faux envoyeur interdit en production.
- **Preuves.** `apps/api/test/integration/refunds/holder-link.spec.ts` (envoyeur reçoit les deux identifiants, décision par le lien) ; `journey.spec.ts` (décision par le lien reçu, sans lecture en base ; la réponse de création ne contient pas le code du titulaire).

### OP-N130 — Ordre des états d'une demande de remboursement gardé par l'API seule (16 novembre 2026)

Revue post-fusion de la mission 9a ; ADR-196 ; **décision du porteur du 16/11/2026 : consigner, lever en 9b.** **Bloque la production : non.**

- **Constat.** `0081_refund_requests.sql` garde la cohérence de chaque ligne (CHECK jumelés) mais pas le passage d'un état à l'autre ; `post-roles.sql` § 11 accorde à `cashless_app` l'`UPDATE` des colonnes de transition (`status`, `approved_by`, `transaction_id`, `estimated_amount`, `fee`…). Limite prévue au prompt de WP01 (« à signaler, pas à corriger ici »), restée sans entrée jusqu'à la revue.
- **Risque.** Un défaut de l'API ou un accès au rôle ramène une demande `PAID` ou `FAILED` à `REQUESTED` : elle peut être approuvée une seconde fois. Le grand livre borne le débit au solde payé restant (pas de création de monnaie).
- **Garde en place.** Identité de la demande non modifiable (droits par colonne), aucun `DELETE`, une demande ouverte par portefeuille, contrôle à deux de chaque `WALLET_REFUND`, parcours et concurrence testés (`journey.spec.ts`, `concurrency.spec.ts`).
- **Test de la limite.** `packages/ledger-sql/tests/tests_refund_requests.sql` : liste exacte des colonnes modifiables par `cashless_app` (échoue si elle s'élargit) et refus de l'`UPDATE` des colonnes d'identité.
- **Mission qui le lève.** Mission 9b. **Condition de levée.** Déclencheur qui refuse toute transition hors du graphe de `data-model.md`, et `estimated_amount`/`fee` figés après `REQUESTED` ; test pgTAP de chaque transition interdite.


## 10. Mission 9b (versements, rapprochements, clôture) : consignation du 17 novembre 2026

Écrit par WP14 à partir des notes de lane de WP01 à WP13 et des décisions 1 à 17 du porteur
(`docs/passation-9b/contexte-9b.md`). Chaque entrée cite sa source et son test. « Bloque la production » : voir la ligne du
tableau de la section 2.

### OP-N131 — Copie externe des scellements simulée jusqu'à la 12b (17 novembre 2026)

Source : note de lane de WP12 ; décision du porteur n° 3 du 17/11/2026 ; ADR-197. **Bloque le code : non. Bloque la production : oui, mais le faux refuse déjà le démarrage.**

- **Constat.** `createSealCopy` rend un `FakeSealCopy` hors production ; en production, la construction et le démarrage du processus `maintenance` sont refusés (« la copie externe des scellements est un faux »).
- **Risque.** Tant que la copie réelle manque, un scellement et sa copie vivent dans la même base : un administrateur de la base peut réécrire les deux. La vérification quotidienne (`ops_verify_audit_chain`) ne protège que contre une erreur, pas contre ce cas.
- **Test de la limite.** `apps/api/test/unit/production-guard.spec.ts` (« faux de la copie externe des scellements : construction refusée en production » ; « la garde de démarrage nomme le faux ») et `integration/maintenance/process-guard.spec.ts` (« refuse de démarrer en production : la copie externe des scellements est un faux »). Ces tests échouent si le faux est admis en production.
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Adaptateur de copie réel (stockage à verrou d'objet, compte distinct) essayé contre le service ; le faux reste refusé en production.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

### OP-N132 — Alertes d'exploitation sans envoi à une personne (17 novembre 2026)

Source : note de lane de WP12 ; C-010 ; décision du porteur n° 3 ; ADR-198. **Bloque la production : oui (à lever avant l'exploitation réelle).**

- **Constat.** Une alerte (codes 7 à 11 : scellement, intégrité, contrôles du grand livre, contrôles d'exploitation, transaction longue) est une ligne d'audit `OPS_ALERT`, un `pg_notify('ops_alert', …)` et un journal `ALERT`, dédoublonnés à 1 h. Rien n'est envoyé à une personne. Choix d'exploitation de WP12 : seuil `statement-unmatched` à 24 h (non spécifié), `open-anomalies` re-signale après redémarrage (mémoire du processus), l'ordre d'enregistrement des travailleurs n'est pas garanti par Nest.
- **Risque.** Une alerte n'est vue que si quelqu'un lit le journal ou écoute `ops_alert` : un écart (somme non nulle, versement vieilli de 48 h) peut rester sans réponse.
- **Test de la limite.** `integration/controls/controls-alerts.spec.ts` (une alerte par contrôle, jamais le silence) et `invariants-cloture/consignation.spec.ts` (le code des alertes n'importe aucun envoyeur ; il échoue aussi quand la 12b ajoute l'envoi : à mettre à jour avec la levée).
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Notificateur réel branché sur `ops_alert`, essayé, avec accusé de réception.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

### OP-N133 — Propriétaire des `ops_*` et `pg_read_all_stats` (17 novembre 2026)

Source : notes de lane de WP05 (hypothèse de 0022) et WP06 (réglage de déploiement) ; R-13 ; ADR-199. **Bloque la production : oui (réglage de déploiement à faire).**

- **Constat.** Les 14 fonctions `ops_*` (0087) lisent des tables à sécurité par ligne forcée : elles ne voient la chaîne d'audit de la plateforme que si leur propriétaire est superutilisateur ou `BYPASSRLS` (hypothèse héritée de 0022, `audit_log_chain`). `ops_long_transactions` rend la ligne `?config` (pid nul) si le propriétaire n'est pas membre de `pg_read_all_stats` ; ce `GRANT` n'est pas dans `post-roles.sql`.
- **Risque.** Un propriétaire ordinaire rend la chaîne d'audit de la plateforme invisible et fait échouer `ops_ledgers_to_seal` ; sans `pg_read_all_stats`, la surveillance des transactions longues est aveugle (alerte de configuration 11).
- **Test de la limite.** `packages/ledger-sql/tests/tests_9b_rights.sql` (droits exacts de `cashless_maint`, ligne `?config`, appels réels) et `tests_ops_functions.sql` (63 tests, propriétaire non superutilisateur).
- **Mission qui le lève.** Mission 12b (lecture partenaire par partenaire, sans propriétaire privilégié). **Condition de levée.** Fonctions qui lisent par partenaire ; `pg_read_all_stats` inscrit à la procédure de déploiement et vérifié au démarrage.
- **Fichier à faire relire par une personne.** `post-roles.sql` section 12.

### OP-N134 — `closing_balance` déclaré jamais recoupé avec la somme des lignes (17 novembre 2026)

Source : relecture de WP02 (cycle 3) ; ADR-200. **Bloque la production : non.**

- **Constat.** Le solde de clôture est déclaré par l'importeur. « Rapproché » vaut : toutes les lignes rapprochées ET solde du relevé = solde du grand livre à la date (+ anomalies).
- **Risque.** Un solde déclaré faux avec des lignes justes passe si le solde du grand livre concorde.
- **Test de la limite.** `tests_statements.sql` (famille « rapproché »).
- **Mission qui le lève.** À proposer au porteur. **Condition de levée.** Contrôle : somme des lignes = variation du solde entre deux relevés du compte.

### OP-N135 — Une transaction rapprochée par plusieurs lignes (17 novembre 2026)

Source : relecture de WP02 (cycles 3 et 5) ; décision du porteur n° 7 (rapprochement automatique par signe et montant). **Bloque la production : non.**

- **Constat.** Un règlement PSP unique (`PSP_SETTLEMENT`) versé en deux virements ou plus donne deux lignes pour une écriture ; le modèle ne les représente pas. Le rapprochement manuel d'une seconde ligne à la même transaction est permis ; l'automatique exige que le montant égale le net ou le brut de la transaction sur le compte.
- **Risque.** La somme des lignes rapprochées à une transaction peut dépasser son montant sans refus.
- **Règle proposée.** « Somme des lignes rapprochées <= montant de la transaction sur ce compte ». **Mission qui le lève.** À proposer au porteur.
- **Test de la limite.** `tests_statements.sql` §3b et §3c, `reconciliation/match-statement-line.spec.ts`.

### OP-N136 — `explained_by_anomalies` non exposé ; deux lignes pour une anomalie (17 novembre 2026)

Source : notes de lane de WP09 et relecture. **Bloque la production : non.**

- **Constat.** La base calcule `explained_by_anomalies` (utilisé dans « rapproché ») mais `AccountReconciliation` du contrat figé ne le porte pas. Deux lignes de relevé peuvent être rapprochées à la même anomalie : l'écart expliqué additionne les deux.
- **Risque.** L'écran du back-office ne montre pas pourquoi un compte est rapproché ; un écart peut être « expliqué » deux fois.
- **Mission qui le lève.** À proposer au porteur (exposer le champ par ajout rétrocompatible, ou une ligne par anomalie).
- **Test.** `reconciliation/reconciliation-state.spec.ts` (« FR-015, OP-N82 : un paiement non crédité rapproché à son anomalie explique l'écart »).

### OP-N137 — Mineurs de la relecture de WP08 (17 novembre 2026)

- **LEVÉ le 19/11/2026 (mission 11a)**, ADR-220. **Mécanisme.** `payouts/payout-action.ts` : crochet
  `guardDecision(ctx, decision)` appelé avant `decide` pour `APPROVE` et `REJECT` (a : approbateur
  du mauvais rôle, `403`, demande `PENDING`, rien d'écrit ; b : le refus exige aussi la classe de
  bénéficiaire, renforcement de FR-014) ; c : un `confirm` rejoué laisse une ligne d'audit
  `PAYOUT_CONFIRM_REPLAYED` sans destination, sans écriture comptable ; d : l'auto-approbation rend
  exactement `409 APPROVAL_INVALID` (amendement de FR-016 : la spec disait `403`, la réponse réelle
  est `409`).
- **Test de levée.** `payouts/payout-guard-decision.spec.ts` (FR-013, FR-014, attribution révoquée)
  ; `payout-confirm.spec.ts` (« OP-N137 (c) ») ; `payout-batch.spec.ts` (auto-approbation,
  `APPROVAL_INVALID`).
- **Test de borne inversé.** L'ancien test d'auto-approbation qui acceptait `[403, 409]` n'accepte
  plus que `409 APPROVAL_INVALID` ; le test qui laissait passer le mauvais rôle en `FAILED` attend
  `403` et `PENDING`.
- **Mutations vérifiées.** Crochet `guardDecision` retiré : 4 échecs ; audit du rejeu retiré : 1
  échec ; repli sur l'IBAN brut à l'export : 1 échec ; `checkSealed` retiré de `execute` : 1 échec
  (commit `414e35f2`).
- **Limites restantes.** OP-N160.

Source : relecture de WP08 (cycle 1). **Bloque la production : non.**

- **(a)** Un approbateur du mauvais rôle fait passer la demande en `FAILED` (aucune écriture) : nuisance possible.
- **(b)** Refus sans rôle par classe de bénéficiaire (même `403` pour tous).
- **(c)** `confirm` rejoué avec le même résultat : `200` sans écriture ni audit (`settle_payout` idempotent).
- **(d)** Le test d'auto-approbation accepte `403` ou `409`.
- **Tests.** `payouts/payout-batch.spec.ts`, `payout-confirm.spec.ts`. **Mission qui le lève.** 11a.

### OP-N138 — Réclamation tardive en `CASH` inatteignable sur un grand livre `LOCKED` (17 novembre 2026)

**Sans objet (mission B, ADR-309) : domaine retiré.** Réclamation tardive supprimée, un grand livre `LOCKED` refuse toute écriture.

Source : note de lane de WP10 ; ADR-206. **Bloque la production : non.**

- **Constat.** Un remboursement tardif en espèces exige une session de caisse ouverte par l'auteur ; sur un grand livre `LOCKED`, aucune session n'est ouverte : `422 REFUND_NOT_ALLOWED`. Règle voulue, consignée. `LEGAL` est refusé (non exprimable).
- **Test.** late-claims/money-account.spec.ts (« CASH sans session de caisse ouverte par l'auteur »).

### OP-N139 — Remboursement tardif en mobile money vers un autre numéro (17 novembre 2026)

**Sans objet (mission B, ADR-309) : domaine retiré.** Remboursement tardif supprimé, plus aucun paiement vers un numéro de festivalier.

Source : décision du porteur n° 13 du 17/11/2026 ; note de lane de WP10 ; ADR-207. **Bloque la production : non.**

- **Constat.** Une réclamation tardive de `WALLET_REFUND` peut payer en Wave ou Orange Money vers un numéro autre que celui du festivalier, sans code envoyé à ce numéro (contrairement à l'ADR-76 en ligne). Accepté par le porteur : contrôle par une seconde personne, preuve (`proof`) et bornes de `check_late_claim`.
- **Risque.** Un administrateur et son valideur complices peuvent faire partir un remboursement tardif vers un numéro qui n'est pas celui du titulaire ; la destination n'est pas dans l'audit (masquée).
- **Test de la limite.** late-claims/late-claim.spec.ts (« deux personnes : l'auteur ne valide pas sa demande », destination Wave autre numéro) : il échoue si une seule personne suffit ; la base refuse aussi `created_by = approved_by`.
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Code à usage unique envoyé au numéro de destination avant paiement.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

### OP-N140 — IBAN non masqué par `redact.ts`, IBAN en clair au repos (17 novembre 2026)

**Mission B (ADR-309).** Volet `refund_request.iban` sans objet (table supprimée) ; volet `payout` : voir OP-N155.

- **LEVÉ le 19/11/2026 (mission 11a)**, ADR-218 (masque et chiffrement au repos). **Mécanisme.**
  `errors/redact.ts` masque l'IBAN par champ (`iban`, `iban=`) et par forme (texte libre) ;
  `common/iban-vault.ts` (`IbanVault`, AES-256-GCM, IV aléatoire, AAD liée au partenaire, enveloppe
  `enc:v1:<kid>:…`) ; anneau `IBAN_KEYRING` et `IBAN_ACTIVE_KID` lus en configuration de l'API,
  démarrage refusé en production sans eux ou avec une clé de test ; migration `0093_iban_sealed.sql`
  (`CHECK … NOT VALID` sur `refund_request.iban` et `payout.iban`) ; champ `iban_mask` (`maskIban`,
  `common/iban.ts`) à côté de l'enveloppe ; l'enveloppe est écrite aux trois emplacements
  (`refund_request.iban`, `payout.iban`, `approval_request.payload`) ; l'IBAN n'est ouvert que dans
  `exportBatch` (et vérifié par `checkSealed` à l'exécution) ; `maskPaymentData` rend `iban_mask`,
  jamais l'enveloppe.
- **Test de levée.** `unit/errors/redact.spec.ts` ; `unit/common/iban-vault.spec.ts` ;
  `tests_iban_sealed.sql` (clair refusé en `23514` sur les deux tables) ;
  refunds/create-backoffice.spec.ts (NFR-005, 7 cas) ; late-claims/late-claim.spec.ts ;
  `payouts/payout-export.spec.ts` (500 lignes en 90 ms, NFR-002) ; `payout-batch.spec.ts` (enveloppe
  altérée ou d'un autre partenaire forgée en base : `FAILED`, rien au grand livre, commit
  `414e35f2`) ; `unit/config.spec.ts` (production sans anneau ou avec clé de test refusée).
- **Test de borne inversé.** `invariants-cloture/limits-9b.spec.ts` figeait le comportement de
  `redact.ts` (IBAN non masqué) : il exige maintenant le masque (« OP-N140 levé »), et l'IBAN en
  clair sous `cashless_app` est refusé (23514).
- **Mutations vérifiées.** Sans `setAAD` : 2 échecs ; sans `setAuthTag` : 2 ; sans passe par valeur
  : 6 ; sans garde de production de l'anneau : 2 ; clé de test, `https`, 32 octets exacts, `kid`
  actif : 5 mutations tuées (WP04) ; sans `seal` : 7 cas échouent ; mapper qui rend l'enveloppe :
  échecs de `payout-roles` et `late-claim` ; `checkSealed` retiré : échec.
- **Écart accepté par le porteur (18/11/2026) : la clé de l'anneau est dans le processus public**
  (OP-N150, ADR-218). Texte libre et `msisdn` : OP-N156.
- **Fichiers à faire relire par une personne.** `errors/redact.ts`, `common/iban-vault.ts`,
  `config/config.ts` (anneau), `0093_iban_sealed.sql`.

Source : note de lane de WP11 ; ADR-203. **Bloque la production : oui si un journal de corps de requête est ajouté.**

- **Constat.** `errors/redact.ts` ne masque pas l'IBAN (aucun journal de corps aujourd'hui). `refund_request.iban` est stocké en clair (nécessaire au paiement manuel). L'audit et `GET /approval-requests` masquent l'IBAN et le numéro (`maskPaymentData`, WP08) ; la ligne de la base garde la valeur complète pour l'export.
- **Test.** late-claims/late-claim.spec.ts (« FR-024 : ni IBAN ni numéro dans l'audit ni dans GET /approval-requests », réactivé par la consolidation) et `payouts/payout-export.spec.ts`.
- **Mission qui le lève.** 11a. **Condition de levée.** Masque d'IBAN dans `redact.ts`, couvert avant tout journal de corps ; chiffrement au repos à décider.
- **Fichier à faire relire par une personne.** `errors/redact.ts`.

### OP-N141 — Écart explicite de la régularisation `OPERATOR_FEE` (17 novembre 2026)

- **LEVÉ le 18/11/2026 (mission 11a)**, ADR-220. **Mécanisme.** `ledger/builders/closing/fees.ts`
  exporte `operatorFeeTotal(config, bases)` ; `closing/calculators/operator-fee.ts` y délègue
  (`feeTotal`) ; l'écart `amount` de la régularisation `OPERATOR_FEE` ne peut dépasser les frais
  bruts (`VALIDATION_FAILED`). Retouche hors carte de WP11.
- **Test de levée.** `integration/closing/closing-variants.spec.ts` (5 tests) ;
  `unit/builders/closing/closing-builders.spec.ts` et les tests unitaires de clôture (70 verts :
  brut +1 sur trois assiettes, énorme, bases vides). **Test de borne inversé.** L'ancien test qui
  acceptait tout écart positif exige maintenant le refus de tout écart au-dessus des frais bruts.
- **Mutations vérifiées.** Contrôle retiré : 8 échecs ; `>` remplacé par `>=` : 3 échecs ; plafond
  +1 : 7 échecs (relecture).

Source : relecture de WP07 (cycle 2) ; décision n° 10 ; ADR-205. **Bloque la production : non.**

- **Constat.** Pour `NET_OF_REFUNDS`, `OperatorFeePayload.amount` (frais bruts − frais nets) n'est borné que par `requirePositive`, sans plafond aux frais bruts ; la valeur est fixée par le seul calculateur interne.
- **Mission qui le lève.** 11a. **Condition de levée.** Plafond = frais bruts, avec test.
- **Test.** `closing/closing-variants.spec.ts`.

### OP-N142 — Relevés et export comptable : limites relevées en relecture de WP13 (17 novembre 2026)

Source : relecture de WP13 (cycle 1) ; ADR-209. **Bloque la production : non.**

- **(a)** Pagination par numéro d'écriture sur plusieurs grands livres : une écriture validée plus tard peut être manquée entre deux pages (théorique).
- **(b)** Le relevé et le CSV du festivalier ne sont pas tracés dans l'audit (hors FR-024).
- **(c)** Export comptable : chaque écriture porte ses deux comptes légaux (`sens`) ; si les deux côtés d'une transaction sont mappés, un consommateur qui additionne tout compte deux fois. À documenter (note aux équipes clientes).
- **Mission qui les lève.** À proposer au porteur. **Tests.** `statements/accounting-export.spec.ts`, `party-statement.spec.ts`.

### OP-N143 — `closing_balance` non servi dans le relevé JSON (17 novembre 2026)

Source : décision du porteur n° 16 du 17/11/2026 ; note de lane de WP13 ; ADR-209. **Bloque la production : non.**

- **Constat.** Le champ facultatif `closing_balance` du `PartyStatement` n'est pas servi (somme O(n) sur comptes chauds : p95 de 2,2 s sans index couvrant). Le CSV porte le solde courant. NFR-004 : p95 270 ms organisateur, 148 ms partenaire, 94 ms plateforme, 104 ms commerçant (100 000 transactions, 20 simultanés).
- **Mission qui le lève.** Mission ultérieure, à proposer au porteur : index `posting(account_id) INCLUDE (amount)`.
- **Test.** `statements/party-statement.spec.ts`, `statement-latency.spec.ts`.

### OP-N144 — Recrédit d'un `FAILED` sans voie de contournement (17 novembre 2026)

**Sans objet (mission B, ADR-309) : domaine retiré.** Demande de remboursement et recrédit d'un `FAILED` supprimés avec la table `refund_request`.

Source : note de lane de WP11 (question au porteur) ; décisions n° 13 (16/11) et n° 14 (17/11) ; ADR-203. **Bloque la production : non.**

- **Constat.** Si une ligne de relevé est rapprochée à la sortie d'argent d'une demande `PROCESSING`, `confirm FAILED` répond `409` : le paiement est visible à la banque. Aucun second valideur ne peut passer outre (défaut sûr). La demande reste confirmable `PAID`.
- **Risque.** Un rapprochement posé à tort bloque le recrédit ; un rapprochement ne se défait pas en 9b (data-model, invariant 4).
- **Mission qui le lève.** À proposer au porteur. **Condition de levée.** Défaire un rapprochement à deux personnes, ou second valideur au contrat.
- **Test.** refunds/failed-recredit-bound.spec.ts.

### OP-N145 — `refund_request` : `INSERT` direct et anciennes signatures (17 novembre 2026)

- **LEVÉ le 19/11/2026 (mission 11a)**, ADR-219. **Mécanisme.** Migration
  `0092_refund_request_insert_guard.sql` : déclencheur `refund_request_insert_guard` (`CL057`, `409
  CONFLICT_STATE`, `sqlstate-map.ts`) qui refuse tout `INSERT` hors état initial (`AWAITING_HOLDER`,
  `REQUESTED`) ; `INSERT` de `cashless_app` limité par colonne (`post-roles.sql` §13) ;
  `refund_deposit_for_session(uuid, uuid)` retirée (`DROP FUNCTION`, migration `0092`) ;
  `refund_deposit(uuid, uuid)` **gardée** interne, exécutable par aucun rôle (écart à FR-012,
  OP-N153).
- **Test de levée.** tests_refund_insert_guard.sql ; `tests_11a_rights.sql`
  (`refund_deposit(uuid,uuid)` et `refund_request_insert_guard()` sans `EXECUTE`, appel refusé en
  `42501`) ; tests_refund_transitions.sql.
- **Test de borne inversé.** `invariants-cloture/limits-9b.spec.ts`, bloc « OP-N145 : insertion sous
  cashless_app » : `PAID`, `CANCELLED`, `PROCESSING`, `REJECTED` insérés directement sont refusés
  (avant : « seul `cashless_app` a `INSERT` » comme limite acceptée) ; `PAID` avec une colonne non
  accordée : 42501.
- **Mutations vérifiées.** Déclencheur désactivé : `CANCELLED` passe (WP02) ; `DISABLE TRIGGER` : 4
  cas échouent (WP09) ; `GRANT INSERT (status, external_reference)` : 3 échecs de `limits-9b`
  (WP09).
- **Limites restantes.** Superutilisateurs exclus de la garde, `CHECK` `NOT VALID` : OP-N155.
- **Fichiers à faire relire par une personne.** `refund_request_insert_guard()` (`0092`).

Source : en-tête de `0086_refund_debts.sql` (WP04). **Bloque la production : non.**

- **Constat.** `refund_request_transition_guard` est `BEFORE UPDATE` : un `INSERT` direct en `PAID` reste possible sous les CHECK (aucune garde d'insertion ajoutée ; `cashless_app` n'a pas `INSERT` direct sur les colonnes de transition au-delà des droits de `post-roles.sql`). Les signatures `refund_deposit(uuid, uuid)` et `refund_deposit_for_session(uuid, uuid)` sont conservées et délèguent avec `NULL, NULL` ; l'appel TypeScript passe aux signatures à quatre arguments (WP11).
- **Mission qui le lève.** 11a (proposition, à confirmer par le porteur) : garde d'insertion et retrait des anciennes signatures.
- **Test.** `invariants-cloture/limits-9b.spec.ts` : seul `cashless_app` a `INSERT` sur `refund_request` (droits de table et de colonne, `has_column_privilege` pour chaque rôle `cashless_*` et chaque colonne), aucun `DELETE`, colonnes d'`UPDATE` bornées ; mutation `GRANT INSERT (status) ... TO cashless_platform` : le test échoue.
- **Fichiers à faire relire par une personne.** `0086_refund_debts.sql` (`refund_request_transition_guard`, `refund_deposit` à quatre arguments).

### OP-N147 — Numéro de paiement en clair dans le résultat d'une approbation `WALLET_REFUND` (17 novembre 2026) — LEVÉ

Relevé par WP14 en rejouant la preuve FR-024 de WP10 après consolidation ; ADR-204. **Levé le 17/11/2026 par la mission 9b (WP14), sur décision de l'orchestrateur (renforcement, règle 1) : `approvalRequestDto` applique `maskPaymentData` à `result` comme à `payload` ; test `invariants-cloture/payment-data-exposure.spec.ts` (mutation : sans le masque, il échoue), ADR-211.** Constat d'origine ci-dessous.

- **Constat.** `approvalRequestDto` (`approval/approval.mapper.ts`, WP08) masque `payload` par `maskPaymentData` mais recopie `result` tel quel. Le `result` d'une demande `WALLET_REFUND` exécutée est la demande de remboursement : `destination: { method, msisdn }`. Le numéro est donc en clair dans `GET /approval-requests` et dans les lignes d'audit `APPROVAL_EXECUTED` (9a, `wallet-refund-action.ts`). Aucun IBAN n'y figure (le DTO ne porte pas `iban`). Conséquence de test : late-claims/late-claim.spec.ts (« FR-024 », balayage de tout `audit_log`) échoue sur une base où la suite des remboursements a tourné avant, avec le numéro `+221770000099` ; il passe sur une base neuve.
- **Risque.** Donnée personnelle (numéro de mobile money) lisible par les rôles qui lisent les demandes et par quiconque lit l'audit ; contraire à FR-024.
- **Options pour le porteur.** (1) Appliquer `maskPaymentData` à `result` dans `approvalRequestDto` (correction d'une ligne, lot WP08, renforcement) ; (2) ne pas inclure la destination dans le `result` d'une approbation.
- **Test.** `invariants-cloture/payment-data-exposure.spec.ts` ; le balayage de late-claim.spec.ts est filtré sur ses propres objets.
- **Fichier à faire relire par une personne.** `approval/approval.mapper.ts`.

### OP-N146 — Renforcements de la mission 9b (17 novembre 2026) — CLOS

Faits puis consignés (règle 1 de `CLAUDE.md`) ; aucun n'affaiblit la sécurité.

- Garde de `closing_step` limitée au grand livre de l'événement (WP02, ADR-201) ; conditions de passage ajoutées (`NO_OPEN_CASH_SESSION`, `PSP_RECONCILED` calculée, `CLOSING_STEPS_DONE`, `REFUND_DEADLINE_REACHED`, R-05, ADR-201).
- `create_payout_batch` limité à une demande `APPROVED` d'action `PAYOUT`, auteur ≠ demandeur, valideur ≠ décideur ; `payout` exige `initiated_tx_id` (et `settled_tx_id` au règlement) ; borne du droit net en base `CL055` (WP03, décision 6, R-07, ADR-201).
- Unicité globale `(source, external_ref)` retirée au profit de l'unicité par compte (WP02, ADR-200).
- Rapprochement automatique par signe et montant (net ou brut) (WP02, décision 7, ADR-202).
- Verrou de `refund_request` au rapprochement (décision 14, ADR-203) ; arbitrages de la route 15 (virement `REQUESTED`, numéro étranger en `AWAITING_HOLDER`, `extra_check`).
- `ops_verify_audit_chain` ajoutée pour la chaîne d'audit (WP05, FR-020, ADR-201).
- Charge du versement et de la réclamation tardive revalidées à l'exécution ; grand livre à portée organisateur refusé sur les sept étapes (WP10, WP07, ADR-205, ADR-206).
- Bornes de période de l'export comptable en UTC (décision 17, ADR-209, `invariants-cloture/utc-bounds.spec.ts`).
- Enums Dart générés renommés par l'ajout de valeurs au contrat (décision 6) : `Event.status` passe de `Status4` à `Status5`, `TokenFamily.status` de `Status5` à `Status6` ; casse la compilation des clients qui nomment ces enums, signalé dans `docs/REPONSE-ENDPOINTS-BACKOFFICE-9B.md` (ADR-213).
- `apps/api/test/fixtures/edge-vectors/vectors.json` reformaté par Prettier par WP07, hors carte (aucune valeur changée).
- Tests de borne ajoutés après la mission : `invariants-cloture/limits-9b.spec.ts` (OP-N140 : comportement actuel de `redact.ts` figé ; OP-N145 : seul `cashless_app` a `INSERT` sur `refund_request`, aucun `DELETE`, colonnes d'`UPDATE` bornées).

### OP-N148 — Reste d'OP-N126 : ligne de relevé importée après le recrédit d'un `FAILED` (17 novembre 2026)

**Sans objet (mission B, ADR-309) : domaine retiré.** Reste d'OP-N126, la demande de remboursement et son recrédit n'existent plus.

Source : relectures de WP11 et de la mission ; décision n° 14 ; ADR-212. **Bloque la production : non.**

- **Constat.** La base ferme la fenêtre de course entre un rapprochement validé et le `REVERSAL` (ADR-203, verrou de `refund_request`). Reste le cas inverse : une ligne de relevé importée **après** le recrédit d'une demande `FAILED` n'est pas rapprochée (le rapprochement automatique la laisse « non rapprochée », le manuel est refusé). Elle ne lève que l'alerte générique `statement-unmatched` ; aucune alerte dédiée « paiement vu à la banque après recrédit ». Le recrédit reste possible tant que la ligne n'est pas importée : structurel, la banque n'est pas encore connue.
- **Risque.** Un paiement réellement parti puis recrédité (double versement possible) n'est signalé que par une alerte générique, sans lien avec la demande.
- **Test de la limite.** `tests_statements.sql` (section 4b : demande `FAILED`, ligne laissée non rapprochée) ; `invariants-cloture/consignation.spec.ts` (fiche, ADR, reports).
- **Mission qui le lève.** Mission 12b (alertes). **Condition de levée.** Alerte dédiée, avec envoi à une personne (OP-N132), à l'import d'une ligne dont la référence est celle d'une demande recréditée.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

### OP-N149 — Pas de balayage d'isolation entre organisateurs d'un même partenaire (17 novembre 2026)

Source : relecture de WP14 ; **pas un écart accepté** (aucun ADR) : un trou dans la preuve, aucun défaut constaté. **Bloque la production : non.**

- **Constat.** `invariants-cloture/isolation-9b.spec.ts` ne prouve que l'isolation entre partenaires, qui repose aussi sur la RLS : une mutation qui retire un contrôle applicatif reste verte. Aucun balayage entre organisateurs d'un même partenaire n'existe pour les 20 opérations ajoutées au contrat.
- **Mission qui le lève.** Mission 13 (recette V1). **Condition de levée.** Balayage des 20 opérations avec deux organisateurs du même partenaire, et mutation d'un contrôle applicatif qui le fait échouer.
- **Report.** `PROMPTS-A-ENVOYER.md` (13) et `PRD.md`.

### Levées de la mission 9b (17 novembre 2026)

OP-N123, OP-N124, OP-N126, OP-N128, OP-N130 et la partie « rapprochement » d'OP-N82 passent à « levé le 17/11/2026 par la mission 9b » (ADR-210). Pour chacun : test de levée dans la ligne du tableau de la section 1. OP-N3 reste ouvert (aucun jeu de correspondance SYSCOHADA livré, `account_mapping` vide).

## 11. Mission 11a (durcissements serveur hérités) : consignation du 19/11/2026

Écrit par WP14 le 19/11/2026 à partir des notes de lane de WP01 à WP13 (journal d'états de la
mission), des relectures et des décisions du porteur du 18/11/2026 et du 19/11/2026. Mission Spec
Kitty `durcissements-serveur-01M7QAJD`. Chaque entrée cite sa source, son test et l'ADR qui la porte
(ADR-216 à ADR-224). « Bloque la production » : voir la ligne du tableau de la section 2. **Preuves
par FR, NFR et SC** : `acceptance-matrix.json` de la mission (tenue par l'orchestrateur, source des
commandes et résultats) ; chaque FR de `spec.md` apparaît ci-dessous (FR-001 à FR-004 : OP-N60 ;
FR-005 à FR-007 : OP-N76 ; FR-008 : OP-N79 ; FR-009 et FR-010 : OP-N140 ; FR-011 et FR-012 : OP-N145
; FR-013 à FR-016 : OP-N137 ; FR-017 : OP-N141 ; FR-018 et FR-019 : OP-N64 ; FR-020 : OP-N116 ;
FR-021 : cette section).

### Lots de la mission

| Lot | Contenu | Migrations et tests principaux |
|---|---|---|
| WP01 | Lots de bracelets et clé vendeur-session | `0090`, `0091` ; `tests_vendor_session_key.sql` (11), `tests_media_batch_functions.sql` (79) |
| WP02 | Garde d'insertion, IBAN scellé, inscription, App Attest | `0092` à `0095` ; tests_refund_insert_guard.sql, `tests_iban_sealed.sql`, `tests_edge_gateway.sql`, `tests_device_app_attest.sql` |
| WP03 | Droits de la base (`post-roles.sql` §13, `cashless_pin`) | `tests_11a_rights.sql` (69) ; 83 suites pgTAP vertes sur la base du lot |
| WP04 | Configuration (anneau d'IBAN, clé d'appel de `vendor-pin`) | `unit/config.spec.ts` |
| WP05 | Lots de bracelets, côté API | `integration/media/batches.spec.ts`, `blacklist.spec.ts` |
| WP06 | Processus `vendor-pin` | `integration/vendor-pin/vendor-pin-process.spec.ts` (13) |
| WP07 | Session de vendeur par le processus (client, anti-rejeu) | `integration/vendors/*`, `vendor-pin-call-replay.spec.ts` |
| WP08 | Coffre d'IBAN et masque | `unit/common/iban-vault.spec.ts`, `unit/errors/redact.spec.ts` |
| WP09 | Remboursements et IBAN scellé | refunds/create-backoffice.spec.ts, `invariants-cloture/limits-9b.spec.ts` |
| WP10 | Versements, décisions, export | `payouts/payout-guard-decision.spec.ts`, `payout-batch.spec.ts`, `payout-confirm.spec.ts` |
| WP11 | Plafond de la régularisation | `closing/closing-variants.spec.ts` |
| WP12 | Inscription des passerelles | `tools/edge-admin/test/register.spec.ts`, `commands-other.spec.ts` |
| WP13 | App Attest côté serveur | `unit/attestation/*`, `integration/attestation/*` |

### Retouches hors carte relevées

`test/support/tls.ts` (WP04, `VENDOR_PIN_CALL_KEY`, `IBAN_KEYRING`) ; `apps/api/src/app.module.ts`
(WP08, une ligne d'import et `IbanVaultModule`) ; `closing/calculators/operator-fee.ts` (WP11) ;
`processes/bootstrap.ts` (option `host`, écoute loopback) et les cas
`device-auth-cases/{payments,vendors}.cases.ts`, `payments-fixtures.ts` (WP06) ;
`errors/sqlstate-map.ts` (WP05 `CL056`, WP09 `CL057`, test `sqlstate-map.spec.ts`) ;
`config/config.ts`, `vendor-pin/vendor-pin-call.guard.ts`, `test/support/app.ts`,
`architecture.spec.ts`, `config.spec.ts` (WP07, la garde autorisée par le porteur le 19/11/2026) ;
`commands-other.spec.ts`, 5 lignes au lieu de 3 (WP12) ; tests pgTAP figés ajustés (WP02, WP03) ;
`env.test.example`, `SERVICES-EXTERNES.md`, `migrate.ts` (`CASHLESS_PIN_PASSWORD`),
`ledger-tests.yml`, `test/support/db.ts` (WP03). tests_refund_insert_guard.sql (`GRANT INSERT`
limité à la transaction de test, annulée) est à valider par le relecteur humain. Aucune retouche à
`openapi.yaml` ni à `SPECIFICATION.md`.

### Instabilités et états intermédiaires rencontrés

- **Casse de compilation WP06 vers WP07.** Après WP06, `tsc` échoue dans `src/vendors/` tant que
  WP07 n'est pas fusionné (l'API n'a plus `hash`/`verify`) ; `config.ts` lit encore
  `VENDOR_PIN_SECRET` jusqu'à WP07. **WP06 et WP07 se fusionnent ensemble.** État voulu, levé par
  WP07.
- **`closing-journey.spec.ts` (5 sur 8 en échec) dans toute lane qui a WP02 sans WP10** : `0093`
  refuse l'IBAN en clair que l'API écrit avant WP10 (`23514` dans `create_payout_batch`). 8 sur 8
  dans la lane de WP10 : pas une régression. `device-auth-matrix` et les tests qui ouvrent une
  session par `POST /vendor-sessions` (`payments-*`, `payment-journey`, `payment-isolation`,
  `offline-secrets`) : `403` depuis WP03 (voulu), levé par WP07 ; ces fichiers ne sont dans aucun
  `owned_files` : à relancer en série après la fusion.
- **Défaut de rapport** (amélioration possible, non bloquante) : `23514` est classé
  `VALIDATION_FAILED` sans motif (`payout-action.ts`, `SQL_FAILURES`).
- Instabilités déjà connues : `tests_event_ledger.sql` 63-66, `claim-code-order.spec.ts`,
  `transverse/migrate-lock.spec.ts`, latences sous Docker. Les tests `commands-other` de WP12 sur
  vraie base ont été rejoués par le relecteur de WP12 sur `cashless_wp12`.
- **Déploiement (WP04).** En production, tout processus qui appelle `loadConfig` exige
  `VENDOR_PIN_CALL_KEY`, `IBAN_KEYRING` et `IBAN_ACTIVE_KID` ; le processus `vendor-pin` exige en
  plus `VENDOR_PIN_SECRET` et son URL de base (`VENDOR_PIN_URL`). Le rôle `cashless_pin` n'a pas de
  mot de passe en production (OP-N157).

### Renforcements faits puis consignés (règle 1 de `CLAUDE.md`)

Aucun n'affaiblit la sécurité (ADR-216 à ADR-224). `redact.ts` masque `msisdn` et les IBAN libres
(OP-N156, 19/11/2026, `3c112821`). `media_set_status` limité à `SUSPENDED` et
`BLACKLISTED` ; `create_media_batch` exige un acteur et l'historique `→ORDERED` porte l'auteur et le
motif « Création du lot » (avant : NULL) ; `UPDATE` de `media` réduit à deux colonnes ; refus d'un
lot de versements : la classe de bénéficiaire est exigée (FR-014) ; réclamation tardive : masque
falsifié et enveloppe illisible refusés à l'exécution (`APPROVAL_INVALID`) ; lot de versements :
masque d'IBAN recoupé avec l'enveloppe ouverte à l'exécution, masque falsifié → `FAILED`
(`VALIDATION_FAILED`) (revue post-fusion du 20/11/2026, constat B-1, commit `ae432316`, test
« masque falsifié » de `payout-batch.spec.ts` ; avant ce correctif, le valideur pouvait voir le
masque d'un autre IBAN que celui payé) ; `23505` de la clé App Attest converti en `422
ATTESTATION_FAILED` (au lieu de `500`) ; cache anti-rejeu et refus d'un corps sans `rawBody` (garde
de `vendor-pin`, décision du porteur du 19/11/2026) ; test d'ouverture de l'enveloppe à l'exécution
d'un versement (décision du porteur du 19/11/2026, commit `414e35f2`).

### Décisions du porteur consignées

- **18/11/2026, au plan** : (1) clé d'IBAN en configuration de l'API (OP-N150) ; (2)
  `refund_deposit(uuid, uuid)` gardée interne (OP-N153) ; (3) un seul `EXECUTE` nouveau pour
  `cashless_app` hors OP-N60 : `advance_app_attest_counter` (OP-N152). ADR-223.
- **19/11/2026** : cache de signatures vues et refus d'un corps sans `rawBody` dans la garde de
  `vendor-pin` (fait par WP07) ; test d'ouverture de l'enveloppe à l'exécution des versements (fait
  par WP10, `414e35f2`).
- **19/11/2026 (consignées par WP14, ADR-223)** : (a) Colima et Docker trouvés arrêtés : relance
  autorisée par le porteur, pour le conteneur de test `cashless-platform-pg17` seulement ;
  `cashless-api-db-1` (base de l'API partagée, port 5434) reste arrêté, à relancer par le porteur.
  (b) Les tests de borne manquants sont écrits **avant** la fusion (règle 3), dans la lane n :
  `bde1d13b`, `3c112821`, `d7d1d139`. (c) `msisdn` et les IBAN libres (tirets, espaces insécables,
  collés) sont masqués par `redact.ts` : **OP-N156 passe de question ouverte à LEVÉ le 19/11/2026,
  par renforcement** (commit `3c112821`) ; limites résiduelles dans la fiche d'OP-N156.

### Contradiction CL058, tranchée par le porteur le 19/11/2026

`interfaces.md` (l. 44) attribue à WP12 le mappage HTTP de `CL058` dans `sqlstate-map.ts`. Or
`CL058` n'est levé que par `register_edge_gateway`, appelée par l'outil `edge-admin` (traduit par le
`main.ts` de l'outil), jamais par l'API : le mappage ne serait jamais atteint. Option proposée :
corriger `interfaces.md` (pas de ligne inutile dans l'API). **Tranchée par le porteur le
19/11/2026 : `interfaces.md` corrigé (CL058 traduit par edge-admin, absent de l'API).**
`sqlstate-map.ts` n'a pas de ligne `CL058` ; `sqlstate-map.spec.ts` a une ligne `CL057`.

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. Clés, droits de la base,
cryptographie :

- `apps/api/src/errors/redact.ts` ; `apps/api/src/common/iban-vault.ts` et la configuration de
  l'anneau (`config/config.ts` : `ibanKeyring`, `ibanActiveKid`, `vendorPinSettings`) ;
- migrations `0090` à `0095` (en particulier `0091` fonctions `DEFINER` de lot, `0092`
  `refund_request_insert_guard()`, `0095` `advance_app_attest_counter`) ;
- `packages/ledger-sql/post-roles.sql` section 13 et `roles.sql` (rôle `cashless_pin`, retraits à
  `cashless_app`) ;
- `apps/api/src/main.vendor-pin.ts`, `vendor-pin/vendor-pin-call-signature.ts` (signature HMAC de
  l'appel interne), `vendor-pin/vendor-pin-call.guard.ts` (cache anti-rejeu),
  `vendor-pin/vendor-pin.digester.ts`, `vendors/vendor-pin.client.ts` ;
- `apps/api/src/attestation/ios-app-attest-assertion.ts` (cryptographie : la relecture humaine est
  la seule garantie avant un vecteur d'Apple) ;
- `payouts/payout-action.ts` (`checkSealed`, ouverture de l'enveloppe) et
  `late-claims/late-claim-action.ts` (masque falsifié refusé) : ajoutés par WP14 d'après les notes
  de WP09 et WP10 ;
- packages/ledger-sql/tests/tests_refund_insert_guard.sql (octroi de test limité à une transaction
  annulée).

### Tests de borne écrits avant la fusion (19/11/2026) et ce qui reste non figé

Décision du porteur du 19/11/2026 : les tests de borne sont écrits avant la fusion, dans la lane n.
Chacun a été vérifié par mutation (la mutation fait échouer le test) sauf mention contraire.

- `packages/ledger-sql/tests/tests_11a_bounds.sql` (`bde1d13b`, 46 assertions) : OP-N155(b),
OP-N157,
  OP-N8 (`cashless_pin` sans pouvoir d'administration) et OP-N152 ; 12 mutations détectées.
- `3c112821` : OP-N156 (`unit/errors/redact.spec.ts`), OP-N160
  (`integration/payouts/payout-export.spec.ts`, `payout-mixed-visibility.spec.ts`), OP-N161
  (`integration/media/batches-op-n161.spec.ts`), `CL057` dans `unit/errors/sqlstate-map.spec.ts`.
  Mutations détectées, sauf OP-N160 (a) : non faite.
- `d7d1d139` : OP-N151 et OP-N159 (c) (`unit/architecture.spec.ts`), OP-N151, OP-N158 et OP-N159
  (`integration/vendors/vendor-pin-bounds.spec.ts`,
  `integration/vendor-pin/vendor-pin-process.spec.ts`),
  anti-rejeu (`vendor-pin-call-replay.spec.ts` : fenêtre 30 s, garde 70 s, cache 20 000).

**Reste non figé, consigné comme limite** (points 23 à 25 de la relecture) : (a) la garde de
`refund_request_insert_guard` ne vise que les membres de `cashless_app` ; `cashless_platform` et
`cashless_pin` ne sont arrêtés que par l'absence de droit `INSERT`, elle figée ; (b) le second
contrôle `REVOKED` dans l'`UPDATE` d'`advance_app_attest_counter` est une défense en double, non
figée séparément ; (c) le mot de passe de `cashless_pin` n'est pas testable en base de test ; (d)
les attributs de rôle survivent à `reset-db` (rôles du cluster) : une mutation sur un rôle se défait
à la main ; (e) le retard du `PATCH` de B sur un lot de A (OP-N161) n'est pas figé ; (f) CL058
absent
de `sqlstate-map.ts` (contradiction tranchée le 19/11/2026, ci-dessus). **Non testable :
OP-N154** (la réutilisation d'un
secret entre processus est invisible d'un processus seul) : c'est un **contrôle de déploiement**.
`tests_11a_bounds.sql` est à faire relire par une personne : ses listes attendues sont la source
des bornes.

### OP-N150 — Clé de l'IBAN dans le processus public (18 novembre 2026)

Source : décision du porteur n° 1 du 18/11/2026 (plan) ; notes de WP04, WP08 ; ADR-218. **Bloque la
production : non (écart accepté) ; le faux n'existe pas : le démarrage est refusé sans anneau.**

- **Constat.** L'anneau de clés d'IBAN (`IBAN_KEYRING`, `IBAN_ACTIVE_KID`) est lu par l'API, donc
  par le processus qui exporte le CSV (`x-process: public`). Le processus public n'a aucun port du
  service de clés (`architecture.spec.ts` l'interdit) et seul un faux existe.
- **Risque.** Une API compromise lit la clé et ouvre les IBAN qu'elle peut lire. Gain conservé :
  base, sauvegardes, réplicas, autres rôles de base et injection SQL en lecture ne voient que des
  enveloppes.
- **Test de la limite.** `unit/config.spec.ts` (production sans anneau, avec clé de test ou sans
  `kid` actif : refusée) ; `tests_iban_sealed.sql` (clair refusé) ; `unit/architecture.spec.ts`
  (aucun port de clés dans l'API publique).
- **Mission qui le lève.** Mission 12b. **Condition de levée.** Vrai KMS (OP-N41) : retirer
  `IBAN_KEYRING` de la configuration de l'API, rouvrir par un port du service de clés, ce qui impose
  de lever la règle d'architecture du processus public ou de déplacer l'export (décision du
  porteur).
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`. **Fichier à faire relire.**
  `common/iban-vault.ts`.

### OP-N151 — PIN en transit vers le processus vendor-pin (18 novembre 2026)

Source : plan, tableau des écarts ; ADR-217 ; reste d'OP-N76. **Bloque la production : non (limite
acceptée).**

- **Constat.** L'API voit le PIN en clair avant de le passer au processus `vendor-pin` ; création et
  changement de PIN restent appelés par l'API. Le corps de l'appel signé porte le PIN.
- **Risque.** Une API compromise peut tester des PIN, au rythme du décompte d'essais existant (même
  limite qu'avant, désormais nommée). Sécurité de l'appel : secret partagé (HMAC), écoute loopback,
  TLS 1.3 hors loopback. **Portée précisée le 20/11/2026 (revue post-fusion, N-3)** : un processus
  d'API **entièrement** compromis (clé d'appel et connexion `cashless_app`) n'est pas borné par le
  décompte. Il peut faire calculer l'empreinte d'un PIN de son choix (`POST hash` du processus
  `vendor-pin`), l'écrire par `set_vendor_pin` (`vendors.service.ts`, qui remet le compteur à 0 et
  lève le blocage, `0031_vendors.sql`), puis ouvrir une session de ce vendeur avec ce PIN. Le
  changement de PIN est audité (`VENDOR_PIN_CHANGED`) et ferme les sessions ouvertes. Une connexion SQL
  seule ne le peut pas : sans le secret du processus, elle ne fabrique pas d'empreinte valide.
- **Test de la limite.** `vendor-pin-process.spec.ts` (le décompte d'essais borne les essais,
  `LOCKED` au 5e) ; `architecture.spec.ts` (l'API ne lit pas le secret des PIN). **Test de borne
  (`d7d1d139`) :**
  `unit/architecture.spec.ts` « OP-N151 » (hors de `vendor-pin/`, aucun fichier ne persiste ni ne
  journalise le champ `pin`, avec son contrôle) et `integration/vendors/vendor-pin-bounds.spec.ts`
  (ouverture réussie, refusée, plantée, création et changement de PIN : le PIN n'est ni en base ni
  dans un journal).
- **Mission qui le lève.** Mission 12 avec OP-N56 (12b). **Condition de levée.** Preuve du PIN que
  l'API ne peut pas voir (calculée par l'app).
- **Report.** `PROMPTS-A-ENVOYER.md` (12 et 12b) et `PRD.md`.

### OP-N152 — Compteur App Attest : déni de service par `cashless_app` (18 novembre 2026)

Source : décision du porteur n° 3 du 18/11/2026 ; note et relecture de WP13 ; ADR-222. **Bloque la
production : non.**

- **Constat.** `cashless_app` exécute `advance_app_attest_counter(uuid, bytea, bigint)` (`SECURITY
  DEFINER`, `search_path = public, pg_temp`, mise à jour conditionnelle atomique). C'est le seul
  `EXECUTE` nouveau de la mission hors OP-N60.
- **Risque.** Une API compromise peut faire avancer le compteur d'un appareil et bloquer ses
  assertions (déni de service), sans gagner d'accès.
- **Test de la limite.** `tests_11a_bounds.sql` (`bde1d13b`, section OP-N152 : `EXECUTE` de la
  fonction, compteur strictement croissant, terminal `REVOKED` refusé, autre partenaire refusé) ;
  `tests_execute_grants.sql` et `tests_11a_rights.sql` : la liste figée des
  `EXECUTE` de `cashless_app` contient cette fonction et rien d'autre de nouveau ;
  `integration/attestation/app-attest-assertion.spec.ts` (compteur strictement croissant, avance
  atomique).
- **Mission qui le lève.** Aucune demandée (risque accepté) ou signature de l'avance (mission 12).
  **Condition.** Si la mission 12 signe l'avance, retirer l'`EXECUTE` ; sinon aucune.
- **Report.** `PROMPTS-A-ENVOYER.md` (12) et `PRD.md`. **Fichier à faire relire.** `0095`
  (`advance_app_attest_counter`).

### OP-N153 — `refund_deposit(uuid, uuid)` gardée (18 novembre 2026)

Source : décision du porteur n° 2 du 18/11/2026 ; note de WP02 ; ADR-219. **Bloque la production :
non.**

- **Constat.** Écart à FR-012 : `refund_deposit(uuid, uuid)` n'est pas retirée ; elle est appelée
  par `refund_deposit_from_balance` (0041), par le générateur `gen_tests.py` et définie dans le
  schéma de référence, que la mission ne modifie pas (C-004).
- **Risque.** Neutre : exécutable par aucun rôle applicatif ni `PUBLIC`.
- **Test de la limite.** `tests_11a_rights.sql` (« exécutables par aucun rôle `cashless_*` ni
  `PUBLIC` », appel refusé en `42501`) ; tests_refund_transitions.sql.
- **Mission qui le lève.** Prochain remaniement du générateur et du schéma de référence. **Condition
  de levée.** Fonction retirée avec ses appelants.
- **Mission héritière.** Mission 13 (confirmée par le porteur le 19/11/2026 : le générateur
  `gen_tests.py` et le schéma de référence ne se modifient pas avant). **Report.**
  `PROMPTS-A-ENVOYER.md` (13) et `PRD.md`.

### OP-N154 — Secret du PIN réutilisé dans un autre processus, non détecté (19 novembre 2026)

Source : note et relecture de WP04 (18/11/2026) ; ADR-224. **Bloque la production : non.**

- **Constat.** `vendorPinSettings` ne compare le secret des PIN qu'avec son propre environnement.
  Une fois l'API sans `VENDOR_PIN_SECRET`, un secret du PIN réutilisé comme autre secret dans un
  autre processus ou sur une autre machine n'est détecté nulle part. Inhérent à la séparation voulue
  (OP-N76).
- **Risque.** Une erreur de déploiement annule la séparation sans alerte.
- **Test de la limite.** Aucun n'est possible dans un processus seul. `architecture.spec.ts` prouve
  seulement que l'API ne lit pas le secret. **Non testable ; contrôle de déploiement** (procédure
  ou outil) à la charge de la mission 12b.
- **Mission qui le lève.** Mission 12b (coffre des secrets, un secret par rôle). **Condition de
  levée.** Secrets distincts émis par le coffre.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`.

### OP-N155 — IBAN `NOT VALID` et superutilisateurs hors de la garde (19 novembre 2026)

**Mission B (02/12/2026).** Volet `refund_request` levé : table supprimée par `0105_refund_drops.sql`. Reste le volet
`payout` : `payout_iban_sealed` est toujours `NOT VALID` (migration `0093`), la condition bloquante de la 12b reste
entière pour `payout` (purge ou chiffrement, puis `VALIDATE CONSTRAINT`). À trancher par l'orchestrateur.

Source : notes de WP02 ; ADR-224 ; décision du porteur du 19/11/2026. **Bloque la production :
oui.**

- **Constat.** (a) Une ligne ancienne de `refund_request` ou `payout` avec un IBAN en clair ne peut
  plus changer d'état : le `CHECK` est réévalué à l'`UPDATE`. Sans effet en pré-production (aucune
  donnée réelle, bases de développement recréées). (b) Le déclencheur `refund_request_insert_guard`
  exclut les superutilisateurs (fixtures du propriétaire) ; un superutilisateur pouvait déjà
  désactiver le déclencheur. Neutre.
- **Risque.** (a) Nul ici ; en production avec données anciennes, il faut chiffrer ou purger avant
  `VALIDATE` : d'où la condition bloquante. (b) Aucun aujourd'hui ; réexaminé avec (a).
- **Test de la limite.** (a) `tests_iban_sealed.sql` (la ligne ancienne ne change pas d'état ; les
  deux `CHECK` sont `NOT VALID`). (b) `tests_11a_bounds.sql` (`bde1d13b`, section OP-N155(b) : la
  garde n'exclut que les superutilisateurs, une seule exclusion, texte de la garde). Limite non
  figée : la garde ne vise que les membres de `cashless_app` ; `cashless_platform` et `cashless_pin`
  ne sont arrêtés que par l'absence de droit `INSERT`, elle figée.
- **Mission qui le lève.** Mission 12b (décision du porteur du 19/11/2026) : **condition bloquante
  de passage en production**. La 12b purge ou chiffre les lignes anciennes en clair de
  `refund_request` et de `payout`, puis fait `ALTER TABLE … VALIDATE CONSTRAINT` sur les deux
  `CHECK`, avant la première donnée réelle ; le statut des superutilisateurs exclus de la garde est
  réexaminé au même moment. **Condition de levée.** Aucune ligne en clair, `CHECK` validés.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md` (11a, 12b).

### OP-N156 — Masque d'IBAN en texte libre et `msisdn` : LEVÉ le 19/11/2026 par renforcement

Source : relecture et note de WP08 ; décision du porteur du 19/11/2026 ; ADR-218, ADR-223.
**Bloque la production : non.**

- **LEVÉ le 19/11/2026 par renforcement** (commit `3c112821`, mission 11a). Avant : IBAN à tirets,
  espaces insécables, deux IBAN collés et `msisdn` non masqués en texte libre ; question posée au
  porteur le 18/11/2026. Le porteur a décidé le 19/11/2026 de masquer. `errors/redact.ts` masque
  désormais : les IBAN à tirets, à espaces insécables et collés ; `msisdn`, `phone`, `mobile` par
  nom de champ (préfixes, `_number`) ; tout numéro E.164 (`+` suivi de 7 à 15 chiffres) en texte
  libre ; les UUID sont exclus.
- **Test de levée.** `unit/errors/redact.spec.ts` (« IBAN en texte libre, formes limites »,
  « msisdn », « conserve le reste du message », montants, décalages horaires et UUID intacts) ;
  mutations détectées.
- **Limites résiduelles (consignées).** (1) Faux positif accepté : un nombre signé de 7 chiffres ou
  plus (`+1250000`) est masqué. (2) Un numéro national sans `+` n'est masqué que par nom de champ,
  pas en texte libre. (3) Un numéro dans un chemin d'URL (`/p/221771234567`) n'est pas masqué ;
  ni un numéro national sans `+` hors d'un champ nommé. (4) Aucun journal de corps n'existe
  aujourd'hui ; le masque reste la dernière barrière.
- **Mission qui le lève.** Sans objet (levé). **Fichier à faire relire.** `errors/redact.ts`.
  **Report.** `PRD.md` (11a) et `PROMPTS-A-ENVOYER.md` (11a).

### OP-N157 — Audit de `cashless_pin` et mot de passe du rôle (19 novembre 2026)

Source : relecture de WP03 ; note de WP03 ; ADR-224. **Bloque la production : non.**

- **Constat.** (a) `INSERT` sur `audit_log` borné au partenaire par la RLS, mais non restreint aux
  actions `VENDOR_*` par une politique dédiée (comme `cashless_tagkeys`). (b) `cashless_pin` n'a pas
  de mot de passe en production : rôle sans mot de passe, comme les autres rôles de processus (seuls
  les rôles de la passerelle refusent) ; comportement existant.
- **Risque.** (a) Un processus compromis pourrait écrire d'autres actions d'audit pour son
  partenaire ; surface à réduire. (b) Dépend de `pg_hba` et du réseau.
- **Test de la limite.** `tests_11a_rights.sql` (`INSERT` de `VENDOR_PIN_FAILED` accepté, autre
  partenaire refusé, `UPDATE` refusé) ; **test de borne** `tests_11a_bounds.sql` (`bde1d13b`,
  sections OP-N157 et OP-N8) : droits de table et de colonne, `EXECUTE`, RLS d'`audit_log` et
  politiques nommées une à une, `cashless_pin` sans pouvoir d'administration ; la limite « aucune
  politique `VENDOR_*` » y est figée et échouera le jour où la politique est ajoutée (voulu : mettre
  à jour ce test). Le mot de passe du rôle n'est pas testable en base de test.
- **Mission qui le lève.** Mission 12b (durcissement de déploiement). **Condition.** Politique
  `VENDOR_*` ; secret du rôle émis par le coffre.
- **Report.** `PROMPTS-A-ENVOYER.md` (12b) et `PRD.md`. **Fichiers à faire relire.**
  `post-roles.sql` §13, `tests_11a_bounds.sql`.

### OP-N158 — Session de vendeur ouverte hors de la transaction de l'API (19 novembre 2026)

Source : note et relecture de WP07 ; ADR-217. **Bloque la production : non.**

- **Constat.** La session est ouverte par le processus `vendor-pin` hors de la transaction de l'API
  : si l'API tombe avant de répondre, le renvoi de la clé d'idempotence reçoit `409` et le nouvel
  essai est compté. `writes: false` est incompatible avec `transient` : la route appelle le
  processus hors transaction puis ouvre une `tx.run` vide pour le refus de rejeu. `x-pin-ts` est en
  millisecondes (code de WP06) alors que le prompt de WP07 disait secondes. Cache anti-rejeu : 20
  000 entrées, plein = 401 (échec sûr). Deux instances d'API qui signent le même corps à la même
  milliseconde : le second appel est refusé (`INTERNAL_ERROR`), échec sûr, négligeable. Le corps de
  l'appel porte le PIN en clair (OP-N151).
- **Risque.** Un essai de PIN compté en trop après une panne ; aucun accès gagné.
- **Test de la limite.** `vendor-pin-call-replay.spec.ts` (cache plein, rejeu refusé) ;
  `vendor-sessions.spec.ts`. **Test de borne (`d7d1d139`) :** `vendors/vendor-pin-bounds.spec.ts`
  « OP-N158 » : la session est ouverte par le processus ; le renvoi de la clé rend `409` sans
  rouvrir
  de session, le processus n'est pas rappelé et un nouvel essai est compté.
- **Limite non figée.** Si l'API tombe **avant** la validation de la clé d'idempotence (entre
  l'appel au processus et la validation), la clé est relâchée : le renvoi ouvre une **nouvelle
  session comptée qui remplace l'ancienne**. Seul le cas « API tombée après la validation » est
  figé.
- **Mission qui le lève.** Mission 13 (recette). **Condition.** Décision du porteur.
- **Report.** `PROMPTS-A-ENVOYER.md` (13) et `PRD.md`.

### OP-N159 — Tests faibles de WP06 et WP07, mineurs de relecture (19 novembre 2026)

Source : relectures de WP06 et WP07 ; ADR-217. **Bloque la production : non.**

- **(a)** Cas concurrent `23505` vers `409 CONCURRENT` de `vendor-pin` non testé. **(b)** « Route
  non marquée refusée » accepte `401` ou `404`. **(c)** `vendors/vendors.dto.ts` importe
  `PIN_PATTERN` de `vendor-pin/vendor-pin.hasher` : le module argon2 est chargé dans l'API sans être
  utilisé (le secret n'est pas lu) ; correction proposée : constante dans un module neutre et
  contrôle d'architecture. **(d)** Le corps brut absent signait un corps vide (fail-open latent, non
  exploitable : `rawBody: true` partout) : **levé** par le refus 401 de WP07.
  **Corrigé le 19/11/2026 (`d7d1d139`) :** la constante est dans `common/pin-pattern.ts` et plus
  rien dans `vendors/` n'importe le hacheur. **L'affirmation « argon2 chargé sans être utilisé »
  était inexacte** : argon2 reste chargé par l'API via `idempotency/idempotency.interceptor.ts`
  (dérivé d'idempotence, ADR-126), usage légitime, exemption nommée.
- **Risque, raison.** Nul en production : tests et constante seulement ; l'ancien import ne
  changeait aucun droit. Raison : mineurs de relecture, corrigés ou figés sans attendre.
- **Tests de borne (`d7d1d139`).** (a) `vendors/vendor-pin-bounds.spec.ts` (`23505` sur
  `vendor_session_open_per_device` : `409 CONCURRENT` côté processus, `429 RATE_LIMITED` avec
  `Retry-After: 1` côté API ; un `23505` d'un autre index n'est jamais pris pour un cas concurrent)
  ;
  (b) route non marquée : `404 NOT_FOUND` exact (`vendor-pin-process.spec.ts`) ; (c)
  `unit/architecture.spec.ts` (aucun import du hacheur, du digester ni d'argon2 hors de
  `vendor-pin/`) ; anti-rejeu figé (fenêtre 30 s, garde 70 s, cache 20 000 :
  `vendor-pin-call-replay.spec.ts`). **Mission qui le lève.** Mission 13. **Report.**
  `PROMPTS-A-ENVOYER.md` (13) et `PRD.md`.

### OP-N160 — Versements : limites résiduelles de WP10 (19 novembre 2026)

Source : notes et relecture de WP10 ; ADR-220. **Bloque la production : non.**

- **Constat.** (a) Export illisible (enveloppe altérée, autre partenaire, clair ancien) : `500`
  sans CSV ni valeur (échec fermé). (b) `canSee` montre encore un lot mixte à un détenteur d'une
  seule classe (lecture seule). (c) Contradiction prompt et `interfaces.md` sur la signature de
  `guardDecision` : `interfaces.md` suivi (`ctx = {client, request, payload, actor}`). (d)
  `validatePayload` garde un argument ; l'ouverture de l'enveloppe se fait dans `execute`. (e)
  Renforcement : le refus exige aussi la classe de bénéficiaire (FR-014).
- **Risque, raison.** (a) Un lot dont une enveloppe est altérée ne peut pas être exporté : le
  versement est retardé, aucune valeur n'est exposée (échec fermé voulu). (b) Un détenteur d'une
  seule classe voit un lot mixte en lecture seule : fuite de lecture limitée au lot, sans écriture.
  Raison : `canSee` relève de l'écran de la mission 11.
- **Test de la limite.** `payout-batch.spec.ts` (enveloppe altérée à l'exécution : `FAILED`) ;
  **tests de borne (`3c112821`)** : (a) `payout-export.spec.ts` « OP-N160 (a) » (une ligne illisible
  sur plusieurs : `500`, aucun CSV partiel ; mutation de (a) non faite) ; (b)
  `payouts/payout-mixed-visibility.spec.ts` (lot mixte vu par un détenteur d'une seule classe :
  lecture seule, ni décision, ni destination, ni export).
- **Mission qui le lève.** Mission 11 (écrans de versement) pour (b) ; aucune pour (a) (échec
  fermé voulu). **Condition.** Le back-office n'affiche pas un lot mixte à une seule classe.
  **Report.** `PROMPTS-A-ENVOYER.md` (11) et `PRD.md` (11).

### OP-N161 — Verrou consultatif des lots de bracelets avant la RLS (19 novembre 2026)

Source : relecture de WP05 (cycle 2) ; ADR-216. **Bloque la production : non.**

- **Constat.** Le verrou (`hashtextextended('media-batch:' || id)`) est pris avant le contrôle RLS :
  un partenaire qui connaît l'UUID d'un lot d'un autre peut retarder son `PATCH` le temps de sa
  propre transaction. Aucun accès aux données. Renforcement d'audit non noté dans une note de lane :
  l'historique `→ORDERED` porte le motif « Création du lot » (au lieu de NULL).
- **Risque, raison.** Retard d'un `PATCH` d'un lot par un autre partenaire (disponibilité), sans
  accès aux données ni écriture. Raison : le verrou doit précéder la lecture pour sérialiser.
- **Test de la limite.** `media/batches.spec.ts` (le propriétaire tient le verrou, un `PATCH` s'y
  bloque). **Tests de borne (`3c112821`) :** `media/batches-op-n161.spec.ts` (`PATCH` de B sur le
  lot de A : `404`, aucune donnée, aucune écriture, aucun audit ; clé de verrou préfixée
  `media-batch:` et propre au lot ; RLS de `media_batch` active). **Non figé :** le retard lui-même.
- **Mission qui le lève.** Mission 13. **Condition.** Verrou pris après la lecture sous RLS.
  **Report.** `PROMPTS-A-ENVOYER.md` (13) et `PRD.md`.

### OP-N162 — Inscription des passerelles : `--ledger` refusé (19 novembre 2026)

Source : relecture de WP12 ; ADR-221. **Bloque la production : non.**

- **Risque, raison.** Un script de site qui passe encore `--ledger` casse : disponibilité de
  l'inscription, aucune fuite ni droit élargi. Raison : le grand livre doit venir de la base, pas
  d'un argument manuel (OP-N116).
- **Constat.** Le grand livre est rendu par la base (`register_edge_gateway`, `(gateway_id,
  ledger_id)`, `CL058`). `edge-admin register` refuse `--ledger`, même vide ou identique : un script
  de site qui la passe encore casse volontairement (procédure §2 à jour). `CL058` prouvé côté SQL
  par `tests_edge_gateway.sql` ; côté outil sur le faux (`register.spec.ts`). Écart de périmètre
  accepté : 5 lignes de `commands-other.spec.ts` au lieu de 3 (signature de `registerReal`), plus
  l'assertion « grand livre écrit = `identify_edge_gateway` » (T047 §5).
- **Mission qui le lève.** Sans objet (comportement voulu). **Condition de levée.** Aucune : le
  refus de `--ledger` reste. **Test de borne.** `tools/edge-admin/test/register.spec.ts` (refus de
  `--ledger`, même vide ou identique). **Report.** `PRD.md` (11a) et `PROMPTS-A-ENVOYER.md` (11a).

### Levées de la mission 11a (18 et 19 novembre 2026)

OP-N79 et OP-N141 passent à « levé le 18/11/2026 par la mission 11a » ; OP-N60, OP-N76, OP-N116,
OP-N137 (a à d), OP-N140 et OP-N145 à « levé le 19/11/2026 » (ADR-216 à ADR-221) ; OP-N156 à « levé
le 19/11/2026 par renforcement » (ADR-218). OP-N64 passe à « côté serveur prêt, non levé »
(ADR-222). OP-N116 : `register_edge_gateway` rend `(gateway_id, ledger_id)` (`0094`), `edge-admin
register` refuse `--ledger` (`tools/edge-admin/test/register.spec.ts`, `tests_edge_gateway.sql` :
`CL058` sans grand livre ou avec deux devises ; mutation : retrait du refus de `--ledger`, 3 tests
de `register.spec.ts` échouent).

## 12. Mission 10a (serveur de l'app festivalier) : consignation du 23/11/2026

Écrit par WP11 à partir des notes de lane de WP01 à WP10 (journal d'états de la mission), des comptes
rendus de relecture (`review-cycle-*` et `review-feedback-*` de chaque lot) et des décisions du porteur du
20/11/2026. Mission Spec Kitty `serveur-app-festivalier-01M7WB69`. Chaque entrée cite sa source, son test
et l'ADR qui la porte (ADR-225 à ADR-231). « Bloque la production » : voir la ligne du tableau de la
section 2. **Preuves par FR, NFR, SC et contrainte** : `docs/passation-10a/preuves.md` (commande,
résultat, mutation, chaque preuve absente d'une note étant écrite « non établie ») et
`acceptance-matrix.json` de la mission (tenue par l'orchestrateur, que ce lot ne modifie pas). Couverture :
FR-001 à FR-004 et FR-006 : identification (OP-N163, OP-N164, OP-N165) ; FR-005 : révocation (OP-N164) ;
FR-007 et FR-008 : OP-N47 levé (OP-N167) ; FR-009 et FR-010 : `/me` (OP-N168) ; FR-011 à FR-013 : chaîne
d'envoi (OP-N120 mis à jour, OP-N166) ; C-001 : ADR-225 ; C-005 : OP-N163 ; C-002 : OP-N164.

### Lots de la mission

| Lot | Contenu | Migrations et tests principaux |
|---|---|---|
| WP01 | Fonctions d'identification et de révocation (`DEFINER`, `CL060` à `CL063`) | `0096` ; `tests_kyc_functions.sql` (63 à la relecture) |
| WP02 | Version du secret des codes, signatures versionnées, `reissue_claim_codes`, `reissuable_media`, `claim_key_version_max`, `media.printed_number` (`CL064`, `CL065`) | `0097` ; `tests_claim_key_version.sql` (125 à la fusion de WP08) |
| WP03 | Avis de solde provisoire et table des canaux d'envoi | `0098`, `0099` ; `tests_pending_offline_notice.sql`, `tests_otp_channel_attempt.sql` |
| WP04 | Droits de la base (`post-roles.sql` §14, rôle `cashless_claimadmin`), environnements | `tests_10a_rights.sql` (78) |
| WP05 | `createKycVerification` (`POST /kyc-verifications`), `KYC_VERIFIED`, masque d'`id_last4` | `integration/kyc/create.spec.ts`, `limits.spec.ts` |
| WP06 | Révocation à deux (`KYC_REVOCATION`, `revokeKycVerification`) | `integration/kyc/revoke.spec.ts` (12/12) |
| WP07 | Configuration (version du secret, délais), appels versionnés, import à trois colonnes | `integration/media/claim-rotation.spec.ts` |
| WP08 | Commande `reissue-claim-codes`, procédure de rotation, fichier de cinq colonnes | `integration/cli/reissue-claim-codes.spec.ts` (12/12) |
| WP09 | `/me` complet (`printed_number`, `pending_offline_notice`), trois ajouts au contrat | `integration/customer-app/me-10a.spec.ts` ; `check.mjs` 0 refus |
| WP10 | Chaîne d'envoi (WhatsApp, SMS principal, SMS de repli), trois faux refusés en production | `unit/customer-auth/otp-chain.spec.ts` (19/19), `integration/customer-auth/otp-chain.spec.ts` (5/5) |
| WP11 | Preuves, consignation, documentation | aucun code |

### Retouches hors carte relevées

WP02 : `post-roles.sql` (signatures seules, aucun droit ajouté ou retiré), `tests_media_claims.sql`,
`tests_personalization_definer.sql`, `tests_media_roles.sql`, `tests_media_batch_functions.sql` (appels
passés aux signatures versionnées) ; ajout non prévu : `claim_media_reissuable` (prédicat partagé, exécutable
par aucun rôle). WP03 : `UNIQUE (id, operator_id)` ajouté à `otp_challenge` (table de `0080`) dans `0099`,
pour la clé composite. WP04 : `tools/dev-db/env.test.example`, `docs/SERVICES-EXTERNES.md`,
`tests_offline_rights.sql`, `packages/ledger-sql/src/migrate.ts`, `tools/dev-db/env.sh`, le workflow de CI,
`apps/gateway/test/support/disposable-databases.ts`, `apps/api/test/support/db.ts` ; listes figées de droits
mises à jour ; test 122 de `tests_claim_key_version.sql` aligné sur `interfaces.md`. WP05 :
`apps/api/src/app.module.ts` (un import, une ligne), `audit/audit.service.ts` (`KYC_VERIFIED`, `KYC_REVOKED`),
`unit/errors/sqlstate-map.spec.ts`, `errors/redact.ts` (`id_last4`) avec `redact.spec.ts` et `limits-9b.spec.ts`.
WP06 : `kyc/kyc.module.ts`. WP07 : `media/claims/claims.dto.ts`, `claim-code-order.spec.ts` (quatre colonnes),
`apps/api/jest.config.cjs`, `.github/workflows/ledger-tests.yml` (étape en série), `claim-rotation.spec.ts`.
WP08 : `jest.config.cjs`, `ledger-tests.yml` ; puis, par décision du porteur du 20/11/2026 (soir),
`0097` (`reissuable_media` rend `nfc_uid` et `printed_number`) et `tests_claim_key_version.sql`. WP09 :
`customer-app/lost-media.service.ts`, `packages/contracts/generated/openapi.ts`, types Dart régénérés
(`reason3.dart`, `rejected.g.dart`), `tools/contract-stability/check.test.mjs` (71 à 75). WP10 :
`unit/production-guard.spec.ts`, `integration/end-to-end/device-latency.spec.ts`, ajout non prévu
`integration/devices/enrollment.spec.ts` (trois jetons neutres : ses fabriques auraient refusé en
production). WP11 : `docs/procedure-rotation-codes-rattachement.md`, étape 4 (fichier à cinq colonnes, comme
l'étape 5 et le contrat), retouche autorisée par l'orchestrateur. Aucun fichier `.sql` généré ni migration
existante modifié ; `SPECIFICATION.md` non touché.

### Instabilités et états intermédiaires rencontrés

- **WP10 : un échec isolé sur 50** en intégration (`customer-auth/otp-chain`), vert à la relance ; cause non
  établie ; consigné comme instabilité (OP-N166).
- **WP08 : `integration/cli/reissue-claim-codes.spec.ts` est ignoré** quand `SKIP_LATENCY` est posé
  (`apps/api/jest.config.cjs`, passe parallèle) ; il tourne dans l'étape en série de
  `.github/workflows/ledger-tests.yml`. Même cas pour `media/claim-rotation.spec.ts` (WP07 : la version du
  secret est globale à la base). Un lancement avec `SKIP_LATENCY` seul ne les exerce donc pas (OP-N167).
- **WP10, cycle 1 : base Docker arrêtée** (Colima) ; les tests d'intégration n'avaient pas pu être relancés par le
  relecteur, rejoués au cycle 2 (50/50).
- **WP04 :** tant que WP04 n'est pas fusionné, les suites de droits figées échouent sur les nouveaux objets (état
  voulu) ; levé par WP04.
- Instabilités déjà connues : `tests_event_ledger.sql` 63-66, `claim-code-order.spec.ts`,
  `transverse/migrate-lock.spec.ts`, `tests_offline_snapshot_source_no_stats.sql`.
- **Lignes de plus de 100 caractères** non reformatées dans `otp-chain.ts`, `otp-providers.ts`,
  `otp-sender.ts`, `reissue-claim-codes.ts` et leurs tests : reformatage à la fusion (décision du 14/10/2026).

### Renforcements faits puis consignés (règle 1 de `CLAUDE.md`)

Aucun écart de la mission n'affaiblit la sécurité ; chacun des suivants la renforce (ADR-226 à ADR-229).
Réémission réservée au rôle `cashless_claimadmin` (`cashless_app` ne peut exécuter ni `reissue_claim_codes`,
ni `reissuable_media`, ni `claim_media_reissuable`) ; **`packages/ledger-sql/src/migrate.ts` refuse de
démarrer en production sans mot de passe de `cashless_claimadmin`** (`CASHLESS_CLAIMADMIN_PASSWORD`, WP04) ;
identification et révocation par fonctions `DEFINER` seules ; pièce déjà expirée refusée à la saisie
(`CL062`) ; agent restreint à `operator_id` de la session ou NULL (plateforme), sinon `no_data_found` ; client
d'un autre partenaire jamais atteint par la comparaison de numéro ; `id_last4` ajouté à `REDACTED_FIELDS`
(jamais dans les journaux applicatifs) ; `associate_claim_code` n'accepte qu'un code d'une version plus
ancienne jamais utilisé, un code déjà utilisé reste refusé ; `failed_reason` borné par un `CHECK` plus
strict que le prompt (commence par une lettre), clé composite `(challenge_id, operator_id)` vers
`otp_challenge` ; fichier de réémission créé en mode `0600` avec `wx` (jamais écrasé), supprimé quand la
base refuse, version inférieure à la base refusée sans rien écrire ; démarrage de l'API refusé quand la
version configurée est inférieure à `claim_key_version_max()` ; délai par envoi de la chaîne borné au délai
de l'étape, essais notés dans l'ordre des étapes ; bornes OTP à 15 000 et 20 000 ms (le prompt de WP07 en
citait 60 000 par erreur, `interfaces.md` fait foi).

### Décisions du porteur consignées

- **20/11/2026, au specify et au plan (ADR-231)** : périmètre ; agent titulaire par égalité du numéro vérifié et
  de `app_user.phone` (limite OP-N163) ; rotation **immédiate** sans double empreinte, version du secret sur
  chaque empreinte (OP-N47 levé) ; réémission par commande d'exploitation sous `cashless_claimadmin` ;
  code OTP en mémoire du processus seulement (35 s au plus) ; `printed_number` en troisième colonne facultative
  du fichier de l'imprimeur.
- **20/11/2026 (soir), ADR-225 et ADR-228** : (a) motifs `BAD_PRINTED_NUMBER` et `PRINTED_NUMBER_TAKEN` ajoutés à
  `ClaimCodeAssociationResult.reason` ; (b) réponse `'422'` (`VALIDATION_FAILED`) déclarée sur
  `revokeKycVerification` ; (c) le fichier de réémission nomme son bracelet (`rank,code,url,uid,printed_number`),
  plus d'import après réémission, `reissuable_media` rend `nfc_uid` et `printed_number` (WP08 avait signalé que
  le fichier `rank,code,url` ne disait pas quel bracelet portait quel rang). Les trois sont inscrites dans
  `contract-baseline.json` (« Décision du porteur : 20/11/2026 ADR-225 ») pour (a) et (b).
- **23/11/2026 (revue de WP11), ADR-227 et ADR-225 :** (a) la décision « `422` de `revokeKycVerification` » reste dans
  ADR-225 (validé) ; (b) `SPECIFICATION.md` §6.3 point 5 est amendé pour s'aligner sur le contrat (révocation par deux
  personnes) : amendement minimal et daté, **OP-N164 levé**.

### Fiches des points nés de la mission

### OP-N163 — Agent titulaire non détecté (20 novembre 2026)

Décision du porteur du 20/11/2026 ; ADR-227. **Bloque la production : non** (limite acceptée par décision du
porteur ; l'identification reste tracée avec son auteur à l'audit, `KYC_VERIFIED`).

- **Constat.** `create_kyc_verification` refuse (`CL061`, `403`) l'identification d'un compte dont
  `customer_identity.phone` est égal à `app_user.phone` de l'agent. Un agent sans téléphone enregistré, ou
  qui identifie un compte à un autre numéro que le sien, n'est pas détecté.
- **Risque.** Un agent peut ouvrir des plafonds à un compte qu'il contrôle sous un autre numéro.
- **Raison.** Le lien agent ↔ compte festivalier n'existe pas ; il a été écarté au specify.
- **Mission qui le lève.** À décider par le porteur. **Condition de levée.** Un lien agent ↔ compte festivalier
  (ou un second contrôle) qui détecte aussi ces deux cas ; le test de borne est alors inversé.
- **Test de borne.** `packages/ledger-sql/tests/tests_kyc_functions.sql` (section 9 « Limite consignée C-005 » :
  agent sans numéro accepté, agent à autre numéro accepté, agent au numéro du client refusé, agent au numéro d'un
  client d'un autre partenaire accepté) et `integration/kyc/create.spec.ts` (« limite C-005 : agent sans numéro,
  201 ») : échouent si la règle s'élargit ou se resserre en silence.
- **Report.** `PROMPTS-A-ENVOYER.md` (missions 10a, 11) et `PRD.md`. Fichier à faire relire : `0096`.

### OP-N164 — Contradiction SPECIFICATION §6.3 point 5 et contrat (20 novembre 2026) — LEVÉ le 23/11/2026

ADR-227. **Bloque la production : non.** **LEVÉ le 23/11/2026 : décision du porteur, `SPECIFICATION.md` §6.3 point 5 amendé
(révocation par deux personnes), amendement daté renvoyant à ADR-227.** Texte d'origine conservé ci-dessous.

- **Constat.** §6.3 point 5 dit qu'un administrateur peut révoquer une identification ; `openapi.yaml`
  (`revokeKycVerification`) exige une demande `KYC_REVOCATION` approuvée par une autre personne (`OPERATOR_ADMIN`
  ou `ORGANIZER_ADMIN`). Le contrat prime (§0.3) : l'implémentation suit le contrat.
- **Risque.** Une lecture de la seule spécification attendrait une révocation par une personne.
- **Mission qui le lève.** Levé par la mission 10a le 23/11/2026. **Condition de levée (remplie).** Le porteur confirme le
  contrat et la spécification est amendée.
- **Test de borne.** `integration/kyc/revoke.spec.ts` (« l'auteur ne valide pas sa demande », « approbation par une
  autre personne », rôles bornés) : échoue si la révocation redevient l'acte d'une personne ; la spécification et le
  contrat disent désormais la même chose.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 11) et `PRD.md`.

### OP-N165 — Identification et révocation : limites résiduelles (20 novembre 2026)

ADR-226. **Bloque la production : non.**

- **Constats (notes de WP05 et WP06, relectures).** (1) `p_by` de `revoke_kyc_verification` n'est pas contrôlé par
  la base : l'auteur est le `requested_by` de la demande, fixé par l'API (même classe qu'OP-N56) ; (2) une
  identification posée par `customer_id` seul (`wallet_id` NULL) se révoque à la portée `OPERATOR`, donc par
  `OPERATOR_ADMIN` seulement ; (3) avec `customer_id`, un client sans portefeuille d'événement est refusé en
  `403` et non en `422` ; (4) le plafond de recharge n'est pas rejoué sur un second portefeuille après révocation
  (niveau `NONE` prouvé par `wallet_kyc_level`) ; (5) le contrôle `scope_type = 'EVENT'` de `0098` est redondant
  avec la jointure de l'événement (test ajouté au cycle 2 de WP03, mutation : échec du test 16) ; (6) **`guardDecision`
  ne teste pas l'état `REVOKED`** (R-03 de WP06, qui a suivi le contrat) : une demande sur une identification déjà
  révoquée n'est pas refusée par la garde de décision, elle échoue à l'exécution (`CL063`, `409 CONFLICT_STATE`). Contrôle
  reporté vers la base, qui refuse ; test : `integration/kyc/revoke.spec.ts` (« déjà révoquée : 409 à la demande sans
  demande créée ; révoquée entre-temps : approbation FAILED CONFLICT_STATE ») ; mutation WP06 (a) : contrôle `REVOKED`
  retiré, test 6 échoue.
- **Mission qui les lève.** OP-N56 (mission 12b) pour (1) ; mission 11 (messages d'écran) pour (3) ; mission 13
  pour (4). **Conditions.** Preuve signée de la personne qui décide ; écran qui explique le `403` ; test de
  recharge sur deux portefeuilles.
- **Tests de borne.** `integration/kyc/revoke.spec.ts` (« identification posée par client : portée OPERATOR »,
  « demande falsifiée par le propriétaire »), `integration/kyc/create.spec.ts` (« 403 : client dont les
  portefeuilles sont seulement sur un autre événement »).
- **Report.** `PROMPTS-A-ENVOYER.md` (11, 12b, 13) et `PRD.md`. Fichiers à faire relire : `0096`,
  `kyc/kyc.service.ts`, `kyc/kyc-revocation-action.ts`.

### OP-N166 — Chaîne d'envoi des codes : limites (20 novembre 2026)

Décision du porteur du 20/11/2026 (code en mémoire) ; ADR-229. **Bloque la production : non** (les trois
fournisseurs sont des faux, refusés en production : c'est OP-N120 qui bloque).

- **Constats.** (1) Le code en attente de bascule n'existe qu'en mémoire du processus : un redémarrage perd la
  bascule, le festivalier redemande un code (décision du porteur). (2) Quand le plafond dur de 35 s tombe avant
  l'étape suivante (délais réglés au maximum, fournisseur lent), la chaîne s'arrête sans envoi de repli et sans
  essai noté en base : conforme à « 35 s au plus », signalé en relecture de WP10 (constat 2). (3) La mémoire est
  bornée à 1 000 entrées : la 1 001ᵉ efface la plus ancienne, qui ne se déclenche plus. (4) Un échec isolé sur 50
  en intégration (voir instabilités), vert à la relance.
- **Risque.** Un code non délivré dans ces cas ; le festivalier redemande (les bascules ne comptent pas dans les
  limites d'envoi).
- **Mission qui le lève.** Mission 12b (fournisseurs réels, mesure des délais réels de 10 s et 20 s).
  **Condition.** Délais mesurés avec les vrais fournisseurs, décision du porteur sur un essai noté au plafond.
- **Tests de borne.** `unit/customer-auth/otp-chain.spec.ts` (« plafond dur seul » : repli jamais appelé, code
  effacé à 35 000 ms ; « borne de 1 000 » ; mutation : retrait de `arm(entry, OTP_CODE_HARD_CAP_MS, …)`, 1 échec
  sur 19), `integration/customer-auth/otp-chain.spec.ts` (« arrêt pendant une chaîne »).
- **Report.** `PROMPTS-A-ENVOYER.md` (12b, 13) et `PRD.md`. Fichiers à faire relire : `otp-chain.ts`,
  `otp-providers.ts`, `bootstrap.ts`.

### OP-N167 — Commande `reissue-claim-codes` : limites (20 novembre 2026)

ADR-228. **Bloque la production : non** (commande d'exploitation sous accord écrit du porteur).

- **Constats.** (1) Le fichier contient des codes en clair : mode `0600`, jamais écrasé, jamais sur la sortie
  standard ; il doit être détruit après remise (procédure). (2) La commande écrit le fichier avant la base :
  tuée entre les deux, elle laisse un fichier sans valeur ; si l'issue du `COMMIT` est incertaine, le fichier est
  conservé et la relance est interdite sans vérification. (3) **Aucun test pour disque plein (`ENOSPC`) ni pour un
  `COMMIT` d'issue incertaine** : le code les traite, rien ne les exerce (relecture de WP08). (4) Le spec
  d'intégration est ignoré quand `SKIP_LATENCY` est posé (`jest.config.cjs`) : il ne tourne que dans l'étape en
  série de la CI (la course `CL065` est dans OP-N169).
- **Mission qui le lève.** Mission 13 (recette : procédure jouée sur un lot réel). **Condition.** Les deux cas
  (3) figés par test ; procédure exécutée de bout en bout sur un lot réel.
- **Tests de borne.** `integration/cli/reissue-claim-codes.spec.ts` (« fichier existant : jamais écrasé »,
  « base refusée : aucun fichier ne reste », « aucun code ailleurs que dans le fichier », « droits : cashless_app
  ne peut pas réémettre ») ; mutations : écriture du fichier après la base, retrait de `wx`, mode `0644`, codes sur
  la sortie standard, UID permutés (tous détectés).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 13) et `PRD.md`. Fichiers à faire relire :
  `apps/api/src/cli/reissue-claim-codes.ts`, `0097`, `post-roles.sql` §14.

### OP-N168 — Avis de solde provisoire : approximation assumée (20 novembre 2026)

ADR-230. **Bloque la production : non.**

- **Constat.** `wallet_pending_offline_notice` est vrai si l'événement n'est pas `CLOSED` et si au moins un
  terminal non révoqué a un accusé de snapshot sur ce grand livre plus récent que son dernier lot (ou sans lot).
  Approximations : tous les statuts de lot comptent (`REJECTED` inclus) ; le dernier lot est celui du terminal sur
  le grand livre du portefeuille ; les grands livres `ORGANIZER` et `OPERATOR_BILLING` rendent toujours faux.
- **Risque.** Un avis absent ou superflu ; jamais un solde modifié. Le faux `false` d'un lot d'un autre grand livre a
  été corrigé au cycle 2 de WP03.
- **Mission qui le lève.** Mission 13 (recette). **Condition.** Le porteur confirme l'approximation ou demande de
  l'affiner.
- **Tests de borne.** `tests_pending_offline_notice.sql` (mutations : retrait de `status <> REVOKED`, `>=`,
  `coalesce`, `status <> CLOSED`, filtre de grand livre, `scope_type`) et `integration/customer-app/me-10a.spec.ts`
  (« terminal révoqué ou événement CLOSED : l'avis reste faux »). Le comportement « tous statuts de lot comptent »
  n'a pas de test dédié cité par les notes : non établi.
- **Report.** `PROMPTS-A-ENVOYER.md` (10b, 13) et `PRD.md`.

### OP-N169 — Mineurs de la 10a (20 novembre 2026)

ADR-231. **Bloque la production : non.**

- **Constats.** Course `CL065` non testée (WP02) ; la personnalisation ne teste pas le cas d'un ancien code
  (WP07) ; `seed-demo` ne pose pas la version des codes (défaut 1 : refusé après une rotation) ; la version du secret
  est globale à la base, d'où l'étape en série de la CI (`claim-rotation`) ; les compteurs de consultation
  anonyme par adresse repartent à zéro à la rotation (la référence d'adresse dépend du secret, accepté au plan) ;
  lignes de plus de 100 caractères (reformatage à la fusion) ; import `reflect-metadata` inutile dans la commande
  (WP08) ; **`personalization.service.ts` n'a pas le contrôle applicatif de `claim_code_used_at`** (WP07) : un code déjà
  utilisé est refusé par la base seule (`CL020`, `MEDIA_ALREADY_HAS_CODE`), contrôle reporté vers la base ; test qui le
  fige : `packages/ledger-sql/tests/tests_claim_key_version.sql` (l. 298-299 : `claim_code_used_at` posé, puis
  `throws_ok` `CL020`) ; la personnalisation elle-même n'a pas de test du cas d'ancien code.
- **Mission qui les lève.** Mission 13. **Condition.** Tests figés et nettoyage au passage de la recette.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission 13) et `PRD.md`.

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. Clés, droits de la base, cryptographie,
codes en clair :

- `packages/ledger-sql/migrations/0096_kyc_functions.sql` (fonctions `DEFINER` d'identification et de révocation,
  règle de l'agent titulaire, ordre des contrôles) ;
- `packages/ledger-sql/migrations/0097_claim_code_key_version.sql` (version du secret, signatures versionnées,
  `reissue_claim_codes`, `reissuable_media`, `claim_media_reissuable`, `claim_key_version_max`, `associate_claim_code`
  qui libère l'ancienne ligne, numéro imprimé) ;
- `packages/ledger-sql/migrations/0098_pending_offline_notice.sql` et `0099_otp_channel_attempt.sql` (RLS forcée,
  clé composite, `UNIQUE (id, operator_id)` ajouté à `otp_challenge`, aucune colonne de code) ;
- `packages/ledger-sql/post-roles.sql` section 14 (rôle `cashless_claimadmin`, `EXECUTE` de `cashless_app`, droits
  de `otp_channel_attempt`) ; `roles.sql` n'a pas changé ; `packages/ledger-sql/src/migrate.ts` (mot de passe du
  rôle, refus en production) ;
- `apps/api/src/cli/reissue-claim-codes.ts` (codes en clair, fichier de sortie, rôle de la connexion) ;
- `apps/api/src/db/claim-admin-connection.ts` (connexion du rôle `cashless_claimadmin` et refus en production d'un rôle
  trop large, déplacés de la commande par le correctif d'intégration `f5299969` du 23/11/2026) ;
- `apps/api/src/kms/claim-hash.ts`, `config/config.ts` (`claimAdminSettings`, version du secret) et
  `media/claims/claims.service.ts` (refus de démarrage sur version) ;
- `apps/api/src/customer-auth/otp-chain.ts` (code en mémoire, plafond, effacement), `otp-providers.ts`,
  `otp-sender.ts` et `apps/api/src/processes/bootstrap.ts` (libellés de refus des trois faux) ;
- `apps/api/src/kyc/kyc.service.ts` et `kyc-revocation-action.ts` (portée, auteur de la révocation),
  `errors/redact.ts` (`id_last4`) ;
- `.github/workflows/ledger-tests.yml`, `tools/dev-db/env.sh`, `tools/dev-db/env.test.example` et
  `apps/gateway/test/support/disposable-databases.ts` (mot de passe et URL du rôle `cashless_claimadmin`, WP04) ;
- `apps/api/src/kyc/kyc.controller.ts` et `kyc/kyc-revocation.controller.ts` (contrôle de rôle et de portée des
  routes d'identification et de révocation) ;
- `apps/api/src/media/batches/claim-codes.service.ts` et `media/personalization/personalization.service.ts`
  (appels versionnés, remplacement d'un ancien code, `MEDIA_ALREADY_HAS_CODE`, empreintes) ;
- `apps/api/src/customer-auth/customer-auth.service.ts` et `customer-auth.module.ts` (câblage de la chaîne, lien du
  titulaire), `audit/audit.service.ts` (`KYC_VERIFIED`, `KYC_REVOKED`), `errors/sqlstate-map.ts` (`CL060` à `CL063`) ;
- `tools/contract-stability/contract-baseline.json` et les trois ajouts d'`openapi.yaml` (décision du porteur).

Exhaustivité revérifiée le 23/11/2026 par `git diff --name-only` de la base commune avec `main` : les autres fichiers
modifiés hors tests sont des fichiers de documentation, de lecture (`customer-app/me.service.ts`, `lost-media.service.ts`),
de câblage sans droit ni secret (`app.module.ts`, `kyc.module.ts`, `claims.dto.ts`) ou générés (`openapi.ts`, Dart).

### Tests de borne écrits avec la mission et ce qui reste non figé

Chaque test de borne ci-dessus est écrit dans le lot qui porte la limite ; mutations rejouées par les
relecteurs (voir `docs/passation-10a/preuves.md`). **Non figé, consigné comme limite :** (a) disque plein et
`COMMIT` d'issue incertaine de `reissue-claim-codes` (OP-N167) ; (b) « tous statuts de lot comptent » dans
`wallet_pending_offline_notice` (OP-N168) ; (c) course `CL065` (OP-N169) ; (d) `scope_type = 'EVENT'` de `0098`
prouvé seulement depuis le cycle 2 de WP03 ; (e) délais réels de 10 s et 20 s (faux seulement, minuteries
simulées) : mission 12b ; (f) auteur de la révocation non contrôlé par la base (OP-N165).

---

## 13. Mission 9c (rendu partiel en espèces au guichet) : consignation du 23/11/2026

**Domaine retiré par la mission B (ADR-309, 02/12/2026).** Le rendu partiel en espèces n'existe plus : OP-N173 à OP-N183
sont classés « sans objet » (une raison par point dans la vue d'ensemble) ; OP-N184 (lignes de plus de 100 caractères),
levé le 30/11/2026 et sans lien avec le domaine, reste inchangé.

Écrit par WP06 à partir des notes de lane de WP01 à WP05 (journal d'états de la mission), des comptes rendus de
relecture et des décisions du porteur du 23/11/2026. Mission Spec Kitty `remboursement-partiel-especes-01M84932`.
Décision : ADR-233 ; limites : ADR-234 (OP-N173 à OP-N184). OP-N170 et OP-N171 restent réservés au dossier du
back-office. **Preuves par FR, NFR, SC et contrainte** : `docs/passation-9c/preuves.md`. Aucun écart n'affaiblit la
sécurité : le cumul par portefeuille et le refus d'une `refund_policy` sans `channels` la renforcent. Aucun droit
nouveau pour `cashless_app`.

### Lots de la mission

| Lot | Contenu | Migrations et tests principaux |
|---|---|---|
| WP01 | Colonne `event.cash_partial_refund_enabled`, index partiel du cumul | `0100` ; `tests_cash_partial_refund.sql` |
| WP02 | Contrat : `refundPartialCash`, deux schémas, propriété d'`Event` et d'`EventUpdate`, baseline | `contract-additions-9b.spec.ts` ; `check.mjs` |
| WP03 | Réglages : catalogue, règle croisée `operator.cash_partial_refund_allowed` | integration/configuration/partial-refund-settings.spec.ts |
| WP04 | Cumul du jour du portefeuille et seconde personne | integration/media/partial-refund-threshold.spec.ts |
| WP05 | Opération `refundPartialCash` (contrôleur, service, audit) | integration/media/partial-cash-refund.spec.ts, partial-cash-refund-concurrency.spec.ts |
| WP06 | Spécification, ADR, points ouverts, preuves | aucun code |

### Décisions du porteur du 23/11/2026 (ADR-233)

Cumul par portefeuille (renforcement du choix initial par bracelet) ; bracelets anonymes acceptés, frais à chaque
rendu ; le partenaire autorise, l'organisateur active ; montant saisi débité, espèces remises nettes des frais ;
ajouts au contrat acceptés. `SPECIFICATION.md` §8.5 et §17 amendés sans changer le numéro de version.

### Limites et écarts (ADR-234)

Chaque entrée : **Bloque la production : non.** Mission qui la lève et condition dans le tableau de la section 2.

- **OP-N173.** WP04 : un `REVERSAL` d'un rendu partiel n'est pas déduit du cumul (choix prudent, seuil atteint plus
  vite). Test de borne : partial-refund-threshold.spec.ts (somme exacte du brut des rendus). **Condition de levée :**
  décision du porteur de déduire les annulations, avec test.
- **OP-N174.** Limite L2 : les espèces dues ne sont pas rendues par ce chemin. **Absence de test assumée** (absence de
  fonction) ; `refundCashDue` reste la seule voie (C-002).
- **OP-N175.** WP03 (relecture) : pas de message localisé propre pour `operator.cash_partial_refund_allowed`.
  Test de borne : partial-refund-settings.spec.ts (« sans autorisation du partenaire : 422 »).
- **OP-N176.** WP05 : `422 WALLET_BLOCKED` absent de la description de `refundPartialCash` (`interfaces.md` le
  donne). Test : partial-cash-refund.spec.ts (« portefeuille bloqué : 422 WALLET_BLOCKED »). Le contrat est gelé :
  tout ajout est rétrocompatible et signalé au porteur avant.
- **OP-N177.** WP05 : `refund_policy` sans `channels` refusée (renforcement). Test :
  partial-cash-refund.spec.ts (« politique fermée ou sans canal CASH : même refus »).
- **OP-N178.** WP05 : pas de contrôle explicite du mode `TOPUP_DESK` (comme le guichet de retour) ; la session
  ouverte exigée n'existe que pour ce mode, ce qui évite un `DEVICE_MODE_NOT_ALLOWED` hors contrat. Test :
  partial-cash-refund.spec.ts (« terminal sans session de caisse ouverte : 409 »).
- **OP-N179.** WP05 : phases d'événement tenues par la matrice du moteur (`status-matrix.ts`), non par le code de
  l'opération ; aucun contrôle ajouté, donc aucune mutation possible dans le code du lot. Test :
  partial-cash-refund.spec.ts (« phase de l'événement refusée : 422 ; phase permise (clôture) »). **Condition de
  levée :** décision du porteur d'un contrôle de phase propre à l'opération.
- **OP-N180.** WP05 (relecture) : tests absents « paiement suivant accepté » (US1, le bracelet ACTIVE et le solde
  sont relus seulement) et `VENDOR` explicite. **Absence assumée.**
- **OP-N181.** WP05 (relecture) : mutation du verrou `lockWalletPaidBalance` détectée 4 fois sur 5 seulement. Test :
  partial-cash-refund-concurrency.spec.ts (20 envois, exactement 10 rendus ; 20 envois sur deux bracelets,
  maximum 5 000, exactement 5). Le verrou du bracelet suffit à une file unique par bracelet ; seul le cas de deux
  bracelets du même portefeuille exerce le verrou du portefeuille.
- **OP-N182.** WP01 et WP04 : le plan retenu par le planificateur n'est mesuré que sur 73 lignes (index
  `journal_transaction_ledger_id_occurred_at_idx`) ; l'index partiel n'est pris qu'en forçant les réglages.
  Test de borne : `tests_cash_partial_refund.sql` (existence de l'index), qui ne prouve pas son choix à volume
  réel.
- **OP-N183.** WP04 : filtre `p.amount > 0` défensif, sa mutation ne fait échouer aucun test ; juste puisque les
  débits du portefeuille payé sont positifs. **Absence assumée.**
- **OP-N184.** Lignes de plus de 100 caractères dans plusieurs fichiers du lot (reformatage à la fusion).
- **Faits consignés sans OP.** (a) WP03 : la création d'événement ignore `cash_partial_refund_enabled`
  (`EventCreate` inchangé, défaut `false` conservé ; test partial-refund-settings.spec.ts, « la création ne peut pas
  activer le réglage »). (b) WP04 : écart à `interfaces.md`, paramètre `ledgerId` ajouté aux signatures de
  `partialRefundDayTotal` et de `requireApprovalOverDailyCumul` (index partiel en tête `ledger_id`), accepté par
  l'orchestrateur ; WP05 passe le grand livre du terminal ; test : partial-refund-threshold.spec.ts (« le grand livre
  filtre »).
- **Mission qui les lève.** 11, 12 et 13 selon le tableau de la section 2. **Report.** `PROMPTS-A-ENVOYER.md` (11,
  12, 13) et `PRD.md`.

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. Droits de la base, argent, contrat :

- `apps/api/src/media/lifecycle/partial-refund.service.ts` (ordre des verrous, cumul, droits, frais, écriture de la
  caisse) ;
- `apps/api/src/media/lifecycle/partial-refund-threshold.ts` (cumul du jour du portefeuille, seconde personne, lu sous
  le verrou du solde payé) ;
- `packages/ledger-sql/migrations/0100_event_cash_partial_refund.sql` (colonne, index partiel, aucun `GRANT`) ;
- `apps/api/src/configuration/bounds-validator.ts` (règle croisée `operator.cash_partial_refund_allowed`) ;
- `apps/api/src/configuration/settings-catalog.ts` (matrice des droits de réglage : `setBy` `OPERATOR_ADMIN` pour
  `cash_partial_refund_allowed`, `ORGANIZER_ADMIN` pour `cash_partial_refund_enabled`) ;
- `packages/contracts/openapi.yaml`, `tools/contract-stability/contract-baseline.json` et le test de gel
  `apps/api/test/unit/contracts/contract-additions-9b.spec.ts` (décision du porteur).

Exhaustivité revérifiée le 23/11/2026 par `git diff --name-only $(git merge-base main HEAD)..HEAD` : les autres
fichiers modifiés hors tests et documentation sont de câblage sans droit ni secret
(`partial-refund.controller.ts`, `return.module.ts`, `audit.service.ts` : une valeur d'union,
`MEDIA_PARTIAL_CASH_REFUNDED`), de configuration d'essai (`jest.config.cjs`, `.github/workflows/ledger-tests.yml` :
étape seule de la concurrence) ou générés (`packages/contracts/generated/openapi.ts`, fichiers Dart de
`packages/contracts/dart/`).

### Tests de borne écrits avec la mission et ce qui reste non figé

Mutations rejouées par les relecteurs (voir `docs/passation-9c/preuves.md`). **Non figé, consigné comme limite :**
(a) OP-N180 ; (b) OP-N181 ; (c) OP-N182 ; (d) OP-N183 ; (e) OP-N174.

## 14. Dossier de design du back-office : consignation du 24/11/2026

Numéros réservés le 23/11/2026 et consignés le 24/11/2026, au reversement du dossier
(`docs/DOSSIER-DESIGN-BACKOFFICE.md`, copie du document de travail en ligne).

- **OP-N170.** Manques 1, 2, 3, 5, 6 et 8 du dossier (« Manques de l'API »), vérifiés absents de `openapi.yaml` le
  23/11/2026. Le dossier les rangeait sous OP-N164, numéro repris entre-temps par la mission 10a. Levée : mission 11b. **Levé le 25/11/2026** (ADR-235 ; fiche au §15).
- **OP-N171.** Manque 7 : pas de parcours d'invitation d'une personne du personnel ; sa création exige `issuer` et
  `subject` OIDC. Lié au choix du serveur d'identité (PRD §4). Levée : mission 12b.

---

## 15. Mission 11b (routes serveur du back-office) : consignation du 25/11/2026

Écrit par WP11 à partir des notes de lane de WP01 à WP10 (journal d'états de la mission), des comptes rendus de relecture
et des décisions du porteur des 24 et 25/11/2026. Mission Spec Kitty `routes-backoffice-01M86KT6`. Décisions :
ADR-235 ; limites : ADR-236 (OP-N185 à OP-N198). **OP-N170 levé.** OP-N171 (invitation du personnel) reste à la mission
12b. **Preuves par FR, NFR, SC et contrainte** : `docs/passation-11b/preuves.md`. **Note aux équipes** :
`docs/passation-11b/note-equipes.md`. Aucun écart n'affaiblit la sécurité sans décision du porteur ; les renforcements sont
dans ADR-235. **Droits nouveaux de `cashless_app`**, nommés dans ADR-235 : `SELECT` sur `sale_overview`,
`anomaly_overview`, `phone_model` ; `EXECUTE` sur `classify_anomaly`, `anomaly_classifiable`, `normalize_phone_model`,
`set_device_model`.

### Lots de la mission

| Lot | Contenu | Migrations et tests principaux |
|---|---|---|
| WP01 | Classement d'anomalie (`classify_anomaly`), modèles de téléphone, `set_device_model`, droits (D4) | `0101` ; `post-roles.sql` § 15 ; `tests_backoffice_writes.sql` |
| WP02 | Vues `sale_overview` et `anomaly_overview`, index des ventes | `0102` ; `post-roles.sql` § 16 ; `tests_backoffice_read_views.sql` |
| WP03 | Contrat : 11 opérations, schémas, `device_model`, `nfc_level`, baseline | `contract-additions-9b.spec.ts` ; `check.mjs` |
| WP04 | `x-roles` sur 226 opérations, garde de présence | `x-roles.test.mjs` ; `check.mjs` |
| WP05 | Profil du personnel `GET /staff/me`, balayage d'isolement | `staff-profile.spec.ts` ; `backoffice-isolation.spec.ts` |
| WP06 | Ventes (liste, détail, pagination, latence) | `sales.spec.ts`, `sales-pagination.spec.ts`, `sales-latency.spec.ts` |
| WP07 | Anomalies (liste, classement) | `anomalies.spec.ts`, `anomalies-classification.spec.ts`, `anomalies-concurrency.spec.ts` |
| WP08 | Recherche (bracelet, portefeuille, numéro), débit, audit | `search.spec.ts`, `search-customer.spec.ts`, `search-rate-limit.spec.ts` |
| WP09 | Modèles de téléphone, niveau NFC, `device_model` des terminaux | `phone-models.spec.ts`, `phone-models-devices.spec.ts` |
| WP10 | Matrice de fidélité de `x-roles` | `x-roles-matrix.spec.ts` |
| WP11 | Spécification, ADR, points ouverts, preuves | aucun code |

### Décisions du porteur (ADR-235)

D1 à D10 du 24/11/2026 (types classables tenus par la base, modèle déclaré par le terminal, matrice échantillon, retrait du
droit direct de clore une anomalie, audit sans numéro, table de plateforme, aucun code d'erreur nouveau). Du 25/11/2026 :
libellé fixe de la plateforme, ventes sans attribution exclues, `x-roles` alignés sur le code (3 rôles retirés), gel
`contract-additions-9b.spec.ts` retouché au plus juste, `x-roles.test.mjs` en CI. `SPECIFICATION.md` §12.2 et §15 amendés
le 24/11/2026 **sans changer le numéro de version**. **Contradiction §12.2 :** le schéma compte 23 types, le tableau en
listait 22 (et non 21 comme le disait `research.md`) : seul `PSP_TOPUP_NOT_CREDITED` manquait, `CASH_TOPUP_OVER_LIMIT`
y figurait déjà ; le schéma prime (§0.3), aucun type ajouté ni retiré de la base (C-005).

### Limites et écarts (ADR-236)

- **OP-N185.** Résolutions d'argent reportées, **type par type** : les 13 types non classables sont `OFFLINE_SHORTFALL`,
  `VOID_CONFLICT`, `ONLINE_CONFIRMED_MISSING`, `NON_COMPLIANT_OPERATION`, `LATE_OFFLINE_SYNC`, `PSP_MISMATCH`,
  `PSP_TOPUP_OVER_LIMIT`, `PSP_TOPUP_NOT_CREDITED`, `EDGE_REPLAY_FAILED`, `LATE_CHARGEBACK`, `PERIOD_CLOSED_OPERATION`,
  `CASH_TOPUP_OVER_LIMIT` et `SEQ_GAP` (levé par `waiveSeqGap`, deux personnes, qui garde sa voie). `PSP_TOPUP_NOT_CREDITED` :
  remboursement au payeur hors plateforme (OP-N82). `CASH_TOPUP_OVER_LIMIT` : se clôt au rendu (`refund_cash_due`).
  Le refus est testé (`anomalies-classification.spec.ts`). Condition de levée : une route de résolution par type, avec
  écriture au grand livre et seconde personne si la politique l'exige.
  **26/12/2026 (ADR-433), à lever en partie par AL** : `OFFLINE_SHORTFALL`, `LATE_OFFLINE_SYNC` et `NON_COMPLIANT_OPERATION`.
  Le `CHECK` compte aujourd'hui 12 types non classables (`LATE_CHARGEBACK` et `CASH_TOPUP_OVER_LIMIT` retirés, ADR-309 ;
  `ISSUANCE_COVERAGE_GAP` ajouté). Après AL restent neuf : `VOID_CONFLICT`, `ONLINE_CONFIRMED_MISSING`, `PSP_MISMATCH`,
  `PSP_TOPUP_OVER_LIMIT`, `PSP_TOPUP_NOT_CREDITED`, `EDGE_REPLAY_FAILED` (V2), `PERIOD_CLOSED_OPERATION`, `ISSUANCE_COVERAGE_GAP`
  et `SEQ_GAP` (qui garde sa voie, `waiveSeqGap`).
- **OP-N186.** Modèle déclaré, non vérifié. Test : `phone-models-devices.spec.ts` (« C-003 : valeur inconnue, mal formée ou
  énorme : toujours enrôlé, jamais 4xx »). Condition : attestation du terminal portant le modèle, ou limite acceptée.
- **OP-N187.** Matrice par échantillon (D3). **Chiffres** : 1 281 appels, 186 opérations jouées, 7 rôles du personnel
  (note de lane de WP10, ~25 s) au lieu des ~470 de D3 ; 99 opérations sans rôle déclaré abouti en 2xx (un rôle déclaré
  recevant un 403 autre que `FORBIDDEN` y passerait sans bruit) ; `initiatePspTopup`, `getPspTopup`, `cancelPspTopup` non
  jouées (401 de la garde du terminal ; preuve restante : `topup-isolation`). Trois dérives trouvées par la matrice
  (`listCashSessions`, `setOrganizerOfflinePolicy`, `setEventOfflinePolicy`) alignées sur le code le 25/11/2026 :
  renforcement, voir ADR-235. Condition : matrice complète à la recette.
- **OP-N188.** Huit opérations sans route : voir la ligne du tableau. Test : `x-roles.test.mjs` (la liste est explicite ; une
  opération qui n'est plus douteuse doit en sortir).
- **OP-N189.** Débit par personne ; audit sans numéro. Tests : `search-rate-limit.spec.ts`, `search-customer.spec.ts`
  (« NFR-006 : le numéro n'apparaît ni en audit, ni en journal, ni en réponse en clair »).
- **OP-N190.** Niveau NFC sans historique ; `nfcLevelFor(client, manufacturer?, model?)` asynchrone avec client SQL
  (WP09), contre `nfcLevelFor(manufacturer?, model?)` de `interfaces.md` §4. Le commentaire de `TenantTx.withoutTenant`
  (seul usage prévu : fonction `SECURITY DEFINER`) est devenu inexact : `PhoneModelsService.read` l'emploie pour lire
  `phone_model`, car `cashless_platform` n'a pas `SELECT` sur cette table (D9).
- **OP-N191.** Nom affiché de la plateforme (décision du porteur du 25/11/2026) : le vrai nom reste à lire par une voie
  autorisée (fonction `SECURITY DEFINER` hors `0101` et `0102`, ou module chargé par `AppModule`). Pas d'ADR propre : écart
  fonctionnel, non de sécurité (mais cité dans ADR-236).
- **OP-N192.** Ventes sans `sale_attribution` : exclues de la liste (`sales.spec.ts`, « vente sans attribution (canal nul) :
  absente de la liste, et la page reste conforme » ; mutation : 6 tests rouges), `404` pour le détail (relecture de WP06,
  cycle 4 : mutation, 1 rouge). Le contrat reste inchangé (`channel` requis).
- **OP-N193.** `SET LOCAL enable_sort = off` : contournement du planificateur, dépend des statistiques, à réévaluer si la
  volumétrie change. Chemin rapide `REVERSED` : teste `EXISTS sale_attribution` tandis que la vue teste `channel IS NOT
  NULL` (équivalent tant que `channel` est non nul en table). Forme en deux temps : `IN (sous-requête)` mesurait 900 ms,
  `= ANY(ARRAY(...))` environ 37 ms. `REVERSED` combiné à `merchant_id`, `pos_id`, `vendor_id` ou `MERCHANT_ADMIN` : requête
  générale, non mesurée. Le test de plan de `sales-latency.spec.ts` garde son propre SQL pour les annulées.
- **OP-N194 (levé le 25/11/2026).** Tests ajoutés avant la fusion, sans code de production, chacun avec sa mutation rejouée
  puis annulée : (1) `sales-pagination.spec.ts`, « deux événements du même partenaire : aucune vente de l'autre, pages
  pleines, has_more exact » (retrait de `t.event_id = $1` de la CTE de `reversedQuery` : 8 tests rouges dans le fichier, dont
  celui-ci) ; (2) `sales.spec.ts`, « hors portée : 404 » : aucun identifiant de A dans le corps de l'erreur de la liste
  sans filtre et du détail (détail de l'erreur qui rend un identifiant de commerçant de A : rouge) ; (3)
  `search-customer.spec.ts`, « PLATFORM_ADMIN rattaché à un partenaire : 403 quand même, sans audit » (`PLATFORM_ADMIN` ajouté
  à `CUSTOMER_ROLES` : rouge ; la base refuse de rattacher ce rôle, le test le rattache en contournant le déclencheur avec
  `session_replication_role = replica`) ; (4) `consignation.spec.ts` couvre OP-N185 à OP-N198 et ADR-235, ADR-236.
- **OP-N195.** NFR-001 : `searchMedia` mesuré à 30 ms de p95 sur 200 000 bracelets (note de lane de WP08 ; test de
  `search.spec.ts` écarté par `SKIP_LATENCY`, à rejouer hors `SKIP_LATENCY` avant la clôture) ; `getWalletOverview`,
  `searchCustomerByPhone`, `listAnomalies` : **non établi**.
- **OP-N196.** `classify_anomaly` : l'auteur vient de la session (test, corps, en-tête et paramètre forgés ignorés) ; la base
  ne vérifie pas son partenaire ; seule `cashless_app` peut exécuter la fonction. Test : `anomalies-classification.spec.ts`
  (« l'auteur est toujours la personne de la session »). Condition : contrôle de l'auteur dans la fonction.
- **OP-N197.** Écarts de forme et de documentation, sans effet sur la sécurité : (a) les erreurs `CL066` à `CL069` sont
  traduites dans `anomalies.service.ts` et non dans `sqlstate-map.ts`, dont l'en-tête (et celui de `0101`) dit « lot
  WP07 » : corriger le commentaire de `0101` n'est pas permis (migration existante), cette note en tient lieu ;
  (b) `reason: ANOMALY_KIND_NOT_CLASSIFIABLE` est une extension de premier niveau du `422`, pas « dans le détail » comme le
  disait `interfaces.md` ; (c) `media_id` sort dans `Anomaly` (conforme au contrat) ; `detail` et `ledger_id` ne sortent pas ;
  (d) `searchMedia` rend `400` (contrat) et non `422` (prompt de T029) ; un code imprimé mal formé rend une liste vide ;
  (e) `GET /staff/me` d'une personne sans rôle actif répond `200` avec `assignments` vide ; (f) `contracts/backoffice-routes.md`
  dit 230 entrées de référence au 24/11/2026, WP04 en compte 226 annotées et 8 douteuses : écart de décompte non expliqué ;
  (g) **anomalie sans grand livre (`ledger_id IS NULL`, signal de sécurité d'un bracelet sans portefeuille) : seul
  `OPERATOR_ADMIN` du partenaire la lit et la classe** ; `ORGANIZER_ADMIN` ne la voit pas dans la liste et reçoit `404` au
  classement (analyse F3, `anomalies.spec.ts`, `anomalies-classification.spec.ts`) ; elle n'a ni événement, ni montant, ni devise.
- **OP-N198.** Lignes de plus de 100 caractères : 21 lignes de commentaire de WP07 et 42 lignes de WP08 (relectures).

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. Clés, droits de la base, cryptographie, donnée personnelle :

- `packages/ledger-sql/post-roles.sql` § 15 et § 16 (retrait de `UPDATE (status, resolution_tx_id)`, `GRANT` de
  `cashless_app`, `REVOKE` sur les vues) ;
- `packages/ledger-sql/migrations/0101_anomaly_classification_phone_models.sql` (cinq fonctions `SECURITY DEFINER`,
  `search_path = public, pg_temp`, contraintes de classement, verrou `FOR UPDATE`) et
  `packages/ledger-sql/migrations/0102_backoffice_read_views.sql` (vues `security_invoker`, index) ;
- `apps/api/src/search/search-scope.ts` (portée de la recherche, hors portée = vide ou `404`) et
  `apps/api/src/search/search-rate-limit.ts` (débit compté en base sur l'audit) ; `apps/api/src/search/search.service.ts`
  et `phone-mask.ts` (numéro de téléphone : jamais en audit, masqué en réponse) ;
- `apps/api/src/anomalies/anomalies.service.ts` et `anomaly-scope.guard.ts` (portée, auteur de la session, traduction des
  erreurs `CL066` à `CL069`) ;
- `apps/api/src/devices/phone-models/phone-models.service.ts` (connexion de plateforme, `withoutTenant`),
  `declare-device-model.ts` (sous `SAVEPOINT`, C-003), et les retouches de `enrollment.service.ts` et
  `heartbeat.controller.ts` (chemins d'authentification des terminaux) ;
- `apps/api/src/sales/sales.service.ts` (filtre de portée du commerçant dans la requête, `enable_sort = off`) ;
- `apps/api/src/staff-profile/staff-profile.service.ts` (profil de l'appelant seulement) ;
- `packages/contracts/openapi.yaml`, `tools/contract-stability/contract-baseline.json` et
  `tools/contract-stability/x-roles/roles.json` (table des rôles déclarés, source de la matrice) ; le test de gel
  `apps/api/test/unit/contracts/contract-additions-9b.spec.ts` (retouche de WP04 et de WP10, exemption `x-roles`).

Exhaustivité revérifiée le 25/11/2026 par `git diff --name-only $(git merge-base HEAD feat/routes-backoffice)..HEAD` : les
autres fichiers modifiés hors tests et documentation sont de câblage sans droit ni secret (modules et contrôleurs,
`audit.service.ts` : cinq valeurs d'union, `config.ts` : `STAFF_PHONE_SEARCH_PER_MINUTE`), de configuration d'essai
(`jest.config.cjs`, `ledger-tests.yml`, `package.json` : `check:stability`) ou générés (`packages/contracts/generated/`,
`packages/contracts/dart/`).

### Tests de borne écrits avec la mission et ce qui reste non figé

Mutations rejouées par les relecteurs (voir `docs/passation-11b/preuves.md`). **Non figé, consigné comme limite :**
OP-N185, OP-N187, OP-N188, OP-N190, OP-N191, OP-N193, OP-N195, OP-N197.

## 16. Mission 12b-1 (adaptateurs des fournisseurs déjà choisis) : consignation du 27/11/2026

Écrit par WP13 à partir des notes de lane de WP01 à WP12 (journal d'états de la mission, `status.events.jsonl`), des comptes
rendus de relecture (`tasks/WPxx-*/review-cycle-N.md`) et des décisions du porteur du 26/11/2026. Mission Spec Kitty
`adaptateurs-fournisseurs-choisis-01M8BXJA`. Décisions : ADR-237 ; PayDunya : ADR-238 ; attestations : ADR-239 ; limites :
ADR-240 (OP-N199 à OP-N212). **Preuves par FR, NFR, SC et contrainte** : `docs/passation-12b-1/preuves.md`. **Note aux
équipes et au porteur** : `docs/passation-12b-1/note-equipes.md`. Comparaison aux documentations d'Android et d'Apple :
`docs/passation-12b-1/attestations-comparaison.md`. **Aucune migration, aucun `.sql` généré modifié (C-006), aucun droit
nouveau de la base.**

**Libellés « 12b » précisés (T056), rien d'effacé.** « 12b-1 » nomme ce que cette mission livre : adaptateurs conformes de
Wave, PayDunya et Stripe, coffre AWS Secrets Manager (secrets des PSP), AWS KMS (cinq ports), copie S3 Object Lock des
scellements, garde de production par service, commande d'essai par service. « 12b » (reste) nomme ce que la 12b-1 ne livre
pas : Orange Money (documentation non publique, D1), fournisseurs OTP (WhatsApp, SMS), serveur d'identité OIDC (OP-N56,
OP-N171), signature NXP (OP-N46), matériel de clés de la passerelle (OP-N100, OP-N101, OP-N113), notificateur d'alertes
(OP-N132), secrets applicatifs dans le coffre (OP-N154), clé de l'IBAN par le KMS (OP-N150), autorité des terminaux et
signataire des jetons d'appareil (OP-N73), banque. **Levés côté code, en attente de l'essai réel** (le point n'est retiré
qu'après l'essai et la PR qui lève la garde) : OP-N41 (service de clés, cinq ports), OP-N89 (signature et clés de contenu
des snapshots), OP-N131 (copie externe des scellements), et la partie « adaptateurs Wave, PayDunya, Stripe et coffre des
secrets des PSP » d'OP-N81. OP-N82 : inchangé (le remboursement au payeur reste hors plateforme, D5).

### Lots de la mission

| Lot | Contenu | Tests principaux (sous `apps/api/test/`) |
|---|---|---|
| WP01 | Socle : `axios` 1.21.1 et SDK AWS 3.1172.0 épinglés, client HTTP commun (délai, essais bornés, journal sans secret), réglages, garde réseau des tests | `unit/psp/psp-http.spec.ts`, `support/no-external-network.ts` |
| WP02 | Port PSP à deux verdicts (`NOTIFICATION`, `SIGNAL`), signature HMAC paramétrée | `unit/psp/hmac-signature.spec.ts`, `unit/psp/fake-signal-psp-adapter.spec.ts` |
| WP03 | Réception d'un signal, relecture asynchrone, litige Stripe relu | `integration/topups/signal-relecture.spec.ts`, `integration/topups/dispute-relecture.spec.ts`, `unit/webhooks/after-response.spec.ts` |
| WP04 | Contrat D9 : `receivePspWebhook` en formulaire, description par fournisseur | `unit/contracts/receive-psp-webhook-12b1.spec.ts`, `unit/contracts/contract-additions-9b.spec.ts` |
| WP05 | Adaptateur Wave | `unit/psp/wave/wave-adapter.spec.ts` |
| WP06 | Adaptateur PayDunya | `unit/psp/paydunya/paydunya-adapter.spec.ts` |
| WP07 | Adaptateur Stripe | `unit/psp/stripe/stripe-adapter.spec.ts` |
| WP08 | Coffre AWS Secrets Manager | `unit/psp/aws/secrets-manager-store.spec.ts` |
| WP09 | AWS KMS (cinq ports) et copie S3 Object Lock | `unit/kms/aws/aws-kms.spec.ts`, `unit/sealing/s3-seal-copy.spec.ts` |
| WP10 | Garde de production par service, sélection faux / réel | `unit/external-services/production-enabled.spec.ts`, `unit/production-guard.spec.ts`, `unit/processes.spec.ts`, `integration/topups/real-adapters-credit.spec.ts` |
| WP11 | Commande d'essai par service | `unit/external-services/trial/trial.spec.ts` |
| WP12 | Attestations Android et Apple comparées aux documentations | `unit/attestation/android.spec.ts` |
| WP13 | Consignation, preuves, note aux équipes | `integration/invariants-cloture/consignation.spec.ts` |

### Retouches hors carte relevées (notes de lane)

WP02 (compilation, signature de `PspSecretBinding` et verdicts) : `webhook-verifier.ts`, `webhook-intake.service.ts`,
`psp-topup-poller.worker.ts`, `psp-topups.service.ts`, `psp-simulation.service.ts` et des tests de `integration/webhooks/` ;
le refus provisoire de `SIGNAL` dans `webhook-verifier.ts` a été remplacé par WP03. WP03 : `rejections.spec.ts`,
`verifier.spec.ts`, `event-dispatcher.ts` (résolution du litige, à surveiller à la fusion), `dispute-relecture.spec.ts` et
`unit/webhooks/after-response.spec.ts` (nouveaux, hors `owned_files`). WP04 : `tools/contract-stability/check.test.mjs`
(313 entrées admises) et `contract-additions-9b.spec.ts` (trois pointeurs D9 exacts). WP07 : `psp-adapter.port.ts`
(méthode facultative `resolvePaymentReference`). WP10 : `kms/aws/aws-kms-client.ts` (nouveau), `processes.spec.ts`,
`crypto-production.spec.ts`, `psp-production.spec.ts`, et les marques de `s3-seal-copy.ts`, `paydunya-adapter.ts`,
`aws-kms.ts`. WP12 : `android-key-attestation.ts` (exception, cycle 2). `contracts/psp-fournisseurs.md` (tableau :
`attempt_acknowledged`, litige, session `open` après un refus) est corrigé par l'orchestrateur, non par WP13.

### Écarts qui renforcent la sécurité, faits puis consignés (règle 1 de `CLAUDE.md`)

Détail dans ADR-237. Corps brut d'un signal non conservé (WP03) ; session Stripe d'une autre recharge : `UNKNOWN`, `cancel`
vrai seulement si la session est `expired`, relevé de plus de 100 pages en erreur, jamais tronqué (WP07) ; recherche Wave
filtrée sur la référence, reprise à montant et devise égaux, relevé borné à 31 jours (WP05) ; secret PayDunya dont
`notification` diffère de `credentials.master_key` refusé `REF_INVALID` (WP08, analyse L4) ; refus d'un faux au niveau des
fabriques de production et marques sur les six adaptateurs (WP10) ; sortie de la commande d'essai refusée si elle porte une
valeur lue, une référence ou un compartiment (WP11) ; `AWS_ENDPOINT_URL` et adresses de PSP non `https` refusés en
production (WP01).

### Limites et écarts (ADR-237 à ADR-240)

- **OP-N199.** Preuve d'origine PayDunya fixe (D2). **Écart de sécurité décidé par le porteur le 26/11/2026.** Risque : qui
  connaît le SHA-512 de la clé maître (ou lit une notification passée) forge un signal ; l'effet est borné à une relecture
  authentifiée au plus par recharge et par minute et par processus (`CONFIRM_MIN_INTERVAL_MS`), sans montant ni crédit.
  Compensations : le signal ne porte ni montant ni devise ; le crédit n'a lieu que sur `getStatus` (appel à
  `checkout-invoice/confirm/{token}` avec les clés de la configuration), au montant confirmé, devise de la configuration (XOF) ;
  comparaison du hash à temps constant. **Tests de borne** : `paydunya-adapter.spec.ts` (« borne OP PayDunya (D2) » : « un signal
  valide ne porte aucun montant, aucune devise, aucune carte », « signal « completed » mais confirmation pending : rien n'est
  PAID »), `signal-relecture.spec.ts` (« 100 signaux d'identifiants distincts : une relecture (borne par minute), un seul
  crédit », « signal valide mais montant différent chez le PSP : aucune écriture, anomalie PSP_MISMATCH », « signal à preuve
  fausse : 401, rien conservé, aucun appel à getStatus »), `real-adapters-credit.spec.ts` (PayDunya). Condition de levée :
  PayDunya signe son contenu ; réexamen à l'essai réel.
- **OP-N200.** Carte PayDunya non créditée (D7). Conséquence : le festivalier qui paie par carte via PayDunya voit sa recharge
  « reçue, non créditée » et une anomalie est ouverte ; remboursement hors plateforme (OP-N82). Tests :
  `paydunya-adapter.spec.ts` (« carte jamais déclarée 3-D Secure (D7) »), `real-adapters-credit.spec.ts` (« PayDunya : 100
  signaux identiques, une relecture, aucun crédit (carte sans 3-D Secure, D7) »). Condition de levée : l'essai en bac à sable
  montre une preuve 3-D Secure dans la confirmation ; décision du porteur.
- **OP-N201.** PayDunya sans relevé ni annulation. Test : `paydunya-adapter.spec.ts` (« sans appel : non annulé, relevé non pris
  en charge »). Le rapprochement « grand livre = relevé » ne voit aucune ligne PayDunya : à faire à la main (anomalies PSP
  existantes, OP-N82).
- **OP-N202.** Exception Android. Risque : un certificat intermédiaire ou racine expiré, sous la racine d'usine Google
  `f92009e853b6b045` (reconnue par le SHA-256 de sa clé publique, `GOOGLE_FACTORY_ROOT_SPKI_SHA256`), est accepté ; sont
  inchangés : chaîne vérifiée cryptographiquement, racine configurée, liste de révocation, validité de la feuille, début de
  validité futur refusé. Le certificat racine lui-même est exempté de sa date de fin (il est dans la racine exemptée). Une chaîne
  qui porte l'extension de provisionnement RKP est censée n'avoir aucune exception (plus strict que la décision) : **aucun test
  ne le prouve** (mutation survivante) et l'OID reste à confirmer à l'essai. Tests de borne : `android.spec.ts` (« exception des
  certificats d'usine expirés (racine Google f92009e853b6b045 seule) » : intermédiaire expiré accepté, feuille expirée refusée,
  pas encore valide refusé, certificat révoqué refusé). Test manquant : une chaîne RKP expirée sous la racine d'exception est
  refusée (à écrire en mission 12 dans `apps/api/test/unit/attestation/android.spec.ts`, hors carte de WP13). **Décision du
  porteur : 27/11/2026** : ne bloque pas la production.
- **OP-N203.** Apple : contrôle de `apple_validation_category_01` et `apple_bundle_version_01` reporté en mission 12 avec un vecteur
  réel d'Apple (décision du porteur du 26/11/2026). **Décision du porteur : 27/11/2026** : ne bloque pas la production ; écart ouvert jusqu'à la mission 12. Test de borne manquant : à écrire en mission 12
  (`apps/api/test/unit/attestation/ios.spec.ts`, hors carte) ; en attendant, `consignation.spec.ts` échoue si le code de
  `ios-app-attest.ts` lit ces extensions sans que cette fiche soit mise à jour.
- **OP-N204.** Wave sans clé d'idempotence. Tests : `wave-adapter.spec.ts` (« délai à la création : recherche, une seule
  création, session ouverte rendue », « délai et aucune session trouvée : erreur, jamais de seconde création », « recherche :
  ignore une session d'une autre référence (getStatus et cancel) »).
- **OP-N205.** Bornes en mémoire de chaque processus (`PspStatusConfirmer.lastRun`, `CONFIRM_MEMORY_MAX` 10 000 ;
  `StripePspAdapter.expiryByTopup`, 5 000 entrées, clé d'idempotence de Stripe gardée 24 h). Avec N instances, la borne devient N
  relectures par minute et par recharge ; un redémarrage perd `expires_at` : une reprise après redémarrage dans les 24 h peut
  alors envoyer la même `Idempotency-Key` avec un autre corps, ce que Stripe refuse en `idempotency_error` (commentaire de
  `expiresAtSeconds` dans `stripe-adapter.ts`) ; effet non essayé contre le vrai Stripe. Tests :
  `signal-relecture.spec.ts` (« deux signaux de la même recharge à 1 s d'écart : une seule relecture »),
  `stripe-adapter.spec.ts` (« expires_at stable pour un même pspTopupId : reprise = même corps, même clé »). Le multiplicateur
  d'instances n'est pas testé (limite de méthode).
- **OP-N206.** « À confirmer à l'essai » (constantes commentées dans les adaptateurs) : **Wave** : statuts hors documentation,
  forme exacte de l'erreur `{code, message}`, type des montants du relevé, signature des requêtes (`t + corps`, doc silencieuse sur
  le chemin pour un `GET`) ; **PayDunya** : échéance de facture 30 min (`PAYDUNYA_INVOICE_TTL_MS`), statuts `cancelled` et `failed`,
  devise XOF, hash IPN ; **Stripe** : XOF sans décimale, éligibilité d'un marchand établi au Sénégal (D4), litige correlé par
  `payment_intent` ; **Secrets Manager** : forme réelle du JSON du secret, nom d'erreur `AccessDenied` ; **KMS** : `GetPublicKey` sur
  une clé réelle, clé utilisable aussitôt après sa création ; **S3** : réponse réelle 412 (`PreconditionFailed`), objet de test
  verrouillé COMPLIANCE ; **essais** : montant minimal de 100 XOF par PSP, relevés vides, clés de test désactivées mais jamais
  supprimées (décision humaine), `httpStatus` absent des étapes AWS ; **attestations** : présence des deux racines Google et de la
  racine Apple dans la configuration de production, format réel de `extensions` d'`authData`, OID RKP, liste de révocation réelle.
  Test de borne : `production-enabled.spec.ts` (tout service listé a un compte rendu réussi dans `docs/essais/<service>.json`).
- **OP-N207.** Garde réseau contournable par `lookup` : aucun test ne l'exerce ; test manquant à écrire (par exemple
  apps/api/test/unit/support/no-external-network.spec.ts (fichier à créer), hors carte). `psp-http.spec.ts` couvre la forme usuelle.
- **OP-N208.** Litige Stripe : décision du porteur du 26/11/2026 (cycle 3 de WP03) : un litige non rattaché garde la voie « sans
  correspondance » (`UNMATCHED`, nouvelles tentatives, anomalie `UNMATCHED_EXPIRED` à 24 h par `expireUnmatched`), comme les autres
  litiges ; la proposition du cycle 2 (journal seul, événement marqué traité) retirait ce contrôle et a été refusée. Tests :
  `dispute-relecture.spec.ts` (« non rattaché (résolution `null`) : UNMATCHED, jamais traité, aucune écriture », « non rattaché
  après 24 h : anomalie UNMATCHED_EXPIRED, une seule fois », « rattaché à une tentative suivante : répartiteur appelé une seule
  fois »). Limites : voir OP-N208 au tableau (transaction ouverte non prouvée par un test, borne d'une résolution par minute
  face à la reprise des 24 h, mutation survivante de `expireUnmatchedDispute`).
- **OP-N209.** Aucun service réel en production. Limite : la preuve d'injection du test d'architecture des sites de construction ne porte que sur `S3SealCopy` (fiche de WP10). Tests : `production-enabled.spec.ts` (liste vide aujourd'hui ; chaque service listé
  exige un compte rendu réussi sans secret ; aucun nom hors périmètre), `production-guard.spec.ts`, `processes.spec.ts` (classe
  d'erreur exacte et élément fautif par processus), `psp-providers.spec.ts`.
  **Mise à jour du 30/11/2026 (mission 12b-2, ADR-241, §17)** : `device-ca` et `device-token-signer`
  s'ajoutent au périmètre de la garde par service (réel non listé : `UntriedInProductionError`
  nommant le service) ; `tag-keys` démarre en production avec le seul JWKS (matériel public, ce
  n'est pas un faux) ; deux services de plus restent hors liste.
- **OP-N210.** Mineurs de la commande d'essai (WP11, relecture du 27/11/2026).
- **OP-N211.** Mineurs des relectures (sans effet de sécurité connu) : WP08, segment `.` du nom du secret sans test (mutation
  survivante), `Content-Type` de la requête non vérifié par le faux serveur, version précédente mise en cache jusqu'à 60 s mais
  neutralisée par `previousValidUntil` chez les consommateurs ; WP09, signature DER vérifiée seulement dans son enveloppe (`0x30`,
  longueur, au plus 72 octets), SPKI de 91 octets sans test de longueur isolé, réponse 412 de S3 avec la même empreinte sans
  contrôle du verrou de l'objet existant, `Decrypt` sans contrôle du `KeyId` rendu ; WP12, `Cache-Control` de la liste de
  révocation de Google non lu (rafraîchissement fixe d'une heure, refus au-delà de 24 h : échec fermé) ; WP01, huit retraits de
  `dev: true` dans `package-lock.json` (dépendances transitives d'`axios` devenues de production) ; WP03, relecture liée à `finish`
  avant la correction sur `close` (filet de 2 min) ; orchestrateur, `integration/webhooks/receive.spec.ts` a échoué une fois (3 tests,
  « request entity too large ») sur la lane l, vert en relance isolée.

- **OP-N212.** PayDunya, incohérence de l'exemple de hash (recherche du 27/11/2026 dans les sources officielles, décision du
  porteur du même jour). La page https://developers.paydunya.com/doc/FR/http_json publie une clé principale d'exemple et des
  hash d'exemple (réponse `confirm` et IPN). `sha512(clé)` ne redonne aucun des deux, vérifié localement le 27/11/2026 avec
  plusieurs variantes. L'adaptateur (`apps/api/src/psp/paydunya/paydunya-adapter.ts`) compare `data[hash]` au SHA-512 de la clé
  principale, selon le texte de la documentation. À confirmer à l'essai réel, avant toute mise en production de PayDunya ;
  mission qui le lève : l'essai réel (12b). Reste ouvert : bloque la mise en production de PayDunya, mais PayDunya est déjà
  hors de `PRODUCTION_ENABLED_SERVICES` (OP-N209). Voir ADR-238.

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. Clés, cryptographie, secrets, droits :

- `apps/api/src/attestation/android-key-attestation.ts`, `ios-app-attest.ts`, `ios-app-attest-assertion.ts` (exception de
  validité, extensions Apple non contrôlées) ;
- `apps/api/src/psp/hmac-signature.ts` (séparateur, entrées inconnues, deux secrets sans sortie anticipée) ;
- `apps/api/src/psp/paydunya/paydunya-adapter.ts` (preuve IPN), `psp/stripe/stripe-adapter.ts` (signature, 3-D Secure),
  `psp/aws/secrets-manager-store.ts` (isolement des détenteurs, secrets) ;
- `apps/api/src/kms/aws/aws-kms.ts`, `sealing/s3-seal-copy.ts` (MAC, clés de données, signature, verrou COMPLIANCE) ;
- `apps/api/src/topups/psp/psp-status-confirmer.ts` et `webhooks/event-dispatcher.ts` (crédit sur relecture, litige, bornes) ;
- `apps/api/src/kms/production-guard.ts`, `external-services/production-enabled.ts`, `kms/kms.module.ts`,
  `sealing/sealing.module.ts`, `psp/psp.providers.ts` (garde de production) ;
- `apps/api/src/external-services/trial/psp-trial.ts`, `aws-trial.ts`, `main.ts`, `report.ts` (aucun secret en sortie) ;
- `apps/api/test/support/no-external-network.ts` et `package-lock.json` (chaîne d'approvisionnement) ;
- `tools/contract-stability/contract-baseline.json` (trois entrées D9, ADR-237) ;
- `docs/POINTS_OUVERTS.md` §16 et `docs/DECISIONS_ADR.md` ADR-237 à ADR-240.

### Tests de borne écrits avec la mission et ce qui reste non figé

Mutations rejouées par les relecteurs (voir `docs/passation-12b-1/preuves.md`). **Test de borne manquant, consigné comme limite
:** OP-N202 (chaîne RKP), OP-N203 (extensions Apple), OP-N207 (`lookup`), OP-N205 (multiplicateur d'instances), OP-N208 (transaction
ouverte pendant la résolution). **Non figé par nature :** OP-N206, OP-N210, OP-N211.


---

## 17. Mission 12b-2 (autorité des terminaux et signataire des jetons d'appareil sur AWS KMS) : consignation du 30/11/2026

Écrit par WP08 à partir des notes de lane de WP01 à WP07 (journal d'états de la mission,
`status.events.jsonl`), des comptes rendus de relecture (`tasks/WPxx-*/review-cycle-N.md`) et des
décisions du porteur du 30/11/2026. Mission Spec Kitty `autorite-terminaux-kms-01M8NZVS`. Décisions
: ADR-241 (D1 à D5, décision A) ; limites : ADR-242 (OP-N214 à OP-N217) ; écart C-006 : OP-N213.
**Classements décidés par le porteur le 01/12/2026** (cycle 2 de WP08) : voir chaque point.
**Preuves par FR, NFR, SC et contrainte** : `docs/passation-12b-2/preuves.md`. **Note aux équipes et
au porteur** : `docs/passation-12b-2/note-equipes.md`. **Aucune migration, aucun `.sql` modifié,
aucun droit nouveau de la base, aucune dépendance nouvelle.** **Numérotation** (décidée
par le porteur le 01/12/2026) : ADR-241 et ADR-242 sont gardés ; les ADR de la SPEC 2.0 (PR #31,
brouillon, ADR-233 à ADR-296) se décalent ensuite (prévus en ADR-243 à ADR-306). Rien n'est
renuméroté côté `main`.

**Libellés « 12b » précisés, rien d'effacé.** « 12b-2 » nomme ce que cette mission livre :
adaptateur réel de l'autorité des terminaux (`DeviceCaPort`) et du signataire des jetons d'appareil
(`TokenSignerPort`) sur AWS KMS, recouvrement des clés, démarrage dégradé, commande de création des
clés, essais `device-ca` et `device-token-signer`, ajout `503` au contrat. « 12b » (reste) nomme ce
que ni la 12b-1 ni la 12b-2 ne livrent : Orange Money, fournisseurs OTP, serveur d'identité OIDC,
signature NXP, matériel de clés de la passerelle (OP-N100, OP-N101, OP-N113), notificateur d'alertes
(OP-N132), secrets applicatifs dans le coffre (OP-N154), clé de l'IBAN par le KMS (OP-N150), banque.
**OP-N73 : levé côté code par la mission 12b-2, en attente de l'essai réel** (le point n'est retiré
qu'après les essais `device-ca` et `device-token-signer` et la PR qui ajoute les deux services à
`PRODUCTION_ENABLED_SERVICES`, vide aujourd'hui). **Aucun essai n'a eu lieu contre AWS.**

### Lots de la mission

| Lot | Contenu | Tests principaux (sous `apps/api/test/`) |
|---|---|---|
| WP01 | Réglages (`DEVICE_KEYS`, références, fichiers, délai), deux services déclarés, lecture et contrôles du faisceau d'autorités et du JWKS | `unit/device-keys/public-keys.spec.ts`, `unit/config.spec.ts` |
| WP02 | Conversion DER vers `r\|\|s`, signataire lié aux références configurées, vérification de démarrage et de fond (états `READY`, `UNVERIFIED`, `MISMATCH`), borne C-006 | `unit/device-keys/ecdsa-der.spec.ts`, `unit/device-keys/device-signing-keys.spec.ts`, `unit/device-keys/key-check.spec.ts`, `unit/architecture.spec.ts` |
| WP03 | Autorité réelle (`KmsDeviceCa`), émission par signataire abstrait, faisceau en TLS, échéance bornée par l'autorité active, `503` à l'enrôlement | `unit/device-ca/kms-device-ca.spec.ts`, `unit/device-ca/issue-equivalence.spec.ts`, `unit/device-ca/mtls-bundle.spec.ts`, `integration/devices/enrollment-kms.spec.ts`, `unit/enrollment-not-after.spec.ts` |
| WP04 | Signataire réel des jetons (`KmsTokenSigner`), vérification multi-`kid`, vérificateur seul pour `tag-keys`, `503` au renouvellement | `unit/device-tokens/kms-token-signer.spec.ts`, `unit/device-tokens/verification-keys.spec.ts`, `integration/devices/token-refresh-kms.spec.ts` |
| WP05 | Contrat : `503 SERVICE_UNAVAILABLE` sur `enrollDevice` et `refreshDeviceToken` (D5) | `unit/contracts/device-keys-503.spec.ts` |
| WP06 | Essais `device-ca` et `device-token-signer`, garde de production, borne à l'injection, rotation de bout en bout | `unit/external-services/trial/device-keys-trial.spec.ts`, `unit/production-guard.spec.ts`, `unit/device-keys/public-process-ports.spec.ts`, `integration/devices/rotation.spec.ts`, `integration/end-to-end/device-latency.spec.ts` |
| WP07 | Commande `device-keys` (`create-ca`, `create-token-key`), exemption nommée de la décision A | `unit/cli/device-keys.spec.ts`, `unit/architecture.spec.ts` |
| WP08 | Consignation, preuves, note aux équipes | `integration/invariants-cloture/consignation.spec.ts` |

### Retouches hors carte relevées (notes de lane)

WP03 : `unit/device-ca.spec.ts` (compilation seule). WP05 :
`unit/contracts/contract-additions-9b.spec.ts` et `unit/contracts/receive-psp-webhook-12b1.spec.ts`
(exemption des quatre pointeurs D5, rien d'autre), `tools/contract-stability/check.test.mjs` (313
devient 317). WP06 : `unit/processes.spec.ts` (public : cause du refus par un autre faux, WhatsApp ;
`tag-keys` : service `kms` non listé et cas du faux KMS), `integration/devices/enrollment.spec.ts`
(gabarits réels, liste des services levés simulée par `jest.mock` local au fichier),
`integration/end-to-end/device-latency.spec.ts` (cas réel non listé),
`unit/external-services/trial/trial.spec.ts` (six services devient huit). WP07 :
`unit/architecture.spec.ts` (liste fermée d'exemption, décision A). WP01, WP02 et WP04 : aucune
(`support/tls.ts`, réglages fictifs de `DEVICE_PRODUCTION`, est dans le lot de WP01).

### Écarts qui renforcent la sécurité, faits puis consignés (règle 1 de `CLAUDE.md`)

Détail dans ADR-241. Auto-signature de l'autorité contrôlée par sujet égal à l'émetteur **et**
signature propre, plus strict que le prompt (WP01) ; `r` ou `s` ≥ n de P-256 refusés par la
conversion DER (WP02, cycle 2) ; `kid` inconnu refusé avant la cryptographie (WP04) ; certificat et
jeton vérifiés localement avant d'être remis au terminal (WP03, WP04) ; garde de production dans les
fabriques, avant l'initialisation (WP03, WP04) ; compte rendu d'essai tronqué à 16 caractères, sans
empreinte ni `kid` entiers (WP06) ; commande de clés refusée en production avant toute lecture
d'argument ou de réglage, fichier de sortie jamais écrasé, validité exigée supérieure à
`DEVICE_CERT_VALIDITY_DAYS`, clé désactivée si l'écriture échoue (WP07) ; message de plus de 4 096
octets refusé avant l'appel à KMS (WP02).

### Limites et écarts (ADR-241 et ADR-242)

- **OP-N213.** Écart de sécurité C-006, **accepté par le porteur le 30/11/2026 avant d'être codé**
  (D3). Risque : une API publique compromise peut faire signer des certificats de terminaux et des
  jetons d'appareil tant qu'elle reste compromise, sans pouvoir emporter les clés ; le certificat
  n'est utile que si le terminal existe en base avec cette empreinte, ce qu'une API compromise peut
  aussi écrire (`research.md` A1). Avec la décision A, une commande de plus (`cli/device-keys.ts`)
  sait signer, pour qui détient les droits AWS de l'administration des clés et le code. Raison : un
  processus de signature dédié a été écarté par le porteur. Droits exacts : `kms:Sign` et
  `kms:GetPublicKey` sur les seuls ARN actifs et retirés des deux clés ; `tag-keys` n'a aucun droit
  ; barrière du code : un signataire lié, sans méthode qui prenne une référence. **Mission qui le
  lève : mission 13, réexamen à l'audit de sécurité externe (SPEC §13.6), décision du porteur du
  01/12/2026.** Condition de levée : processus de signature dédié (ou
  HSM) qui retire le droit au public, et suppression du test de borne (b) au profit de l'ancien.
  **Bloque la production : Non, décision du porteur du 01/12/2026** (risque accepté par D3 ;
  réexamen à l'audit de sécurité de la mission 13). **Liste fermée des exemptions de la décision A**
  (`FACTORY_EXEMPT`, `architecture.spec.ts`) : `cli/device-keys.ts` seul est utilisé ;
  `external-services/trial/device-keys-trial.ts`, nommé par la décision, n'a pas eu besoin de
  l'exemption (essai par `DEVICE_SIGNING_KEYS`, aucune fabrique nommée). **Tests de borne** :
  `architecture.spec.ts` (« l'API publique n'atteint le service de clés que par
  device-keys/device-keys.module.ts » ; « device-keys/ ne nomme jamais le module du service de clés,
  KMS_PROVIDER ni un jeton de port » ; « aucun fichier de src/ hors device-keys.module.ts (et des
  définitions) ne nomme une fabrique du signataire lié » ; « exemption des commandes hors processus
  : liste fermée, nécessaire, jamais atteinte par une racine » ; « commande device-keys (exemptée) :
  refus en production avant toute lecture, signataire lié à la seule clé créée »),
  `device-signing-keys.spec.ts` (« KMS ne reçoit que les deux références configurées, quel que soit
  l'argument »), `public-process-ports.spec.ts` (aucun port dans les modules de clés du public ni
  dans `PublicProcessModule`), `verification-keys.spec.ts` (« TOKEN_SIGNER n'est pas résoluble,
  verify fonctionne, issue lève une erreur interne » pour `tag-keys`). **Mutations rejouées** (notes
  de lane et relectures) : référence non configurée signée, références du signataire modifiées après
  coup, `SIGN_PORT` ou `KMS_PROVIDER` injectables dans le public, exemption élargie (fichier retiré
  de la liste, fichier atteint depuis une racine, fabrique nommée en plus),
  `device-keys/public-keys.ts` qui importe le service de clés : toutes rouges, sauf les survivantes
  d'OP-N214. Voir `docs/passation-12b-2/preuves.md`.
- **OP-N214.** Limites de preuve du test d'architecture et de la garde (**décision du porteur du
  01/12/2026** : ne bloque pas la production ; les lever en mission 13). (1) `imports()` de `architecture.spec.ts` ne lit que les
  `from '…'` : un import pour effet (`import '../cli/device-keys'`) ou un `import()` dynamique
  échappe au graphe d'atteignabilité (mutations A1 et A7 survivantes, relecture de WP07) ; limite
  **antérieure** à la mission. (2) Un accès calculé par chaîne (`require(...)['create'+'…']`) n'est
  pas vu (relecture de WP02). (3) L'interdiction des fabriques du signataire lié repose sur leur nom
  (cinq noms listés) ; l'interdiction vaut pour les fichiers de `src/`, pas pour les tests, qui
  peuvent les importer. (4) La garde `DEVICE_CA_GUARD` du module de l'autorité est redondante avec
  celle de la fabrique et aucun test permanent ne la prouve sur le graphe public (mutation
  survivante, relecture de WP06) ; la garde de la fabrique, elle, est prouvée
  (`kms-device-ca.spec.ts`, `production-guard.spec.ts`). (5) La liste fermée des importeurs de
  `device-token-signing.module` (`processes/public.module.ts` et la commande d'essai) est elle aussi
  bornée par `from '…'` (`verification-keys.spec.ts`). **Tests de borne** : ceux d'OP-N213 ;
  **absence assumée** pour (1), (2) et (4) (test manquant, proposition de les écrire en mission 13
  avec un graphe d'import complet, par exemple l'analyse du compilateur TypeScript).
- **OP-N215.** Démarrage dégradé, recouvrement et clés (**décision du porteur du 01/12/2026** : ne
  bloque pas la production ; mission 13 ; le point (6) en sort, OP-N217). (1)
  `TAG_JOB_POLL_SECONDS=0` rend le `503` **définitif** après un démarrage sans KMS (aucune reprise
  de fond : échec sûr, jamais un faux succès) ; test : `device-signing-keys.spec.ts` (« UNVERIFIED
  puis reprise »), `key-check.spec.ts` (calendrier de reprise) ; **absence assumée** pour la valeur
  `0` seule. (2) `AccessDenied` et la limitation de débit de KMS à la vérification de démarrage
  **dégradent** (503 et alarme 12) au lieu de refuser le démarrage : seules une clé inconnue,
  désactivée, d'un autre type ou discordante refuse ; **accepté par le porteur le 01/12/2026**
  (le point ne bloque pas la production) ; **test à écrire en mission 13** (un test distinct pour
  `AccessDenied` et pour la limitation de débit, absent aujourd'hui). (3) Une clé refusée par KMS **en fond** donne `500` (pas `503`) et l'alarme 12
  jusqu'à une vérification réussie ; tests : `key-check.spec.ts` (« refus de clé de KMS en fond »),
  `token-refresh-kms.spec.ts` (« une erreur de clé de KMS n'est pas rendue en 503 »). (4) La région
  AWS vaut `eu-west-3` si `config.aws` manque (OP-N11, provisoire). (5) **Déni de service par KMS
  bloqué au démarrage** (`research.md` A6) : un attaquant qui bloque KMS empêche l'enrôlement et le
  renouvellement (`503`, alarme), sans élargissement de droit ; accepté par D4 ; test :
  `key-check.spec.ts` (« KMS injoignable : UNVERIFIED, démarrage réussi »). (6) **Clé retirée gardée
  sans borne codée** (`research.md` A3) : **sorti en OP-N217, qui bloque la production** (décision
  du porteur du 01/12/2026) ; le numéro (6) est gardé ici pour renvoi. (7) Le refus d'une clé privée dans un fichier de réglage est limité aux formes connues
  (`PRIVATE KEY`, y compris `EC` et `ENCRYPTED`, et champs privés RFC 7518 d'un JWK) ; le vrai
  garde-fou est que le mode `real` ne lit jamais de clé privée ; test : `public-keys.spec.ts`. (8)
  `create-token-key` : **deux exécutions simultanées** peuvent perdre une entrée du JWKS (lecture,
  modification, écriture sans verrou ; clé KMS restée active sans entrée au fichier) ; procédure :
  **une seule personne lance la commande à la fois** (`docs/SERVICES-EXTERNES.md` §2.3 ;
  `quickstart.md` de la mission le dit aussi : « une seule personne à la fois ») ; **absence assumée**
  de test de concurrence.
- **OP-N216.** Mineurs des relectures de la 12b-2, sans effet de sécurité connu (**décision du porteur
  du 01/12/2026** : ne bloque pas la production ; mission 13). WP01 : mutation `B64URL_32`
  de `public-keys.ts` survivante selon l'implémenteur (redondante avec l'aller-retour base64url et
  `createPublicKey`), **non confirmée par le relecteur** ; deux mutations survivantes sans effet
  (plusieurs autorités actives dans le faisceau, inatteignable puisque les doublons sont refusés
  avant) ; texte parasite entre deux blocs PEM toléré ; `readAuthorityBundle` accepte une autorité
  expirée, mais une autorité **active** expirée n'émet aucun certificat (`kms-device-ca.spec.ts`, «
  autorité active expirée : aucun certificat, aucun appel à KMS (FR-012) »). WP03 : `createDeviceCa`
  ne passe en réel que si `deviceKeys === 'real'` est posé (absent = faux, refusé en production),
  alors que le signataire des jetons applique « absent = réel en production » : **écart de forme**,
  même refus final. WP04 : la liste des algorithmes acceptés n'a pas de test propre (la mutation qui
  l'élargit survit, sans effet : le type de clé est fixé à l'import) ; `jku`, `x5u` et `jwk` de
  l'en-tête sont ignorés, sans test permanent. WP06 : le dossier temporaire de l'essai n'est pas
  prouvé effacé (matériel public seulement) ; `processes.spec.ts` prouve le refus de l'API publique
  par un autre faux (WhatsApp), la cause « signataire des jetons » l'étant par
  `device-latency.spec.ts` et `production-guard.spec.ts` ; `enrollment.spec.ts` et
  `device-latency.spec.ts` simulent la liste des services levés (`jest.mock`, local au fichier).
  WP07 : mutation survivante de l'option `wx` de l'écriture du fichier (couvert par `existsSync` et
  le lien). WP05 : le texte de la réponse commune `ServiceUnavailable` parle de « MÊME clé »,
  imprécis pour ces deux opérations. WP08 (relecture du cycle 2, **décision du porteur du
  01/12/2026** de le consigner ici) : deux faiblesses de `consignation.spec.ts`, qui tue 4 mutations
  sur 6 : raccourcir le titre d'ADR-242 (qui cite OP-N214 à OP-N217) ou changer la référence
  « `rotation.spec.ts` (cas 4) » de la consignation d'OP-N217 ne fait rougir aucun test.
  **Absence assumée** de test pour chacun.
- **OP-N217.** Clé retirée parce que compromise, sortie d'OP-N215 (6) par la **décision du porteur
  du 01/12/2026**. **Bloque la production : Oui.** Risque : le code n'impose aucune durée à une clé
  retirée ; une clé retirée parce qu'elle est compromise reste acceptée (certificats et jetons
  qu'elle a signés) tant qu'elle figure dans le faisceau ou le JWKS ; l'écart tient à la seule
  procédure d'exploitation. **Mission qui le lève : mission 13.** Condition de levée : une borne
  codée (durée ou liste de retrait appliquée par le code), **ou** la procédure de retrait
  (`quickstart.md` de la mission, « Clé compromise » : nouvelle clé active, ancienne retirée du
  faisceau ou du JWKS sur tous les processus et de la politique IAM, clé désactivée dans KMS,
  redémarrage, refus vérifié) jouée et testée en recette. **Test de borne existant** (il échoue si la
  limite s'élargit au-delà de quatre autorités ou quatre clés acceptées à la fois ; il ne borne pas
  la durée) : `public-keys.spec.ts` (« 5 entrées : refus » pour l'autorité, « 5 clés : refus » pour
  le JWKS) ; une clé sortie de la liste est refusée : `rotation.spec.ts` (cas 4) ; une clé retirée ne
  signe plus : `rotation.spec.ts` (cas 3). Aucun test ne borne la durée de la clé retirée :
  **absence assumée**, c'est ce que lève la condition ci-dessus. Rattaché à ADR-242, reporté dans
  `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 13).

### OP-N73, OP-N209 et `tag-keys`

- **OP-N73 : levé côté code, en attente de l'essai réel.** Texte d'origine conservé à sa fiche.
- **OP-N209 mis à jour.** `device-ca` et `device-token-signer` s'ajoutent au périmètre de la garde
  par service : le réel non listé est refusé en production (`UntriedInProductionError` nommant le
  service), le faux aussi (`FakeInProductionError`) ; `PRODUCTION_ENABLED_SERVICES` reste vide.
- **`tag-keys` démarre en production avec le seul JWKS : ce n'est pas un faux** (aucun signataire
  construit, `isFake` absent, aucun droit KMS, vérification locale des jetons par `readTokenJwks`).
  Deux services de plus restent hors liste : `device-ca` et `device-token-signer`.

### Limite de `check-baseline-decision.mjs` (antérieure à la mission)

Si `contract-baseline.json` diffère de celui de `main`, la garde exige la ligne « Décision du
porteur : <date> ADR-<n> » dans le dernier commit qui touche le fichier **ou n'importe où dans
`DECISIONS_ADR.md`** (première occurrence). La ligne d'ADR-237 la satisfait déjà : la garde ne
prouve donc pas D5 ; la ligne d'ADR-241 est la trace voulue, prouvée par `grep` dans
`docs/passation-12b-2/preuves.md` et par `consignation.spec.ts`.

### Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante. **Clés et cryptographie** :

- `apps/api/src/device-keys/ecdsa-der.ts` (DER vers `r||s`, refus de toute forme non canonique),
  `device-signing-keys.ts` (signataire lié, références figées), `key-check.ts` (concordance, états),
  `public-keys.ts` (faisceau, JWKS, refus des clés privées), `device-keys.module.ts` (fabriques,
  garde) ;
- `apps/api/src/device-ca/device-ca.port.ts` (règles d'émission, signataire abstrait),
  `kms-device-ca.ts`, `device-ca.module.ts` ;
- `apps/api/src/device-tokens/kms-token-signer.ts`, `device-token.service.ts` (choix du `kid`),
  `device-token-signing.module.ts` ;
- `apps/api/src/kms/kms.module.ts` (`createDeviceSigningKms`) ;
- `apps/api/src/cli/device-keys.ts` (création des clés, auto-signature, exemption de la décision A)
  ;
- `deviceKeysSettings` de `apps/api/src/config/config.ts`.

**Bornes de sécurité** :

- `apps/api/test/unit/architecture.spec.ts` (borne C-006, liste fermée d'exemption) ;
- `apps/api/src/external-services/trial/device-keys-trial.ts`, `apps/api/src/processes/bootstrap.ts`
  ;
- `apps/api/test/integration/devices/rotation.spec.ts`,
  `apps/api/test/unit/device-keys/public-process-ports.spec.ts` ;
- les trois suites de refus retouchées : `apps/api/test/unit/processes.spec.ts`,
  `apps/api/test/integration/devices/enrollment.spec.ts`,
  `apps/api/test/integration/end-to-end/device-latency.spec.ts` ;
- `apps/api/src/devices/enrollment/enrollment.service.ts`,
  `apps/api/src/devices/tokens/refresh.service.ts` (code d'enrôlement et jeton de renouvellement non
  consommés sur un échec de KMS).

**Contrat** :

- `tools/contract-stability/contract-baseline.json`, `packages/contracts/openapi.yaml` (neuf
  lignes), `apps/api/test/unit/contracts/contract-additions-9b.spec.ts`,
  `apps/api/test/unit/contracts/receive-psp-webhook-12b1.spec.ts`,
  `tools/contract-stability/check.test.mjs` ;
- `docs/POINTS_OUVERTS.md` §17 et `docs/DECISIONS_ADR.md` ADR-241 et ADR-242.

**À faire par une personne avant tout essai** : relire la politique IAM de
`docs/SERVICES-EXTERNES.md` §2.3 (droits `kms:Sign` et `kms:GetPublicKey` limités aux ARN des deux
clés).

### Tests de borne écrits avec la mission et ce qui reste non figé

Mutations rejouées par les implémenteurs et les relecteurs (voir `docs/passation-12b-2/preuves.md`).
**Test de borne manquant, consigné comme limite :** OP-N214 (1), (2) et (4) ; OP-N215 (1), (2) (test à
écrire en mission 13), (8) ; OP-N217 (la durée, condition de levée) ; OP-N216 (liste). **Non figé par nature :** le comportement réel de KMS (`GetPublicKey` sur une
clé réelle, clé utilisable aussitôt après sa création, nom exact de l'erreur `AccessDenied`) : à
confirmer par l'essai réel, avec les points d'OP-N206.


---

## 18. Mission A (passerelle locale reportée en V2) : consignation du 02/12/2026

Écrit par WP06 à partir des commits approuvés des lots WP01 à WP05 de la mission Spec Kitty
`passerelle-v2-01M8S54V` (lane-a `87516b6e`, lane-b `a643457b`, lane-c `345d563c`, lane-d `4ee86879`,
lane-e `af1cc9b4`). Décisions : ADR-308 (D1 à D5, amendement « par partenaire » du 02/12/2026, S3, C1) ; limites :
OP-N218 à OP-N221. **OP-N100 à OP-N113** sont reclassés V2 (levée : « V2 de la passerelle (ADR-304) »), **non levés** :
la passerelle n'est pas livrée en V1, ce qui ne règle aucun de ces points. **Note aux équipes clientes** :
`docs/passation-A/note-equipes.md`. Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`) :
`packages/ledger-sql/migrations/0103_gateway_v2_guard.sql`, `packages/ledger-sql/post-roles.sql` (§ 17),
`tools/contract-stability/contract-baseline.json`.

### OP-N218 — Interrupteur de test ouvrable par le propriétaire de la base (2 décembre 2026)

Mission A (passerelle reportée en V2), décision D1 du porteur du 01/12/2026 et amendement du 02/12/2026 ; ADR-308.
**Bloque la production : non.**

- **Constat.** La table `gateway_v2_switch` (migration 0103) porte une ligne par partenaire (`party`) ; une absence de
  ligne vaut fermé. Aucun rôle `cashless_*` n'a de droit sur elle (`post-roles.sql` § 17 : `REVOKE ALL` à `cashless_app`
  et `cashless_platform`) : seul le compte propriétaire de la base peut l'ouvrir. Ouverte pour un partenaire, elle lève
  la garde `CL070` des trois enveloppes (`register_edge_gateway`, `edge_grant_authority`, `edge_ack_handover`), celle de
  la création d'un grand livre `EDGE` (déclencheur `ledger_insert_central_only`) et, hors production, la garde de
  démarrage du processus `edge` de l'API (`gateway_v2_any_enabled()`).
- **Risque.** Qui détient le compte propriétaire de la base de production peut ouvrir l'interrupteur d'un partenaire :
  la base accepte alors l'inscription d'une passerelle et l'accord de l'autorité `EDGE` pour ce partenaire (ses
  débits passeraient alors par une passerelle). Le risque est borné : l'interrupteur d'un partenaire n'ouvre pas les
  autres ; le processus `edge` de l'API (`GatewayV2StartupRefusedError`) et la passerelle (règle `GATEWAY_V2`) refusent
  de démarrer en production quel que soit l'interrupteur, sans réglage qui le lève.
- **Raison.** Garder tout le code de la passerelle (C-001) et pouvoir rejouer ses tests à la main (D1). Par
  partenaire (amendement du 02/12/2026) : un test n'ouvre que le partenaire qu'il crée, jamais les autres.
- **Mission qui le lève.** Mission V2 de la passerelle.
- **Condition de levée.** Suppression de l'interrupteur, ou garde de production en base (la base refuse l'ouverture
  quand elle sert la production).
- **Test de borne.** `packages/ledger-sql/tests/tests_gateway_v2_guard.sql` : « aucun rôle cashless_* n'a aucun droit
  sur gateway_v2_switch (borne : un droit ajouté fait échouer) », « gateway_v2_enabled : un seul rôle cashless_*
  l'exécute »,
  « cashless_app : enabled(uuid) oui, any_enabled() non », « cashless_edge : any_enabled() seul ; aucun autre rôle ne
  l'exécute », « l'interrupteur de A n'ouvre pas B » (inscription, accord et création d'un grand livre `EDGE`) ;
  `tests_execute_grants.sql` (liste exacte des fonctions de `cashless_edge`, 24) ; `tests_offline_rights.sql` (aucun
  droit à aucun rôle) ; `tests_definer_trigger_writers.sql` (`ledger:ledger_insert_central_only`) ; refus de démarrer en
  production : `apps/api/test/unit/edge/gateway-v2-startup.spec.ts` (« le module réel refuse en production quel que soit
  l'environnement », « gateway-v2-startup.ts ne lit ni environnement, ni argument, ni mécanisme de test »),
  `apps/api/test/integration/edge/process/edge-process-start.spec.ts` (« en production, passerelle reportée en V2 :
  refus avant tout port », « en production, aucun réglage ne lève le refus V2 ») et
  `apps/gateway/test/startup/gateway-v2-guard.spec.ts` (« production : violation listée, même pour une configuration par
  ailleurs saine », « aucune variable d'environnement ne la lève »).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission A et mission V2 de la passerelle) et `PRD.md`.

### OP-N219 — Collision des SQLSTATE entre `main` et la SPEC 2.0 cible (2 décembre 2026)

Mission A ; ADR-308. **Bloque la production : non.**

- **Constat.** `CL065` (0097) et `CL066` à `CL069` (0101) sont pris sur `main` ; la mission A prend `CL070` (0103,
  `apps/api/src/errors/sqlstate-map.ts` : `GATEWAY_V2_ONLY`, 422). La SPEC 2.0 cible (§ des refus de la base) réserve
  `CL066` (ADR-298, `OFFLINE_NOT_ALLOWED`), `CL067` (ADR-302, `APP_WALLET_SCOPE`) et `CL068` (ADR-305,
  `FIRST_CREDIT_TOO_LOW`) à des refus qui n'existent pas encore.
- **Risque.** Une migration des missions B à H qui reprend ces numéros tels quels réutilise un SQLSTATE déjà traduit
  autrement : un refus serait rendu sous le code d'un autre.
- **Raison.** La cible a été écrite à partir d'un `main` antérieur à 0097 et 0101 ; la mission A ne règle que son
  numéro.
- **Mission qui le lève.** Missions B à H : chacune qui crée un SQLSTATE choisit un numéro libre avant sa migration et
  met la cible à jour.
- **Condition de levée.** Plus aucun numéro de la cible n'entre en collision avec `sqlstate-map.ts`.
- **Test de borne.** `apps/api/test/unit/errors/sqlstate-map.spec.ts` (entrée `CL070`) ; la collision elle-même n'a pas
  de test : **absence assumée**, à écrire par la première mission B à H qui ajoute un SQLSTATE.
- **Report.** `PROMPTS-A-ENVOYER.md` (consigne dans chacune des entrées des missions B à H qui crée un SQLSTATE) et
  `PRD.md`.

### OP-N220 — Scan Trivy de l'image de la passerelle retiré de la CI (2 décembre 2026)

Mission A, lot WP05 ; **décision du porteur du 02/12/2026** ; ADR-308. **Bloque la production : non.**

- **Constat.** Le job `gateway-e2e` de `.github/workflows/ledger-tests.yml` est retiré (S3). Le scan Trivy de l'image de
  la passerelle partait avec lui : l'image n'est pas livrée en V1.
- **Risque.** L'image de la passerelle (`apps/gateway/Dockerfile`) n'est plus scannée tant qu'elle n'est pas livrée ;
  une vulnérabilité de ses dépendances ou de l'image de base passerait inaperçue.
- **Raison.** Pas d'image livrée en V1 : le scan n'a rien à protéger, et le job porteur ne sert plus (passerelle V2).
- **Mission qui le lève.** Mission V2 de la passerelle.
- **Condition de levée.** Scan de l'image de nouveau en CI avant toute livraison de la passerelle.
- **Test de borne.** `apps/gateway/test/startup/ci-workflow.spec.ts` : règle « image de la passerelle ou balayage Trivy
  présents sans décision » (cas « image de la passerelle construite sans décision »), « le workflow est lisible, porte
  le job ledger et plus de job gateway-e2e ». Limite : ce test échoue si l'image ou Trivy **reviennent sans décision**
  (il force la décision et la mise à jour du test) ; il ne dit pas que l'image est scannée, et aucun test n'empêche de
  livrer l'image hors de la CI : **absence assumée**, c'est ce que lève la condition ci-dessus.
- **Report.** `PROMPTS-A-ENVOYER.md` (mission V2 de la passerelle) et `PRD.md`.

### OP-N221 — Droit `INSERT` de `cashless_app` sur `ledger` et autres tables du kit (2 décembre 2026)

Mission A, relecture de WP01 (cycle 1) ; ADR-308. **Bloque la production : non** (décision du porteur du 02/12/2026).

- **Constat.** `roles.sql` donne à `cashless_app` le droit `INSERT` sur `ledger`, colonnes `debit_authority`,
  `authority_epoch` et `edge_gateway_id` comprises : l'API pouvait créer un grand livre déjà sous autorité `EDGE`, sans
  passer par les enveloppes gardées. La mission A l'a fermé par un déclencheur `BEFORE INSERT`
  (`ledger_insert_central_only`, migration 0103), qui ne couvre que l'autorité de débit.
- **Risque.** Le droit lui-même reste : une API compromise écrit directement dans `ledger` (et dans d'autres tables du
  kit qui reçoivent des droits par défaut) toute autre colonne que la garde ne regarde pas.
- **Raison.** Le retrait du droit est écarté dans la mission A : l'API peut en dépendre (`interfaces.md` § 1.4 bis) ; sa
  mesure demande une étude hors mission.
- **Mission qui le lève.** Étude hors mission (mesure des écritures directes de l'API), puis mission dédiée au retrait
  des droits en trop ; non numérotée à ce jour (décision du porteur du 02/12/2026).
- **Condition de levée.** Droit retiré, ou chaque écriture directe de `cashless_app` sur ces tables remplacée par une
  fonction de la base, avec la suite de l'API verte.
- **Test de borne.** `tests_gateway_v2_guard.sql` (section 6 : « ledger EDGE par cashless_app, fermé : CL070 », « ledger
  avec edge_gateway_id par cashless_app, fermé : CL070 », « ledger CENTRAL par cashless_app : accepté ») : il borne
  l'autorité, pas le droit ; aucun test ne borne le droit `INSERT` lui-même : **absence assumée**.
- **Report.** `PRD.md` ; étude hors mission décidée par le porteur le 02/12/2026 (aucune mission numérotée à ce jour).

### Tests de borne écrits avec la mission et ce qui reste non figé

Mutations rejouées par les implémenteurs et les relecteurs (notes de lane de WP01 à WP05). **Test de borne manquant,
consigné comme limite :** OP-N219 (la collision), OP-N220 (l'image livrée hors CI), OP-N221 (le droit `INSERT`).
**Non figé par nature :** un refus 422 déplacé après des effets serait masqué par l'annulation de la transaction ; seul
le test du détail protège l'ordre (voir ADR-308).

## 19. Mission B (retrait des remboursements de solde) : consignation du plan, 02/12/2026

Écrit au plan de la mission Spec Kitty `retrait-remboursements-01M8VDPK`, avant tout code (règle 1 de `CLAUDE.md`).
Décisions : ADR-309 (D2 à D4 du plan). Consignation de fin de mission du 02/12/2026 (lot WP10) : les tests de borne
cités ci-dessous existent et ont été écrits par les lots WP01 à WP07 (commits `1e7cf4a9`, `45502d84`, `8125e3e2`,
`2b62391f`, `01d37482`, `a82ee1ac`). Points OP-N224 à OP-N229 : écarts relevés par les relectures de la mission.

### OP-N222 — Contestation carte reçue après le verrouillage : écrite nulle part jusqu'à la mission H (2 décembre 2026)

Mission B, décision D3 du porteur du 02/12/2026 (Decision Moment `01M8VFPQQV72ZKVJX010VZH3QY`, option A) ; ADR-309.
**Bloque la production : oui, tant que la mission H n'est pas livrée** (confirmé par le porteur le 02/12/2026) (un événement réel verrouillé pourrait recevoir
une contestation).

- **Constat.** La mission B retire la contestation tardive (`LATE_CHARGEBACK` : anomalie, action d'approbation,
  `requestLateChargeback`), la régularisation tardive (`postLateAdjustment`), `check_late_claim` et `late_claims_until`.
  Un grand livre `LOCKED` refuse toute écriture (`CL003`), et `record_chargeback(…, p_late => true)` est refusé.
- **Risque.** Une contestation carte reçue du PSP après le verrouillage du grand livre d'un événement n'est écrite dans
  aucun grand livre : l'argent repris par le PSP (`A-PSP-<canal>`) n'a pas de contrepartie comptable ; seul le webhook
  brut, marqué en échec, en garde la trace.
- **Raison.** SPEC 2.0 (ADR-302) : les contestations vont au grand livre de l'app, qui ne se verrouille jamais ; garder
  le chemin tardif jusqu'à H aurait maintenu `check_late_claim` et `late_claims_until`, que B retire. Aucun événement
  réel n'a eu lieu.
- **Mission qui le lève.** Mission H (grand livre de l'app).
- **Condition de levée.** Une contestation reçue à tout moment s'écrit dans le grand livre de l'app (`CHARGEBACK`,
  `L-OPE-PERTES` au-delà du solde), test à l'appui.
- **Livré (WP01 `1e7cf4a9`, WP04 `8125e3e2`).** `record_chargeback(…, true)` refusé `CL003` ; contestation sur grand
  livre `LOCKED` : l'événement du webhook reste en `RETRY`, **5 reprises puis abandon** (`exhausted`, journal ERREUR
  `psp.event.retry_exhausted`, alarme 3, `psp-event-retry.worker.ts`), aucune écriture, aucune anomalie, aucune
  demande d'approbation. Reçue entre `CLOSED` et le verrouillage : écrite comme avant.
- **Test de borne.** `tests_refund_removal.sql` (section 2 : « <type> / <source> sur grand livre verrouillé : CL003 »,
  « check_late_claim supprimée » ; une exception rouverte fait échouer) ; `tests_psp_topups.sql` (« contestation
  tardive : refusée (CL003, OP-N222) », « aucune anomalie LATE_CHARGEBACK ») ; Jest
  `integration/chargebacks/late-chargeback-refused.spec.ts` (« LOCKED : comptages identiques avant et après, webhook
  conservé en échec (RETRY) », « LOCKED, traitement direct : le gestionnaire échoue en CL003, rien n’est écrit »,
  « entre CLOSED et le verrouillage : contestation écrite comme avant »).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission H) et `PRD.md`.

### OP-N223 — Découpage d'une recharge en espèces de la passerelle (V2) (2 décembre 2026)

Mission B, R-05 du plan ; ADR-309. **Bloque la production : non** (passerelle désactivée, ADR-308).

- **Constat (élargi à la relecture de WP02).** `edge_counter_op` (migration 0070) exige encore `L-ESP-A-RENDRE` et
  `open_cash_due_anomaly`, que B ne crée plus / supprime. Dans un grand livre ouvert après `0105`, elle refuse
  **toute** recharge en espèces `EDGE_SYNC` (`ACCOUNT_MISSING`, anomalie `EDGE_REPLAY_FAILED`), sous le plafond comme
  au-delà, pas seulement le découpage. Refus fermé (renforce la sécurité), passerelle désactivée (mission A).
- **Risque.** Aucun en V1 (chemin inatteignable, `CL070`). En V2, un refus mal formé au lieu du refus au plafond.
- **Mission qui le lève.** V2 de la passerelle.
- **Condition de levée.** La passerelle refuse la recharge au-delà du plafond (ADR-302 point 7), test à l'appui.
- **Test de borne.** `tests_edge_fixes.sql` (« recharge de 400 000 (sous le plafond) : refusée, ACCOUNT_MISSING ») ;
  `tests_edge_counter_ops.sql` (« recharge dans la marge : refusée (ACCOUNT_MISSING, OP-N223) ») ; `tests_refund_drops.sql`
  (« seule edge_counter_op nomme encore un objet supprimé (OP-N223, écart accepté) » : échoue si une autre fonction en
  nomme un). Commit WP02 `45502d84`.
- **Report.** `PROMPTS-A-ENVOYER.md` (V2 de la passerelle) et `PRD.md`.

### OP-N224 — Anomalies historiques `CASH_TOPUP_OVER_LIMIT` ouvertes (2 décembre 2026)

Mission B, relecture de WP02 ; ADR-309. **Bloque la production : non** (sans reprise de données, C-001).

- **Constat.** `0104` retire `CASH_TOPUP_OVER_LIMIT` de `anomaly_kind_check` (`NOT VALID`) ; `0105` supprime
  `anomaly_cash_due_guard` : une anomalie de ce type encore `OPEN` n'a plus de garde de fermeture. `release_media`
  continue de refuser (`CL020`, « anomalie historique ouverte ») tant qu'elle est `OPEN`.
- **Risque.** Un bracelet portant une telle anomalie ne peut plus être restitué et l'anomalie ne se ferme que par une
  résolution manuelle. Aucun risque d'argent : aucune donnée réelle n'existe (C-001).
- **Raison.** Pas de reprise de données (C-001) ; aucune base réelle n'a produit ce type en V1 (passerelle désactivée).
- **Mission qui le lève.** Aucune désignée. **Condition de levée.** Décision du porteur si une base avec des données
  anciennes est reprise : classement manuel de ces anomalies avant la production.
- **Test de borne.** `tests_refund_drops.sql` (« restitution avec anomalie historique ouverte : CL020, message sans
  refund_cash_due » ; « restitution à solde nul sans anomalie ouverte : réussit »).
- **Report.** `PRD.md`.

### OP-N225 — Casse au guichet de retour sans confirmation vérifiée par le serveur (2 décembre 2026)

Mission B, relecture de WP05 ; décision du porteur du 02/12/2026 (garder tel quel) ; ADR-309. **Bloque la production : oui** (décision du porteur du 02/12/2026), tant que le terminal n'affiche pas les UV
perdues avant l'appel ou que la mission D n'a pas traité la confirmation.

- **Constat.** Un appel de `releaseMedia` **sans corps** passe désormais le solde payé en casse (avant : `409
  BALANCE_OUTSTANDING`). L'appel vaut confirmation (IC-04) ; rien ne vérifie côté serveur que le terminal a affiché les
  UV perdues.
- **Risque.** Un terminal ancien (qui envoie encore `settle_balance`, ignoré) ou une erreur de manipulation fait passer
  un solde en casse, définitive, sans confirmation vérifiée du festivalier.
- **Raison.** Décision du porteur : garder tel quel ; la casse est voulue (« le montant d'un bracelet non utilisé à la
  fin reste chez nous », directeur, SPEC 2.0 §7.9).
- **Mission qui le lève.** Mission D (confirmation de casse au guichet). **Condition de levée.** Le serveur exige une
  confirmation explicite (champ ou jeton) avant la casse d'un solde non nul, test à l'appui.
- **Test de borne.** `integration/media/release-breakage.spec.ts` (« SC-002 : 3 000 UV et une caution de 1 000 : 1 000
  rendus, 3 000 en casse… ») ; `integration/media/release-chaining.spec.ts` (« settle_balance (retiré) : champ ignoré
  comme tout champ inconnu, le solde passe en casse, rien ne sort »). Ces tests décrivent le comportement actuel : ils
  doivent être réécrits par la mission D.
- **Consigne aux équipes.** `docs/passation-B/note-equipes.md` § 4 (terminal : afficher les UV perdues avant l'appel, ne
  plus envoyer `settle_balance`).
- **Report.** `PROMPTS-A-ENVOYER.md` (mission D) et `PRD.md`.

**Levé le 22/12/2026 (mission RS, WP13, ADR-412).** Le serveur exige `confirmed_breakage` dès qu'un solde payé reste et le compare
au solde réel, sous verrou, avant toute écriture : `422 BREAKAGE_CONFIRMATION_REQUIRED`, `409 BREAKAGE_MISMATCH`. Preuve :
`release-confirmed-breakage.spec.ts`. Reste à l'app terminal d'afficher ce montant : `docs/notes/equipe-terminal-mission-RS.md`.

### OP-N226 — Limite de l'inventaire NFR-002 (2 décembre 2026)

Mission B, relecture de WP07 ; ADR-309. **Bloque la production : non** (limite acceptée).

- **Constat.** L'inventaire (`tests_refund_drops.sql` section 5 ; `transverse/no-balance-refund.spec.ts`) détecte les 9
  chemins listés et le littéral `WALLET_REFUND` dans `prosrc`.
- **Risque.** Il ne détecte pas une route au nom neutre (`wallet/payout-to-customer`) ni une fonction qui construit le
  type dynamiquement (`'WALLET_'||'REFUND'`). La garde réelle reste `CL001` de `post_transaction`.
- **Mission qui le lève.** Aucune levée demandée ; la relecture humaine des nouvelles routes et fonctions reste la
  parade. **Condition de levée.** Sans objet.
- **Test de borne.** `tests_refund_removal.sql` section 1 (`WALLET_REFUND` et `BREAKAGE_REVERSAL` : `CL001`, toute
  source, tout statut).

### OP-N227 — Commentaire de `breakage.ts` contraire au constructeur (2 décembre 2026)

Mission B, relecture de WP06 ; antérieur à la mission. **Bloque la production : non.**

- **Constat.** Le commentaire de `closing/calculators/breakage.ts` disait « `OPERATOR` traité comme `ORGANIZER` » ; le
  constructeur (`ledger/builders/closing/backoffice.ts`) verse **toute** la casse à `OPE_CASSE` et ignore
  `breakage_organizer_bps` pour `OPERATOR` (décision du porteur citée dans le code).
- **Traitement.** Commentaire corrigé par WP10, aucune ligne exécutable changée. Point gardé pour trace.

**26/12/2026.** Le porteur remplace cette décision (ADR-438) : partage selon le contrat aussi pour `OPERATOR`. **À lever par AL.**

### OP-N228 — Variante `regularization` de `fees.ts` sans appelant (2 décembre 2026)

Mission B, relecture de WP06. **Bloque la production : non.**

- **Constat.** `ledger/builders/closing/fees.ts` garde la variante `regularization` (écriture de sens inverse de
  `NET_OF_REFUNDS`, §5.6) : l'étape `OPERATOR_FEE_REGULARIZATION` est retirée, plus rien ne l'appelle.
- **Risque.** Code mort ; aucune surface (le constructeur n'est pas atteignable par l'API).
- **Mission qui le lève.** Celle qui retire `NET_OF_REFUNDS` du contrat (OP-N229). **Condition de levée.** Variante
  supprimée avec son test. Gardée par WP10 (consigner, ne pas supprimer).

### OP-N229 — Restes du contrat et commentaires (2 décembre 2026)

Mission B, compte rendu de WP09. **Bloque la production : non.**

- **Constat.** Laissés au contrat, hors de la liste de `api-changes.md` : étiquette « App client » (texte « remboursement »),
  texte de `personal_phone`, règle de frais `PER_REFUND`, valeur `NET_OF_REFUNDS` de `operator_fee_basis` (vaut `GROSS`).
  Commentaire de `packages/shared-rules/src/offline-rules/period.ts` qui cite `REFUND_WINDOW`.
- **Risque.** Texte trompeur pour les équipes clientes ; aucune écriture possible.
- **Mission qui le lève.** Porteur : mission D pour `personal_phone` et « App client » ; retrait de `NET_OF_REFUNDS` et
  `PER_REFUND` à décider (retraits du contrat, ADR-307). **Condition de levée.** Textes réécrits, valeurs retirées ou
  conservées par décision.
- **Consigne aux équipes.** `docs/passation-B/note-equipes.md` § 2 (« restes non retirés »).

### OP-N230 — Back-office : sessions en mémoire d'une seule instance (3 décembre 2026)

Mission `back-office-web`, WP09. **Écart de sécurité accepté (porteur, 03/12/2026) : ADR-310.** **Bloque la production : oui, à
plusieurs instances.**

- **Constat.** Les sessions du back-office vivent dans la mémoire du processus : un redémarrage déconnecte tout le
  monde, et deux instances ne partagent pas leurs sessions (pas de répartition de charge).
- **Risque.** Disponibilité surtout ; aucun jeton n'en sort (NFR-001 tenue) ; pas de révocation centrale (ADR-310).
- **Mission qui le lève.** Second lot du back-office. **Condition de levée.** Magasin de
  sessions partagé avant toute production à plusieurs instances. Ne bloque pas la démonstration.

**LEVÉ le 04/12/2026 par la mission 14b (second lot du back-office, ADR-317).** Condition constatée : sessions en base
PostgreSQL (`cashless_bo`, rôle `cashless_bo_app`), partagées entre instances et durables, jetons chiffrés AES-256-GCM.
Tests : `apps/back-office/test/server/session/pg-store.test.ts` (« crée, relit par un second magasin sur le même pool
(redémarrage simulé, NFR-006) », « jetons et identifiant absents en clair en base ») ; `test/server/config/config.test.ts`
(« memory admis hors production sans base ni clé, refusé en production »). Les risques restants (clé de chiffrement dans
la configuration du processus, adresse de confiance) sont dans OP-N246. Effectif à la fusion de la mission.

### OP-N231 — Keycloak de démonstration en mode développement (3 décembre 2026)

Mission `back-office-web`, WP09. **Écart de sécurité accepté (porteur, 03/12/2026) : ADR-311.** **Bloque la production : oui.**

- **Constat.** Keycloak 26 tourne en mode développement : HTTP local, base H2, secrets publics (`tools/keycloak`). L'API
  et le back-office refusent ces réglages en configuration de production (garde de production testée).
- **Mission qui le lève.** Mise en production du serveur d'identité, avec l'hébergement (OP-N11). **Condition de levée.** TLS, base durable,
  sauvegarde, comptes et secrets propres à la production.

### OP-N232 — Back-office : limites de la connexion et de la session (3 décembre 2026)

Mission `back-office-web`, relecture de WP03, consignées par WP09. **Écarts de sécurité acceptés (porteur, 03/12/2026) : ADR-312.**
**Bloque la production : non** (à soumettre au porteur). Tests : `pending-login.test.ts`, `flow.test.ts`, `store.test.ts`.

- **`next dev`.** Le journal imprime l'URL de retour Keycloak (code d'autorisation et `state`) en développement
  seulement ; code à usage unique lié au PKCE ; `next start` ne l'écrit pas.
- **Déconnexion.** **[LEVÉ le 06/12/2026, ADR-312 point 3 : plus aucun jeton dans la déconnexion ; texte d'origine conservé]** `id_token_hint` passe dans l'adresse de redirection vers Keycloak (navigateur, journaux de Keycloak),
  comme le prévoit `contracts/session.md` ; jamais lisible par le JavaScript de l'application.
- ~~**Connexions en cours.** Plafonnées à 1000, éviction de la plus ancienne~~ **Levé le 04/12/2026 (ADR-317)** : 20 par
  adresse, sans éviction, 10 000 au total ; test `pending-login.test.ts` (« 21 put simultanés d'une adresse : exactement 20
  acceptés, sans éviction »). Le reste du risque (plafond global, adresse de confiance) est dans OP-N246.
- ~~**Durée de session.** Pas de durée absolue~~ **Levé le 04/12/2026 (ADR-317)** : 12 h absolues, même active ; test
  `pg-store.test.ts` (« durée absolue : fermée 12 h + 1 s après la connexion malgré une activité continue »).
- **Safari.** Refuse le cookie `Secure` en `http://localhost` ; la démonstration se fait sur Google Chrome.
- **Mission qui le lève.** Plafond par adresse et durée absolue : levés par la mission 14b (ADR-317). Restent ouverts :
  `id_token_hint` (déconnexion), URL de retour dans le journal de `next dev`, Safari. **Condition de levée.**
  `id_token_hint` à revoir avec le serveur d'identité de production (ADR-311) ; les deux autres n'ont pas de levée prévue.

### OP-N233 — Données de démonstration : trous constatés par le parcours (3 décembre 2026)

Mission `back-office-web`, WP09. **Bloque la production : non.**

- **Constat.** Sur l'API partagée, après `seed-demo`, `seed-staff` et `seed-backoffice-demo` : l'événement A n'a ni début
  ni fin (écran « Non fixée », dates de l'export comptable non préremplies) ; la demande `PENDING` du seed est déjà
  `Executed` (filtre « En attente » vide) ; le relevé du partenaire est vide (état vide affiché) ; une seule anomalie
  classable, classée au premier passage (le second passage constate qu'aucune n'est classable).
- **Traitement.** Le parcours constate ces états sans les éviter ; à compléter par le script de données (lane-b).

### OP-N234 — Relevé : le solde de clôture n'est pas servi par l'API (3 décembre 2026)

Mission `back-office-web`, WP09 (écran de WP08). **Bloque la production : non.**

- **Constat.** `closing_balance` est facultatif au contrat et l'API ne le sert pas
  (`apps/api/src/statements/party-statement.service.ts`) ; l'écran n'affiche donc aucun solde de clôture. Le prompt de
  WP09 attendait « solde affiché » : seules les lignes du relevé sont montrées.
- **Mission qui le lève.** Celle qui sert `closing_balance` côté API (ou un calcul côté écran, à décider).

### OP-N235 — Recherche par numéro : champ non vidé si le format est invalide (3 décembre 2026)

**Levé le 03/12/2026** (branche `fix/back-office-revue`) : le champ est aussi vidé quand le format est invalide ;
épinglé par `apps/back-office/test/ui/search/search.test.tsx` (« refuse un numéro invalide sans appel »), mutation vérifiée.

Mission `back-office-web-01M8W82D`, WP07, consigné par WP09. **Bloque la production : non.**

- **Constat.** Le champ du numéro est vidé après une recherche partie ; si le format E.164 est invalide, la recherche
  n'est pas envoyée et le champ garde le numéro saisi (rien n'est écrit dans l'URL ni le journal).
- **Risque.** Donnée personnelle laissée à l'écran jusqu'à correction ; aucun stockage.

### OP-N236 — Concentration des fonds chez la plateforme (3 décembre 2026)

Mission `conversion-uv-01M8VE70` (J), plan, décision du porteur `01M8Y6FK81X1X9KW61Z515TVR9` (option A). Écart de
sécurité accepté (règle 3). **Bloque la production : oui**, avec OP-B3.

- **Constat.** Pour tout grand livre ouvert après la migration 0106, la plateforme est l'émetteur des UV et la
  titulaire des comptes d'argent de tous les événements de tous les partenaires (ADR-313). Avant, l'argent était
  réparti entre partenaires, organisateurs et tiers.
- **Risque.** Une erreur, une fraude, une saisie ou une défaillance de la plateforme touche tous les événements à la
  fois ; sans compte cantonné, l'argent des festivaliers est exposé aux créanciers de la plateforme.
- **Mesures dans le système.** Argent suivi par grand livre d'événement (une transaction ne touche qu'un grand livre) ;
  contrôle de couverture par événement et par devise, anomalie si l'écart n'est pas nul.
- **Tests qui échouent si la limite s'élargit.**
  `packages/ledger-sql/tests/tests_platform_views_payout.sql`, section 4 (« P4 : une ligne visant un
  compte d'un autre grand livre est refusée », « P4 : rien n'est écrit dans l'autre grand livre », «
  écart provoqué : émis sans conversion = -700 », « grand livre couvert : écart nul ») ; étapes de
  couverture nulle de la même suite (« étape 0 » à « étape 3 : … écart nul ») ;
  `tests_conversion_guard.sql` (quatre gardes).
- **Mission qui le lève.** Aucune mission de code : avis écrit du juriste (OP-B3) et décision sur un compte bancaire
  cantonné au nom de la plateforme. **Condition de levée** : avis du juriste reçu et compte cantonné ouvert ou écarté
  par écrit.
- **Questions ajoutées pour le juriste** : compte cantonné ; rôle du partenaire qui reçoit l'argent de ses
  commerçants (décision `01M8VEJSA8NZ72TY0566EGPCWD`) ; dette du détenteur du guichet envers la plateforme.

### OP-N237 — Accès HTTP d'un `PLATFORM_ADMIN` aux partenaires (4 décembre 2026)

Mission `conversion-uv-01M8VE70` (J), lots WP06 à WP09, décision du porteur du 04/12/2026 (ADR-315).
Écart de sécurité consigné (règle 3) : un droit prévu par le contrat n'est pas servi. **Bloque la
production : oui**, avec OP-B3, pour exploiter le modèle `PLATFORM` (à confirmer par le porteur).

- **Constat.** Un `PLATFORM_ADMIN` n'a pas de partenaire de transaction sur `/ledgers/{id}/…` ni
  sur les décisions de `/approval-requests` : il reçoit 403. Trois effets, une seule cause : (1)
  `requestDeskDebtWriteoff` (passage en créance) n'est pas atteignable par HTTP, il n'est prouvé que
  par les services ; (2) `getOperatorPayoutJustification` annonce `PLATFORM_ADMIN` au contrat mais
  répond 403, comme les routes voisines de versement ; (3) aucune configuration PSP au titulaire
  plateforme n'est créable par l'API (route réservée à `OPERATOR_ADMIN`) : aucune recharge PSP par
  l'API sur un événement `PLATFORM`. La démonstration pose cette configuration avec le rôle
  propriétaire de la base (développement seulement, refus de `NODE_ENV=production`).
- **Risque.** Une dette de guichet non versée ne se passe pas en créance par l'API ; aucune recharge
  PSP de bout en bout sans pose manuelle. Aucun droit n'est élargi : le 403 est plus strict que le
  contrat.
- **Mesures dans le système.** 403 figé par des tests ; passage en créance prouvé par les services
  (deux `PLATFORM_ADMIN`, délai, montant `outstanding`) ; configuration plateforme refusée aux rôles
  de partenaire.
- **Tests qui échouent si la limite s'élargit.** `desk-debt.spec.ts` (« limite connue : un
  PLATFORM_ADMIN sans partenaire reçoit 403 par HTTP (droit non élargi) »),
  `operator-payout.spec.ts` (cas `PLATFORM_ADMIN` (403)), `platform-reads.spec.ts` (création et
  activation
  d'une configuration plateforme : 403 pour les rôles de partenaire).
- **Mission qui le lève.** Mission d'accès de la plateforme aux partenaires (« Mission P », à
  lancer, entrée dans `PROMPTS-A-ENVOYER.md`). **Condition de levée** : un `PLATFORM_ADMIN` atteint
  ces routes avec un partenaire de transaction explicite et journalisé ; il peut créer une
  configuration PSP au titulaire plateforme ; les tests de 403 deviennent des tests d'accès ;
  `x-roles-matrix.spec.ts` couvre `requestDeskDebtWriteoff`, `getDeskDebt` et
  `getOperatorPayoutJustification` pour ce rôle.

**Levé en partie le 22/12/2026 (mission RS, WP15, ADR-413).** Un `PLATFORM_ADMIN` lit le versement unique et son justificatif, le
valide, le bloque et en saisit le résultat ; chaque lecture chez un partenaire est au journal d'audit (ADR-420, point 7). Preuves :
`payout-schedule.spec.ts`, `operator-payout.spec.ts`. **Restent** les effets (1), passage en créance (403), et (3), configuration PSP
au titulaire plateforme : la production reste bloquée par ce point.

**Mission MU (25/12/2026).** Le virement d'un PSP vers la banque est servi à la plateforme (ADR-429, ADR-430 ;
`psp-settlement.spec.ts`), pour cette seule action. Les effets (1) et (3) restent ouverts ; la suspension d'une configuration PSP de
la plateforme les rejoint (OP-N392, ADR-432, mission HE).

### OP-N238 — `/platform/cash-position` : 409 s'il y a plusieurs devises (4 décembre 2026)

Mission J, relecture de WP08. Le contrat ne décrit qu'une devise par réponse ; le serveur refuse
(409) s'il en trouve plusieurs, ce qui contredit la spec de J (une position par devise, aucun
refus). Sans effet aujourd'hui : un seul pays, XOF. **Décision du porteur à demander** : refuser
(contrat actuel) ou servir une position par devise (changement de contrat, rétrocompatible par
ajout). Bloque la production : non. Levé par : la décision, puis un lot du contrat et du serveur. La
démonstration reste en XOF.

Performance des deux lectures `/platform/*` (mesure du 04/12/2026, batterie complète) : elles
parcourent les partenaires actifs un par un, chacun dans sa transaction cloisonnée (aucun droit
nouveau). Environ 6 ms par partenaire, linéaire : 120 ms pour 15, 3,2 à 3,5 s pour 588. Pistes :
lecture en parallèle bornée, ou vue agrégée réservée à la plateforme (droit nouveau : décision du
porteur). Le test `platform-reads.spec.ts` porte un délai de 120 s et admet le 409 quand un autre
événement `PLATFORM` non XOF existe dans la base.

### OP-N239 — Export comptable : la plateforme n'est pas une entité exportable (4 décembre 2026)

Mission J (WP08). `accounting-export.service.ts` répond 404 pour la partie plateforme : les comptes
sans titulaire (portefeuilles, `C-CONVERSION`) vont à la plateforme, émettrice, comme avant, mais la
plateforme ne peut pas exporter sa propre comptabilité. Test : `platform-reads.spec.ts` (export de
la plateforme : 404). Bloque la production : non. Levé par : la mission des exports comptables, avec
OP-N241. Condition : un export de la plateforme couvrant `A-BANQUE`, `A-PSP-*` et les droits de la
redevance.

### OP-N240 — Relevé CSV du festivalier : une ligne par recharge (4 décembre 2026)

Mission J (WP05). `my-wallet-statement.service.ts` groupe par transaction : la recharge reste un
mouvement ; les deux temps (argent reçu, conversion) ne se voient que dans les lignes du grand
livre. SC-001 (« conversion visible sur les relevés ») est donc tenu pour le grand livre,
partiellement pour le relevé du festivalier. **Décision du porteur à demander** : un seul mouvement
(lisible par le festivalier) ou deux lignes. Bloque la production : non. Levé par : la mission de
l'application festivalier (I) si deux lignes sont voulues.

### OP-N241 — Purpose `CONVERSION` non mappé (4 décembre 2026)

Mission J (WP05). Le compte `C-CONVERSION` (`purpose = 'CONVERSION'`) n'a pas de correspondance dans
`statements/account-mappings.service.ts` : il apparaît « non mappé » dans les relevés de comptes.
Son solde net est nul à la fin de chaque transaction (garde de conversion), donc aucun montant ne
reste sans correspondance. Bloque la production : non. Levé par : la mission des exports comptables
(avec OP-N239) ; condition : une ligne de correspondance et son test.

### OP-N242 — `ADJUSTMENT` à deux personnes visible par `credited_other` (4 décembre 2026)

Mission J (WP02, WP03). Un `ADJUSTMENT` de source `BACKOFFICE`, à deux personnes, peut créditer des
UV d'un portefeuille sans conversion : comportement antérieur à J, non élargi. La vue
`issuance_coverage` expose ces crédits dans `credited_other` ; ils n'entrent pas dans `gap` et ne
déclenchent pas d'anomalie. Risque : une émission d'UV sans argent, décidée par deux personnes du
back-office, que seule la lecture de `credited_other` révèle. Test :
`tests_platform_views_payout.sql` (« credited_other n'entre pas dans l'écart »). Bloque la
production : non, mais à soumettre au porteur. Levé par : une décision sur le contrôle des
`ADJUSTMENT` qui créditent un portefeuille.

**Levé le 4 décembre 2026** (revue post-fusion de J, constat I2 ; correction demandée par le porteur) :
migration `0110`, ADR-316. En `PLATFORM`, une écriture autre qu'un achat d'UV ne peut plus créditer
net un portefeuille payé (`CL001`) ; une contre-passation est bornée par l'original ; un crédit de ce
type inséré hors `post_transaction` entre dans l'écart et ouvre `ISSUANCE_COVERAGE_GAP`.

### OP-N243 — `edge_ref_event` sans `funds_model` (4 décembre 2026)

Mission J (WP01). La liste de colonnes de `edge_ref_event` (migration `0063`) est figée :
`funds_model` n'est pas répliqué vers la passerelle, désactivée en V1 (mission A, ADR-308). En
`PLATFORM`, la recharge de la passerelle est de plus refusée par la garde (refus fermé). Bloque la
production : non. Levé par : la mission V2 (passerelle) ; condition : la colonne répliquée et la
passerelle qui construit la conversion.

### OP-N244 — `PLATFORM_ADMIN` de démonstration à semer sur l'API partagée (4 décembre 2026)

Mission J (WP09, décision du porteur du 04/12/2026). La personne `plateforme.demo`
(`PLATFORM_ADMIN`, sub `5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0005`) est dans le royaume Keycloak et dans
`tools/demo-data/seed-staff.ts` (commit `6f6ab92e`). Reste à la semer sur l'API partagée du porteur,
qui doit d'abord porter la mission J ; sans cela, les écrans de plateforme ne se montrent pas en
direct. **06/12/2026** : semée sur l'API partagée (`app_user` sans partenaire, rôle `PLATFORM_ADMIN` de portée
`PLATFORM`, accord du porteur), par une insertion limitée à cette personne (le script `seed-staff.ts`, qui
réapplique les cinq personnes, n'a pas été lancé) ; la connexion au back-office marche. Reste : l'API partagée
(`e47fd7d8`) ne porte pas la mission J, d'où le 404 de `/platform/cash-position` (les lectures `/platform/*` sont aussi appelées par le script de démonstration). Même famille
qu'OP-N237 (accès HTTP limité, 403 sur les routes de partenaire). Bloque la production : non
(démonstration seulement). Levé par : le semis sur l'API partagée, par le porteur.

### OP-N245 — `desk_debt_writeoff_open_at` en `SECURITY DEFINER` (4 décembre 2026)

Mission J (WP06, revue post-fusion, constat I3). Écart accepté par le porteur le 04/12/2026 et décrit
par ADR-314 ; il n'avait pas d'entrée ici (règle 3). Risque : une fonction `DEFINER` de plus,
exécutable par `cashless_app`, qui lit une table fermée (`edge_platform_setting`) ; elle ne lit qu'un
réglage et une date, cloisonnée par `assert_tenant`. Tests qui échouent si le droit s'élargit :
`tests_desk_debt_open_at.sql`, `tests_execute_grants.sql`. Bloque la production : non. Levé par :
aucune mission ; réexamen et relecture humaine à tout ajout au corps de la fonction.

### OP-N246 — Back-office : risques restants des sessions en base et du relais (4 décembre 2026)

Mission 14b `back-office-ecritures-01M90MS5` (WP13). Écarts décrits par **ADR-317** ; décision du porteur du 04/12/2026
pour l'adresse du client (règle 1). **Bloque la production : oui** pour les points 1, 2 et 3 (**décision du porteur du
04/12/2026**), non pour les autres.

1. **Clé de chiffrement des sessions dans la configuration du processus** (`BO_SESSION_KEYS`) : compromettre le serveur
   donne les jetons des sessions vivantes ; la base seule ne suffit pas. Test : `config.test.ts` (« production : clé de
   démonstration k0 refusée (admise en développement) », « refuse : %s » cas « sans clé »). Levé par : mission
   d'hébergement (après OP-N11) ; condition : clé tenue par un service de clés, non lisible par le processus.
2. **Adresse du client dépendante du proxy** : démarrage refusé en production si `BO_TRUSTED_PROXY_HOPS` vaut 0 ou manque ;
   `x-real-ip` jamais cru en production ; un nombre de sauts mal réglé rend l'adresse forgeable. Tests : `config.test.ts`
   (« production : BO_TRUSTED_PROXY_HOPS absent, vide ou 0 refusé (proxy de tête obligatoire) »), `client-ip.test.ts`
   (« x-real-ip n'est jamais cru : hops = 0 ou X-Forwarded-For absent ou trop court »). Levé par : mission 13 (recette
   V1) ; condition : topologie du proxy fixée et vérifiée.
3. **Plafond global de 10 000 connexions en cours** : un flot venu de nombreuses adresses (ou d'adresses illisibles, qui
   comptent comme une seule, `unknown`) refuse les connexions pendant 10 min ; aucune éviction. Test :
   `pending-login.test.ts` (« plafond global de sécurité : au-delà, refus »). Levé par : mission 13 (recette V1,
   décision du porteur du 04/12/2026 : bloque la production) ; condition : limitation de débit en tête de
   l'application (proxy ou pare-feu applicatif) vérifiée en recette, ou plafond rendu non bloquant pour les adresses
   connues.
4. **Cookie `__Host-bo_login` égal au `state`** (clé de `take`), sans identifiant distinct : divergence acceptée avec le
   plan. Attributs épinglés par `test/server/session/cookie.test.ts` (« connexion en cours : 600 s ; effacement :
   maxAge 0, mêmes attributs ») ; la divergence est épinglée par `test/server/auth/flow.test.ts` (« redirige vers
   Keycloak avec PKCE S256, state, nonce ; cookie de connexion HttpOnly » : valeur du cookie = `state`, ni vérificateur
   ni nonce) et l'usage unique par « connexion en cours rejouée : 400 au second passage » (constat de l'orchestrateur
   du 04/12/2026, le test existait). Levé par : aucune ; réexamen si le `state` cesse d'être à usage unique.
5. ~~**`readJsonBody` lit le corps avant de le mesurer** quand `Content-Length` est absent ou faux.~~ **Levé le
   04/12/2026 (mission 14b, décision du porteur, commit « fix(14b): corps JSON du relais lu en flux et borné »)** :
   lecteur borné commun au JSON et au CSV (`src/server/bff/validate.ts`, `readBounded`), arrêt dès 16 Kio + 1 octet,
   `Content-Length` absent ou faux sans effet. Tests : `test/server/bff/route-write.test.ts` (« JSON : flux sans fin ni
   Content-Length, lecture interrompue juste après la borne », « JSON : Content-Length mensonger… ») ; mutation
   vérifiée (l'ancienne lecture `request.text()` fait échouer le test du flux sans fin).
6. **Identifications non listées** (I1/C1) : aucune route du contrat ne liste les identifications ; révocation depuis
   l'identification créée dans la session ou un identifiant saisi (demande à deux, `202`). Levé par : mission qui ajoute
   une route de liste au contrat (aucune planifiée).
7. **Fenêtre de réauthentification ouverte par `window.open`** (bloquée : bouton de reprise) et retour par `postMessage`
   de même origine. Test : `use-write.test.tsx` (« message d'une autre origine ou d'un autre type : ignoré »). Levé par :
   aucune ; parcours Playwright de WP12 à relire.

Report à faire par l'orchestrateur : `PROMPTS-A-ENVOYER.md` et `PRD.md` (missions héritières : hébergement, mission 13).

### OP-N247 à OP-N255 — Back-office 14c : restes de la refonte visuelle (6 décembre 2026)

Mission 14c `back-office-maquettes-v2-01M95XY3` (WP11). Décrits par **ADR-318**. **Aucun ne bloque la production et
aucun n'affaiblit la sécurité** (relais, sessions, CSP, middleware et contrat sont inchangés, vérifié par `git diff`
vide depuis le commit du plan).

1. **OP-N247, captures** : `apps/back-office/e2e/demo/captures.spec.ts` (lecture seule, `BO_CAPTURES_DIR`) est écrit et
   lancé le 06/12/2026 par l'orchestrateur (back-office en `next start`, API partagée, Keycloak permanent, Chrome du
   poste : Playwright ne fournit plus Chromium pour macOS 13) : 32 captures ; COM-05, BO-08, BO-11, BO-13 et SUP-04
   non résolues (aucun élément dans les données de démonstration). Reste la relecture par une personne (colonne
   « écarts visibles » de `captures-14c/index.md`). Levé par : décision du porteur.
2. **OP-N248, thème Keycloak** : essayé le 06/12/2026 sur `kc-theme-14c` (8181) : `verifier-theme.sh` passe (champs,
   une seule origine, aucun script ajouté ; seule absence, la bascule sombre retirée par `darkMode=false`), capture
   `captures-14c/COM-01-theme-keycloak.png`. Le contrôle (d) a été corrigé (`f192fed2`) : il prenait un script du
   parent, servi sous le chemin du thème, pour un ajout. Reste : la marque affiche « Cashless » (maquette : « Xaamga »),
   et le porteur applique le thème au Keycloak partagé (`exports/keycloak`) après OP-N249 : l'agent n'y touche jamais.
   Levé par : décision du porteur.
3. **OP-N249, relecture humaine (règle 4)** : `tools/keycloak/themes/cashless/login/template.ftl` (gabarit de la page
   de connexion : il porte le formulaire d'identification) et `tools/keycloak/realm-cashless.json` (royaume). À relire
   avant d'appliquer le thème au Keycloak partagé. Levé par : décision du porteur.
4. **OP-N250, pastilles de nombre** : les maquettes affichent des nombres sur certaines entrées ; aucune opération du
   contrat ne les fournit, elles sont absentes (pas de faux nombre). Levé par : décision du porteur.
5. **OP-N251, contraste** : `ink3` (#6e6e76) sur `sunk` (#f0f0f2) donne 4,44:1. Les jetons viennent des maquettes
   (`tokens.json`). Levé par : décision du porteur.
6. **OP-N252, lignes longues** : commentaires et chaînes de classes de plus de 100 caractères, à reformater à la fusion
   de la mission (Prettier est configuré). Levé par : décision du porteur (fusion).
7. **OP-N253, MCH-02** : l'entrée « Ventes » du commerçant ouvre `/sales` sans `eventId` et `listEvents` n'est pas
   permis au rôle ; impasse constatée par WP03 et WP04. Levé par : décision du porteur.
8. **OP-N254, entrées grisées** : un écran dont l'opération manque au contrat reste grisé (« bientôt ») ; la liste est
   dans `carte-ecrans.md` (« Opérations ou données absentes du contrat »). Griser n'est pas protéger (C-005). Levé par :
   décision du porteur (le contrat est stable ; tout ajout rétrocompatible lui est signalé avant).
9. **OP-N255, contradictions maquettes/contrat** : voir la ligne d'index ci-dessus ; le contrat (`x-roles`) l'emporte
   (§0.3), les maquettes ne sont pas normatives. Levé par : décision du porteur.

Report à faire par l'orchestrateur : `PROMPTS-A-ENVOYER.md` et `PRD.md` si une mission héritière est décidée.

### OP-N256 à OP-N261 — Back-office 14d : restes des écrans du partenaire et de la plateforme (6 décembre 2026)

Mission 14d `back-office-prestataire-plateforme-01M96BW6` (WP07). Décrits par **ADR-319**. **Aucun ne bloque la
production et aucun n'affaiblit la sécurité** : le contrat est inchangé, aucune garde n'est retirée, aucun secret n'est
exposé (le relais ajoute 22 opérations sous la garde des autres).

1. **OP-N256, captures** : `apps/back-office/e2e/demo/captures.spec.ts` (lecture seule) prend aussi le compte
   `plateforme.demo` (mot de passe `BO_E2E_PASSWORD_PLATEFORME_DEMO`) ; sortie dans `captures-14d/`. Captures
   produites le 06/12/2026 par l'orchestrateur (`captures-14d/index.md`, écrans vides signalés) ; PLT-01 en 404 tant que
   l'API partagée ne porte pas la mission J (capture à refaire). Reste leur relecture par une personne.
2. **OP-N257, `last_error`** : champ de `TagKeyJob` affiché tel quel dans les tâches de clé. Options : demander à l'API
   de préciser sa description (ce qu'elle y écrit), ou tronquer/masquer côté back-office.
3. **OP-N258, retrait d'une clé `SHARED`** : bouton proposé, refus `409` de l'API affiché par `messageForFailure`.
4. **OP-N259, focus** : pas de piège de focus dans les deux dialogues de création écrits à la main ; vérifié dans les
   sources (aucune gestion de Tab). Test à écrire quand un dialogue commun existe.
5. **OP-N260, relecture humaine (règle 4)** : liste dans la ligne d'index.
6. **OP-N261, écrans sans page** : voir la ligne d'index.

Report à faire par l'orchestrateur : `PROMPTS-A-ENVOYER.md` et `PRD.md` si une mission héritière est décidée.

### OP-N262 — Back-office 14d : refus de l'API pour un rôle sans droit non montré en direct (6 décembre 2026)

Revue post-fusion de la mission 14d (constat C2), décision du porteur du 06/12/2026. NFR-004 (« l'API reste seule
juge ») n'est prouvée que par le masquage des actions à l'écran (`can()`) et par le relais, qui transmet sans
décider (`route-write.test.ts`) ; aucun test ni aucune démonstration ne montre un refus `403` de l'API réelle pour
une écriture de la 14d avec un rôle sans droit. Le contrôle existe côté API (missions antérieures, `x-roles`). Ce
n'est pas un écart de sécurité : rien n'est retiré, seule la preuve de bout en bout manque. Bloque la production :
non. Levé par : une vérification en direct sur l'API partagée (par exemple `createOperator` avec `presta.demo`,
ou une demande sur les clés avec `orga.demo`, réponse `403` attendue), consignée dans `captures-14d/index.md`.

### OP-N263 à OP-N270 — Back-office 14e : restes des écrans du cycle de l'événement (7 décembre 2026)

Mission 14e `back-office-cycle-evenement-01M96NC3` (WP09). Décrits par **ADR-320**. **Aucun ne bloque la production et
aucun n'affaiblit la sécurité** : le contrat est inchangé, aucune garde n'est retirée, aucun secret n'est exposé (le
relais ajoute 14 opérations sous la garde des autres). OP-N265 (a) est un **renforcement** de sécurité à prévoir, non un
écart.

1. **OP-N263, captures** : `apps/back-office/e2e/demo/captures.spec.ts` (lecture seule) prend le compte `orga.demo`
   (mot de passe `BO_E2E_PASSWORD_ORGA_DEMO`) ; sortie dans `captures-14e/`. Non produites par le lot ; reste leur
   production puis leur relecture par une personne. Levé par : `captures-14e/index.md` mis à jour avec la date.
2. **OP-N264, relecture humaine (règle 4)** : liste dans la ligne d'index. Levé par : relecture avant la fusion.
3. **OP-N265, noms d'objets** : voir la ligne d'index. Risque faible (cache d'un profil fixe). Condition de levée : clés de
   cache avec `operatorId` dès qu'un sélecteur de partenaire existe, test sur le cast `as BffOperationId`.
4. **OP-N266, FR-013** : voir la ligne d'index. Condition de levée : clés de texte communes pour les personnes.
5. **OP-N267, clé d'idempotence** : voir la ligne d'index. Risque : une saisie corrigée après un refus 4xx reçoit un
   `409` au lieu d'être traitée ; l'utilisateur doit recharger. Levée par : une mission qui corrige les formulaires de
   la 14b et des missions précédentes ; condition : test par formulaire (refus 4xx, puis nouvel envoi avec une autre clé).
6. **OP-N268 à OP-N270** : voir les lignes d'index ; aucune ne change un droit ni une garde.

Report à faire par l'orchestrateur : `PROMPTS-A-ENVOYER.md` et `PRD.md` si une mission héritière est décidée.


### OP-N271 à OP-N285 — Back-office 14f : mise en place, argent et écrans du partenaire (7 décembre 2026)

Mission 14f `back-office-mise-en-place-argent-01M984P6` (WP13). Décrits par **ADR-321 à ADR-325**. Écarts qui
**affaiblissent** la sécurité, tous acceptés par le porteur et nommés : OP-N271 (anneau SMTP sans KMS, ADR-322), OP-N275
et OP-N278 (limite en mémoire, garde SSRF incomplète, ADR-323), OP-N277 (écritures du personnel gardées au relais seul,
ADR-321). Un **renforcement** : la réauthentification récente exigée par l'API sur les deux écritures du compte d'envoi
(ADR-321). Chaque écart porte son risque, sa mission, sa condition de levée et un test de borne (bloc 14f de
`apps/api/test/integration/invariants-cloture/consignation.spec.ts`).

- **OP-N271** : risque, la clé est dans l'environnement du processus public ; levé par la mission d'hébergement
  (rescellement sous KMS) ; **bloque la production : Oui**.
- **OP-N272, OP-N273, OP-N274, OP-N276** : écrans partiels ou sans effet, sans incidence sur un droit ni une garde ; levés
  par les missions H (mode, grand livre), E (code d'activation) et G (alertes de retard).
- **OP-N275** : risque, volume d'e-mails d'essai non strictement borné en multi-instances ; levé par un compteur partagé.
- **OP-N277** : risque, jeton `OPERATOR_ADMIN` volé utilisé sur l'API sans réauthentification pour les écritures du
  personnel ; levé par `@RequireRecentAuth()` sur chacune.
- **OP-N278** : risque, connexion sortante vers un réseau interne par une forme d'adresse non refusée ; levé en
  complétant les plages ; **bloque la production du service `mail.smtp`**.
- **OP-N279** : essai réel du porteur ; **bloque la production**.
- **OP-N280** : relecture humaine, liste dans la ligne d'index ; l'agent qui a écrit le code ne vaut pas relecture
  indépendante. Levé par : relecture avant la fusion.
- **OP-N281, OP-N282, OP-N283, OP-N284** : restes d'affichage, de calcul approché, de contrat et de tests, listés dans
  les lignes d'index ; aucun ne change un droit ni une garde.
- **OP-N285** : `auth_time` vérifié en vrai le 07/12/2026 sur les deux jetons (outil `tools/keycloak/verifier-auth-time.sh`) ;
  **levé le 07/12/2026** : essai de bout en bout fait le 07/12/2026 (accord du porteur, port 3100) : `apps/back-office/e2e/demo/op-n285.spec.ts`, Keycloak de démo réel, API et back-office de la branche sur une base de démo dédiée, aucune écriture en base ni recul d'horloge ; statuts du relais `[200, 401 REAUTH_REQUIRED, 200]` : enregistrement direct à la connexion, puis, après 5 min 10 s réelles, un seul refus, réauthentification `prompt=login&max_age=300`, mot de passe ressaisi (jamais conservé), un seul succès, sans boucle ; l'API a accepté le nouveau jeton d'accès (PUT 200). La garde n'a
  été ni contournée ni simulée.

Report fait par WP13 dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (missions d'hébergement, E, F, G, H et 13).


### OP-N286 à OP-N289 — Back-office 14h : lectures et droits (8 décembre 2026)

Mission 14h `back-office-ajouts-contrat-01M99TK8` (WP01). Décrits par **ADR-326** et **ADR-327**. Un seul droit
**élargi**, décidé par le porteur avant le code : `SUPERVISOR` en lecture sur `listDevices` et `getDevice`, borné à
l'événement de son rattachement (ADR-326, test de borne en WP03). Aucun écart qui affaiblit la sécurité autrement.

- **OP-N286** : risque, aucun (moins de lecture) ; la plateforme ne voit pas l'audit des partenaires ; levé par la
  mission P.
- **OP-N287** : le compte SMS par partenaire n'existe pas ; l'écran PLT-09 le dit (`per_operator_sms_account = false`).
- **OP-N288** : MCH-06, MCH-08 et SUP-08 à reposer au porteur.
- **OP-N289** : relecture humaine, liste dans la ligne d'index ; l'agent qui a écrit le code ne vaut pas relecture
  indépendante. Levé par : relecture avant la fusion.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14h, mission P) par l'orchestrateur.

### OP-N290 à OP-N295 — Back-office 14i : appels des stands, redevance et jours fermés (8 décembre 2026)

Mission 14i `back-office-appels-redevance-01M9ATR7` (WP01). Décrits par **ADR-328**. Écarts **acceptés par le porteur
avant le code**, qui élargissent un droit ou reportent un contrôle : première écriture du `SUPERVISOR` et nom lu par le
terminal (OP-N290), droit de la plateforme sur le délai de contestation (OP-N291), redevance sans écriture avec
rapprochement reporté (OP-N292). Aucun autre droit élargi. Chaque écart porte son risque, sa mission, sa condition de
levée et un test de borne.

- **OP-N290** : risque, un jeton `SUPERVISOR` volé ou une erreur de portée prend ou clôt l'appel d'un autre stand
  (aucune donnée financière) ; garde qui renforce : refus si l'événement est `CLOSED` ; aucune mission ne le lève.
- **OP-N291** : risque, une erreur de la plateforme change la durée de contestation d'un partenaire (aucun montant) ;
  réauthentification et audit ; aucune mission ne le lève.
- **OP-N292** : risque, **double paiement** de la redevance (ligne `PAID` et versement `payout` au bénéficiaire
  `PLATFORM`) ; bandeau de rappel sur PLT-07 ; levé par la mission F.
- **OP-N293** : constat de la recherche (R-03), clôture hors périmètre de la 14i.
- **OP-N294** : valeur à confirmer par le porteur.
- **OP-N295** : relecture humaine, liste dans la ligne d'index ; l'agent qui a écrit le code ne vaut pas relecture
  indépendante. Levé par : relecture avant la fusion.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission F) par WP01.

### OP-N297 à OP-N299 — Back-office 14k : finition (9 décembre 2026)

Mission 14k `back-office-finition-01M9DCFY` (WP02). Décrits par **ADR-330**. Un seul groupe d'écarts **accepté par le
porteur avant le code**, qui élargit un droit : la lecture des identifications et des dépôts par l'administrateur du
partenaire et de l'organisateur (OP-N297). Le retrait des administrateurs de la plateforme renforce. Aucun autre droit
élargi.

- **OP-N297** : risque, un jeton volé ou une erreur de portée expose des identifications (4 derniers caractères de la
  pièce) ou des dépôts d'un autre partenaire ou organisateur ; aucune mission ne le lève. Motif de révocation (texte
  libre) réservé à `OPERATOR_ADMIN` depuis le 10/12/2026 (renforcement, ADR-330).
- **OP-N298** : relecture native des traductions es, it, pt avant la production.
- **OP-N299** : relecture humaine, liste dans la ligne d'index ; l'agent qui a écrit le code ne vaut pas relecture
  indépendante. Levé par : relecture avant la fusion.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14k).

### OP-N300 et OP-N301 — Back-office 14k : plafond du journal et devise du remboursement (9 décembre 2026)

Mission 14k `back-office-finition-01M9DCFY`. OP-N300 est décrit par **ADR-331** (écart qui affaiblit un contrôle, accepté
par le porteur avant le code). OP-N301 est une limite sans ADR : aucun droit ni contrôle affaibli.

- **OP-N300** : risque, déni de service sur le relais du back-office (corps de 256 Kio lu en mémoire pour
  `importDeviceJournal`, seule opération concernée) ; test de borne
  `apps/back-office/test/server/bff/route-write.test.ts` ; levé par un import par flux ou un dépôt direct (mission de
  recette ou mission du relais, à proposer). Fichiers à relire : voir OP-N299.
- **OP-N301** : le plafond de remboursement en espèces (`cash_refund_single_max_cap`) au niveau partenaire n'a aucune
  source de devise au contrat ; le montant est saisi en unités mineures de la devise de chaque événement. Levé par un
  champ de devise au contrat (ajout rétrocompatible, soumis au porteur) ou par une règle explicite.

Report : `PROMPTS-A-ENVOYER.md` (mission 13) et `PRD.md` (mission 14k).

### OP-N302 — Back-office 14k : règles de l'API recopiées par WP20 (10 décembre 2026)

Revue post-fusion de la 14k (`kitty-specs/back-office-finition-01M9DCFY/mission-review-report.md`, m7). WP20 masque ou
désactive les actions que l'API refusera ; pour cela l'écran recopie des règles de l'API. Aucun contrôle de sécurité
n'en dépend (l'API refuse dans tous les cas), mais une dérive ferait proposer une action refusée ou cacher une action
permise, sans alarme :

- 15 lignes « API » de `apps/back-office/src/features/approvals/action-roles.ts` sans test de dérive contre `apps/api`
  (les lignes « SPEC » sont comparées au tableau de la SPEC §3.2) ;
- droits à versement lus sur une page : bénéficiaire hors page, bouton désactivé à tort ;
- `lotGate` (`features/finance/payouts-tab.tsx`) sous-estime les rôles d'un lot sous filtre de statut ;
- historique des attributions retirées non affiché.

Levée : test de dérive lisant les règles de `apps/api` (à rattacher à la source unique prévue après la 14f), pagination
complète des droits. Report : `PRD.md` (mission 14k) et `PROMPTS-A-ENVOYER.md` (mission 14m).

### OP-N303 à OP-N312 — Back-office 14m : écrans restants (10 décembre 2026)

Mission 14m `back-office-ecrans-restants-01M9EW0F` (WP01). Décrits par **ADR-332 à ADR-339**, tous **acceptés par le porteur
avant le code** (plan du 10/12/2026). Le tableau d'index ci-dessus donne le risque et la levée de chacun ; un test de
borne est prévu pour chaque écart (chemins dans l'ADR correspondant) ; les lots d'API les écrivent.

- **OP-N303** SUP-08 (ADR-333) ; **OP-N304** OPE-14, renforce (ADR-334) ; **OP-N305** et **OP-N308** COM-08, `notifier` et SMS
  (ADR-335) ; **OP-N306** et **OP-N307** PLT-09 (ADR-336) ; **OP-N309** COM-06 (ADR-337) ; **OP-N310** lectures (ADR-338) ;
  **OP-N311** ORG-12 (ADR-339) ; **OP-N312** livraison au moins une fois (ADR-335).
- **Fichiers à faire relire par une personne** (l'agent qui a écrit le code ne vaut pas relecture indépendante) : migrations
  `0116` à `0120`, `post-roles.sql` § 22, `roles.sql`, `assert_reversible`, `unblock_wallet` ; `notifier/` et `sms-vault.ts` ;
  `identity/cashier-access/*` ; `audit/operator-audit-read.*` ; `organization/platform/platform-overview.*` ;
  `tools/contract-stability/contract-baseline.json` et `x-roles/roles.json`. Levé par : relecture avant la fusion de la PR.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14m).

### OP-N313 à OP-N315 — Back-office 14m : compléments de consignation (10 décembre 2026, WP15)

Décrits par **ADR-340**, relevés par les relectures de WP06, WP07 et WP09. **Écarts déjà acceptés au plan** : aucun ; ce sont
des limites constatées au code, consignées ici avec leur borne (règle 3) ; aucun n'élargit un droit.

- **OP-N313, bloque la production.** Aucun adaptateur SMS réel n'existe : seul `FakeSmsSender`. Le faux est refusé en
  production (règle 2, `notifier-production.spec.ts`) et, comme `SmsModule` est chargé par l'API publique, **l'API
  publique refuse elle aussi de démarrer en production** tant qu'aucun adaptateur réel n'a d'essai consigné. **À signaler au
  porteur : point ouvert bloquant pour toute mise en production.**
- **OP-N314.** Voir le tableau d'index : SELECT de `secret_sealed` non restreint, essai SMS envoyé sous verrou de ligne,
  `SmsVaultError` en 500. Le secret n'est jamais rendu ni journalisé.
- **OP-N315.** Lien vers l'écran des notifications, langue `fr` seule.
- **Variables de déploiement nouvelles** (reportées dans `docs/SERVICES-EXTERNES.md` § 2.24 et `.github/CI.md`) :
  `CASHIER_CODE_HMAC_KEY`, `CASHLESS_NOTIFIER_PASSWORD`, `DATABASE_URL_NOTIFIER`, `NOTIFIER_BACKOFFICE_URL`.
- **Renforcements faits, sans dette** : mot de passe géré du rôle `cashless_notifier` (`CASHLESS_NOTIFIER_PASSWORD`,
  `migrate` refusé en production sans lui) ; migration `0121` (le rappel « étape suivante possible » suit toutes les
  conditions de `set_event_status`, et un bail expiré à la 5e tentative passe en `FAILED`) ; empreinte du code du caissier liée
  à la personne (ADR-339).
- **Fichiers à faire relire par une personne** (complète la liste d'OP-N303 à OP-N312) : `migrations/0121_reminders_fixes.sql`,
  `packages/ledger-sql/src/migrate.ts` (mot de passe du rôle), `apps/api/src/operator-settings/sms/sms-account.repository.ts`
  et `sms-account.service.ts` (ouverture du secret), `apps/api/src/identity/cashier-access/cashier-code.ts` (empreinte
  HMAC). Levé par : relecture avant la fusion de la PR.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14m ; missions héritières : E, hébergement, recette).

### OP-N316 à OP-N320 — Mission W : WhatsApp réel par l'API Cloud de Meta (10 décembre 2026)

Décrits par **ADR-341** (décision), **ADR-342** (limites) et **ADR-343** (migration 0122). **Écart de sécurité** : aucun
affaiblissement n'est codé ; limites constatées avec leur borne.

- **OP-N316.** Accusés de réception en mémoire du processus (voir le tableau d'index).
- **OP-N317.** Jeton de longue durée en variable d'environnement.
- **OP-N318.** Numéro de test, modèles à approuver ; `whatsapp` hors `PRODUCTION_ENABLED_SERVICES` : **bloque l'envoi réel en
  production** (le réel est refusé au démarrage).
- **OP-N319.** Livraison « au moins une fois », corps des statuts conservés 30 jours.
- **OP-N320.** OP-N313 reste ouvert : le SMS est toujours factice.
- **Variables nouvelles** (reportées dans `docs/SERVICES-EXTERNES.md` § 2.13) : `WHATSAPP`, `WHATSAPP_ACCESS_TOKEN`,
  `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID`, `WHATSAPP_APP_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_API_BASE`,
  `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_OTP_TEMPLATE_NAME`, `WHATSAPP_OTP_TEMPLATE_LANG`,
  `WHATSAPP_NOTIFY_TEMPLATE_NAME`, `WHATSAPP_NOTIFY_TEMPLATE_LANG`, `WHATSAPP_HTTP_TIMEOUT_MS`.
- **Fichiers à faire relire par une personne** : `packages/ledger-sql/migrations/0122_whatsapp_channel.sql` et la section 23 de
  `post-roles.sql` (fonctions `SECURITY DEFINER`, droits), `apps/api/src/whatsapp/whatsapp-signature.ts` et
  `whatsapp-webhook.service.ts` (cryptographie, route publique), `whatsapp-client.ts` (secret, journaux). Levé par : relecture
  avant la fusion de la PR.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission W ; missions héritières : hébergement, mission SMS).

### OP-N321 — Démo locale : Stripe et Wave en réel avec les clés de production de Xaamga Ticket (10 décembre 2026)

Décrit par **ADR-345**. **Écart de sécurité accepté par le porteur** (choix du 10/12/2026 : « Stripe + Wave réels, test sans
payer »).

- **Risque.** Les clés de production de Xaamga Ticket (Stripe live, Wave) sont posées dans le coffre « fichier » du poste
  (`~/.cashless-secrets/coffre-psp`, chmod 600, hors dépôt) et utilisées par l'API de démonstration (`NODE_ENV=development`,
  faux serveur d'identité et faux KMS), exposée sur Internet par ngrok. Toute personne qui a l'adresse et un compte de démo
  peut aller jusqu'au paiement réel ; l'argent arrive sur le compte de Xaamga Ticket et se rembourse hors plateforme.
- **Bornes.** `PSP_ADAPTER_MODES` et le coffre fichier refusent le démarrage en production (tests
  `apps/api/test/unit/psp/provider-modes.spec.ts`, `psp-dev-simulation.spec.ts`) ; la route de simulation ne déclare jamais
  payée une recharge confiée à un PSP réel (`apps/api/test/unit/psp-dev-simulation-real-adapter.spec.ts`, échoue si la limite
  s'élargit) ; Orange Money et PayDunya restent simulés ; essai de connexion sans paiement (`npm run essai`, session créée puis
  expirée).
- **Levé par.** Mise en ligne de la démo sur AWS avec des clés de test (Stripe `sk_test_…`) ou fin de la démo locale :
  retirer `PSP_ADAPTER_MODES` et le coffre fichier de l'API partagée. Condition : plus aucune clé de production sur le poste.
- **Fichiers à faire relire par une personne** : `apps/api/src/dev/psp-simulation.service.ts` (garde), réglages de démarrage de
  `exports/cashless-api-main` (hors dépôt).

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (mission 14n, démo ; mission héritière : hébergement AWS de la démo).

### OP-N322 — Comptes du personnel créés par le back-office (11 décembre 2026)

Décrit par **ADR-346**. **Écart de sécurité accepté par le porteur le 10/12/2026** (droit plus large, secret plus exposé).

- **Droit.** Le compte de service `cashless-staff-admin` a `manage-users` sur tout le royaume : il peut agir sur tout compte,
  administrateurs compris. L'API n'en exerce que deux appels (création, suppression du compte qu'elle vient de créer) ;
  borne : `apps/api/test/unit/identity/staff-accounts.spec.ts`.
- **Secret.** `IDENTITY_ADMIN_CLIENT_SECRET` en variable d'environnement, sans coffre ni rotation.
- **Mot de passe provisoire.** Affiché une fois dans le back-office, à remettre par un canal sûr ; WhatsApp quand un modèle
  dédié sera approuvé par Meta.
- **Production.** `identity.keycloak-admin` hors `PRODUCTION_ENABLED_SERVICES` : le réel est refusé au démarrage ; aucun
  essai livré (`npm run essai -- identity.keycloak-admin` refusé).
- **Fichiers à faire relire par une personne** : voir ADR-346. Levé par : relecture avant la fusion de la PR.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (missions héritières : connexion du personnel, hébergement).

### OP-N323 — Identifiants PSP saisis dans le back-office (11 décembre 2026)

Décrit par **ADR-348**. **Écart de sécurité accepté par le porteur le 11/12/2026** (secret plus exposé, droit plus large).

- **Transit.** Les identifiants passent par le navigateur, le relais et l'API ; ni journal, ni audit (référence seule), ni
  registre d'idempotence (empreinte HMAC du corps seulement).
- **Droit du coffre.** L'API crée des secrets (`CreateSecret` sur `psp/*`, fichier exclusif en démo), sans jamais en
  remplacer ni en relire par cette voie ; borne : `apps/api/test/unit/psp/psp-secret-store-write.spec.ts`.
- **Orphelins.** Un dépôt sans configuration créée reste dans le coffre (aucun nettoyage).
- **Réauthentification.** Non exigée par l'API sur cette route (même écart que OP-N277).
- **Fichiers à faire relire par une personne** : voir ADR-348. Levé par : relecture avant la fusion de la PR.

Report : `PROMPTS-A-ENVOYER.md` et `PRD.md` (missions héritières : hébergement, connexion du personnel).



### OP-N324 — Clé des photos de reçus « Autre » dans la configuration du processus (11 décembre 2026)

Décrit par **ADR-352** (mission C, `guichet-deux-detenteurs-01M9K9KD`). **Écart de sécurité accepté par le porteur le
11/12/2026** (secret plus exposé). Photos chiffrées en base par l'API, anneau `RECEIPT_KEYRING` dans la configuration
du processus public. Levé par la mission d'hébergement (clé au KMS). Tests de borne : lecture réservée aux deux rôles,
démarrage refusé en production sans anneau, aucun octet de photo dans les journaux. Fichiers à faire relire par une
personne : `apps/api/src/receipts/receipt-vault.ts`, configuration de l'anneau.

**Livré le 22/12/2026 (mission RS, WP05 et WP07).** L'écart demeure. Le chiffré est dans un compartiment S3 privé et non plus en base
(ADR-417) : il faut lire la configuration du processus public et ce compartiment pour voir une photo. L'anneau n'est lu que par le
processus public ; la maintenance efface sans pouvoir ouvrir. Preuve : `receipt-read.spec.ts`. À faire relire aussi :
`apps/api/src/receipts/s3-photo-store.ts`.

### OP-N325 — Photo d'un achat « Autre » jamais rapproché (11 décembre 2026)

La photo n'est effacée que 90 jours après le rapprochement ou la perte confirmée ; un achat resté en écart garde sa
photo sans limite (ADR-352). À trancher par le porteur avec le juriste : durée maximale, puis borne codée.

**Étendu le 22/12/2026 (ADR-416, décision du porteur)** : la photo d'un achat **contre-passé** sans rapprochement n'a pas
d'échéance non plus. Risque : donnée personnelle gardée sans limite. Levée : durée maximale codée pour les deux cas, avant
la production. Test (WP19) : aucun autre cas ne laisse `purge_after` vide.

### OP-N326 — Clé des photos de profil dans la configuration du processus (12 décembre 2026)

Décrit par **ADR-354** (mission K, `profil-utilisateur-01M9MNK0`). **Écart de sécurité accepté par le porteur le
12/12/2026** (`DM-01M9MPZJM0RFW5HTE0KDBZK0SD`, secret plus exposé). Photos chiffrées en base par l'API (AES-256-GCM),
anneau `PROFILE_KEYRING` dans la configuration du processus public ; métadonnées EXIF non retirées. Risque : quiconque lit
cette configuration et la base lit les photos. Levé par la mission d'hébergement (clé au KMS) ; condition : aucune clé de
photo en clair dans la configuration. Tests de borne : démarrage refusé en production sans anneau, photo illisible avec
l'enveloppe d'un autre compte, aucun octet de photo dans les journaux. Bloque la production : oui, jusqu'à la levée par le KMS (comme OP-N324).
Raison de l'écart (règle 3) : aucun KMS réel avant la mission d'hébergement, et un stockage externe ajouterait un service
que la production fermée ne peut pas essayer ; S3 en Object Lock ne permet pas la suppression exigée.
Fichiers à faire relire par une personne : le coffre de la photo (`apps/api/src/profile/`), configuration de l'anneau.
**Portée resserrée le 13/12/2026** (revue post-fusion, constat M2) : l'anneau n'est lu et exigé que par le processus
public (`profileKeyringSettings`, `ProfileVaultModule`), plus par `loadConfig` ; garde
`apps/api/test/unit/profile/vault/profile-keyring-scope.spec.ts`.

### OP-N327 — Avis du juriste sur le profil (12 décembre 2026)

Décrit par **ADR-353**. Avis écrit à obtenir sur : sexe et photo (données sensibles), mineurs (aucune condition d'âge à la
création du compte dans cette version, `DM-01M9MNMTYNNMNAP5ZZY2ZHS9Y1`, `DM-01M9MP5PB923BAWVNF8Q677K1K`), finalité de la
ville et du quartier, durée de conservation (395 jours par défaut, OP-N12), loi sénégalaise 2008-12 et CDP. **Bloque la
production : oui.** Responsables : porteur et juriste.

### OP-N328 — Anonymisation du compte festivalier à l'échéance (12 décembre 2026)

Lacune **antérieure à K**, rendue visible par elle (plan, « Écart à la spec ») : la spec range le téléphone dans le
profil (FR-013), mais le numéro est aussi l'identité du compte (`customer_identity`) : l'effacer ferme le compte. K
anonymise les champs du profil et la photo ; le numéro et l'historique nominatif du compte restent, sans affaiblir
l'existant. **Bloque la production : oui** (données personnelles conservées sans fin, contraire à §13.5). Mission : à fixer
par le porteur. Test à écrire par cette mission : numéro et historique nominatif anonymisés à l'échéance.

### OP-N329 — Cinq routes du personnel hors de la garde RISK-2 (13 décembre 2026)

Écart **accepté par le porteur** (ADR-356) : `StaffPhoneController.request` et `.confirm`,
`StaffUserProfileController.put`, `.putPhoto` et `.deletePhoto` écrivent par les fonctions `staff_*` hors de la
transaction d'idempotence ; les rendre conformes exigerait d'élargir les droits de `cashless_platform`. Risque :
réponse rejouée sans l'écriture, ou l'inverse, après une panne entre les deux ; borné (opérations idempotentes par
nature, code de téléphone limité). **Bloque la production : non.** Test : `RISK2_EXCEPTIONS` dans
`apps/api/test/unit/idempotency-guard.spec.ts` (liste fermée de 5, échoue si elle grandit). Levée : mission à fixer
par le porteur (fonctions dédiées sous la transaction de la plateforme) ; condition : liste vide.

### OP-N330 — Identité de l'appelant fournie par l'API aux fonctions DEFINER de K (13 décembre 2026)

Décrit par **ADR-357** (revue post-fusion de K, constats m1 et m2). Les fonctions `staff_*` et `customer_phone_apply`
(`0127`) reçoivent l'identité de l'appelant de l'API, sans preuve dans la base ; leur propriétaire ignore la RLS forcée,
comme les `ops_*` (post-roles § 12c). Risque : qui contrôle le processus public ou la connexion `cashless_app` lit ou
écrit le profil et la photo de toute personne ACTIVE du personnel, et peut rediriger un compte festivalier vers un autre
numéro. **Bloque la production : non** (même limite que les `ops_*`, déjà acceptée). Tests qui échouent si la limite
s'élargit : `packages/ledger-sql/tests/tests_execute_grants.sql` et `tests_user_profile_functions.sql` (EXECUTE à
`cashless_app` seul, `search_path` fixé). Levée : mission à fixer par le porteur, avec les `ops_*` ; condition : aucune
fonction DEFINER de K ne prend l'identité de l'appelant en paramètre.

### OP-N331 — Portée `EVENT` de `SUPERVISOR` et `CASHIER` imposée par l'API, contrainte en base inchangée (13 décembre 2026)

Décrit par **ADR-358** (plan de la mission E). Risque : Une écriture qui contourne l'API (connexion `cashless_app` compromise, fonction future) peut encore poser une portée `ORGANIZER` ; la personne agirait alors sur tous les événements de l'organisateur. **Bloque la production : non.** Tests qui échouent si la
limite s'élargit : pgTAP `tests_role_scope_bound.sql` (aucune ligne active `ORGANIZER` pour ces rôles ; liste des portées figée) ; Jest : `grantRole` portée `ORGANIZER` → `422`. Levée : Mission à fixer par le porteur ; condition : `role_assignment_role_scope` n'accepte plus `ORGANIZER` pour ces rôles.

### OP-N332 — Compte de service Keycloak élargi à la désactivation, la réactivation et au PIN du personnel (13 décembre 2026)

Décrit par **ADR-359** (plan de la mission E). Risque : Le secret du compte de service permet de bloquer ou de réinitialiser le PIN de tout le personnel de la plateforme (pas des comptes d'administration de Keycloak). **Bloque la production : non.** Tests qui échouent si la
limite s'élargit : `staff-accounts.spec.ts` : liste fermée des chemins et méthodes ; essai du royaume : refus sur un compte hors du groupe du personnel. Levée : Mission à fixer par le porteur ; condition : un compte de service par partenaire, ou opérations portées par Keycloak lui-même.

Extension du 13/12/2026 (WP06, décision du porteur `DM-01M9RMJG31W4Y0GK06YK2D8HX7`) : `cashless-terminal-admin` lit aussi
`GET users/<id>/credentials` (métadonnées, cible unique) pour retirer le PIN ; `manage-users` couvre tout le royaume
`cashless-terminal`, qui ne contient que les comptes miroirs. Test : `terminal-admin-bounds.spec.ts` (liste fermée).

### OP-N333 — PIN des caissiers et superviseurs vérifié dans un royaume Keycloak dédié, par échange direct (13 décembre 2026)

Décrit par **ADR-360** (plan de la mission E). Risque : Le PIN transite par l'API (jamais journalisé ni stocké) ; le *direct grant*, déconseillé par OAuth 2.1, est ouvert dans ce royaume. **Bloque la production : non.** Tests qui échouent si la
limite s'élargit : `terminal-realm.spec.ts` : `cashless-terminal-session` et `cashless-terminal-approval` seuls clients à *direct grant*, aucun autre flux ; Jest : essai compté avant l'appel, 0 dépassement sur 20 essais parallèles. Levée : Mission à fixer par le porteur ; condition : le terminal s'authentifie lui-même chez Keycloak.

### OP-N334 — Jeton du caissier lié au terminal en base, et non par certificat (RFC 8705) (13 décembre 2026)

Décrit par **ADR-361** (plan de la mission E). Risque : La passerelle hors ligne s'appuie sur sa dernière réplication : un retrait fait pendant la coupure n'y vaut qu'à la réplication suivante (comme SPEC §3.3). **Bloque la production : non.** Tests qui échouent si la
limite s'élargit : Jest : jeton présenté par un autre terminal → `401` ; passerelle : idem sur `edge_staff_session`. Levée : Mission à fixer par le porteur ; condition : jetons de personne émis avec `cnf.x5t#S256` et vérifiés.

### OP-N335 — Jeton d'approbation signé par Keycloak, liaison à l'action tenue en base (13 décembre 2026)

Décrit par **ADR-362** (plan de la mission E). Risque : La liaison à l'action dépend de la base de l'API et non de la signature ; qui écrit dans `approval_token_grant` peut lier un jeton valide à une autre action. **Bloque la production : non.** Tests qui échouent si la
limite s'élargit : Jest : jeton sans liaison, d'une autre action, d'un autre corps ou de la même personne → `403 APPROVAL_INVALID` ; pgTAP : écriture de `approval_token_grant` par fonction DEFINER seule. Levée : Mission à fixer par le porteur ; condition : claims `act`/`act_hash` signés par le serveur d'identité.

### OP-N336 — Valideur sur terminal : `SUPERVISOR` seul (13 décembre 2026)

Plan de la mission E, décision du porteur `DM-01M9R3YFDDBRMMWMZQAGHPH3SD`. La SPEC 2.0 §3.4 admet comme valideur sur
place un `SUPERVISOR` de l'événement ou un `ORGANIZER_ADMIN` ; ce dernier n'a pas de PIN dans le royaume des terminaux.
E n'accepte que le `SUPERVISOR` sur le terminal ; l'`ORGANIZER_ADMIN` valide au back-office. Écart de forme, sans
affaiblissement (moins de comptes à PIN). **Bloque la production : non.** Test : `createApprovalToken` pour un
`ORGANIZER_ADMIN` → `403`. Levée : PIN de l'`ORGANIZER_ADMIN` choisi au back-office (opération à ajouter au contrat).

### OP-N337 — Déblocage d'un vendeur par tout `SUPERVISOR` d'un événement de l'organisateur (14 décembre 2026)

Relecture 1 de WP03, décision du porteur. Décrit par **ADR-363**. Risque : un superviseur débloque un vendeur d'un autre
événement du même organisateur (sans toucher au PIN, audité). **Bloque la production : non.**

### OP-N338 — `staff_mirror_mark_synced` hors de la liste fermée E12 (14 décembre 2026)

Relecture 1 de WP03, décision du porteur. Décrit par **ADR-364**. EXECUTE à `cashless_maint` seul. **Bloque la
production : non.**

### OP-N339 — `staff_mirror_subject` hors de la liste fermée E12 (14 décembre 2026)

Blocage de WP07, décision du porteur. Décrit par **ADR-365**. **Bloque la production : non.**

### OP-N340 — Code d'accès du caissier en personne seulement (14 décembre 2026)

Blocage de WP07, décision du porteur. Décrit par **ADR-366**. Fonction en moins, sans affaiblissement. **Bloque la
production : non.**

### OP-N341 — Déblocage depuis un terminal sans session (14 décembre 2026)

Fin de WP09, décision du porteur. Décrit par **ADR-367**. Pour `unlockVendor` et `unlockCashier` seulement, l'appelant
terminal n'a plus de session ; reste le jeton du `SUPERVISOR` lié en base à l'action, au corps et au terminal. Risque :
terminal volé + PIN de superviseur. **Bloque la production : non.**

### OP-N342 — Mode du PIN d'un vendeur à plusieurs participations (14 décembre 2026)

Fin de WP09, décision du porteur. Décrit par **ADR-368**. `SELF_CHOSEN` si toutes les participations non closes le
demandent, sinon `GENERATED`. **Bloque la production : non.**

### OP-N343 — `staff_login_state` hors de la liste fermée E12 (14 décembre 2026)

Fin de WP08, décision du porteur. Décrit par **ADR-369**. Lecture seule, EXECUTE à `cashless_app` seul. **Bloque la
production : non.**

### OP-N344 — Réactivation par un `PLATFORM_ADMIN`, bornée (15 décembre 2026)

Fin de WP14, décision du porteur (« autoriser, borné »). Décrit par **ADR-371**. `user_reactivate` (migration `0131`) accepte un
acteur ACTIF de la plateforme seulement pour une personne dont tous les rôles actifs (au moins un) sont `OPERATOR_ADMIN`,
comme la désactivation ; toute autre cible rend `CL001`, le même refus qu'une cible inconnue. Risque : un compte
`PLATFORM_ADMIN` compromis peut rendre l'accès à un `OPERATOR_ADMIN` désactivé. **Bloque la production : non.**

### OP-N345 — Règles à deux d'AU-1 tenues par l'API (14 décembre 2026)

`set_event_status` et `set_offline_policy` ne vérifient pas en base qu'une demande approuvée existe : qui contrôle
la connexion `cashless_app` peut régler, clôturer ou changer un plafond seul (ADR-373). Échouent si l'API rouvre le
passage à une seule personne : `apps/api/test/integration/events/status.spec.ts` et `offline/policy.spec.ts`. Levée :
garde dans la base exigeant la demande `APPROVED` ; condition : les deux fonctions refusent un appel sans elle.

### OP-N346 — Désactivation par l'organisateur (15 décembre 2026) : SANS OBJET

Couvert par la mission E à la reprise de la PR #68 (ADR-374 remplacée) : `disableUser` et `enableUser` de E, règle
« qui gère qui » de l'API, réactivation proposée partout où la désactivation l'est. Texte d'origine : droit élargi et
accepté (ADR-374), dont la condition de levée (réactivation d'un compte) est remplie par `enableUser`. Les bornes
sont celles de E (`apps/api/test/integration/identity/users.spec.ts`) ; le code propre à la PR est retiré.

### OP-N347 — Invitation par lien (15 décembre 2026)

Élargissement accepté d'ADR-346 (ADR-375). Bornes tenues et testées : seule l'action `UPDATE_PASSWORD`, lien de 72 h
(`apps/api/test/unit/identity/staff-accounts.spec.ts`) ; le renvoi suit la règle « qui gère qui » de la mission E (`can_disable`), compte désactivé
refusé (`apps/api/test/integration/identity/users.spec.ts`, « invitation par lien »). Non fait : limite de fréquence du
renvoi (choix du porteur) ; serveur SMTP du royaume, à configurer et à essayer avec une vraie boîte avant le premier
événement. Levée : envoi réel reçu, et limite posée ou refusée à la recette.
### OP-N348 — Lecture des vendeurs par l'`ORGANIZER_ADMIN` (15 décembre 2026)

Mission AU, décision du porteur (DRIFT-2 de la revue post-fusion de E). Décrit par **ADR-377**. L'`ORGANIZER_ADMIN`
lit la liste et la fiche des vendeurs des commerçants internes de son organisateur, avec la même borne que ses
écritures. Risque : un compte `ORGANIZER_ADMIN` compromis voit les noms et états des vendeurs de ses commerçants (aucun
PIN ni code). **Bloque la production : non.** Un test échoue si la lecture s'étend à un commerçant externe ou à un
autre organisateur. **Limite acceptée (relecture de WP05, 16/12/2026)** : la règle « commerçant interne » est recopiée
dans `apps/api/src/vendors/vendors.service.ts`, à l'identique de `vendor_admin_allowed` (`0128`), sans seconde barrière
en base pour la lecture ; levée : une règle de base unique appelée par les deux (voir ADR-377).

### OP-N349 — Recherche par identifiant dans le royaume des terminaux (15 décembre 2026)

Mission AU, décision du porteur (RISK-1 de la revue post-fusion de E). Décrit par **ADR-378**. Le compte de service
du royaume `cashless-terminal` peut chercher un compte par son identifiant exact, en lecture seule ; `bruteForceStatus`
est retiré. Risque : un secret du compte de service volé permettrait d'énumérer les comptes du royaume par identifiant
(des UUID, sans donnée personnelle). **Bloque la production : non.** `terminal-admin-bounds.spec.ts` échoue si la
liste des chemins s'élargit ou si le délai réseau du royaume est retiré (RISK-3).

### OP-N350 — Compte miroir retrouvé enregistré par la maintenance (16 décembre 2026)

Mission AU, décision du porteur (WP03). Décrit par **ADR-379**. `cashless_maint` peut enregistrer le compte miroir
retrouvé chez Keycloak d'une personne que `staff_mirror_missing` rend, et seulement d'elle ; l'effacement de la marque
« à synchroniser » écrit lui-même la ligne d'audit `USER_KC_SYNC_RECOVERED`. Risque : un processus de maintenance
compromis pourrait rattacher un sujet Keycloak arbitraire à une personne éligible sans miroir. **Bloque la
production : non.** `tests_execute_grants.sql` échoue si les fonctions de `cashless_maint` s'élargissent ;
`tests_au_corrections.sql` échoue si une personne hors de `staff_mirror_missing` est acceptée. **Limite acceptée
(relecture de WP02, 16/12/2026)** : la pose de la marque (`app_user_mark_kc_sync_pending`) ne reçoit pas l'acteur ; en
session de partenaire elle accepte toute personne `ACTIVE` du partenaire (effet : seulement `setEnabled(true)` rejoué
dans Keycloak pour une personne déjà active). Levée : passer l'acteur à la fonction à la prochaine migration de
`user_reactivate` (voir ADR-379).

### OP-N351 — Administrateurs du commerçant gérés par le `MERCHANT_ADMIN` (16 décembre 2026)

Mission AU, décision du porteur (WP10, T047 transféré à WP16). Décrit par **ADR-380**. Le `MERCHANT_ADMIN` invite,
relance et retire (révocation du rôle) les administrateurs de **son** commerçant par trois opérations dédiées
(`x-roles: [MERCHANT_ADMIN]`) ; les invitations et `disableUser` restent fermés ; `grantRole` et `revokeRole` lui étaient
déjà ouverts (mission E) et restent inchangés. Risque : un compte `MERCHANT_ADMIN` compromis peut faire entrer un
complice, retirer les autres administrateurs (jamais le dernier par les opérations dédiées ; `revokeRole` n'a pas cette
garde) ou tester si une adresse a déjà un compte (`409` neutre à l'invitation, décision du porteur). **Bloque la
production : non.** Les balayages d'isolement et le test d'intégration de WP16 échouent si la portée s'élargit.

### OP-N352 — Administrateur posé sur un commerçant interne par `grantRole` (16 décembre 2026)

Mission AU, relevé à l'implémentation de WP16. ADR-284 : un commerçant interne (`INTERNAL`) n'a pas d'administrateur
propre ; c'est l'`ORGANIZER_ADMIN` qui gère son catalogue et ses vendeurs. Or ni la base (`user_scope_check`, migration
0128 : seule l'appartenance au partenaire est vérifiée) ni `grantRole` ne contrôlent le type du commerçant : un
`MERCHANT_ADMIN` peut y être attribué. **Décision du porteur du 16/12/2026** : renforcement dans WP16, les trois
opérations MCH-08 et la liste rendent pour un commerçant interne le même `404` qu'un commerçant inconnu (test et
mutation dans WP16). « Interne » y signifie : au moins une participation `INTERNAL` et aucune `EXTERNAL` ; un commerçant
sans participation n'est pas interne (décision du porteur du 16/12/2026), alors que `vendor_admin_allowed` (0128) le
traite comme interne : écart de définition à résorber avec la levée. Reste ouvert : le chemin `grantRole` (et une garde en base, migration nouvelle). Risque : un
administrateur attribué ainsi agit sur les vendeurs et le catalogue d'un commerçant dont les recettes vont à
l'organisateur, hors du modèle d'ADR-284. **ADR-382** (lot WP19) porte l'écart ; le test 13 de
`apps/api/test/integration/merchant-admins/merchant-admins-write.spec.ts` fige l'état et échoue si la limite change.
**Bloque la production : non.** Levée : mission ultérieure, refus dans
`grantRole` (même `404`) et/ou garde en base, avec test qui échoue si l'attribution redevient possible.

### OP-N353 — Caisses du superviseur à 3 clics (16 décembre 2026)

Mission AU, WP07 (menu en sept thèmes). NFR-001 et SC-003 demandent tout écran à deux clics au plus ; SUP-09 (sessions
de caisse du superviseur, scénario CU-19) en demande trois, car la barre ne l'offre que sur une page d'événement et
l'accueil SUP-01 n'en est pas une. Le corriger demande que la coque (ou SUP-01) connaisse l'événement de l'espace du
superviseur, hors du périmètre de WP07. **Décision du porteur du 16/12/2026** : dette de navigation acceptée pour AU,
consignée ici et reportée à une mission ultérieure ; le rapport de WP15 note CU-19 à 3 clics. Aucun effet sur la
sécurité. Test : `apps/back-office/test/ui/nav/two-clicks.test.ts` fige 3 clics et échoue si l'écart change.
**Bloque la production : non.**

### OP-N367 à OP-N370 — Défauts du banc d'audit laissés ouverts (revue post-fusion de AU, 16 décembre 2026)

Consignés par la revue post-fusion de la mission AU (`kitty-specs/corrections-audit-01M9XGQ7/mission-review-report.md`) : les
défauts de l'application relevés par le passage final de WP19 (`docs/audit-ui-ux/resultats-2026-12-16/RESULTATS.md`) et
qu'aucune mission ne reprenait. Aucun n'affaiblit la sécurité. Le rattachement à une mission nommée revient au porteur.
**Bloque la production : non.**

### Suites de la revue de la mission E (RISK-1 à RISK-4, DRIFT-1, DRIFT-2) : closes par la mission AU (16 décembre 2026)

Aucun nouvel écart : chaque constat est levé, avec le test qui échoue s'il revient (SC-006).

| Constat | Levée | Test |
| --- | --- | --- |
| DRIFT-1 : borne de la réactivation sans session de partenaire | `0134`, `user_reactivate` (ADR-371, OP-N344) | `packages/ledger-sql/tests/tests_au_corrections.sql` |
| DRIFT-2 : lecture des vendeurs par l'organisateur | `listVendors`, `getVendor` (ADR-377, OP-N348) | `apps/api/test/integration/end-to-end/x-roles-cases/vendors.cases.ts` |
| RISK-1 : compte orphelin du royaume des terminaux | recherche exacte et rattrapage (ADR-378, ADR-379, OP-N349, OP-N350) | `apps/api/test/integration/identity/staff-mirror-reconcile.spec.ts` |
| RISK-2 : réactivation non propagée à Keycloak | marque posée dans la transaction, rejouée par le travailleur (ADR-379) | `apps/api/test/integration/identity/user-lifecycle.spec.ts` |
| RISK-3 : délai réseau vers le royaume des terminaux | délai testé (ADR-378) | `apps/api/test/unit/identity/terminal-admin-bounds.spec.ts` |
| RISK-4 : coupure entre l'API et le processus des PIN | réponse rejouable, aucun essai compté au rejeu | `apps/api/test/integration/vendor-pin/vendor-pin-idempotency.spec.ts`, `apps/api/test/integration/vendors/vendor-pin-call-replay.spec.ts` |

**Question A8** (voir ADR-379) : tranchée par le porteur le 16/12/2026, la marque « à synchroniser » est affichée dans
la fiche de la personne (champ de contrat `StaffUser.kc_sync_pending`, ADR-381, lot WP18) ; aucun écart nouveau.

## 20. Revue de la spécification v3 (législation, contrats, événements) : consignation du 17/12/2026

Branche `revue-specification-v3`. La revue a réécrit `SPECIFICATION.md` (§3.2, §4.1 à §4.4, §6.3, §12.1), `PRD.md` §2.2,
`DECISIONS_ADR.md` (ADR-383 à ADR-393) et proposait une réécriture de `openapi.yaml` (publication et acceptation de
l'événement, contrat négocié par événement, modèles de contrat, profil de législation par pays, hors ligne par événement).
Cette réécriture du contrat n'est **pas** fusionnée (17/12/2026, décision du porteur) : sans le code qui l'implémente, elle
rendait la CI rouge (types générés périmés, gardes du contrat et balayages d'isolement). Elle reste lisible au commit
`c45dce665` de la branche et sera reprise par la mission qui implémente ce fonctionnement. Les points ci-dessous restent à trancher par le porteur ;
l'ordre suit la revue de cohérence du 17/12/2026. Aucun n'est un écart de sécurité accepté.

### Décisions à prendre

> Mise à jour du 21/12/2026 (phase 3 de l'audit) : OP-N354, N355, N357, N359 et N362 à N366 sont tranchés ; le tableau
> d'ensemble donne la décision, les textes ci-dessous gardent la question d'origine.

- **OP-N354, grand livre créé avec l'événement.** `createEvent` crée le grand livre à la création, mais le détenteur des
  fonds vient du contrat et n'est connu qu'à l'acceptation (§4.4). `ledger.funds_holder_id` est non nul et `Event.ledger_id`
  est requis. Conseil : créer le grand livre à l'acceptation du contrat, `ledger_id` nul avant.
- **OP-N355, portefeuille d'organisateur.** Avec `wallet_scope = ORGANIZER`, un seul grand livre couvre plusieurs
  événements ; il a un détenteur et une devise, alors que le détenteur vient du contrat de chaque événement et la devise de
  son pays. Conseil : tous les événements d'un même grand livre d'organisateur ont le même pays et le même détenteur.
- **OP-N356, pays.** Aucune règle ne relie le pays de l'organisateur (`party.country_code`) à celui de l'événement, ni ne dit
  si un partenaire opère dans tous les pays qui ont un profil.
- **OP-N357, événement accepté avec écritures.** Après l'acceptation du contrat, les préchargements (`PROMO_CREDIT`) sont
  permis en `DRAFT`. Faut-il refuser le retrait de la publication, et le refus par le partenaire, dès qu'il existe des
  écritures ? Jusqu'à quand le partenaire peut-il refuser un événement déjà accepté ? (ADR-390)
- **OP-N358, profil nouveau et contrat accepté.** Une nouvelle version du profil peut contredire un contrat `ACCEPTED`
  (délai de versement, détenteur permis). Le contrat est validé contre le profil seulement à la proposition. (ADR-388)
- **OP-N359, `uv_deadline`.** Date fixe posée par la plateforme, ou délai depuis l'émission de chaque UV. (ADR-389)
- **OP-N360, taux hors XOF.** Les plafonds du profil sont en UV ; le taux UV/devise n'est défini que pour XOF.
- **OP-N361, approbation à deux personnes.** Conservée sur `createEventContractVersion` (réponse 202, ADR-74). Garder,
  ou la retirer ? Retirer un contrôle de sécurité exige la décision du porteur avant d'être codé.

### Travaux non faits (pas des décisions)

- **Profil dans l'API.** `JurisdictionProfile` et `JurisdictionProfileCreate` n'ont ni `currency`, ni `default_timezone`,
  ni `funds_holders_allowed`, ni `payout_delay_max` ; la règle « `valid_from` jamais antérieur à la création » n'y figure pas.
- **Parties du contrat.** Rien n'impose que `operator_id` et `counterparty_id` soient le partenaire et l'organisateur de
  l'événement.
- **Schéma SQL et migration** : `event.jurisdiction_id` retiré ; `event.country_code`, `published_at`, `accepted_at`,
  `refusal_reason` ; colonnes de `contract` (`event_id`, `status`, `funds_holder`, `funds_holder_party_id`, `psp_fee_bearer`,
  `payout_delay`, `payout_day_type`, dates d'acceptation) ; tables `contract_template` et `contract_archive` ;
  `jurisdiction_profile.currency`, `default_timezone`, `funds_holders_allowed`, `payout_delay_max` ;
  `journal_transaction.jurisdiction_profile_id` ; garde de `post_transaction` avant l'acceptation du contrat ; droit de
  suppression retiré sur `jurisdiction_profile`. Les fichiers `.sql` générés ne se modifient pas : passer par les
  générateurs (`gen_tests.py`, `gen_golden.py`, `scenario_reference.json`).
- **Hors ligne par événement (ADR-393).** La spécification est à jour ; le contrat d'API reste à reprendre du commit `c45dce665` ; restent le schéma SQL (`offline_policy.scope_type`, `OPERATOR_CEILING` rattaché à l'événement, `ORGANIZER` retiré, `effective_offline_policy`), le refus d'une valeur supérieure au niveau du dessus, le test de borne, la migration (OP-N362) et les mentions des routes retirées (`getOrganizerOfflinePolicy`, `setOrganizerOfflinePolicy`) dans les documents hors de la liste lue.
- **Références périmées** à `createOrganizerContractVersion` dans `docs/archive/SPECIFICATION-2.0-CIBLE.md` et
  `docs/DOSSIER-DESIGN-BACKOFFICE.md`.
- **`PROMPTS-A-ENVOYER.md`** : aucune mission n'a encore été rédigée pour ce nouveau fonctionnement (publication,
  contrat négocié, modèles, profil par pays).

### Revue des ventes : points à trancher (17/12/2026)

Corrigés le 17/12/2026 sans décision à prendre : SPEC §3.4 alignée sur ADR-122 et ADR-333, erreurs de vente ajoutées
au §5.7, vocabulaire du remboursement retiré de `sync_protocol.md`. Restent à trancher :

- **OP-N363, annulation hors ligne.** Conseil : contrôler à la synchronisation la fenêtre (heure du terminal corrigée),
  le terminal et le vendeur ; rejet `REVERSAL_WINDOW_EXPIRED` ou `REVERSAL_NOT_ALLOWED`. Autres choix : interdire
  l'annulation hors ligne, ou la garder sans contrôle (écart qui affaiblit un contrôle : entrée, ADR et test de borne).
- **OP-N364, lignes de catalogue d'une vente hors ligne.** Conseil : accepter la vente et ses lignes telles que reçues,
  avec une anomalie, car le terminal a affiché le prix et le commerçant est garanti. Autres choix : rejeter, ou accepter
  au montant seul (détail par article perdu).
- **OP-N365, `REVERSAL_NOT_ALLOWED`.** Conseil : 422 partout, en corrigeant les deux opérations de demande d'annulation.
- **OP-N366, annulation et statut de l'événement.** Conseil : `LIVE` et `CLOSING` (aligné sur §12.1), refus dès
  `RECONCILING` sauf les annulations venues d'une synchronisation, demande du terminal acceptée aussi en `CLOSING`.
  Autres choix : `LIVE` seul, ou jusqu'à `RECONCILING`.

### Mission MU : constat du scénario de référence (24/12/2026)

- **OP-N389, justificatif d'un versement refait après un échec.** **Levé le 25/12/2026** (WP07, WP09 ;
  `payout-justification-retry.spec.ts`). **Tranché par le porteur le
  24/12/2026 (ADR-431), précisé le 25/12 : nouvelle vue de lecture, dans MU, lots WP07 et WP09.** Quand le versement
  unique au partenaire échoue (`PAYOUT_FAILED`), `settle_payout` recrédite tout le montant sur `L-OPE-VERS`. Le versement
  refait a le bon montant, mais son justificatif tient en une ligne : le détail par partie (§11.4) ne se lit plus que sur
  le versement échoué. Constaté dans le scénario (99 608, 17 lignes puis une seule), confirmé par le relecteur de WP06.
  Antérieur à MU (`0089_payout_failed_second_person.sql`, `0108_platform_views_payout.sql`, `0140_payout_schedule.sql`).
  Aucun montant faux, aucun droit élargi.
- **OP-N390, `idempotency.spec` instable quand l'horloge de la base recule.** Ouvert, sans urgence, test seul. La route de
  test (`test-route.module.ts`) date sa version de configuration à `now()` ; si l'horloge du poste recule entre deux
  écritures (0,1 à 0,2 s mesurées), `config_version_assign` refuse la seconde en `CL001` (422). Établi par le relecteur de
  WP04, antérieur à MU. La production n'est pas touchée : `cascade.service.ts` prend au plus tôt la date de la version
  précédente, et la date d'un contrat est saisie. À faire hors de MU : dater la route de test de la même façon.
- **OP-N391, l'organisateur lit la demande d'approbation d'un versement.** **Levé le 25/12/2026** (WP09 ;
  `payout-mixed-visibility.spec.ts` : 404, absente de sa liste). Constat d'origine : Un `ORGANIZER_ADMIN`
  reçoit 200 sur `GET /approval-requests/{id}` et dans la liste pour un lot vers la redevance ou le compte légal : montants,
  moyens, bénéficiaires, IBAN et numéro masqués. Il ne peut pas décider. SPEC §11.4 l'écarte des versements. Cause :
  `PAYOUT_ROLES` (`payout-action.ts`) admet encore son rôle, et `canSee` (`approval.service.ts`) ne regarde que ce rôle.
  Antérieur à MU (OP-N160 b, limité alors aux lots mixtes). Correction : retirer le rôle, donc réduction de droits.
- **OP-N392, personne ne peut suspendre une configuration PSP de la plateforme.** **Tranché par le porteur le
  24/12/2026 (ADR-432) : ouvert par la mission HE, avec la création et l'activation, avant le premier événement réel.**
  `requestPspConfigurationChange` répond 403 à un `OPERATOR_ADMIN` (« exige un `PLATFORM_ADMIN` ») et 403 à un
  `PLATFORM_ADMIN` (action réservée au rôle de partenaire) ; la base refuse qu'une personne cumule les deux
  (`role_assignment_guard`, `0128`). Seul un accès direct à la base le permet. Risque : un compte PSP compromis ne se coupe
  pas depuis l'application, alors que tous les événements du modèle unique utilisent ces comptes. Antérieur à MU ; la
  création et l'activation ont la même limite (OP-N237, mission HE).
- **OP-N393, la règle des deux personnes en base croit les identités données par l'API.** Ouvert, antérieur à MU (même limite
  qu'OP-N196). Les fonctions de versement refusent un auteur égal au valideur, mais lisent les deux dans leurs paramètres : une
  session `cashless_app` compromise peut nommer deux administrateurs réels. L'API passe toujours l'identité de la session.
  Constaté par le relecteur de WP07. Vaut aussi pour le virement PSP (WP08). Même famille, constatée dans WP08 : `cashless_app`
  peut écrire une `PSP_SETTLEMENT` par `post_transaction`, sans `record_psp_settlement`, donc sans demande ni borne de solde ; il en va
  de même des autres types, dont `CASH_DEPOSIT`. Renforcement possible : un déclencheur différé qui exige la ligne `psp_settlement`.
  Aucune mission ne le porte encore ; à placer avant le premier événement réel.
- **OP-N394, versement préparé et droits qui bougent.** Ouvert, sans urgence, aucun montant faux payé. (a) Si les droits retombent à
  zéro ou moins, le versement préparé garde son ancien montant ; sa validation est refusée (`CL055`). Antérieur à MU. (b) Si un
  ajustement manuel consomme le recrédit d'un échec, la vue de détail (ADR-431) garde les lignes du versement échoué et ajoute une
  ligne `L-OPE-VERS` négative, jusqu'au prochain versement confirmé ; le total reste exact. Constaté par le relecteur de WP07.
- **OP-N395, un virement PSP mal saisi ne se corrige pas par une opération dédiée.** Ouvert. La ligne `psp_settlement` est immuable et
  sa référence reste prise. À décider avant le premier événement réel : procédure de correction (par exemple un `ADJUSTMENT` à deux
  personnes, à vérifier sur `A-BANQUE` et `A-PSP-*`) ou annulation dédiée. Constaté par le relecteur de WP08.
- **OP-N396, référence bancaire : variantes non reconnues comme doublons.** Ouvert, risque faible. Doubles espaces internes, ponctuation
  (`VIR-1` et `VIR1`), lettres d'apparence identique, et quelques caractères de format rares passent pour des
  références différentes. Bornes : deux personnes et solde du PSP. L'unicité vaut par grand livre et par PSP.
  Formes Unicode NFC et NFD : réglé côté serveur dans WP10 (`37830ddd5`), la base seule les distingue encore.
- **OP-N397, un virement PSP reçu après la phase de rapprochement ne s'enregistre plus.** Ouvert. `PSP_SETTLEMENT` n'est admis qu'en
  `LIVE` et `RECONCILING` (statuts inchangés, ADR-429). Un virement arrivé plus tard, ou oublié, resterait hors du grand livre.
  Procédure à décider avec OP-N395, avant le premier événement réel. Constaté par le relecteur de WP10.
- **OP-N398, virement PSP impossible depuis l'écran si la plateforme tient plusieurs devises.** Ouvert. `getPlatformCashPosition` rend 409
  dès que deux devises existent (le contrat décrit une seule devise) : l'écran PLT-13 ne peut plus proposer de PSP ni créer de demande ; la
  liste et l'approbation restent utilisables. À lever par un solde par grand livre, ajout au contrat à soumettre au porteur, avant tout
  événement dans une seconde devise. Constaté par l'implémenteur de WP11.
- **OP-N399, motif d'échec d'un virement PSP en français seulement.** Ouvert, sans risque pour l'argent. Le texte vient du serveur
  (`psp-settlement-action.ts`) ; l'écran l'affiche tel quel dans les cinq langues. Constaté par l'implémenteur de WP11.
- **OP-N400, back-office trop large sur un téléphone.** Ouvert, confort. À 390 px, PLT-13 déborde de 89 px ; cause supposée, la coque
  commune (colonne fixe, sélecteur de langue), non modifiée par MU. Mesure avant MU non faite. Constaté par l'implémenteur de WP11.
- **OP-N401, reconnexion : une saisie modifiée peut partir sans nouveau clic dans d'autres formulaires.** Ouvert, antérieur à MU. Après
  `401 REAUTH_REQUIRED`, `useWrite` renvoie la demande dès la fin de la reconnexion, avec la saisie du moment et l'ancienne clé. Lu dans le
  code pour la demande d'un lot de versements (`batch-request-dialog.tsx`) ; les autres formulaires qui appellent `useWrite` directement
  (environ 45 fichiers) ne sont pas vérifiés. Corrigé dans WP11 pour le virement PSP et pour les fenêtres bâties sur `WriteDialog`
  (`4438a9357`). Bornes : la personne vient de se reconnecter, et les droits et la seconde personne restent exigés par le serveur là où ils
  le sont. Levée proposée : corriger au centre, dans `use-write.ts`. Mission à choisir par le porteur.
- **OP-N402, deux semis de démonstration écrivent un état que le serveur refuserait.** Ouvert, antérieur à MU, démonstration seulement
  (refusés en production). `seed-14i-demo.ts` écrit une redevance sans contrepartie, déclencheurs suspendus : le grand livre « Sons du
  Fleuve 2025 » est déséquilibré de 295 000. `seed-14m-demo.ts` insère trois versements à un commerçant, bénéficiaire retiré par le modèle
  unique. Les écrans de cette démonstration montrent donc des chiffres faux. À réécrire ou à retirer, au choix du porteur. Constaté par le
  relecteur de WP12.
- **OP-N403, la démonstration en ligne refusera MU tant que sa base n'est pas refaite.** Ouvert, à décider par le porteur **avant tout
  envoi de MU** dans `Regiosis/xaamga-cashless-backoffice` (un envoi sur `main` y déploie la démonstration). Sa mise à jour garde les
  données, or la migration `0146` refuse une base qui contient l'ancien modèle. Il faut refaire le dump depuis une base régénérée, puis
  faire recréer la base du serveur par le DevOps (données perdues), alors que le `README.small.md` de ce dépôt interdit
  `docker compose down -v`. Constaté par l'implémenteur de WP12.
- **OP-N404, limites du contrôle du schéma consolidé (`check-schema.sh`).** Ouvert, risque faible. (1) Aucune garde n'empêche de viser un
  serveur partagé ou de production : le contrôle y rejouerait `roles.sql` et `post-roles.sql` et poserait les mots de passe de
  l'environnement sur les rôles communs. À fermer en priorité (refus hors poste local et CI). (2) Un changement de propriétaire d'une table
  ou d'une fonction `SECURITY DEFINER` peut passer inaperçu. (3) Le fichier ne contient ni les droits sur la base, ni les attributs et
  appartenances des rôles. (4) Le mot de passe de la base de développement ou de CI est visible dans la liste des processus. Constaté par
  le relecteur de WP13.
- **OP-N405, l'émetteur du grand livre n'est pas gardé en base.** Ouvert, risque faible à moyen. La garde de `0146` vérifie le titulaire, la
  banque et les PSP, pas `ledger.issuer_id` : sous `cashless_app`, une écriture directe peut ouvrir un grand livre d'événement émis par
  l'organisateur, ce qui fausserait la position d'argent et le justificatif. Aucun chemin de l'API n'y mène (`open_event_ledger` pose
  toujours la plateforme). `event.issuer`, que la SPEC §4.4 dit retiré, existe encore. Avant MU, rien ne le contrôlait : exigence livrée en
  partie (FR-001, FR-002), pas un droit élargi. Levée proposée : une migration qui étend la garde et supprime la colonne, avec un test,
  relue par une personne. Mission à choisir par le porteur. Constaté par la revue post-fusion de MU.
  **26/12/2026 : à lever par AL** (migration `0150`).
- **OP-N406, la migration `0146` a été fusionnée sans relecture par une personne.** Ouvert. Le fichier la demande (titulaires de l'argent,
  RLS forcée levée le temps du contrôle puis rétablie), mais il n'a jamais été inscrit dans `docs/passation-MU/relecture-humaine.md`. Le
  relecteur de la revue n'y a trouvé que OP-N405 ; il ne vaut pas relecture par une personne. Levée : relecture déclarée par le porteur.

## 21. Mission AL : alignement sur la SPEC (26 décembre 2026)

Les quatre premiers points affaiblissent la sécurité : écrits avant le code, avec les bornes du porteur du 26/12/2026.

- **OP-N407, écriture manuelle au grand livre.** Ouvert dès que le code arrive. Risque : deux administrateurs d'un même
  partenaire écrivent au grand livre, dont un débit de portefeuille pour une vente tardive. Bornes, test de limite
  (`tests_al_anomaly_resolution`) et levée : ADR-433. Mission AL (WP07 à WP09). Précisé le 27/12/2026 : montant figé à la réception et
  plafond de 50 000 XOF par règlement pour la vente tardive et l'indemnisation ; une API compromise peut encore inventer l'opération.
- **OP-N408, compte SMS du partenaire.** Ouvert dès que le code arrive. Risque : secret de fournisseur saisi par le
  partenaire, scellé par un anneau et non un KMS. Fermé par défaut. Test `tests_al_sms_policy` ; ADR-434. Mission AL (WP13).
- **OP-N409, notifications refusées.** Ouvert dès que le code arrive. Risque : un inconnu fait stocker un contenu de son
  choix, 64 Ko, 30 jours (retenu contre la recommandation de 16 Ko et 7 jours). Test `tests_al_rejected_body` ;
  ADR-435. Mission AL (WP14).
  Ajout du 28/12/2026 : l'API peut aussi augmenter le compteur des contenus abandonnés (`record_rejected_body_drops`), sans rien lire ;
  accepté par le porteur (ADR-435).
- **OP-N410, coupure des transactions longues.** Ouvert dès que le code arrive. Risque : droit de terminer la session d'un
  autre rôle. Liste fixe des rôles applicatifs. Test `tests_al_terminate` ; ADR-436. Mission AL (WP15).
- **OP-N411, montants relus en `Number`.** Ouvert, sans effet tant que les montants restent sous 2^53 (environ 9×10^15).
  La SPEC §5.5 interdit le flottant, y compris en TypeScript ; des lectures de la base passent par `Number` (26 relevées
  par l'inventaire de RS, par exemple `cash-sessions/desk-debt.service.ts`). Au moins un calcul se fait aussi en `Number`
  (`customer-app/me.service.ts`, `spendable: paid + promo`), exact sous ce seuil. Condition de levée : lecture en `bigint`
  ou en chaîne. Aucune mission ne le porte.
- **OP-N412, lecture `kms:DescribeKey`.** Ouvert dès que le code arrive. Risque : le processus `key-admin` lit l'état et la
  description d'une clé, jamais son contenu. Test unitaire du port KMS ; ADR-440. Mission AL (WP12).
- **OP-N413, frais d'activation non prélevés.** **Levé par la mission AL (WP20, ADR-441).** Frais et caution de mode C sont
  pris sur le premier crédit payé du rattachement ; la portée `EVENT` est rouverte (montant fixe) ; la migration `0160` ferme les
  anciennes règles. Restent, sans point ouvert de sécurité : la saisie d'une règle ne signale pas le plafond anonyme (le
  contrat n'a pas de champ d'avertissement) ; la passerelle (V2) ne prend ni ne réclame les frais : dette suivie par OP-N415.
- **OP-N414, garde du profil de législation.** Ouvert dès que le code arrive. Risque : le compte propriétaire des tables peut poser une
  version de profil datée du passé. Test `tests_al_jurisdiction_psp` ; ADR-443. Mission AL (WP06).
- **OP-N415, frais d'activation sous la passerelle.** Ouvert dès que le code de WP20 arrive. Sans effet en V1 : la passerelle ne démarre pas
  en production. À reprendre avant toute mise en service de la V2, avec les refus non réglables (OP-N424) et les habilitations non
  contrôlées (OP-N426).
- **OP-N416, double paiement d'un paiement PSP trop faible.** Ouvert dès que le code de WP20 arrive. Parade : fermer l'anomalie au moment
  où l'argent est rendu, à écrire dans la consigne d'exploitation. Test de limite (WP20) : aucun crédit après une anomalie fermée.
- **OP-N417, contre-passation aux lignes libres.** Antérieur à AL. **Corrigé par WP22** (`0163`, ADR-447) : au `COMMIT`, seules
  s'annulent une vente (avec la résolution de son manque), un achat « Autre » tant que sa session de caisse est `OPEN`, et une
  résolution avec sa vente ; l'écriture est l'inverse exact. Test : `tests_al_reversal_mirror`. `fee_rule_id` et `memo` ne sont pas
  comparés (aucun montant ne bouge). Les annulations déjà écrites ne sont pas relues : requête de détection dans
  `docs/passation-AL/exploitation-et-deploiement.md`. Reste dû : relecture de `0163` par une personne.
- **OP-N418, événement sans rien à verser au partenaire.** Ouvert, accepté par le porteur (27/12/2026). Une vente tardive ou une
  indemnisation réglée en `SETTLING` n'est pas compensée et `CLOSED` reste refusé (`CL019`). Consigne d'exploitation.
- **OP-N419, annulation d'une vente tardive déjà réglée.** Refusée, accepté par le porteur (27/12/2026) : la vente reste payée, une
  anomalie reste ouverte, la correction se fait hors du système. Consigne d'exploitation.
- **OP-N420, écriture de versement sans ordre.** Antérieur à AL. **Codé par WP23** (`0164`, ADR-448) : toute écriture `PAYOUT_*`
  correspond à un ordre et les clés de versement leur sont réservées. Test : `tests_al_payout_entry`. **Ouvert** jusqu'à la relecture
  de `0164` par une personne. Trois limites restent, sous une API compromise ou sur une base ancienne : la
  base ne garantit pas toutes les données descriptives d'une écriture de versement (montants, comptes et personnes restent ceux de
  l'ordre) ; un versement légitime peut être retardé par une autre transaction (antérieur à AL) ; une base existante est à contrôler
  avant sa mise à jour, pour qu'aucun reste sur le compte des versements en cours ne bloque la clôture (déduit, non joué ; consigne
  d'exploitation §1). La base
  n'authentifie pas les personnes (OP-N56).
- **OP-N421, forme des autres écritures.** Ouvert, antérieur à AL. Levée : comptes admis contrôlés pour chaque type (ADR-449, mission
  FE). Test de limite : liste exacte des types non contrôlés (`tests_al_payout_entry`). La mission FE hérite aussi des autres clés
  d'idempotence que le serveur construit, hors celles des versements : les réserver à leur type d'écriture, après en avoir fait
  l'inventaire sur les appels à `post_transaction`. Elle hérite enfin de ce cas, lu et non essayé : la base n'impose pas qu'une
  recharge « Autre » soit rattachée à une session de caisse.
- **OP-N422, règles de frais.** `sql-config-resolver.ts` et la résolution d'anomalie (`0154`) retiennent la version la plus basse de
  deux commissions en vigueur, la SPEC §5.4 veut la plus récente (impossible par l'API, qui ferme l'ancienne ; possible en base) : les
  corriger ensemble, avec une unicité en base. Le résolveur ne lit pas `payer_purpose` : une règle ancienne à un autre payeur reste
  appliquée (double frais possible). Les règles non appliquées déjà enregistrées n'ont pas de route de fermeture ; le back-office
  propose encore des portées, assiettes, payeurs et déclencheurs que le serveur refuse. Les versions de configuration datées de 1970
  (reprise) n'ont pas de ligne d'audit. Voir OP-N228.
  Ajout de la revue post-fusion (29/12/2026) : l'unicité de la règle de frais d'activation et la garde du plafond anonyme (`0160`) ne
  visent que les règles sans date de fin ; aucune route de l'API n'en insère d'autres.
  *Condition de levée (proposée, à confirmer par le porteur)* : une seule règle en vigueur par portée et par nature, tenue en base ; résolveur et résolution d'anomalie lisant le payeur et la version la plus récente ; règles non appliquées fermées ; le back-office ne propose que des valeurs acceptées. *Mission (proposée, à confirmer)* : une mission dédiée aux règles de frais.
- **OP-N423, clés de bracelets.** Une clé désactivée avant `0159` n'est jamais programmée pour destruction ; une destruction reportée
  reste `RUNNING` sans alerte ; le contrôle d'un seul partenaire par clé ne couvre pas
  les répliques entre régions (l'application n'en crée pas).
  `0161` s'arrête sur une base de démonstration amorcée par l'ancien `seed-demo.ts` (même clé chez deux partenaires) : la recréer
  (consigne d'exploitation).
  *Condition de levée (proposée, à confirmer par le porteur)* : chaque clé désactivée avant `0159` programmée ou gardée par décision écrite ; alerte sur une destruction restée en cours ; unicité couvrant les répliques. *Mission (proposée, à confirmer)* : HE.
- **OP-N424, écritures manuelles.** Commission au moins égale à une vente tardive réglée après le versement : le commerçant doit le
  net hors du système, aucun recouvrement. Aucun aperçu au contrat : montants et parties débitées ne se voient qu'après la demande.
  Au-dessus du plafond, `resolvable` est faux sans motif. La ligne « Compensation après versement » et `failure_reason` sont en
  français seulement, comme le détail du refus `CL160`. L'écran de validation lit la devise dans les 500 anomalies les plus récentes
  et cherche une demande échouée dans les 100 premières ; il ne signale pas une anomalie close entre-temps (la validation échoue sans
  rien écrire). Après une contre-passation à deux au back-office, l'anomalie de manque reste ouverte sans résolution possible (la
  clôture reste possible). Le lot d'une annulation arrivé avant celui de sa vente est refusé définitivement
  (`REVERSAL_TARGET_NOT_FOUND`, lu). Les refus venus de la passerelle (V2) ne sont pas réglables (avec OP-N415). Voir aussi OP-N418
  et OP-N419. Plafond de 50 000 XOF : procédure dans la consigne d'exploitation.
  *Condition de levée (proposée, à confirmer par le porteur)* : aperçu des montants et des parties au contrat ; motif d'irrésolubilité et textes dans toutes les langues ; recouvrement du net ou procédure validée ; plus d'anomalie de manque sans issue. *Mission (proposée, à confirmer)* : contrat v3.
- **OP-N425, relevés.** Le relevé par article et le CSV de `getPartyStatement` ne sont pas paginés (33 000 ventes : environ 2 s seul,
  des 500 à 20 lectures simultanées avant ADR-446) ; aucun seuil fixé (SPEC §15). Les bornes d'ADR-446 sont par processus (2
  calculs, 40 demandes en attente) et qui rejoint un calcul reçoit des données lues quelques secondes avant sa demande. Une vente
  tardive compte dans le relevé par article mais reste en « Autres mouvements » du relevé existant. Après un changement de taux puis
  un renommage, l'ancienne ligne garde l'ancien nom ; deux points de vente peuvent donner deux lignes de même libellé (lu). Les
  pertes du partenaire (`OPE_PERTES`) sont en « Autres mouvements », faute de catégorie. La neutralisation des formules dans les CSV ne
  couvre pas tous les premiers caractères possibles (antérieur à AL).
  *Condition de levée (proposée, à confirmer par le porteur)* : seuil fixé à la SPEC §15 et relevés paginés ou bornés pour le tenir, mesure à l'appui ; mêmes totaux entre relevés ; neutralisation CSV complète, avec son test. *Mission (proposée, à confirmer)* : CP (charte performance et sécurité).
- **OP-N426, vendeurs et PIN.** Le plafond de 100 vendeurs n'est pas tenu tant qu'un commerçant n'a pas de point de vente ; les points de vente d'événements passés comptent dans le plafond. `setVendorStatus` n'exige pas de connexion
  récente ; un vendeur désactivé reçoit `409` à l'ouverture de session, la SPEC §3.3 dit `401`. La passerelle (V2) ne contrôle ni ne
  réplique les habilitations. Changement de PIN et déblocage au terminal sont jugés par commerçant (aucune vente possible par là).
  `setVendorPosAccess` n'a pas de version au contrat : la dernière modification l'emporte sans avertissement ; les points de vente
  d'un commerçant se lisent événement par événement (non mesuré). Des ouvertures de session simultanées peuvent bloquer un
  vendeur légitime : **gardé par le porteur** (28/12/2026, SPEC §3). Antérieurs à AL, sauf le
  plafond et l'habilitation.
  *Condition de levée (proposée, à confirmer par le porteur)* : plafond tenu dans tous les cas ; connexion récente pour changer le statut ; code ou SPEC §3.3 alignés ; habilitations contrôlées par la passerelle avant la V2. *Mission (proposée, à confirmer)* : passerelle V2 pour les habilitations, une correction « vendeurs » pour le reste.
- **OP-N427, guichet et bracelets** (antérieurs à AL, lus et non reproduits). `release.service.ts` écrit l'audit avant
  `PROMO_EXPIRY` et `BREAKAGE` (risque d'interblocage `40P01`) ; `POST /media/{id}/deposit` sans lecture embarquée ne verrouille pas
  le bracelet avant les soldes ; certains refus de `activateMedia` sur un bracelet neuf ne produisent ni mise en
  liste noire ni anomalie (SPEC §7.6). L'anomalie d'un bracelet neuf mis en liste noire n'a pas de grand livre : visible du seul `OPERATOR_ADMIN`
  dans la liste sans filtre d'événement. Au guichet en `SETTLING`, le refus d'une restitution donne un message technique.
  *Condition de levée (proposée, à confirmer par le porteur)* : ordre des verrous prouvé par un test de concurrence ; chaque refus d'activation conforme à la SPEC §7.6 ; anomalie visible de l'organisateur. *Mission (proposée, à confirmer)* : une correction « guichet et bracelets ».
- **OP-N428, compte SMS.** Certains contrôles du compte sont tenus par l'API seule et non par la base, dont l'essai réussi avant
  activation et le lien entre secret et fournisseur (l'en-tête de `0156` promet trop). Réglage ouvert, la plateforme
  peut changer le fournisseur en gardant le secret du partenaire ; fermé, elle reçoit un `409` générique sur un compte au secret
  saisi par lui ; une future fonction `SECURITY DEFINER` écrivant ce compte passerait pour elle. Un essai garde le verrou du réglage
  pendant l'envoi (OP-N314). Au retrait, les SMS déjà pris (20 au plus) partent par l'ancien compte ; le retrait désactive aussi les
  comptes saisis par la plateforme et ne s'audite que sur sa chaîne. Aucun compte réel de la plateforme pour les notifications,
  facturation d'ADR-288 non faite. Sous réglage fermé, chaque accueil d'un `OPERATOR_ADMIN` fait deux lectures de plus (journal sans
  index par action ; coût non mesuré).
  *Condition de levée (proposée, à confirmer par le porteur)* : contrôles portés par la base, avec leur test ; compte réel de la plateforme et facturation d'ADR-288 faits avant tout adaptateur réel. *Mission (proposée, à confirmer)* : celle qui branche un fournisseur SMS réel.
- **OP-N429, contenus refusés.** Les bornes d'ADR-435 ne couvrent pas tous les abus d'un expéditeur non authentifié : la part
  prévue pour un compte de paiement peut être consommée par un tiers, le traitement d'un refus n'a pas de limite de débit, le masquage
  ne couvre pas tous les formats de contenu, et les abandons sont comptés à part des refus. Portée : la conservation des
  notifications refusées, sans effet sur l'argent.
  *Condition de levée (proposée, à confirmer par le porteur)* : limite de débit mesurée au banc de charge ; part de file protégée d'un tiers ; aucun contenu gardé qui n'ait pu être masqué ; un seul total des refus, abandons compris. *Mission (proposée, à confirmer)* : HE.
- **OP-N430, voies de correction.** Une recharge en espèces saisie par erreur n'a aucune correction : la liste fermée (ADR-447)
  refuse son annulation, et le cas « achat au guichet annulé » de la mission J (`conversion-uv-01M8VE70`) n'a pas de route. La
  mission qui codera le retrait d'un événement accepté (SPEC §4.3, D-020) devra créer la voie d'annulation des préchargements et
  des cautions. **Recharge en espèces : levée par RE, à la fusion** (ADR-471, ADR-475) ; le point reste ouvert jusque-là, et la
  seconde moitié (retrait d'un événement accepté) reste ouverte après.
  *Condition de levée (proposée, à confirmer par le porteur)* : une voie de correction à deux personnes pour chaque cas, avec son test. *Mission (proposée, à confirmer)* : contrat v3 pour le retrait d'un événement.
- **OP-N431, porteur des frais PSP.** `psp_fee_bearer` est lu dans la cascade `config_version` ; la SPEC §4.2 et l'ADR-391 le placent
  au contrat (non codé). La garde du plafond anonyme (`CL160`) suit la cascade actuelle.
  *Condition de levée (proposée, à confirmer par le porteur)* : `psp_fee_bearer` porté par le contrat de l'événement (SPEC §4.2, ADR-391) et garde `CL160` alignée. *Mission (proposée, à confirmer)* : contrat v3.
- **OP-N432, transactions longues.** Le scellement tourne sous `cashless_maint`, déjà limité à 60 s, quand la SPEC §13.7 lui prévoit
  un autre rôle ; un libellé fourni par le client est recopié dans l'alerte et les journaux (antérieur à AL) ; la surveillance ne couvre
  pas les transactions préparées, désactivées en développement. `ledger_tx_cutter` est hors du préfixe
  `cashless_`, donc hors des inventaires qui filtrent dessus ; il hérite des droits des 14 rôles, sans connexion possible ; son
  inventaire exact est dans `tests_al_terminate`.
  *Condition de levée (proposée, à confirmer par le porteur)* : scellement sous son propre rôle ; libellé du client borné ou omis ; transactions préparées signalées ; inventaires couvrant `ledger_tx_cutter`. *Mission (proposée, à confirmer)* : HE.
- **OP-N433, écrans et contrat** (antérieurs à AL sauf les essais). La barre latérale de 248 px fait déborder toutes les pages à
  390 px ; les réponses d'erreur n'ont pas `request_id`, exigé par le schéma `Problem` (il part dans `instance`). Après 5 minutes, le
  détail d'une demande répond `401 REAUTH_REQUIRED` à une personne de la plateforme et le relais n'attend pas ce cas : la session se
  fermerait (lu, non rejoué). Non faits : écrans de la mission dans un vrai navigateur et à 390 px (dont la garde du plafond et les
  états « préparation en cours »), essai au navigateur du bandeau SMS.
  *Condition de levée (proposée, à confirmer par le porteur)* : écrans de la mission vérifiés dans un navigateur, dont à 390 px ; `request_id` dans les erreurs ; session gardée après 5 minutes. *Mission (proposée, à confirmer)* : une mission d'écrans, `request_id` au contrat v3.
- **OP-N434, propriétaire sans droits étendus. BLOQUE LA MISE EN PRODUCTION.** Antérieur à AL, à lire avec OP-N133. Sous un
  propriétaire ni superutilisateur ni `BYPASSRLS` : une base neuve ne migre pas (`0061`) et l'API n'identifie personne
  (`identify_person`) ; `post-roles.sql` écrit `NOSUPERUSER` sur des rôles (section 9a, entre autres), ce que PostgreSQL refuse à un
  exécutant ordinaire. **Constaté en local par l'agent, à vérifier sur un vrai RDS.** L'exécutant de la section 37 doit avoir
  `CREATEROLE`, `ADMIN OPTION` sur les 14 rôles et sur `ledger_tx_cutter`, et être propriétaire de la base. Levée : migration et
  identification essayées sur l'instance cible.
- **OP-N435, fragilités des suites.** `anomaly-resolution.spec.ts` change `anomaly_settlement_max.XOF`, commun à la base, et fait
  rougir `anomaly-resolution-closing` en parallèle (`ANOMALY_SETTLEMENT_CAP`) ; `tests_edge_replication` rougit si une transaction
  d'une autre base du serveur est en vol ; la suite `webhooks` suppose une base fraîche (1 000 contenus inconnus par jour) ;
  `ledger_tx_cutter`, commun au serveur, rougit les inventaires d'une branche sans la mission AL ; un essai qui valide réellement
  laisse ses rôles sur tout le serveur.
- **Alerte après une contestation carte** (décision du porteur, 26/12/2026) : si le PSP a déjà viré l'argent, son compte passe en
  négatif et l'alerte `HOT_ACCOUNT_SIDE` se répète jusqu'à la clôture. Gardée telle quelle : c'est une dette réelle envers le PSP.

## 22. Décisions du porteur des 21 et 22 décembre 2026 (reprise de la PR #86, 29 décembre 2026)

OP-N436 à OP-N453, dans l'index. Dans la PR #86, OP-N436 à OP-N450 portaient les numéros OP-N387 à OP-N401, et les ADR-451 à
ADR-470 les numéros ADR-428 à ADR-447. Rien n'est codé. Trois points sont nés de la comparaison avec les missions MU et AL :
OP-N451, OP-N452 et OP-N453. Une décision affaiblit la sécurité et n'est pas en vigueur : le numéro de pièce complet (OP-N445, avis
du juriste). L'annulation d'une recharge par le caissier seul est remplacée par une annulation à deux (ADR-471). OP-N430 se lève en
deux temps : la recharge saisie par erreur (mission RE), puis le retrait d'un événement accepté.

## 23. Mission RE, correction d'une recharge en espèces : consignation du 29 décembre 2026

Règles écrites avant le code (SPEC 1.10, §11.2, §13.5 ; ADR-475, ADR-476), puis codées. OP-N452 et la première moitié d'OP-N430
sont **levées par RE, à la fusion** : elles restent ouvertes d'ici là. Les preuves sont dans `docs/passation-RE/preuves.md`.
OP-N458 à OP-N467 viennent des relectures des lots et du parcours de bout en bout.

- **OP-N454, achat « Autre ».** La mission RE ne corrige que les espèces (décision du porteur). Une saisie fausse d'un achat
  « Autre » n'a aucune voie de correction par l'API (avec OP-N430).
  *Risque* : le portefeuille et la dette du guichet restent faux, à régler hors du système.
  *Condition de levée (proposée, à confirmer par le porteur)* : une voie de correction à deux personnes, avec son test.
  *Mission* : à désigner. Ne bloque pas la production, à confirmer par le porteur.
- **OP-N455, langue et modèle du message.** Aucune donnée ne porte la langue d'un festivalier : le texte part en français, les
  cinq textes étant écrits d'avance. L'envoi WhatsApp réel dépend d'un modèle de message accepté par Meta ; sans lui, SMS.
  *Risque* : un festivalier qui ne lit pas le français ne comprend pas le retrait qu'on lui signale.
  *Condition de levée (proposée, à confirmer par le porteur)* : langue du festivalier enregistrée et utilisée ; modèle accepté.
  *Mission* : à désigner. Ne bloque pas la production, à confirmer par le porteur.
- **OP-N456, preuve du superviseur.** La base enregistre la validation sur place, elle ne peut pas vérifier le PIN.
  *Risque* : une API entièrement compromise pourrait fabriquer une validation. La base refuse tout de même une correction hors
  session ouverte, hors du terminal, sans superviseur habilité et distinct, au-delà du solde, inexacte ou répétée.
  *Condition de levée (proposée, à confirmer par le porteur)* : preuve de l'action signée par le serveur d'identité (comme
  pour l'ADR-362, OP-N335). *Mission* : à fixer par le porteur. **Ne bloque pas la production** : limite acceptée et consignée
  par le porteur le 29/12/2026.
- **OP-N457, alerte sur le téléphone.** Décidée par le porteur le 29/12/2026 (ADR-476). L'envoi réel attend ses comptes
  Firebase et Apple. *Risque* : un festivalier qui n'ouvre pas l'application n'est prévenu que par WhatsApp ou SMS.
  *Condition de levée* : clés posées hors du dépôt, essai réel consigné, avis du juriste sur la durée et le transfert.
- **OP-N458, passerelle (V2).** `edge_replication_page` (`topup_month_paid`) et `desk-topup.service.ts` de `apps/gateway`
  comptent encore une recharge annulée dans le mois.
  *Risque* : plafond trop strict en V2 ; aucun effet en V1, et jamais un plafond trop large.
  *Condition de levée (proposée)* : la passerelle retire les recharges annulées, avec son test. *Mission* : passerelle V2.
- **OP-N459, totaux des écrans.** Avant la mission, la console affichait le double des recharges en espèces ; le chiffre affiché
  change avec RE. Une correction faite après minuit compte la bonne recharge sur le nouveau jour. Antérieur à RE : quand le
  client paie les frais d'une recharge en ligne, la console prend le brut payé et les graphiques le net crédité.
  *Risque* : deux écrans donnent deux chiffres ; aucun effet sur l'argent.
  *Condition de levée (proposée)* : une seule définition du total de recharges, avec son test. *Mission* : à désigner.
- **OP-N460, achat « Autre » annulé et frais.** La SPEC §5.6 ne retire de l'assiette des frais que la recharge en espèces annulée ;
  la console et les graphiques excluent aussi l'achat « Autre » annulé. Question au porteur.
  *Risque* : le partenaire paie des frais sur un achat annulé.
  *Condition de levée (proposée)* : décision du porteur, puis SPEC §5.6 et son test. *Mission* : à désigner.
- **OP-N461, écran des corrections.** Au-delà de 200 corrections, des personnes manquent dans les filtres, et « Liste des
  personnes partielle. » ne dit pas pourquoi. Si la lecture des noms échoue, l'écran ne propose que « Tous », sans le dire.
  *Risque* : un superviseur croit avoir tout vu.
  *Condition de levée (proposée)* : filtres complets, ou message qui dit la cause. *Mission* : d'écrans.
- **OP-N462, superviseur de l'organisateur.** Vu à la relecture du lot des écrans, hors mission, **à vérifier** : un superviseur
  rattaché à l'organisateur reçoit `404` sur les demandes d'annulation de vente.
  *Risque* : il ne peut pas traiter ces demandes.
  *Condition de levée (proposée)* : essai qui confirme ou infirme, puis correctif. *Mission* : à désigner.
- **OP-N463, réponses du guichet.** La recharge d'un autre événement du même partenaire rend `409` au lieu de `404` : son
  existence est révélée à qui a déjà l'identifiant et un jeton de superviseur. Rejouer une correction réussie avec un jeton
  expiré rend `403` et laisse une trace « refusée » trompeuse (garde commune) ; avec un jeton neuf, `201` rejoué. Antérieur à
  RE : `createDeskTopup` rend le solde d'avant la prise d'une caution encore `DUE` (la correction, elle, la retire).
  *Risque* : affichage ou trace trompeurs ; aucune écriture fausse.
  *Condition de levée (proposée)* : `404` pour un autre événement, rejeu reconnu avant la garde du jeton, solde après la caution.
  *Mission* : à désigner.
- **OP-N464, capacité de la correction.** À 50 demandes au même instant, l'attente d'une connexion (10 au plus, 3 s) est atteinte,
  par la correction avant la recharge. Le p95 de NFR-001 reste à mesurer poste au calme ; son assertion peut rougir en CI.
  *Risque* : des corrections refusées en pointe, rien d'écrit à moitié.
  *Condition de levée (proposée)* : p95 mesuré au banc de charge, pool dimensionné. *Mission* : HE.
- **OP-N465, envois au festivalier.** Un lot est traité en série sous un bail de 2 minutes : avec deux instances et un
  fournisseur lent, un message peut partir deux fois (doublon rare accepté par le porteur). `push.fcm` bloque le démarrage de
  production quand des clés sont posées tant qu'il n'est pas essayé ; la commande d'essai est à écrire.
  *Risque* : doublon ; alerte impossible à activer en production.
  *Condition de levée (proposée)* : bail renouvelé par message ; commande d'essai, essai consigné (avec OP-N457).
  *Mission* : HE.
- **OP-N466, compte du festivalier.** Aucune fermeture de compte n'existe (ADR-453) : l'annulation des messages en attente et le
  retrait des jetons suivent la suppression de `customer_identity` ; un compte sans numéro vérifié n'a pas ce déclencheur.
  L'alerte suit le dernier compte connecté sur un téléphone, tous partenaires confondus : qui connaît le jeton d'un autre peut
  le prendre.
  *Risque* : une alerte au texte général part vers un téléphone qui n'est plus celui du compte, ou manque au bon.
  *Condition de levée (proposée)* : fermeture de compte qui retire jetons et messages, avec son test.
  *Mission* : celle qui code la fermeture de compte.
- **OP-N467, numéros du terminal et routes de caisse.** Antérieur à RE, trouvé par le parcours de bout en bout. L'ouverture, le
  comptage et la fermeture d'une caisse exigent une clé `<série>:<seq>`, mais le registre n'enregistre pas ce numéro
  (sync_protocol.md §3.2 le demande). `contiguous_acked_seq` reste sous `last_seq` : le guichet est dit « en retard ».
  *Risque* : le passage en `SETTLING` attend la date limite de synchronisation.
  *Condition de levée (proposée)* : les trois routes enregistrent leur numéro, avec un test qui passe en `SETTLING` avant la
  date limite. *Mission* : VQ, avant le pilote (décision du porteur du 30/12/2026, ADR-479).

## 24. Mission PE, pertes « Autre » (30 décembre 2026)

Écrit avant le code. OP-N384 et OP-N386 sont levés depuis la fusion de la mission, le 30/12/2026 (ADR-477, PR #94).

- **OP-N468, achat sans reste imputable.** Quand la caisse a fermé avec un manque au moins égal aux achats jamais reçus, le payeur a déjà
  tout supporté : aucune perte n'est à écrire. L'achat reste dans la liste des écarts, sans argent en jeu, et ne bloque pas la clôture.
  *Risque* : une liste qui ne se vide pas ; aucun effet sur les comptes.
  *Tranché le 30/12/2026 (ADR-479)* : gardé ainsi, aucun geste de classement.
- **OP-N469, argent arrivé après le rapprochement.** Une perte ne s'annule qu'en `LIVE` et en `RECONCILING`. Un paiement reçu en
  `SETTLING` ou après laisse la perte au payeur, alors que l'argent est sur le compte du détenteur du guichet.
  *Risque* : une somme à rendre hors du système, sans trace dans les comptes.
  *Condition de levée* : une voie tracée dans les comptes, avec un test. *Mission* : VQ (décision du porteur du 30/12/2026, ADR-479).
- **OP-N470, perte simple : la base ne relit pas la demande approuvée.** Antérieur à PE. La base accepte une perte simple avec les deux
  personnes de l'écriture, sans relire une demande approuvée ni leurs rôles ; l'API le fait. La perte groupée et l'annulation, elles,
  sont relues en base (ADR-477).
  *Risque* : pour la perte simple, l'approbation et les rôles ne reposent que sur l'API.
  *Raison* : hors du périmètre de PE (FR-009 et FR-010 visent la perte groupée et l'annulation), trouvé en cours de mission.
  *Condition de levée* : la base relit la demande approuvée et les deux rôles, comme pour la perte groupée, avec un test
  qui refuse le reste. *Mission* : VQ, avant le pilote (décision du porteur du 30/12/2026, ADR-478).
- **OP-N471, argent arrivé au-delà du total déclaré.** Exemple joué : trois achats de 100, total déclaré 100, deux achats arrivés et
  rapprochés. La fermeture a chargé le payeur de 200 ; il le reste, alors que 100 seulement ne sont jamais arrivés. Une perte s'annule,
  pas la charge de la fermeture.
  *Risque* : le payeur supporte plus que l'argent manquant quand le comptage déclare trop peu.
  *Raison* : la charge vient de la fermeture, que PE ne change pas ; trouvé en jouant le parcours.
  *Tranché le 30/12/2026 (ADR-478)* : c'est voulu, le total déclaré au comptage fait foi.
