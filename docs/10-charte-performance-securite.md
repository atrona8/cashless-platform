# Charte performance et sécurité

> **Statut : proposée le 18/12/2026**, à valider par le porteur (mission CP). C'est un guide : en cas de contradiction,
> la règle de priorité de `SPECIFICATION.md` §0.3 s'applique. Elle ne change aucune exigence et n'autorise aucun écart
> de sécurité (`CLAUDE.md`, « Écarts qui affaiblissent la sécurité »).

## 1. Mode d'emploi

- **Pour qui** : toute personne ou tout agent qui écrit un plan, du code ou une revue.
- **Au plan** : citer les règles concernées (exemple : « BD-3, GL-1 »). **En revue** : une règle non suivie est justifiée
  ou corrigée.
- **État**, relevé par lecture du dépôt le 18/12/2026 (`f5651adf4`), sans mesure de performance :
  - **Suivi** : vu dans le code ou la configuration.
  - **Écart** : vu, à corriger.
  - **À mesurer** : seule une mesure peut trancher.
  - **Cible** : concerne une partie pas encore construite (hébergement, applications mobiles).
- Les valeurs marquées « départ » sont des points de départ proposés, pas des résultats de mesure.

**Trois principes**

1. **Mesurer avant d'optimiser.** Aucune optimisation n'est acceptée sans mesure avant et après.
2. **La vitesse ne s'achète jamais avec la sécurité.** Retirer un contrôle pour gagner du temps est un écart à soumettre.
3. **Une règle vérifiée par une machine vaut mieux qu'une consigne.** D'abord la base ou le typage, puis la CI, puis le texte.

## 2. Priorités

| Rang | Sujet | Règle | Pourquoi maintenant |
|---|---|---|---|
| 1 | L'API s'arrête si PostgreSQL coupe une connexion | NODE-1 | **Corrigé le 18/12/2026** (ADR-396) |
| 2 | Aucune limite d'attente pour obtenir une connexion | NODE-2 | **Corrigé le 18/12/2026** (ADR-396) |
| 3 | Aucun test de charge dans le dépôt | MES-1 | La cible de la SPEC §15 n'est pas prouvée ; les points « à mesurer » en dépendent |
| 4 | Aucune métrique ni trace | MES-3 | Sans elles, ni alerte ni diagnostic pendant un événement |
| 5 | Délais HTTP laissés par défaut | NODE-3 | **Corrigé le 18/12/2026** (ADR-396) ; à accorder avec le délai réel du répartiteur |
| 6 | Pas de limite de débit générale | API-4 | Seuls certains parcours sont limités |

Les rangs 3 et 4 demandent une vraie mission.

## 3. Base de données (PostgreSQL 17)

| Règle | Pratique | État | Source |
|---|---|---|---|
| **BD-1** | Une politique RLS compare une colonne de la ligne à une valeur de session, sans jointure ni sous-requête sur une autre table. | **Suivi** pour la grande majorité : `operator_id = current_setting('app.operator_id', true)::uuid` | [P1] |
| **BD-2** | Une fonction appelée par une politique est `STABLE`, jamais `VOLATILE` ni faussement `IMMUTABLE`. Si elle ne dépend pas de la ligne, l'écrire `(SELECT f())` pour ne l'évaluer qu'une fois. | À mesurer sur les politiques qui n'ont pas la forme de BD-1 | [P2] [P3] |
| **BD-3** | Toute requête fréquente a un index qui commence par ses colonnes d'égalité (`operator_id`, `ledger_id`, `event_id`…). Sous RLS, une condition dont l'opérateur n'est pas `LEAKPROOF` ne peut pas utiliser l'index : écrire aussi le filtre dans la requête et lire le plan. | À mesurer : `EXPLAIN (ANALYZE, BUFFERS)` **avec le rôle applicatif**, car un superutilisateur contourne la RLS | [P4] |
| **BD-4** | Délais posés sur chaque rôle : instruction, attente de verrou, transaction, inactivité en transaction. | **Suivi** : 30 s, 5 s, 60 s, 10 s. | SPEC §13.7 |
| **BD-5** | `set_config(…, true)`, donc local à la transaction. Jamais de réglage de session sur une connexion partagée. | **Suivi** (`TenantTx`, `PlatformTx`). C'est aussi ce qui permet un pool externe | [A1] |
| **BD-6** | Les verrous de session (`pg_try_advisory_lock`) et `LISTEN` passent par une connexion **directe**, jamais par un pool en mode transaction. | **Suivi** côté code (connexions dédiées) ; à garder à l'hébergement si RDS Proxy ou PgBouncer est ajouté | [A1] |
| **BD-7** | Partitionner seulement une table très grande (repère de PostgreSQL : plus grande que la mémoire du serveur), selon une clé présente dans les requêtes. Peu de partitions. | Pas nécessaire aujourd'hui. Suivre la taille de `posting` ; la SPEC §15 le prévoit | [P5] |
| **BD-8** | Table souvent mise à jour (`account_balance`) : ne pas indexer les colonnes modifiées, et baisser `fillfactor` si la part de mises à jour HOT est faible. | À mesurer : `n_tup_hot_upd / n_tup_upd` dans `pg_stat_user_tables` | [P6] |
| **BD-9** | Migration sans blocage : `lock_timeout` court, index en `CONCURRENTLY` sur une grande table, contrainte `NOT VALID` puis `VALIDATE`. | À appliquer dès qu'une base réelle existe | pratique courante |

## 4. Grand livre et concurrence

| Règle | Pratique | État | Source |
|---|---|---|---|
| **GL-1** | Un compte touché par toutes les ventes (frais, commerçant) n'a ni solde en cache ni verrou : son solde se calcule depuis les écritures. C'est la limite classique des grands livres. | **Suivi** (`hot`, ADR-04) | [P7] |
| **GL-2** | Les verrous se prennent toujours dans le même ordre. | **Suivi** : `ORDER BY account_id FOR UPDATE` dans `post_transaction`. Garder cet ordre dans toute nouvelle fonction d'argent | SPEC §5 |
| **GL-3** | Une opération métier réussit en entier ou pas du tout, et un contrôle de limite se fait **sous** le verrou qui protège la limite. | **Suivi** pour les soldes (contrôle après mise à jour, même transaction) | [O1] V2.3.3, V2.3.4 |
| **GL-4** | Aucun appel réseau (PSP, KMS, SMS) pendant qu'une transaction tient un verrou. | À vérifier parcours par parcours | pratique courante |
| **GL-5** | Toute écriture porte une clé d'idempotence, enregistrée dans la transaction du travail. | **Suivi** (ADR-79) | `08` §4 |
| **GL-6** | Un verrou global par chaîne (journal d'audit, `audit-chain:`) est pris le plus tard possible : il met en file toutes les écritures de la même chaîne. | À mesurer sous charge d'administration | lecture de 0004 |
| **GL-7** | Les soldes se recalculent régulièrement depuis les écritures ; un écart alerte et n'est jamais corrigé en silence. | **Suivi** (`balance_drift`, scellement) ; alerte à une personne manquante (OP-N132) | SPEC §12.2 |

## 5. API (Node.js, NestJS)

| Règle | Pratique | État | Source |
|---|---|---|---|
| **NODE-1** | Chaque `Pool` de `pg` **et chaque connexion prise par une transaction** ont un gestionnaire `error` : la coupure est journalisée, le processus continue. | **Suivi** depuis ADR-396 (`db/create-pool.ts`, seule fabrique permise). Vérifié sur l'API compilée : avant, arrêt avec le code 1 ; après, santé à 200 | [N1] |
| **NODE-2** | `connectionTimeoutMillis` est toujours fixé (départ : 2 à 3 s). La valeur par défaut, 0, attend sans limite. | **Suivi** depuis ADR-396 : 3 s (`DB_CONNECT_TIMEOUT_MS`) | [N1] |
| **NODE-3** | `headersTimeout`, `requestTimeout` et `keepAliveTimeout` sont choisis, pas hérités. Derrière un ALB, le `keepAliveTimeout` de l'API est **plus long** que le délai d'inactivité de l'ALB, sinon des `502` apparaissent. | **Suivi** depuis ADR-396 : 65 s, 20 s et 120 s, réglables | [N2] [A2] |
| **NODE-4** | Taille de pool calculée : connexions ≈ requêtes par seconde × durée moyenne d'une transaction, avec une marge. Le total (instances × processus × pools) reste nettement sous `max_connections`. | À mesurer ; 10 par pool aujourd'hui. Un pool plus grand n'est pas plus rapide | [N3] |
| **NODE-5** | Aucun calcul long dans la boucle d'événements ; toute entrée a une taille maximale, et aucune expression régulière à retour arrière exponentiel ne lit une entrée. | Tailles **suivies** (100 ko, 1 Mio, 3 Mio selon la route) ; expressions régulières à vérifier par un outil | [N4] |
| **NODE-6** | Tout appel sortant a un délai maximal, et seules les opérations idempotentes sont relancées, avec une attente croissante et une part de hasard. | À vérifier adaptateur par adaptateur | pratique courante |
| **NODE-7** | À l'arrêt, le processus finit les requêtes en cours puis ferme ses pools. | **Suivi** (`enableShutdownHooks`, `PoolCloser`) | [N2] |

## 6. Droits et abus de l'API

| Règle | Pratique | État | Source |
|---|---|---|---|
| **API-1** | Le droit se contrôle sur **chaque objet**, côté serveur, pas seulement sur la route. C'est le premier risque de la liste OWASP. | **Suivi** : RLS forcée, `assert_tenant`, test de cloisonnement | [O2] API1 ; [O1] V8 |
| **API-2** | Le rôle se contrôle sur chaque opération, à partir d'une source unique. | **Suivi** : `x-roles` et test de matrice | [O2] API5 |
| **API-3** | Une réponse ne contient que les champs permis à l'appelant (niveau du champ). | À vérifier sur les routes lues par plusieurs rôles | [O1] V8.2.3 |
| **API-4** | Limite de débit générale, puis limite propre aux parcours sensibles (code SMS, PIN, recherche, recharge). Compteurs partagés dès qu'il y a deux instances. | **Écart** : parcours sensibles limités ; limite générale (`@nestjs/throttler`, WAF) prévue dans `08`, pas installée | [O2] API4, API6 ; [O1] V2.4.1 |
| **API-5** | Une opération d'argent de grande valeur demande deux personnes. | **Suivi** (§3.2) ; exceptions consignées par ADR | [O1] V2.3.5 |
| **API-6** | Une URL fournie par un utilisateur n'atteint jamais un réseau interne. | En partie : limites connues dans OP-N278 | [O2] API7 |
| **API-7** | Journaliser les refus répétés (droits, limites, signatures), sans donnée personnelle ni secret. | À vérifier | [O1] V16 |

**Référence proposée pour l'audit externe** : OWASP ASVS 5.0, niveau 2 ; niveau 3 pour l'argent, les clés et les droits.

## 7. Identité et jetons

| Règle | Pratique | État | Source |
|---|---|---|---|
| **ID-1** | Jetons d'accès courts, liés à l'appareil quand c'est possible (mTLS ou DPoP). | Prévu pour les terminaux ; autorité réelle à livrer à l'hébergement (OP-N73) | [R1] |
| **ID-2** | Jeton de rafraîchissement d'un client public : renouvelé à chaque usage ou lié à l'appareil. Une réutilisation ferme toute la famille. | Familles de jetons **présentes** pour les terminaux (0023) ; à vérifier pour l'app festivalier | [R1] |
| **ID-3** | Algorithmes de signature sur liste fermée ; émetteur, destinataire et expiration toujours contrôlés. | À vérifier à la revue externe | [O1] V9 |
| **ID-4** | Le navigateur ne voit jamais de jeton : session côté serveur, PKCE, `state` et `nonce`. | **Suivi** (relais `/api/bff`, sessions en base) | [R1] |
| **ID-5** | Second facteur pour les comptes d'administration ; désactiver un compte ferme ses sessions. | **Cible** : second facteur à configurer avant l'argent réel | [O1] V7.4.2 |

## 8. Back-office (Next.js)

| Règle | Pratique | État | Source |
|---|---|---|---|
| **WEB-1** | Suivre les avis de sécurité de Next.js et de React, et corriger une faille critique en 48 h. Plusieurs failles graves ont touché l'App Router depuis décembre 2025. | 15.5.29 installée, au-dessus des versions corrigées relevées (15.5.28). À confirmer sur les avis GitHub à chaque mise à jour | [W1] [W2] |
| **WEB-2** | Politique de contenu (CSP) avec un nonce par requête, sans `unsafe-inline` pour les scripts. Coût connu : pas de page statique. | **Suivi** (`src/middleware.ts`). Coût acceptable pour un outil interne | [W3] |
| **WEB-3** | Les droits se contrôlent dans l'API. Le middleware n'est jamais le seul contrôle : des contournements ont été publiés. | **Suivi** : l'API reste l'autorité | [W2] |
| **WEB-4** | Listes par curseur, sans total exact ; pas de requête en cascade ; bibliothèques lourdes chargées à la demande. | Curseur **suivi** ; le reste à mesurer sur un téléphone moyen en réseau lent | `08` §4 |

## 9. Terminaux, NFC et hors ligne

| Règle | Pratique | État | Source |
|---|---|---|---|
| **MOB-1** | Le bracelet n'est qu'une identité : aucun montant dessus. La puce retenue (Ultralight EV1) n'a pas d'anti-clonage cryptographique ; le risque se borne côté serveur : plafonds, détection de doublons, blocage rapide. | **Suivi** à la conception (§7) ; puces AES ou NTAG 424 DNA possibles plus tard par le champ de version | SPEC §7 |
| **MOB-2** | Un relais NFC (deux téléphones qui se transmettent l'échange) n'est pas arrêté par l'authentification. Le limiter par les plafonds, le contrôle visuel et la détection de passages impossibles. | À examiner à la revue externe | [M1] |
| **MOB-3** | Clés créées dans le matériel (TEE ou StrongBox), non exportables, avec une attestation vérifiée par le serveur. Défi d'au moins 16 octets, à usage unique. | **Cible** | [M2] |
| **MOB-4** | Play Integrity est un signal parmi d'autres, vérifié côté serveur, jamais la seule barrière. Prévoir une panne du service. | **Cible** | [M3] |
| **MOB-5** | Un seul aller-retour pour payer ; connexion gardée ouverte ; rien de bloquant sur le fil d'affichage. | **Cible** ; exigé par la SPEC §15 | ADR-60 |
| **MOB-6** | Un retour du réseau ne crée pas de pic : renvois étalés au hasard, par lots bornés. | À prévoir dans l'app ; le serveur borne déjà les lots | pratique courante |

## 10. Hébergement AWS

| Règle | Pratique | État | Source |
|---|---|---|---|
| **AWS-1** | Base en plusieurs zones. Bascule annoncée : 1 à 2 minutes avec une réplique passive, moins de 35 s en général avec deux répliques lisibles. L'application doit savoir se reconnecter. | **Cible** ; **NODE-1 est un préalable** | [A3] |
| **AWS-2** | Ne pas ajouter RDS Proxy ou PgBouncer par réflexe : seulement si le nombre de connexions le demande, et en respectant BD-5 et BD-6. | **Cible** | [A1] |
| **AWS-3** | Compter les appels KMS par vente. Les signatures asymétriques ont un quota bien plus bas (de l'ordre de 1 000 par seconde, à vérifier pour la région) que les opérations symétriques. Alerter avant le quota. | **Cible** | [A4] |
| **AWS-4** | Clé de données gardée en mémoire pour une durée et un nombre d'usages bornés ; jamais écrite ni journalisée. | À vérifier avec l'adaptateur réel (OP-N41) | pratique courante |
| **AWS-5** | Un rôle IAM par processus, sans droit générique ; secrets lus dans le coffre, pas dans l'environnement. | **Cible** ; dettes connues : OP-N271, N322 à N324, N326 | SPEC §13.2 |
| **AWS-6** | Une sauvegarde n'existe que si elle a été restaurée, chronomètre en main. | **Cible** | SPEC §15 |

## 11. Dépendances et CI

| Règle | Pratique | État | Source |
|---|---|---|---|
| **CI-1** | `npm ci`, verrou versionné, versions exactes, scripts d'installation coupés. | **Suivi** (`.npmrc`, contrôlé par la CI) | [S1] |
| **CI-2** | Attendre quelques jours avant d'adopter une version neuve (départ : 7 jours), sauf correctif de sécurité. Couper les scripts ne suffit pas : un paquet piégé peut agir à l'exécution. | Déjà demandé par `08` ; à rendre automatique | [S2] |
| **CI-3** | Actions GitHub figées par empreinte complète. | **Suivi** | [S3] |
| **CI-4** | Droits du jeton de la CI écrits dans le workflow (`permissions: contents: read`). | Réglage du dépôt déjà en lecture seule ; à écrire pour ne plus dépendre du réglage | [S3] |
| **CI-5** | Une faille élevée ou critique d'une dépendance de production fait échouer la CI. | En attente de fusion (PR #78, ADR-395) | [S1] |
| **CI-6** | Secrets détectés avant l'envoi. | **Suivi** (blocage à l'envoi actif sur GitHub) | [S3] |

## 12. Mesure et exploitation

| Règle | Pratique | État | Source |
|---|---|---|---|
| **MES-1** | Test de charge à **débit imposé** : il envoie les ventes au rythme prévu même si le serveur ralentit. Un test à nombre d'utilisateurs fixe ralentit avec le serveur et cache le problème. | **Écart** : aucun test de charge dans le dépôt | [T1] |
| **MES-2** | Juger sur p95 et p99, jamais sur la moyenne. Cible : SPEC §15 (100 ventes par seconde pendant 30 min, serveur p95 ≤ 200 ms, p99 ≤ 500 ms), sans interblocage ni écart de solde. | À mesurer | SPEC §15 |
| **MES-3** | Métriques et traces : latence et erreurs par route, attente du pool, verrous, file hors ligne, appels KMS et PSP ; `pg_stat_statements` actif. | **Écart** : rien d'installé ; `08` prévoit OpenTelemetry et CloudWatch | SPEC §15 |
| **MES-4** | Alerter sur la vitesse à laquelle on consomme le droit à l'erreur, sur deux fenêtres de temps, plutôt que sur chaque erreur. | **Cible** | [T2] |
| **MES-5** | Le test de charge se fait sur des données de taille réaliste, avec le rôle applicatif, sans autre activité sur la machine. | À prévoir avec MES-1 | pratique courante |

**Premier sujet du banc de charge : les lots hors ligne ralentissent en s'enchaînant.** Mesuré le 21/12/2026 sur le poste de développement, base neuve : environ +20 % entre le premier et le cinquième lot de 100 opérations, dans la version d'avant et dans celle d'après ADR-396. Sur 20 lots de 500 opérations, de 36,9 s à 46,2 s par lot, p95 45,2 s (seuil NFR-003 : 60 s). Sur une base déjà remplie par d'autres suites, le p95 a atteint 62,9 s le 18/12/2026. Cause non cherchée ; la taille de la base est une hypothèse.

## 13. Suites proposées

| Lot | Contenu | Taille |
|---|---|---|
| **1. Robustesse de l'API** | NODE-1, NODE-2, NODE-3 : **fait** (ADR-396). Reste CI-4 | Petit |
| **2. Banc de charge et mesures** | MES-1 à MES-3, puis les points « à mesurer » : BD-2, BD-3, BD-8, GL-6, NODE-4 | Moyen |
| **3. Limite de débit générale** | API-4 ; emplacement des compteurs partagés à décider (Redis a été écarté, ADR-78) | Petit à moyen |
| **4. Vérifications restantes** | GL-4, NODE-6, API-3, API-7, ID-3 ; résultat versé au dossier de l'auditeur externe | Moyen |
| **Hébergement** | Règles AWS, ID-1, ID-5 | Mission d'hébergement |

## 14. Limites de ce document

- État établi par recherche dans le code, pas par une relecture complète ni par des mesures.
- NODE-1 est vérifié en coupant les connexions de l'API, pas par une vraie bascule de serveur.
- Les sources ont été consultées le 18/12/2026 par des résultats de recherche et des extraits, pas lues en entier. Relire
  la page officielle avant d'appliquer un chiffre (quotas, durées, versions corrigées).
- « Pratique courante » : règle d'ingénierie sans source citée.
- À revoir tous les six mois, et après chaque test de charge ou audit.

## 15. Sources

| Réf. | Source | Nature |
|---|---|---|
| P1 | [PostgreSQL, CREATE POLICY et sécurité par ligne](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) | Officielle |
| P2 | [Liste pgsql-performance, Tom Lane, fonctions dans les politiques](https://www.postgresql.org/message-id/1502555.1600265853@sss.pgh.pa.us) | Développeur de PostgreSQL |
| P3 | [Supabase, performance de la RLS](https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv) | Éditeur |
| P4 | [PostgreSQL, règles et privilèges (`LEAKPROOF`)](https://www.postgresql.org/docs/current/rules-privileges.html) | Officielle |
| P5 | [PostgreSQL 17, partitionnement](https://www.postgresql.org/docs/17/ddl-partitioning.html) | Officielle |
| P6 | [PostgreSQL, mises à jour HOT](https://www.postgresql.org/docs/14/storage-hot.html) | Officielle (version 14) |
| P7 | [Nordic PGDay 2026, « Fixing locks »](https://www.postgresql.eu/events/nordicpgday2026/sessions/session/7416/slides/830/fixing-locks.pdf) | Conférence |
| N1 | [node-postgres, Pool](https://node-postgres.com/apis/pool) | Officielle |
| N2 | [Node.js, bonnes pratiques de sécurité](https://nodejs.org/learn/getting-started/security-best-practices) et [module HTTP](https://nodejs.org/docs/latest-v22.x/api/http.html) | Officielle |
| N3 | [Pools de connexions en production](https://dev.to/axiom_agent/nodejs-connection-pooling-in-production-postgresql-redis-and-http-4m76) | Article |
| N4 | [Node.js, ne pas bloquer la boucle d'événements](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop) | Officielle |
| O1 | [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x11-V2-Validation-and-Business-Logic.md) | Officielle |
| O2 | [OWASP API Security Top 10, 2023](https://owasp.org/projects/api-security-project) | Officielle |
| R1 | [RFC 9700, sécurité d'OAuth 2.0](https://www.rfc-editor.org/rfc/rfc9700.html) | Norme |
| W1 | [Next.js, CVE-2025-66478](https://nextjs.org/blog/CVE-2025-66478) et [Cloudflare Radar, faille RSC](https://radar.cloudflare.com/zero-wire/rsc-typed-array-rce) | Éditeurs |
| W2 | [Vercel, correctifs de mai 2026](https://vercel.com/changelog/next-js-may-2026-security-release) | Éditeur |
| W3 | [Next.js 15, politique de contenu](https://nextjs.org/docs/15/app/guides/content-security-policy) | Officielle |
| M1 | [Université de Cambridge, attaques par relais sans contact](https://www.cl.cam.ac.uk/techreports/UCAM-CL-TR-752.pdf) | Recherche |
| M2 | [Android, attestation de clé](https://developer.android.com/privacy-and-security/security-key-attestation) | Officielle |
| M3 | [Android, Play Integrity](https://developer.android.com/google/play/integrity/classic) et [OWASP MASWE-0054](https://mas.owasp.org/MASWE/MASVS-RESILIENCE/MASWE-0054/) | Officielles |
| A1 | [AWS, éviter l'épinglage de RDS Proxy](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy-pinning.html) | Officielle |
| A2 | [AWS, erreurs 502 d'un ALB](https://repost.aws/knowledge-center/elb-alb-troubleshoot-502-errors) | Officielle |
| A3 | [AWS, RDS en plusieurs zones](https://aws.amazon.com/rds/features/multi-az/) | Officielle |
| A4 | [AWS, quotas de KMS](https://docs.aws.amazon.com/kms/latest/developerguide/requests-per-second.html) | Officielle |
| S1 | [OWASP, aide-mémoire npm](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html) | Officielle |
| S2 | [Bonnes pratiques de sécurité npm](https://github.com/bodadotsh/npm-security-best-practices) | Communauté |
| S3 | [GitHub, usage sûr d'Actions](https://docs.github.com/en/actions/reference/security/secure-use) | Officielle |
| T1 | [Grafana k6, modèles ouvert et fermé](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/) | Éditeur |
| T2 | [Google SRE, alertes sur les objectifs](https://sre.google/workbook/alerting-on-slos/) | Référence du domaine |
