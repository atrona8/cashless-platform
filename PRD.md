# PRD — Système cashless multi-tenant (V1)

> **Source.** Ce PRD structure `docs/SPECIFICATION.md` (v1.2, 2 octobre 2026), `docs/DECISIONS_ADR.md`,
> `docs/POINTS_OUVERTS.md`, `docs/sync_protocol.md` et `packages/contracts/openapi.yaml`.
> Il ne remplace aucun de ces fichiers : en cas de doute ou de contradiction, **la règle de priorité de
> SPECIFICATION §0.3 s'applique** (SPECIFICATION > tests exécutables > schéma réel, OpenAPI, protocole de synchronisation > ce PRD ;
> ADR-411 du 21/12/2026, R1 de la SPEC 2.0).
> Chaque section renvoie à la section normative (`§n`) qui porte le détail complet.
>
> **SPEC 2.0 (cible, ADR-307, décision du porteur du 01/12/2026).** La SPEC 2.0 reçue le 30/11/2026 est dans
> `docs/archive/SPECIFICATION-2.0-CIBLE.md`, **sans valeur normative** : ce PRD et `SPECIFICATION.md` décrivent encore la V1
> en vigueur. Les changements (plus de remboursement de solde, deux détenteurs, guichet sans PSP, un bracelet par
> événement, versements préparés, passerelle en V2, grand livre et modes de l'app par pays) sont incorporés par les
> missions A à I (§8 ; synthèse : `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md`).

## 1. Vision produit

**Problème résolu.** Les festivals, concerts et lieux permanents (cinémas, hôtels, supermarchés) ont besoin
d'un paiement fermé (cashless) rapide, qui fonctionne même quand le réseau tombe, et d'une comptabilité
exacte de l'argent encaissé et dû à chaque intervenant. (§1.1)

**Utilisateurs cibles.**
- Partenaires cashless (opérateurs, unité d'isolation des données) qui fournissent bracelets et terminaux.
- Organisateurs d'événements.
- Commerçants (internes et externes) et leurs vendeurs.
- Festivaliers, anonymes ou avec un compte.
- La plateforme, éditeur du logiciel, émetteur des UV, qui perçoit une redevance sur chaque partenaire. (§3.1)

**Proposition de valeur.**
- Le festivalier charge un portefeuille (mobile money, carte, espèces), paie avec un bracelet NFC ou un QR code,
  sans attente ; ce qu'il ne dépense pas est perdu à la fin de l'événement (ADR-302).
- Le système tient une comptabilité en partie double par réserve d'argent (pool), calcule les frais de chaque
  intervenant et prépare les versements. (§1.1)
- Les ventes continuent hors ligne dans des plafonds qui bornent la perte (la passerelle locale sur site est reportée en V2, ADR-304). (§9)
- Contexte de lancement : Sénégal (XOF, Wave, Orange Money, BCEAO, SYSCOHADA). (§6.5, §11.1, §12.3)

## 2. Périmètre fonctionnel détaillé

### 2.1 Grand livre et moteur d'écritures (§5)
- Grand livre en partie double par pool (une devise) ; invariants G1 à G8 (somme nulle, rien ne s'efface,
  idempotence, montants entiers, pas de passage du mauvais côté, cache = recalcul). (§5.1)
- Plan de comptes : argent (`A-*`), droits (`L-*`), attente (`S-ATTENTE`) ; comptes chauds sans cache. (§5.2)
- Liste fermée de types de transaction (`TOPUP`, `PURCHASE`, `REVERSAL`, `BREAKAGE`, `PAYOUT_*`…) avec leur
  schéma d'écriture. (§5.3)
- Moteur NestJS : un constructeur par type, unique appelant de `post_transaction` (seul point d'écriture en base),
  sauf cinq fonctions SQL (`take_deposit`, `refund_deposit`, `forfeit_deposit`, `refund_cash_due`, `preload_media`). (§5.4, §2.2)
- Calculs : entiers en unités mineures, arrondi demi vers l'extérieur, un arrondi par frais, taxe extraite une
  fois par transaction et par bénéficiaire ; cas normatifs. (§5.5)
- Règles de frais (`fee_rule`) pour les quatre flux ; assiette `GROSS` ou `NET_OF_REFUNDS`. (§5.6)
- Erreurs métier : SQLSTATE `CL001` à `CL024` traduits en `ProblemCode` stables (RFC 9457). (§5.7)
- Scénario de référence à rejouer par l'API, jusqu'à `CLOSED` et `LOCKED`. (§5.8)
- Contrôle de la forme des écritures par la base, pour qu'une API compromise ne déplace pas d'argent sous un type mal formé :
  annulations et versements dans la mission AL (ADR-447, ADR-448), tous les autres types dans la mission FE (ADR-449, OP-N421). (§5.4)

### 2.2 Configuration, contrats, détenteur des fonds (§4)
- Cascade plateforme → partenaire → organisateur → événement → participation, versionnée ; bornée par le
  profil de législation (refus à l'enregistrement d'une configuration qui viole la loi). (§4.1)
  Le profil de législation dépend du pays ; à tout moment, l'événement est soumis au profil actif de son pays
  (personne ne le choisit) ; l'événement porte son pays (`country_code`) et sa devise est celle du profil. (§4.1)
- Contrat partenaire–organisateur négocié : le partenaire définit et propose le contrat, l'organisateur le lit et
  l'accepte ou le refuse sans en modifier les termes ; après un refus, le partenaire repropose. Le détenteur des fonds
  en fait partie. L'événement ne passe `LIVE` que si le contrat est accepté ; une fois `LIVE`, le contrat est figé.
  Chaque événement a son propre contrat. Le partenaire définit des modèles de contrat nommés par pays, créés par
  duplication puis édition, et les applique à un événement accepté de ce pays.
- Cycle de l'événement : seul l'organisateur crée l'événement (`DRAFT`) et le publie vers le partenaire, qui l'accepte
  ou le refuse (motif obligatoire) ; après publication, l'organisateur ne modifie plus son identité (nom,
  dates, pays, fuseau) mais garde ses réglages d'exploitation ; il peut retirer la publication. Le retrait et le refus suppriment le contrat. Pays et fuseau sont modifiables tant que
  l'événement est `DRAFT`, non publié et sans contrat accepté ; la devise se déduit du pays, le fuseau prend par
  défaut celui de la capitale. Le profil de législation dépend du pays et n'est jamais choisi ; ses plafonds sont en
  UV. Le profil porte la loi (plafonds, taxes, casse, détenteurs de fonds permis, délai maximal de versement) ; le
  contrat porte l'accord (détenteur des fonds, responsabilités, délai de versement, frais et commissions). Les UV non dépensées sont
  perdues au règlement de l'événement ; une remise à zéro annuelle, à une date réglée par la plateforme (31 janvier par
  défaut), vide les portefeuilles communs. (§4.1, §4.3, §6.3)
- Paramètres : `wallet_scope`, `funds_holder` (élément du contrat partenaire–organisateur, choix obligatoire ; détenteur du guichet), `identity_mode`, `activation_modes`,
  `spend_order`, `refund_deadline`, `sync_deadline_hours`, plafonds carte, `breakage_destination`, etc. (§4.2)
- Contrats versionnés `PLATFORM_OPERATOR` et `OPERATOR_ORGANIZER` (porteurs des pertes, part de casse, assiette, contestations). (§4.3)
- Détenteur du guichet (`funds_holder`) : `ORGANIZER`, `OPERATOR` ou `THIRD_PARTY` ; l'argent en ligne et les UV restent à la plateforme. Le grand livre est créé à l'acceptation du contrat. (§4.4)

### 2.3 Portefeuilles (§6)
- Portefeuille séparé du support ; comptes payé et offert, aucun remboursable. (§6.1)
- Ordre de consommation `PROMO_FIRST` / `PAID_FIRST`. (§6.2)
- Plafonds réglementaires ; niveau d'identification calculé (KYC au guichet, 4 derniers caractères de la pièce). (§6.3)
- Plusieurs devises : un portefeuille par devise sur un même bracelet. (§6.4)
- Règles du réseau limité (pas de transfert, ni retrait ni remboursement de solde, pas d'intérêt, durée limitée). (§6.5)
- Événement annulé : soldes payés remboursés hors du système, depuis une liste produite par celui-ci ; seule exception
  au non-remboursement ; modalités à préciser avec le juriste (ADR-399, OP-N373). (§12.1)

### 2.4 Bracelets NFC (§7)
- MIFARE Ultralight EV1, format B 1.0 (28 octets, CRC), identité opaque, aucun montant sur la puce. (§7.1, §7.2)
- Mot de passe propre à chaque bracelet, dérivé par KMS (SP 800-108), stocké chiffré (AES-256-GCM, DEK enveloppée). (§7.3, §7.4)
- Personnalisation ; lecture à chaque passage avec `READ_SIG`, compteur, détection de copie ; un passage = une écriture. (§7.5, §7.6)
- Lots (kind, clé partagée ou dédiée, préchargement, caution, politique de réutilisation), cycle de vie. (§7.7)
- Cycle de vie du bracelet, activation (`DESK`, `SELF_APP`, `FIRST_TOPUP`), code de rattachement imprimé, remplacement. (§7.8)
- Caution en mode C (sur le solde) ou D (à part) ; ordre imposé au guichet de retour. (§7.9)
  Le serveur enchaîne les étapes du guichet de retour (caution, crédits offerts, solde, restitution) : livré par la
  mission 9, la mission 4 servant la restitution seule (décision du porteur du 15/10/2026, ADR-91, OP-N51).
- Cadrage de la mission 4 (porteur, 13/10/2026) : la bibliothèque de format existe en TypeScript et en Dart dès la
  mission 4 ; les routes de terminal et de festivalier y sont servies derrière un port d'identité, l'enrôlement réel
  des terminaux venant en mission 5a et les comptes festivaliers avec leur mission ; le KMS est un port avec un faux,
  l'adaptateur AWS réel venant quand la région et les comptes seront arrêtés (OP-N11) ; la caution payée à part se
  règle en espèces ; la mission 6 ne l'ouvre pas au mobile money ni à la carte (sa restitution exigerait un
  remboursement PSP, absent en V1 ; décision de spécification du 27/10/2026, à confirmer par le porteur). Les routes back-office des lots, des clés, de la
  personnalisation et de la liste noire sont à ajouter au contrat.
- Lots de bracelets créés et modifiés par des fonctions seulement (`create_media_batch`,
  `update_media_batch`), statut d'un bracelet par `media_set_status` (`SUSPENDED` et `BLACKLISTED`
  avec motif) : `cashless_app` n'a plus aucun droit d'écriture direct sur `media_batch` ni sur le
  statut ; la vente est attribuée au vendeur de sa session par clé étrangère (mission 11a, OP-N60 et
  OP-N79 levés, ADR-216).

### 2.5 Terminaux et encaissement (§8)
- Modes `CATALOG_POS`, `KEYPAD_TPE`, `TOPUP_DESK` (`PAIRED_TPE` refusé en V1). Catalogue à prix TTC fixe. (§8.1)
- Enrôlement sans MDM par code à usage unique ; clés dans le Keystore ; vendeurs par code PIN ; révocation. (§8.2)
- Ouverture de session de vendeur par un **processus séparé** `vendor-pin` (processus et rôle de
  base `cashless_pin` de plus), seul détenteur du secret des PIN : l'API lui passe le PIN par un
  appel interne signé (HMAC, loopback, rejeu refusé) et ne lit plus les empreintes (mission 11a,
  OP-N76 levé, ADR-217). Limite nommée : l'API voit le PIN en transit (OP-N151, levée par la preuve
  du PIN en missions 12 et 12b). Enrôlement iOS : la clé App Attest est gardée par le serveur, qui
  sait vérifier une assertion ; borne iOS gardée tant que l'app n'en envoie pas, vecteur réel
  d'Apple exigé avant la mission 12 (OP-N64 « côté serveur prêt », ADR-222).
- Paiement par QR (`MERCHANT_QR`, `CUSTOMER_QR`), toujours en ligne. (§8.3)
- Découpage (16/10/2026) : la mission 5a livre l'identité réelle du terminal (jeton d'appareil, mTLS, requêtes signées),
  les codes d'enrôlement (S5), l'enrôlement, la révocation, la configuration servie et le battement de cœur ; la
  mission 5b livre les vendeurs (S2), le catalogue et les lignes de vente (S18), le paiement par bracelet et par QR,
  l'annulation et l'identification au guichet (S24). Le schéma de référence n'a ni tables ni routes de contrat pour
  le catalogue et les vendeurs : la mission 5b les ajoute. Héritage de la mission 5a : l'enrôlement d'un terminal sur
  un événement clos ou un point de vente supprimé doit être refusé (OP-N74, ADR-120).
- Cadrage de la mission 5a (porteur, 19/10/2026) : jeton lié, mTLS et signature de chaque requête exigés ensemble sur
  les routes de terminal (contradiction avec §10.3 signalée) ; attestation vérifiée à l'enrôlement sur Android et iOS ;
  routes back-office des terminaux (liste, suspension, réactivation, révocation) ajoutées au contrat ; OP-N50 levée en 5a.
  Au plan (19/10/2026) : mTLS vérifié dans les processus ; terminaux Android 12 au moins ; `serial` unique par
  partenaire (ADR-109) ; grâce de 60 s au rafraîchissement d'un jeton (OP-N65) ; limite iOS consignée (OP-N64).
  À l'analyse (19/10/2026) : tout terminal est enrôlé pour un événement (code d'enrôlement lié à un événement).
- Cadrage de la mission 5b (porteur, 22/10/2026) : périmètre complet (vendeurs, catalogue, paiement par bracelet en un
  aller-retour ou en deux temps, annulation, QR commerçant et client, identification au guichet, OP-N74). Le PIN d'un
  vendeur (6 chiffres) est vérifié par le serveur, qui ouvre une session de vendeur liée au terminal (12 h au plus) et
  attribue lui-même chaque vente ; aucune empreinte de PIN ne quitte le serveur ; 5 échecs, comptés par vendeur sur
  tous les terminaux, bloquent le vendeur jusqu'au déblocage par le commerçant. Le PIN hors ligne est tranché par la
  mission 7. Seul le vendeur de la vente l'annule depuis le terminal d'origine dans la fenêtre, sinon un
  `SUPERVISOR`. Le prix d'une ligne de vente doit être celui du catalogue de la configuration servie au terminal ou le
  prix actuel. OP-N74 : enrôlement refusé dès `CLOSING` pour `CATALOG_POS` et `KEYPAD_TPE`, permis en `TOPUP_DESK`
  jusqu'à `CLOSED` ; `CLOSED` et point de vente supprimé refusent tout. Révocation d'une identification à deux
  (contrat et SPECIFICATION §6.3 point 5, amendé le 23/11/2026, OP-N164 levé).
- Plan de la mission 5b (porteur, 22/10/2026) : pile du document 08 (Node 22, `argon2` 0.44.0, la 0.45 n'ayant pas de
  binaire macOS Intel) ; empreinte du PIN avec un secret hors base (`VENDOR_PIN_SECRET`, exigé en production) ; PIN
  jamais en clair dans l'empreinte d'idempotence, remplacé par un dérivé argon2 sous un secret distinct
  (`VENDOR_PIN_IDEMPOTENCY_SECRET`, ADR-126, porteur 26/10/2026) ; une
  session de vendeur par terminal, désignée par son identifiant dans chaque vente ; côté festivalier du QR servi
  derrière le port d'identité du festivalier (utilisable en production avec la mission 10) ; **identification au
  guichet reportée à la mission 10** (comptes festivaliers au numéro vérifié). Renforcements : annulation unique
  garantie par la base, demandes QR écrites par fonctions de la base, écritures directes de `kyc_verification` et
  réaffectation directe d'un terminal retirées à l'API. Passe contradictoire (27 constats, tous traités) : registre des
  numéros des terminaux, PIN « compté d'abord », annulation par un `SUPERVISOR` au terminal (jeton sur place) ou au
  back-office (demande à deux). Limite acceptée : OP-N76 / ADR-121 (la base croit l'API pour la vérification du PIN),
  levée par la mission 11a (processus `vendor-pin`, ADR-217).
- Livraison de la mission 5b (état au 26/10/2026, lot WP14) : parcours complet prouvé par l'API
  (`payment-journey.spec.ts` : vendeurs, catalogue, enrôlement d'une caisse, paiement en un aller-retour et en deux
  temps, QR commerçant et client, annulation par le vendeur puis par un `SUPERVISOR`, blocage d'un vendeur sur tous les
  terminaux et déblocage, changement de prix) ; isolation des routes (lues du contrat) et des tables, secrets absents
  de toute table, de tout journal et de toute réponse, latence du paiement p95 ≤ 200 ms et p99 ≤ 500 ms, 20 envois
  simultanés → une vente. OP-N74 levé (migration 0035). Dettes héritées : OP-N76 et OP-N79 (levés
  par la mission 11a), OP-N77, OP-N78
  et OP-N80 (mission 13, dimensionnement du verrou d'essai de PIN), OP-N43 complété (mission 10).
- Recharges (Wave, Orange Money, carte, espèces ; au-delà du plafond : refus `422 WALLET_LIMIT_EXCEEDED`, rien d'écrit),
  OTP. Aucun remboursement de solde : le reste non dépensé passe en casse définitive (mission B, ADR-309). (§8.5)
- **[Retiré par la mission B, ADR-307 et ADR-309 : historique, plus aucun remboursement de solde.]** Remboursement partiel
  en espèces au guichet **sans restitution du bracelet** (décision du porteur du 23/11/2026,
  mission 9c) : tout ou partie du solde payé rendu en espèces, bracelet gardé actif, **permis ou non par l'organisateur**
  pour chaque événement (désactivé par défaut) ; seconde personne au-delà de `event.deposit_cash_return_single_max` ; crédits
  offerts et caution non touchés. Aujourd'hui le solde ne se rend en espèces qu'à la restitution (`releaseMedia`) : écart
  avec SPECIFICATION §8.5 relevé le 23/11/2026, résolu par cette mission (route et réglage nouveaux, soumis au porteur).
  Réalise ADR-53 (point 3) ; seuil de la seconde personne appliqué au cumul des rendus partiels (ADR-190).
  **Livrée (mission 9c `remboursement-partiel-especes-01M84932`, 23/11/2026)** : lots WP01 à WP05 approuvés,
  consignation WP06. Décisions du porteur du 23/11/2026 (ADR-233) : cumul du jour **par portefeuille** (tous bracelets ;
  renforcement du choix initial par bracelet) ; bracelets anonymes acceptés, frais à chaque rendu ; le partenaire
  autorise (`cash_partial_refund_allowed`), l'organisateur active (`event.cash_partial_refund_enabled`) ; le montant saisi
  est débité, les espèces remises sont nettes des frais ; ajouts au contrat acceptés (`refundPartialCash`). Limites
  OP-N173 à OP-N184 (ADR-234). `SPECIFICATION.md` §8.5 et §17 amendés sans changer le numéro de version.
- App festivalier : compte par téléphone, rattachement, perte, consultation anonyme du solde. (§8.5)
- Gestion des clients par une application cliente (décision du porteur du 05/11/2026, mission 10c) : l'application
  s'authentifie de serveur à serveur, crée ou retrouve un client par son identifiant externe, liste, recherche,
  désactive, et obtient un jeton court pour agir en son nom sur les routes `/me` ; ses utilisateurs ne voient pas le
  cashless. Cloisonnement entre applications et entre partenaires. Risque à trancher au cadrage : l'application devient
  garante de l'identité de comptes qui portent de l'argent ; identification du client à soumettre au juriste.
  Cadrage du porteur du 23/11/2026 (avant le specify) : numéro de téléphone du client **obligatoire et vérifié** par code ;
  au nom du client, l'application consulte solde et bracelets, rattache un bracelet, déclare une perte, recharge et demande
  un remboursement ; risque d'une application compromise **non tranché**, soumis au juriste, point ouvert bloquant la
  production de la fonction.
  Servi en avance le 10/11/2026 (porteur, hors Spec Kitty) : connexion par numéro et code à usage unique, jetons d'accès et de renouvellement, déclaration de perte ; l'envoi réel du code (12b) et l'identification au guichet restent à faire (OP-N120, ADR-180).
  Mission 10a (`serveur-app-festivalier-01M7WB69`, **livrée** : lots WP01 à WP10 approuvés, consignation WP11,
  décisions du porteur du 20/11/2026) : identification au guichet (pièce : type, pays, 4 derniers caractères,
  expiration ; compte au numéro vérifié exigé ; refus de l'agent dont le téléphone est le numéro vérifié du compte,
  **limite OP-N163** pour un agent sans numéro ou avec un autre ; pièce déjà expirée refusée ; écriture par des fonctions
  `DEFINER` de la base seules, ADR-226) ; révocation à deux personnes (contrat ; **OP-N164 levé le 23/11/2026** : SPECIFICATION §6.3 point 5 amendé
  sur décision du porteur, ADR-227) ; rotation **immédiate** du secret des codes de rattachement,
  sans période de double empreinte (**OP-N47 levé le 20/11/2026**, ADR-228) : version du secret sur chaque
  empreinte, les codes émis avant sont refusés comme inconnus, réémission par une **commande d'exploitation**
  (`reissue-claim-codes`) sous un rôle de base dédié, `cashless_claimadmin`, jamais `cashless_app`, qui rend un
  fichier de cinq colonnes (`rank,code,url,uid,printed_number`) pour l'imprimeur ; `printed_number` (troisième
  colonne facultative du fichier de l'imprimeur, trois ajouts rétrocompatibles au contrat, ADR-225) et
  `pending_offline_notice` (par terminal et grand livre, approximation assumée, OP-N168, ADR-230) dans `/me` ; chaîne
  d'envoi des codes WhatsApp puis SMS principal (10 s) puis SMS de repli (20 s), code gardé en mémoire du processus
  seulement (35 s au plus), trois fournisseurs simulés refusés au démarrage en production (OP-N120, OP-N166, ADR-229),
  jusqu'à la 12b.
  Limite ajoutée le 23/11/2026 (revue post-fusion, OP-N172, ADR-232) : un changement du secret des codes sans hausse de
  sa version n'est pas refusé au démarrage (codes émis inutilisables sans message clair) ; levée par la 12b (KMS réel).
  Recharge PSP testable de bout en bout en développement (10/11/2026) : configurations de démo, secrets de démo du faux coffre, route de simulation du paiement hors contrat, absente en production ; levée par la 12b (OP-N121, ADR-181).

### 2.6 En ligne, hors ligne, passerelle locale (§9, `sync_protocol.md`)
- Snapshot signé, plafonds hors ligne par politique (`offline_policy`), refus par défaut. Le partenaire autorise le hors ligne et fixe les plafonds pour chaque événement ; l'organisateur l'accepte ou non, peut rabaisser les plafonds sans les augmenter, et peut fixer des plafonds propres à certains terminaux. (§9.1 à §9.4, ADR-393)
- Numérotation `seq` par terminal, lots de 500 opérations, registre des numéros, trous de séquence. (§9.5)
- Conflits à la synchronisation : commerçant garanti, part non couverte en compte d'attente. (§9.6)
- **Aucune recharge espèces hors ligne** (décision du porteur du 30/10/2026, mission 7) : `cash_topup_offline` est
  toujours faux ; un `TOPUP_CASH` porté par un lot est rejeté seul (`OFFLINE_NOT_ALLOWED`), rien n'est écrit et une
  anomalie `NON_COMPLIANT_OPERATION` porte le montant. Écart signalé à `sync_protocol.md` (§5.4, §7.5, §8, §11 cas 22
  et 39) et à SPECIFICATION §9 : **mis en accord par la mission A (02/12/2026, ADR-308)**. La passerelle locale
  (mission 8, décision du porteur du 05/11/2026) servait les recharges espèces sous session de caisse ouverte sur site ;
  elle est reportée en V2 (ci-dessous), ce passage ne vaut donc plus que pour la V2.
- Vendeur hors ligne : session ouverte en ligne valable jusqu'à son expiration (12 h), aucune connexion hors ligne,
  aucun secret de PIN sur le terminal (porteur, 29/10/2026). Plafonds jugés sur la configuration détenue ; exposition
  = ventes non acquittées (acquittement de moins de 120 s compté, porteur 30/10/2026).
- Snapshots produits par un processus dédié (seul détenteur des clés), une version signée par pas ; signature par un
  faux KMS refusé en production : aucun snapshot servi en production avant la mission 12b (OP-N89).
- **V1 sans passerelle** (mission A, 02/12/2026, ADR-304, ADR-307, ADR-308) : l'autorité de débit reste toujours au
  central ; le hors ligne en V1 est celui des stands, limité aux ventes et aux annulations ; pendant une coupure, le guichet
  et les paiements par QR s'arrêtent. La base refuse l'inscription d'une passerelle et la bascule vers `EDGE` (`CL070`) ;
  l'API répond `422 GATEWAY_V2_ONLY` à la demande de bascule ; le processus `edge` de l'API et la passerelle refusent de
  démarrer en production ; les cinq opérations `/edge/*` sont marquées `x-release: V2` au contrat ; `cash_topup_offline`
  reste au contrat, obsolète et toujours faux ; le job de CI `gateway-e2e` est retiré, ses tests restent lançables à la main.
  Tout le code de la passerelle est gardé. Écarts consignés : un interrupteur de test par partenaire, ouvrable par le
  seul propriétaire de la base (OP-N218, risque accepté par le porteur le 01/12/2026) ; collision des SQLSTATE avec la
  SPEC 2.0 cible (OP-N219, missions B à H) ; scan Trivy de l'image de la passerelle retiré de la CI (OP-N220, décision du
  porteur du 02/12/2026) ; droit `INSERT` de `cashless_app` sur `ledger` (OP-N221, non bloquant, étude hors mission : décision du porteur du 02/12/2026). OP-N100 à
  OP-N113 : reclassés V2, non levés.
- **V2** : passerelle locale qui prend l'autorité de débit pendant une coupure (bascule, époque, reprise forcée). (§9.7)
  Décisions du porteur du 05/11/2026 (mission 8) : bascule demandée par un admin par anticipation, jamais prise par la
  passerelle ; recharges espèces sur sessions de caisse ouvertes au central avant la bascule, fermées au central après
  le rendu ; aucune relève de guichet pendant la coupure ; promotion d'une passerelle de secours par handover normal ;
  clés derrière un port de stockage matériel dont le faux est refusé en production : passerelle non utilisable en
  production avant la mission 12b.
- Contrat d'API stable depuis le 05/11/2026 : les routes sont partagées avec les équipes clientes ; aucun renommage,
  retrait ni changement ; un ajout seulement s'il est indispensable et rétrocompatible.
- Écarts acceptés de la mission 8 (passe contradictoire du plan, décisions du porteur du 05/11/2026, `OP-N100` à `OP-N110`, `ADR-155` à `ADR-165`) :
  clés de la passerelle simulées jusqu'à la 12b ; jetons d'appareil de la passerelle sans rotation ; jeton de personne expiré toléré au guichet (12 h) ;
  ventes `EDGE_ONLINE` bornées au rejeu avec perte maximale chiffrée ; inscription par une personne avec alerte et délai ; purge des secrets (limite du
  mini-PC volé) ; passerelle perdue sans rejeu automatique ; dépassement temporaire d'un plafond réglementaire à la recharge espèces (à signaler au
  juriste) ; `STALE` seulement si confirmé ou plausible ; « même moteur » devient « mêmes modules ».
- Écarts de la mission 8 décidés en cours d'implémentation (09/11/2026, `OP-N111`, `OP-N112`, `ADR-166`, `ADR-167`) : rôle unique propriétaire de la
  base locale de la passerelle (`TRUNCATE` refusé, le reste consigné) ; détention des deux clés de site par une seule personne non détectable ;
  clé TLS client de la passerelle en fichier durci jusqu'à la mission 12b (`OP-N113`, `ADR-168`). Ordres locaux à deux personnes versés à l'audit
  du central par un champ facultatif sous `/edge/*` (`ADR-169`). Abandon du retour de l'autorité par une seconde demande consigné
  (`OP-N114`, `ADR-170`) ; `edge_base_url` et `authority_epoch` facultatifs au schéma `Problem` (`ADR-171`).
  Renforcements décidés le même jour : recul d'horloge du central borné à quelques minutes ; plafond par recharge au guichet (500 000 XOF par défaut,
  réglable) ; certificat client de la passerelle signé par le composant matériel ; frais recalculés par le central à la réception.
- Purge des secrets de la passerelle (11/11/2026, `OP-N118`, `ADR-186`) : WAL et blocs libres non effacés, tables d'ajout seul non
  vidées, purge hors de la transaction de la file, consignés jusqu'à la mission 12b ; TLS du port d'administration et purge
  manuelle versée au central avant destruction faits dans la mission 8.
- Ventes relayées par la passerelle : le central croit `pack_verified` sans pouvoir le vérifier, seule la passerelle détient la clé des
  colis (`OP-N122`, `ADR-188`, décision du 12/11/2026, revue post-fusion C1) ; perte bornée par les plafonds de rejeu (`OP-N104`) ; levée
  par la mission 12b (preuve signée du terminal relayée et vérifiée).
- Purge manuelle forcée sans accusé tant qu'un lot sans opération ne peut pas porter l'ordre (`OP-N119`, `ADR-187`) ;
  levé le 11/11/2026 par WP25 : lot de la passerelle sans opération accepté s'il porte des ordres locaux. Reprise forcée
  bornée en haut (`OP-N117`, levé par WP25). Restent consignés : page de 200 bracelets illisibles qui arrête le service
  des colis (`OP-N115`, `ADR-184`, mission 12b) ; grand livre passé à la main non vérifié par l'outil d'inscription
  (`OP-N116`, levé par la mission 11a : l'inscription rend le grand livre, ADR-221).

### 2.7 API (§10, `openapi.yaml`)
- `/v1`, problem+json, pagination par curseur, `Idempotency-Key` obligatoire sur toute écriture. (§10.1, §10.2)
- Un PIN de vendeur n'entre dans l'empreinte d'idempotence que sous un dérivé argon2 (ADR-126, 26/10/2026, mission 5b).
- Authentification par type d'appelant ; jeton d'approbation pour la seconde personne au guichet. (§10.3)
- Endpoints back-office à ajouter au contrat (organisateurs, événements, catalogues, lots, clôture, versements…). (§10.4)
  Routes absentes, vérifiées le 23/11/2026, confiées à la mission 11b (décision du porteur du 23/11/2026) et **livrées le
  25/11/2026** (ADR-235, ADR-236 ; OP-N170 levé) : profil et rôles de la personne connectée (`getStaffProfile`), `x-roles`
  lisible par machine sur 226 opérations (huit sans route : OP-N188), liste et détail des ventes (`listEventSales`,
  `getSale`), liste des anomalies et classement « traitée » sans écriture d'argent pour 10 types sur 23 (`listAnomalies`,
  `classifyAnomaly`), recherche (`searchMedia`, `getWalletOverview`, `searchCustomerByPhone`, numéro exact, masqué, limité
  en débit, audité sans le numéro), modèles de téléphone et niveau NFC (`listPhoneModels`, `upsertPhoneModel`,
  `deletePhoneModel`, `device_model`, `nfc_level`). **Reporté : la résolution des anomalies qui écrivent de l'argent**
  (13 types, OP-N185 : bloque la production, confirmé le 25/11/2026), mission 11c validée (`PROMPTS-A-ENVOYER.md`). Limites
  consignées : OP-N185, OP-N186, OP-N187, OP-N188, OP-N189, OP-N190, OP-N191, OP-N192, OP-N193, OP-N194, OP-N195, OP-N196, OP-N197, OP-N198 ; OP-N194 levé avant la fusion.

### 2.8 Argent réel : PSP, caisses, rapprochements, versements (§11)

> **Recharge minimale par carte : 500 XOF** (décision du porteur du 10/12/2026, mission 14n ; Stripe refuse moins de 0,50 USD). Réglable par `PSP_CARD_MIN_TOPUP_XOF` (entier > 0, même règle en production) ; refus `422 VALIDATION_FAILED` (champ `amount`) avant tout appel au PSP. Wave et Orange Money : montant > 0 comme avant. Aucun code ajouté au contrat.
- **Conversion en UV sur un compte de la plateforme** (besoin du porteur du 02/12/2026, mission J) : tout achat d'UV
  (guichet, app, PSP) crédite un compte de la plateforme, puis une écriture de conversion explicite échange l'argent
  reçu contre des UV (taux fixe 1 UV = 1 FCFA, ADR-275 ; la base reste en XOF). La plateforme est l'émetteur des UV et
  le détenteur de l'argent reçu ; la plateforme paie le partenaire, qui paie ses commerçants et organisateurs. Change
  les détenteurs d'ADR-294 (partenaire et détenteur du guichet) : **ADR-313** (plan du 03/12/2026) : la plateforme
  est émettrice et titulaire des comptes d'argent de chaque grand livre d'événement ouvert après la migration ; le
  détenteur du guichet doit à la plateforme les espèces encaissées (règlement refusé tant que la dette est ouverte ;
  après 15 jours, créance sur le partenaire, à deux) ; un seul versement de la plateforme au partenaire par
  événement, qui paie ses organisateurs et commerçants hors du système. Concentration des fonds : OP-N236. Hérité par
  C (moyen « Autre »), F (versements), H (portefeuille de l'app). **Livré par J (04/12/2026, ADR-313
  complété, ADR-314, ADR-315)** : garde de conversion à quatre contrôles (argent entrant exigé,
  `C-CONVERSION` soldé), dette du guichet et passage en créance à deux `PLATFORM_ADMIN` (délai de 15
  jours, provisoire), versement unique au partenaire avec retenue de la créance, vues de la
  plateforme (`/platform/cash-position`, `/platform/issuance-coverage`), `issuer` retiré du
  contrat. **Limites consignées** : OP-N237 (accès HTTP d'un `PLATFORM_ADMIN` reporté, décision du
  porteur du 04/12/2026 : passage en créance prouvé par les services seulement, justificatif de
  versement en 403 pour la plateforme, aucune configuration PSP plateforme créable par l'API ; levé
  par la mission P), OP-N238 (une seule devise), OP-N239 (export de la plateforme), OP-N240 (relevé
  CSV à une ligne par recharge), OP-N241 (purpose `CONVERSION`), OP-N242 (`ADJUSTMENT` et
  `credited_other`, **levé le 04/12/2026** par la migration `0110`, ADR-316), OP-N245 (`0109` en
  `SECURITY DEFINER`, ADR-314), OP-N243 (`edge_ref_event`), OP-N244 (`plateforme.demo` à semer sur l'API
  partagée).
  Objectif du porteur :
  rester hors du régime de la monnaie électronique ; **à valider par le juriste** (la qualification dépend des règles
  du réseau limité, §6.5, et non du nom de l'unité ; un compte de la plateforme qui reçoit l'argent destiné aux
  commerçants peut aussi relever des services de paiement). Production bloquée par OP-B3 jusqu'à l'avis écrit.
- Configurations PSP par organisateur, choix par événement ; interface commune d'adaptateur et faux par fournisseur
  (mission 6). Adaptateurs Wave, Orange Money, PayDunya, Stripe et coffre AWS des secrets : mission « Adaptateurs
  PSP réels », dès les accès de test obtenus (décision du porteur du 27/10/2026, OP-N81, ADR-131) ; d'ici là, aucune
  recharge en ligne en production. Remboursement au payeur d'un paiement non crédité : hors plateforme (OP-N82). (§11.1)
- Mission 12b-1 (décision du porteur du 26/11/2026) : adaptateurs Wave, PayDunya et Stripe conformes à leur
  documentation publique (le port suit le mécanisme de notification de chaque fournisseur), coffre AWS Secrets Manager,
  KMS et S3 Object Lock ; il ne reste qu'identifiants et clés à poser. Chaque adaptateur reste refusé en production
  jusqu'à un essai réel réussi. PayDunya : notification traitée comme un signal, crédit après confirmation par son API.
  Orange Money attend sa documentation (portail Sonatel, accès par compte). (§11.1, §13.2, §13.7)
  **Consignée le 27/11/2026 (ADR-237 à ADR-240, OP-N199 à OP-N212 ; preuves : `docs/passation-12b-1/preuves.md`).**
  Rien n'est en production : `PRODUCTION_ENABLED_SERVICES` est vide, chaque service est levé après son essai réel
  (commande `npm run essai -w @cashless/api -- <service>`) par une PR relue (OP-N209, OP-N206). Écarts de sécurité décidés
  par le porteur le 26/11/2026 : preuve d'origine PayDunya fixe (OP-N199, ADR-238), carte PayDunya non créditée faute de
  preuve 3-D Secure (OP-N200), PayDunya sans relevé ni annulation, rapprochement manuel (OP-N201) ; exception Android des
  certificats d'usine expirés sous la seule racine Google `f92009e853b6b045` (OP-N202, ADR-239) ; contrôle des extensions
  `apple_validation_category_01` et `apple_bundle_version_01` d'App Attest reporté à la mission 12 avec un vecteur réel
  d'Apple (OP-N203, ADR-239). Limites : Wave sans clé d'idempotence (OP-N204), relectures et `expires_at` en mémoire de
  chaque processus (OP-N205), points « à confirmer à l'essai » (OP-N206), garde réseau des tests contournable par
  `lookup` (OP-N207), litige Stripe relu (OP-N208, décision du porteur : un litige non rattaché garde la voie « sans
  correspondance » jusqu'à l'anomalie à 24 h), mineurs de l'essai et des relectures (OP-N210, OP-N211). Contrat : ajout
  rétrocompatible D9 à `receivePspWebhook` (ADR-237). Stripe : seul `authenticated` vaut un succès 3-D Secure
  (`attempt_acknowledged` : non crédité, lecture stricte d'ADR-77). Héritages : mission 12 (OP-N202, OP-N203), mission 12b
  (Orange Money, OTP, OIDC, matériel de la passerelle, autorité des terminaux : OP-N73), mission 13 (OP-N207, OP-N208, OP-N211, décision du porteur du 27/11/2026) ; OP-N205 : mesure à la recette avec plusieurs
  instances, puis décision du porteur (aucune mission affectée). OP-N203 ne bloque pas la production (décision du 27/11/2026) ;
  OP-N202 ne bloque pas la production non plus (décision du porteur du 27/11/2026). OP-N212 (recherche du 27/11/2026) :
  l'exemple de hash publié par PayDunya (`sha512(clé principale)` ne le redonne pas) est à confirmer à l'essai réel (mission 12b),
  avant toute mise en production de PayDunya (déjà hors de `PRODUCTION_ENABLED_SERVICES`).
- Sessions de caisse d'espèces, écarts. (§11.2)
- Rapprochement ligne à ligne des relevés. (§11.3)
- Versements manuels en V1, à deux personnes, export CSV. (§11.4)
- IBAN (remboursements et versements) masqué dans les journaux et **chiffré au repos** (AES-256-GCM,
  enveloppe `enc:v1:`) aux trois emplacements où il est gardé (`refund_request`, `payout`, contenu
  des demandes d'approbation) ; la base refuse tout IBAN en clair ; seul l'export du lot de
  virements l'ouvre. Clé en configuration de l'API (écart accepté par le porteur le 18/11/2026,
  levée avec le vrai KMS en 12b : OP-N150, ADR-218). Une demande de remboursement ne naît qu'à son
  état initial ; `refund_deposit(uuid, uuid)` reste interne (OP-N145 levé, OP-N153, ADR-219).
  Versements : refus et approbation par rôle de classe, rejeu de confirmation audité,
  auto-approbation `409 APPROVAL_INVALID`, plafond de la régularisation `OPERATOR_FEE` (OP-N137,
  OP-N141 levés, ADR-220).

### 2.9 Cycle de l'événement et clôture (§12)
- `DRAFT` → `LIVE` → `CLOSING` → `RECONCILING` → `SETTLING` → `REFUND_WINDOW` → `CLOSED`, par `set_event_status` seulement. (§12.1)
- Droit de place, synchronisations tardives, casse réversible, clôture avec soldes restants. (§12.1)
- Contrôles permanents planifiés et liste fermée des types d'anomalie. (§12.2)
- Relevés et export comptable configurable (`account_mapping`). (§12.3)

### 2.10 Double validation et rôles (§3.2)
- Rôles humains de `PLATFORM_ADMIN` à `CUSTOMER`. Actions à deux personnes : jeton sur place au guichet,
  demande puis approbation au back-office (`approval_request`, 24 h).
- Personnes du personnel authentifiées par le serveur d'identité OIDC (jeton court ; connexion et rafraîchissement
  chez le serveur d'identité) ; partenaire et rôles déduits des données de la plateforme, jamais du jeton.
- Gestion des personnes et des rôles par portée (plateforme, partenaire, organisateur, événement, commerçant) via
  des routes du back-office ajoutées au contrat, chaque action journalisée ; amorçage du premier
  `PLATFORM_ADMIN` par une commande d'exploitation. (décidé le 08/10/2026, mission 2)
- **Gestion des utilisateurs selon « qui gère qui »** (mission E élargie, décision du porteur du 13/12/2026). Chaque
  administrateur gère, depuis le back-office, les personnes qu'il a le droit de gérer, et elles seules :
  `PLATFORM_ADMIN` → `OPERATOR_ADMIN` ; `OPERATOR_ADMIN` → `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PERSONALIZER` de son
  partenaire ; `ORGANIZER_ADMIN` → `SUPERVISOR` et `CASHIER` de ses événements (portée `EVENT` seule), `MERCHANT_ADMIN`
  de ses commerçants, vendeurs de ses commerçants internes ; `MERCHANT_ADMIN` → autres `MERCHANT_ADMIN` et vendeurs de son
  commerçant (SPEC 2.0 §3.2 « Qui attribue quoi », ADR-291). Gérer = lister, créer ou inviter, attribuer et retirer un
  rôle, désactiver et réactiver, renvoyer l'accès (code d'activation, invitation), débloquer ; jamais soi-même, jamais
  hors de son périmètre (`403`, sans révéler l'existence de la personne). Le code et le contrat s'alignent sur la SPEC :
  l'`OPERATOR_ADMIN` perd l'attribution de `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` et la création de commerçants et
  de vendeurs (réduction de droits, Q1). Le détail (actions exactes par niveau, visibilité des personnes d'un niveau
  inférieur, sort des rôles déjà attribués par un `OPERATOR_ADMIN`) se tranche au specify de la mission E.
  Tranché au specify et au plan de E (13/12/2026) : descendance en lecture, niveau direct en gestion ; rôles hors règle
  retirés par migration, audités ; désactivation par qui gère tous les rôles de la personne, ou l'`OPERATOR_ADMIN`.
- Connexion du personnel (mission E, plan du 13/12/2026) : PIN des caissiers et superviseurs dans un royaume Keycloak
  dédié aux terminaux (ADR-360), session du caissier liée au terminal en base (ADR-361), jeton d'approbation lié à
  l'action en base (ADR-362) ; portée `EVENT` imposée par l'API (ADR-358) ; compte de service élargi au personnel
  (ADR-359). Écarts consignés OP-N331 à OP-N336 (plan) puis OP-N337 à OP-N344 (ADR-363 à ADR-371, décidés
  pendant l'implémentation : déblocage d'un vendeur par tout `SUPERVISOR` de l'organisateur, fonctions `staff_mirror_*` et
  `staff_login_state`, code du caissier en personne seulement, déblocage depuis un terminal sans session, mode du PIN
  d'un vendeur). Réductions de droits de l'`OPERATOR_ADMIN` : renforcement, ADR-370, sans OP. Réactivation par un `PLATFORM_ADMIN`, bornée aux `OPERATOR_ADMIN` : OP-N344, ADR-371. Contrainte `MERCHANT ⇒ parent_id` posée (`0131`, ADR-372, renforcement). Preuves de clôture (WP14,
  15/12/2026) : matrice SC-001 (`staff-rights-matrix.spec.ts`), parcours (`staff-login-journey.spec.ts`), zéro secret
  (`staff-secrets.spec.ts`), réauthentification (`staff-reauth.spec.ts`), consignation (`consignation-e.spec.ts`).
  `OFFLINE_LIMITS_CHANGE` et les réglages `enrollment_*` : mission G.
- Journal d'audit chaîné par empreintes (une chaîne par partenaire) et scellé périodiquement, sur le modèle du
  scellement du grand livre ; copie des scellements d'audit hors de la base avec celle du grand livre (mission 9).
  (décidé par le porteur du projet le 08/10/2026)
- Audit UI/UX du back-office (PR #69, 15/12/2026) et ses corrections (PR #68 du collaborateur, à reprendre après la
  mission E ; décisions du porteur du 15/12/2026) : barre latérale en **7 thèmes** (Accueil, Événement, Personnes,
  Terrain, Argent, Contrôle, Réglages), mêmes thèmes pour tous les rôles ; règlement, clôture et plafonds hors ligne
  à deux personnes, tenus par l'API (écart accepté) ; l'`ORGANIZER_ADMIN` désactive son personnel **et peut le
  réactiver** ; invitation des administrateurs par lien envoyé par e-mail, renvoi sans limite de fréquence (écart
  accepté) ; `cash_refund_single_max` renommé `deposit_cash_return_single_max`. Détail : `PROMPTS-A-ENVOYER.md`,
  « Hors mission — Reprise de la PR #68 ».
- **Mission AU — corrections issues de l'audit UI/UX** (demande du porteur du 15/12/2026) : une seule mission reprend tout
  le travail de correction de l'audit encore à faire, la reprise de la PR #68 en premier lot, plus les défauts qui
  étaient rattachés aux missions restantes (G : écrans des plafonds hors ligne et de la politique de l'organisateur,
  terminaux à remonter avant le règlement ; F : justificatif du versement unique ; H : message `APP_USE_NOT_ALLOWED` et
  écran des actions du grand livre de l'app, dont le serveur reste à H) et ceux jamais rattachés : fiches modifiables
  (partenaire, organisateur, commerçant, participation, point de vente), règles de redevance de la plateforme,
  correspondances comptables, lots de bracelets (codes de rattachement, rattrapage du préchargement), modèles de
  téléphone modifiables, travaux de clé, résultat de l'import de journal, lectures de détail, fusion des écrans en
  double (accueils, réglages à trois niveaux), sortie de liste noire, carte PDF, puis revérification de tous les
  scénarios de l'audit (Playwright, accessibilité AA sur tous les écrans). À trancher au specify : Q-C, Q-E, Q-F, Q-G,
  champs et approbation des règles de redevance, format des montants. AU reprend aussi les suites de la revue de la
  mission E, dont la décision du porteur du 15/12/2026 : l'organisateur **lit** les vendeurs des commerçants internes
  de son organisateur (`listVendors`, `getVendor`), comme il les crée et règle leur PIN (**ADR-377**, **OP-N348**) ; le
  compte de service des terminaux cherche un compte par identifiant, `bruteForceStatus` retiré (**ADR-378**,
  **OP-N349**) ; décision du 16/12/2026 : la maintenance enregistre le compte miroir retrouvé d'une personne
  sans miroir, et la base journalise le rattrapage de Keycloak (**ADR-379**, **OP-N350**) ; le `MERCHANT_ADMIN`
  invite, relance et retire les administrateurs de son commerçant par des opérations dédiées (MCH-08, **ADR-380**,
  **OP-N351**, lot WP16) ; un commerçant interne n'a pas d'administrateur propre : MCH-08 le refuse (`404`), `grantRole`
  reste à fermer par une mission ultérieure (**OP-N352**, **ADR-382**) ; les caisses du superviseur (SUP-09) restent à 3 clics,
  dette de navigation acceptée le 16/12/2026 (**OP-N353**) ; la revue post-fusion consigne les défauts du banc laissés ouverts (**OP-N367** à **OP-N370**) ; la marque « à synchroniser » d'une réactivation non
  répercutée dans Keycloak est affichée dans la fiche de la personne, champ en lecture seule `StaffUser.kc_sync_pending`
  (décision du 16/12/2026, **ADR-381**, lot WP18). Détail :
  `PROMPTS-A-ENVOYER.md`, « Mission AU ».

### 2.11 Sécurité et données personnelles (§13)
- **Profil de l'utilisateur** (besoin du porteur du 02/12/2026, mission K, spécifiée le 12/12/2026) : festivaliers
  avec un compte et personnel ont un profil : date de naissance, sexe (Femme, Homme, Ne souhaite pas répondre) et
  téléphone vérifié par code à usage unique (personnel compris) **obligatoires** ; ville et quartier, photo
  **facultatifs**. Finalités : information de l'utilisateur, statistiques anonymisées des organisateurs, contrôle d'âge
  (mission KA). Profil demandé à chaque connexion, **non bloquant**. Lecture nominative : l'utilisateur, OPERATOR_ADMIN
  de son partenaire, PLATFORM_ADMIN avec un partenaire désigné ; chaque lecture par un tiers journalisée ; aucun
  autre rôle. Organisateurs : agrégats par tranche d'âge et sexe pour leur événement, cases de moins de 5 personnes
  masquées. Photo chiffrée, supprimable à tout moment ; anonymisation à `rules.retention_days` (OP-N12). Aucune
  condition d'âge à la création du compte dans cette version. **Amende la SPEC 2.0 §13.5** (minimisation) : ADR avant
  le code ; **avis écrit du juriste avant la production** (loi 2008-12, CDP). Le bracelet anonyme reste sans donnée
  personnelle.
  Décisions écrites : **ADR-353** (champs, finalités, purge, code à usage unique), **ADR-354** (photo chiffrée en base,
  écart accepté **OP-N326**), **ADR-355** (lecture nominative, statistiques) ; **OP-N327** (avis du juriste, bloque la
  production), **OP-N328** (anonymisation du compte, lacune antérieure, bloque la production) ; **ADR-356** et
  **OP-N329** (cinq routes du personnel hors de la garde d'idempotence RISK-2, écart accepté le 13/12/2026) ;
  **ADR-357** et **OP-N330** (revue post-fusion du 13/12/2026 : fonctions DEFINER du personnel et du numéro, la base
  croit l'API sur l'identité de l'appelant, comme les `ops_*`) ; clé des photos lue par le seul processus public.
- **Audit du back-office, AU-1** (14/12/2026, **ADR-373**) : règlement, clôture et plafonds hors ligne à deux personnes ;
  le partenaire ne change plus le statut d'un événement ; **OP-N345** (règle tenue par l'API, pas par la base). Il faut
  deux administrateurs par organisateur et par partenaire avant le premier événement.
- **Audit du back-office, AU-3** (15/12/2026, **ADR-374**, remplacée par la mission E à la reprise ; **OP-N346** sans objet) : onglets
  Administrateurs (partenaire, organisateur, commerçant), désactivation et réactivation d'un compte (celles de la mission E), personnel filtré par événement. Invitation par lien envoyée par e-mail (**ADR-375**,
  **OP-N347**) ; serveur d'envoi à configurer dans Keycloak avant le premier événement.
- **Audit du back-office, AU-2** (15/12/2026) : demande d'annulation d'une vente depuis sa fiche (UX-051) et lien depuis
  les annulations des stands (UX-068) ; UX-053 retiré (la fermeture de caisse existait, après comptage au terminal) ;
  UX-052 (`app_load_allowed`, `app_qr_allowed`) en attente d'une décision du porteur.
- **Audit du back-office, AU-4** (15/12/2026) : lisibilité des écrans (UX-027 dans les filtres, UX-054, 055, 056, 060,
  066, 067), sans changement de contrat ; traductions es, it, pt de vingt écrans enfin chargées. Restent : UX-027 (autres
  écrans), UX-040 (avec la mission H) et UX-046 (contrat : accord du porteur d'abord). UX-044 fait (ADR-376).
- **Audit du back-office, AU-5 (début)** (15/12/2026) : le catalogue se modifie, se désactive et se délègue au
  commerçant au back-office (UX-013), sans changement de contrat.
- **Contrôle d'âge à la vente** (mission KA, sortie de K par le porteur le 12/12/2026) : âge minimal par produit au
  catalogue ; refus au terminal, en ligne et hors ligne ; règle du bracelet anonyme et donnée d'âge transmise au
  terminal à trancher au specify ; le profil incomplet devient bloquant pour un achat soumis à un âge.
- RLS par partenaire, `assert_tenant`, clés dans KMS, journal d'audit, scellement du journal toutes les 5 min.
- Durcissement serveur de la mission 11a : droits de `cashless_app` réduits (aucun droit de table ou
  de colonne ajouté, un seul `EXECUTE` nouveau hors lots : `advance_app_attest_counter`, OP-N152),
  rôle `cashless_pin`, inscription d'une passerelle qui rend son grand livre (OP-N116 levé, ADR-221)
  ; aucun faux en production (processus `vendor-pin` et anneau de clés d'IBAN refusent le démarrage
  sans leur secret).
- Mission 12b-2 (décision du porteur du 30/11/2026) : autorité des terminaux et signataire des jetons d'appareil sur
  AWS KMS (lève OP-N73, ADR-119) ; jetons ES256 et certificats clients des terminaux signés par des clés qui ne quittent
  jamais le KMS ; rotation sans couper les terminaux enrôlés ; refus en production jusqu'à l'essai réel, levée de la
  garde pour ces deux ports seulement. (§8.2, §13.2, §13.4)
  **Livrée côté code et consignée le 30/11/2026 (ADR-241 et ADR-242, OP-N213 à OP-N217 ; preuves :
  `docs/passation-12b-2/preuves.md`).** Les clés P-256 de l'autorité (auto-signée, sans AWS Private
  CA, révocation inchangée) et des jetons vivent dans AWS KMS ; la vérification des certificats et
  des jetons est locale (faisceau d'autorités et JWKS en configuration) ; rotation par recouvrement
  (une seule clé active par usage, les retirées acceptées jusqu'à l'échéance). Démarrage dégradé si
  KMS est injoignable : `503 SERVICE_UNAVAILABLE` à l'enrôlement et au renouvellement, alarme,
  reprise en fond (ajout rétrocompatible au contrat, `Retry-After`) ; clé absente, désactivée, d'un
  autre type ou discordante : refus de démarrer. **OP-N73 est levé côté code, en attente de l'essai
  réel** : `device-ca` et `device-token-signer` restent refusés en production tant qu'ils ne sont
  pas dans `PRODUCTION_ENABLED_SERVICES` (vide), après essai réel et PR relue ; aucun essai n'a eu
  lieu contre AWS. `tag-keys` démarre en production avec le seul JWKS (ce n'est pas un faux, aucun
  droit KMS). **Écart de sécurité décidé par le porteur le 30/11/2026 (D3, C-006, OP-N213)** : le
  processus public détient `kms:Sign` et `kms:GetPublicKey` sur les deux clés de la mission, et sur
  aucune autre ; mission qui le lève : **mission 13**, réexamen à l'audit de sécurité externe ;
  « bloque la production » : `Non` (décision du porteur du 01/12/2026). Décision A (30/11/2026) : liste fermée de commandes hors
  processus qui peuvent nommer le signataire lié (`cli/device-keys.ts` seul utilisé). Limites,
  classées par le porteur le 01/12/2026 : OP-N214 (bornes de preuve du test d'architecture), OP-N215
  (démarrage dégradé, clés ; `AccessDenied` qui dégrade accepté, test à écrire) et OP-N216
  (mineurs) ne bloquent pas la production, mission 13 ; **OP-N217 (clé retirée parce que
  compromise, sans borne codée) bloque la production** : mission 13, levée par une borne codée ou
  par la procédure de retrait (`quickstart.md`, « Clé compromise ») testée en recette.

### 2.12 Décisions du porteur du 22/12/2026

Écrites dans `docs/SPECIFICATION.md` §18 et `docs/DECISIONS_ADR.md` (ADR-456 à 470) : annulation d'un événement (mission AE), pays et devises, règles du festivalier (aucun transfert de solde, aucune règle sur les mineurs), solde visible et code imprimé facultatif sur les lots `VIP` et `STAFF`, versements au choix de l'organisateur et droit de place payé d'avance, pourboires et bonus de recharge (mission BP, après la mission v3), espèces au guichet, numéro de pièce complet chiffré, parc de terminaux (mission TP), commandes de bracelets (mission BC), personnel et double validation, pilote avec un partenaire tiers, compte de cantonnement. Points ouverts : OP-N436 à OP-N453 (contradictions avec les règles en vigueur à trancher avant tout code, SPEC §18). Décisions du 29/12/2026 : correction ou annulation d'une recharge en espèces à deux personnes, caisse encore ouverte et bracelet relu, avec message WhatsApp ou SMS au festivalier qui a un compte (mission RE, ADR-471), versement quotidien dès le pilote (mission VQ, ADR-472), autre devise reportée après la V1.

**Correction d'une recharge en espèces (mission RE, 29/12/2026 ; ADR-475, ADR-476).** Corriger ou annuler au guichet, à deux personnes. Le festivalier qui a un compte est prévenu dans tous les cas dans l'application (liste, et alerte sur le téléphone une fois les clés Firebase et Apple posées, OP-N457), et par WhatsApp ou SMS. Limite de la preuve du superviseur : OP-N456.

Codée le 29/12/2026, livrée à la fusion dans `main` après relecture par une personne (preuves : `docs/passation-RE/preuves.md`). Restent ouverts : OP-N458 (passerelle V2), OP-N459 et OP-N460
(totaux des écrans, frais sur un achat « Autre » annulé), OP-N461 (écran des corrections), OP-N462 et OP-N463 (superviseur de
l'organisateur, réponses du guichet), OP-N464 et OP-N465 (capacité et envois, mission HE), OP-N466 (compte du festivalier) et
OP-N467 (numéros des routes de caisse, antérieur, à traiter avant le pilote).

**Pertes « Autre » (mission PE, 29/12/2026).** Les achats jamais reçus d'une même caisse et d'un même moyen passent en perte par une seule demande, validée à deux personnes ; une perte confirmée s'annule à deux si l'argent arrive (ADR-427, OP-N384, OP-N386).
Reste ouvert, antérieur à PE : la base ne relit pas la demande approuvée d'une perte simple (OP-N470, mission VQ, avant le pilote). Règle voulue par le porteur le 30/12/2026 : le total déclaré au comptage fait foi, un argent arrivé au-delà ne réduit pas la charge du payeur (OP-N471, ADR-478).

**Versement quotidien, précisions du porteur du 30/12/2026 (mission VQ, ADR-479).** Mode choisi avant la mise en `LIVE` ; si l'argent manque, les montants les plus anciens sont payés d'abord ; un versement par jour de ventes, viré au jour ouvré suivant ; droit de place dû retenu en entier dès le début ; versement final validé par une seule personne de la plateforme (écart consigné, OP-N378). VQ corrige aussi les numéros du terminal dans les routes de caisse (OP-N467) et prévoit une voie pour l'argent « Autre » arrivé après le rapprochement (OP-N469).

## 3. Hors périmètre (V1)

- Caisses tierces : intentions de paiement, `PAIRED_TPE`, webhooks sortants, SDK de lecture (V2, ADR-43). (§1.3)
- Contrôle d'accès, billetterie, bracelet-billet (ADR-41).
- Versements automatiques (calcul, export et enregistrement seulement).
- Portail web festivalier ; paiement NFC sur iOS (QR uniquement).
- Puces anti-clonage cryptographiques (Ultralight AES, NTAG 424 DNA).
- Conversion de devises à l'intérieur d'un grand livre.
- Passerelle locale sur site : reportée en V2 (ADR-304) ; code gardé et désactivé (ADR-308). (§9.7)
- Tout remboursement de solde (aucun canal) ; vérification d'identité en ligne (interface prévue, non implémentée). (§8.5, §6.3)
- Variantes, remises et stock au catalogue. (§8.1)
- Outils de sécurité automatiques en CI (reporté, OP-N37). (§13.6)

## 4. Acteurs et systèmes externes

**Acteurs humains** (§3.2) : `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`,
`MERCHANT_ADMIN`, `VENDOR`, `CUSTOMER`.

**Systèmes externes.**
- AWS KMS (dérivation, chiffrement enveloppe, signature des snapshots), Secrets Manager, RDS PostgreSQL 17,
  S3 Object Lock (copie des scellements). (§1.2, §13)
- PSP : Wave Business, Orange Money, PayDunya, Stripe (webhooks signés, relevés). (§11.1)
- Envoi des codes à usage unique : WhatsApp puis deux fournisseurs SMS (fournisseurs à choisir sur devis). (§8.5, ADR-66)
  **WhatsApp choisi le 10/12/2026** : API Cloud de Meta (compte développeur du porteur), compte unique de la
  plateforme, pour les codes du festivalier et les notifications COM-08 ; accusés par webhook signé (mission W).
- Serveur d'identité OIDC pour l'authentification du personnel et les jetons d'approbation ; produit à choisir. (§3.2, §10.3)
- Banque (virements, relevés), fournisseur d'impression des bracelets (fichier de commande, correspondance code ↔ UID). (§7.8, §11)
- Passerelle locale sur site (mini-PC, Docker) : V2, désactivée en V1 (ADR-304). (§9.7)

**Contraintes d'intégration** : webhooks vérifiés, stockés bruts, idempotents ; adaptateurs PSP derrière une
interface commune ; types TypeScript et Dart générés depuis `openapi.yaml`.

## 5. Contraintes techniques connues

- **Stack** (§1.2) : API NestJS (TypeScript) ; PostgreSQL ≥ 17 sur AWS RDS ; back-office React/Next.js ;
  apps terminal et festivalier en Flutter ; passerelle NestJS en Docker ; monorepo imposé (§2.1).
  Versions et choix d'implémentation : `docs/08-pile-logicielle.md` (référence arrêtée le 09/10/2026, ADR-78 :
  l'existant prime ; Redis, Prisma, Fastify et Nginx écartés).
- **Architecture** (§2.2) : point d'écriture unique `post_transaction` ; fonctions métier en base ;
  `set_config('app.operator_id', …, true)` par transaction ; idempotence partout ; types générés ; région paramétrable ; UTC.
- **Performance** (§15) : 200 terminaux, 50 ventes/s site, 20/s stand, démontrés à deux fois ; serveur seul p95 ≤ 200 ms ;
  bout en bout p95 ≤ 1,2 s ; transaction SQL ≤ 60 s.
- **Bonnes pratiques** de performance et de sécurité : `docs/10-charte-performance-securite.md` (proposée le 18/12/2026, guide
  sans rang normatif).
- **Sécurité** (§13) : RLS forcée, KMS, rôles IAM séparés, Keystore, SQLCipher, scellement externe, audit externe avant pilote.
- **Réglementaire** : instrument à usage limité (ADR-48, sous condition d'avis juridique) ; plafonds BCEAO provisoires ;
  TVA 18 % provisoire ; SYSCOHADA indicatif ; données en `eu-west-3` provisoirement.
- **Critères d'acceptation** (§16) : pgTAP (400 + 64 assertions), 19 cas moteur en TS, scénario rejoué par l'API,
  vecteurs bracelet en TS et Dart, charge, coupure, tests de `sync_protocol.md` §13, cloisonnement sur toutes les routes.

## 6. Flux critiques identifiés

1. Paiement en ligne par bracelet en un seul aller-retour (`register_tap` → `post_transaction` → `consume_tap`). (§7.6)
2. Paiement hors ligne puis synchronisation par lot, avec garantie du commerçant. (§9.3 à §9.6)
3. V2 : bascule d'autorité vers la passerelle et retour (en V1, refusée : `CL070`, `422 GATEWAY_V2_ONLY`). (§9.7)
4. Achat d'UV (mission J, besoin du porteur du 02/12/2026) : argent du festivalier reçu sur un compte de la
   plateforme (guichet, app ou PSP), puis écriture de conversion explicite qui émet les UV (1 UV = 1 FCFA, base en
   XOF), dans la même transaction ; les UV sont ensuite dépensées dans le réseau limité (§6.5). La conversion ne
   change pas à elle seule la qualification juridique : avis écrit du juriste exigé avant la production (OP-B3).
   **État : livré par J (04/12/2026)** : conversion en une transaction, argent entrant exigé,
   couverture de l'émission contrôlée avant le règlement ; l'accès HTTP d'un `PLATFORM_ADMIN` à la
   dette et au versement reste à la mission P (OP-N237) ; le relevé CSV du festivalier ne montre
   qu'une ligne par recharge (OP-N240).
4. Recharge PSP : demande, webhook signé, écriture `TOPUP`, prise de caution due. (§8.5, §11.1)
5. Recharge en espèces au guichet ; caution rendue avec seconde personne au-delà du seuil (le remboursement du solde est retiré par la mission B). (§8.5)
6. Activation, rattachement par code imprimé, perte et remplacement d'un bracelet. (§7.8)
7. Guichet de retour : caution, crédits offerts, solde, espèces dues, restitution. (§7.9)
8. Clôture d'un événement jusqu'à `CLOSED` et `LOCKED`, puis réclamations tardives. (§12.1)
9. Double validation back-office : demande puis approbation. (§3.2)
10. Enrôlement d'un terminal. (§8.2)
11. Ouverture de session de vendeur par le processus `vendor-pin` (appel interne signé, décompte
    d'essais, audit), sans repli si le processus est absent. (§8.2, ADR-217)
12. Export du lot de virements : ouverture de l'IBAN chiffré par la seule route d'export, avec refus
    fermé si l'enveloppe est illisible. (§11.4, ADR-218)
13. Identification au guichet : le caissier saisit la pièce d'un festivalier au compte vérifié ; la base refuse un
    portefeuille anonyme et l'agent dont le téléphone est le numéro du compte ; les plafonds suivent le niveau calculé.
    Révocation : demande `KYC_REVOCATION` approuvée par une autre personne habilitée. (§6.3, ADR-226, ADR-227)
14. Rotation et réémission des codes de rattachement : nouveau secret et version, redémarrage (anciens codes refusés),
    commande `reissue-claim-codes` sous `cashless_claimadmin`, fichier de cinq colonnes à l'imprimeur, détruit après
    remise. (ADR-228, `docs/procedure-rotation-codes-rattachement.md`)
15. Envoi du code du festivalier : WhatsApp, puis SMS principal après 10 s ou sans WhatsApp, puis SMS de repli après
    20 s ; un seul code par défi, gardé en mémoire 35 s au plus. (§8.5, ADR-229)
16. Déblocage d'un portefeuille contesté (mission 14m, 09/12/2026) : un `OPERATOR_ADMIN` demande (`WALLET_UNBLOCK`), un
    autre `OPERATOR_ADMIN` approuve ; aucun autre rôle, jamais la même personne. (§3.4 SPEC 2.0, ADR-77, ADR-304)
17. Annulation hors délai (mission 14m) : le stand demande sur le terminal, le superviseur valide ou refuse au
    back-office ; la validation écrit un `REVERSAL` lié à la vente (G4, inverse exact). (§2 SUPERVISOR)
18. Notifications (mission 14m) : rappel de clôture ou escalade, cloche du back-office (lu ou non lu par personne),
    e-mail et SMS avec le minimum de données personnelles.

## 7. Glossaire métier

Une seule référence : `docs/SPECIFICATION.md`, annexe A. Aucune définition n'est recopiée ici.

## 8. Découpage anticipé en missions

Découpage validé le 07/10/2026 (détail et commandes dans `PROMPTS-A-ENVOYER.md`), dans l'ordre de dépendance :

1. Fondations du grand livre et de l'API
2. Identité, rôles et double validation
3. Configuration, parties et événements
4. Bracelets NFC (format, clés, lots, cycle de vie)
5. Terminaux, découpée en deux missions le 16/10/2026 (décision du porteur) :
   5a. Identité et enrôlement des terminaux (avec les dettes de sécurité héritées de la mission 4)
   5b. Terminaux et paiement en ligne (vendeurs, catalogue, paiement par bracelet et par QR, identification au guichet)
6. Recharges, caisses et PSP
   6b. Adaptateurs PSP réels et coffre des secrets (ajoutée le 27/10/2026 ; fondue dans la 12b le 29/10/2026)
7. Hors ligne (snapshots et lots)
8. Passerelle locale
9. Remboursements, versements et clôture, découpée le 13/11/2026 (décision du porteur) :
   9a. Remboursements (demandes par l'app et le back-office, approbation à deux, autre numéro et décision du titulaire,
       espèces au guichet, guichet de retour ordonné) ; versement externe simulé jusqu'à la 12b
       **Périmètre réel livré (état du 16/11/2026, WP01 à WP07).** Paiement manuel : l'API ne verse rien ; la demande
       est créée par l'app (`POST`/`GET /me/refund-requests`, Wave ou Orange Money ; `BANK_TRANSFER` : `422
       REFUND_NOT_ALLOWED`, reporté en 9b, OP-N123), approuvée par `OPERATOR_ADMIN` ou `ORGANIZER_ADMIN` (circuit à
       deux : proposition puis validation par une autre personne, écriture `WALLET_REFUND`), payée hors système, puis
       confirmée `PAID` ou `FAILED` (le `FAILED` recrédite par `REVERSAL`, circuit retiré depuis par la mission B ; un versement en échec, lui, recrédite par `PAYOUT_FAILED` ; refusé au proposant et à l'exécutant :
       décision du 16/11/2026, OP-N126). Autre numéro : code envoyé au nouveau numéro, décision du titulaire (`CONFIRM`
       ou `BLOCK`, route publique `holder-decision`), attente `AWAITING_HOLDER` jusqu'à `hold_until`, vérification
       renforcée au-delà de `refund_new_number_max`. Portefeuille bloqué remboursable seulement si le blocage vient
       d'un bracelet déclaré perdu ; règle de frais obligatoire. Guichet de retour enchaîné (caution, crédits offerts,
       solde payé, espèces dues, `release_media`, en une transaction ; seconde personne au-delà de
       `cash_refund_single_max` sur le cumul des espèces sorties, ADR-190). Espèces dues d'un bracelet remplacé
       rendues (`replace_media`, `0082`). OP-N51 et OP-N55 levés ; limites consignées : OP-N124 à OP-N126 et OP-N128
       (ADR-191 à ADR-193, ADR-195) ; C-001 (FR-012) tranchée : comportement strict, OP-N127 clos (ADR-194) ; lien du titulaire (OP-N129) levé par la 9a ; `REVERSAL` d'un `WALLET_REFUND`
       `BACKOFFICE` admis (ADR-189). Mesures : NFR-004 p95 sous 500 ms, NFR-005 promotion sous 5 min, NFR-001 et
       NFR-002 par 100 et 50 requêtes simultanées.
   9b. Versements aux parties, rapprochements, clôture, réclamations tardives, scellement externe, relevés. Décisions du porteur du 17/11/2026 : mission gardée entière ; opérations absentes ajoutées au contrat, listées au plan et validées avant l'implémentation.
       **Périmètre réel livré (état du 17/11/2026, WP01 à WP14).** Paiement manuel : l'API ne verse rien. 20 opérations ajoutées au
       contrat : étapes de clôture (aperçu puis exécution des sept étapes, soldes restants), versements (droits nets, lot demandé
       puis validé par une autre personne, rôle selon le bénéficiaire, export CSV, résultat `CONFIRMED` ou `FAILED`, borne
       `PAYOUT_EXCEEDS_ENTITLEMENT`), relevés importés en CSV (rapprochement automatique par signe et montant puis manuel, état
       par compte, condition `PSP_RECONCILED` calculée), réclamations tardives (`ADJUSTMENT` ajouté), demande de remboursement
       créée par le back-office (OP-N123 levé), relevés des parties et export comptable (`account_mapping` configurable, couples
       non mappés listés). Passages `CLOSING` à `LOCKED` prouvés par les routes (`scenario/closing-journey.spec.ts`). Scellement
       et vérification quotidienne, contrôles permanents et alertes. Levés : OP-N123, OP-N124, OP-N126, OP-N128, OP-N130 et la
       partie rapprochement d'OP-N82 (ADR-210). Écarts acceptés : copie externe des scellements simulée (OP-N131, ADR-197),
       alertes sans envoi (OP-N132, ADR-198), remboursement tardif en mobile money vers un autre numéro (OP-N139, ADR-207).
       Limites consignées : OP-N133 à OP-N138, OP-N140 à OP-N145, OP-N148 (reste d'OP-N126 : alerte dédiée en 12b, ADR-212), OP-N149 (balayage d'isolation entre organisateurs d'un même partenaire, 13) ; renforcements : OP-N146 (dont le renommage des enums Dart, ADR-213) ; OP-N147 levé (ADR-211). Note aux équipes clientes :
       `docs/REPONSE-ENDPOINTS-BACKOFFICE-9B.md`.
   9c. Remboursement partiel en espèces au guichet sans restitution du bracelet, permis par l'organisateur (ajoutée le
       23/11/2026, décision du porteur ; après 9a, indépendante de 10c). **Livrée** (lots WP01 à WP06, ADR-233 et ADR-234, report aux
       missions 11, 12 et 13).
10. App festivalier, coupée le 29/10/2026 : 10a serveur (nous), 10b app (déléguée) ; 10a fusionnée dans `main` le 23/11/2026 (PR #24, `ee5099a7`)
11. Back-office web (déléguée) ; 11a durcissements serveur hérités (nous)
    11b. Routes serveur manquantes au back-office (nous ; ajoutée le 23/11/2026, après la 9c, avant la mission 11). **Livrée**
       (lots WP01 à WP11, ADR-235 et ADR-236, OP-N185 à OP-N198, report aux missions 11, 11c, 12 et 13).
    11c. Résolutions d'anomalie qui écrivent de l'argent (nous ; proposée à la fin de la 11b et validée par le
       porteur le 25/11/2026 ; hérite d'OP-N185 et d'OP-N196 : les 13 types non classables, type par type, et le contrôle de l'auteur du
       classement par la base).
12. App terminal (déléguée ; NFC après la validation sur vrais bracelets)
12b-1. Adaptateurs conformes aux documentations des fournisseurs déjà choisis (26/11/2026) (nous ; **adaptateurs écrits, en attente de la fusion et des essais réels** : lots
    WP01 à WP13, ADR-237 à ADR-240, OP-N199 à OP-N212, report aux missions 12, 12b et 13). Levés côté code, en attente de
    l'essai : OP-N41, OP-N89, OP-N131 et les adaptateurs Wave, PayDunya, Stripe et coffre d'OP-N81.
12b-2. Autorité des terminaux et signataire des jetons d'appareil sur AWS KMS (30/11/2026) (nous ;
    lève OP-N73 **côté code, en attente de l'essai réel** ; écart C-006 : OP-N213 ; lots WP01 à WP08,
    ADR-241 et ADR-242, OP-N213 à OP-N217, report aux missions 12b et 13)
12b. Intégrations réelles (services externes), avant la recette
13. Recette V1

**Réorganisation du 29/10/2026 (décision du porteur, au lancement de la mission 7).** Les services externes sont
simulés jusqu'à la mission 12b : chaque mission travaille derrière un port avec un faux refusé en production (AWS KMS
et Secrets Manager, PSP réels, fournisseurs SMS et WhatsApp, serveur d'identité réel, signatures NXP réelles). Les
applications clientes (10b, 11, 12) sont déléguées à d'autres équipes, qui codent contre `openapi.yaml` ; la partie
serveur reste chez nous (10a, 11a, et missions 7 à 9). Conséquences sur les héritages ci-dessous : la mission 6b est
fondue dans la 12b ; OP-N41 et OP-N73 (adaptateurs KMS) passent de la mission 7 à la 12b ; OP-N56 (preuve de la
personne qui décide) et OP-N46 (signature NXP côté serveur) passent à la 12b ; OP-N60, OP-N79, OP-N76 et le côté
serveur d'OP-N64 passent à la 11a ; les héritages de la mission 10 vont à la 10a. Détail et ordre de démarrage :
`PROMPTS-A-ENVOYER.md`, section « Feuille de route révisée ».

**Héritages de la mission 4 (bracelets NFC, 14/10/2026)** — besoin à reprendre par les missions suivantes, détail
dans `docs/POINTS_OUVERTS.md` et `docs/DECISIONS_ADR.md` (ADR-83 à ADR-101 ; missions d'OP-N41, OP-N44, OP-N45,
OP-N46, OP-N50 et OP-N54 proposées par l'agent et confirmées par le porteur le 15/10/2026) :
- mission 5a : identité réelle du terminal, requêtes signées (OP-N42) ; fonctions SECURITY DEFINER de la base
  protégées contre les tables temporaires de l'appelant (`pg_temp` ou `TEMPORARY` retiré), pour fermer un
  contournement probable du cloisonnement entre partenaires (OP-N59, ADR-96, bloque la production) ; droits
  d'exécution des fonctions du schéma accordés rôle par rôle, sans héritage de `PUBLIC` (OP-N44) ; lecture qui a
  confirmé un rattachement refusée par `consume_tap` (OP-N50) ; empreinte de requête à clé au registre d'idempotence,
  pour qu'un code imprimé ne se retrouve pas par essais (OP-N54, ADR-99) ;
- mission 5a, suite (correctif post-fusion n° 1 ; confirmé par le porteur le 16/10/2026) :
  retrait d'une clé dédiée possible seulement pendant un travail de retrait approuvé, y compris
  pour la personnalisation, et demande approuvée périmée refusée à l'inscription (OP-N62, ADR-102) ;
  clé d'accord d'un terminal écrite à l'enrôlement seulement, jamais réécrite par la connexion de
  l'API (OP-N63, ADR-105, bloque la production) ;
- mission 6 : compte de caisse ouvert avec la session ; sans lui, aucune espèce n'entre ni ne sort au guichet des
  bracelets (OP-N49) ;
- héritages de la mission 6 (27/10/2026) : mission 7, session d'une recharge espèces hors ligne (la base refuse toute
  écriture de caisse hors session) — sans objet depuis le 30/10/2026 (recharge espèces hors ligne retirée) ; mission 9, rapprochement qui tient compte des paiements PSP non crédités (OP-N82)
  et passage à `RECONCILING` refusé tant qu'une session de caisse est ouverte ;
- héritages de la mission 6 (29/10/2026, WP14) : cause du blocage d'un portefeuille portée par le portefeuille (OP-N83, corrigée en cycle 2 par
  la migration 0042, ADR-134) ; anciennes signatures de caisse retirées à `cashless_app` (OP-N84, levé en cycle 2,
  ADR-135) ; reprise de la caution due après un arrêt entre COMMIT et `afterCommit` (OP-N85) ; mission 13, recette ;
- dettes de sécurité de la revue post-fusion de la mission 6 (29/10/2026, ADR-136) : rôle dédié au `psp-poller` et retrait à
  `cashless_app` de `psp_poll_candidates`, `psp_events_to_retry` et de l'INSERT sur `anomaly` (OP-N86) ; rôle propriétaire
  de `posting_cash_desk_guard` contrôlé au déploiement ou garde qui refuse (OP-N87) ; mission 13 ;
- verrouillage ordonné des comptes avant la lecture des soldes par une fonction dédiée, pour `CHARGEBACK` et `PURCHASE`
  (refus à tort sous concurrence, OP-N88, porteur 29/10/2026) ; mission 13 ;
- héritages de la mission 7 (tâches, 30/10/2026, ADR-139 et ADR-140) : trace `RETRY` d'un lot réexaminée (OP-N90) ;
  droits ajoutés au signataire et au contenu des snapshots, et lecture des imports de journal en cours par
  identifiants (OP-N91) revus ; mission 13 ;
- héritages de la mission 7 (consignation de WP21, 04/11/2026, ADR-141 à ADR-147) : `INSERT` direct sur `anomaly` gardé
  pour `cashless_app` (OP-N86 étendu, sept appelants) ; rotation de la clé de signature des snapshots à deux personnes
  avec acteur vérifié, lectures de clés accordées à `cashless_keyadmin` et `cashless_snapsign` revues (OP-N92) ;
  alarme sur les entrées de snapshot sans mot de passe, référence de la clé d'emballage, reprise du brouillon scellé
  (OP-N93) ; annulation du back-office qui réduit l'anomalie de perte, contrôle d'appartenance en base de l'acteur
  d'un import, migration `0050` (OP-N94) ; `413` au-delà de 100 ko (OP-N95) ; mission 13 ; clés de signature par partenaire (OP-N93 a) en 12b
  (confirmé par le porteur le 04/11/2026) ; le refus d'un `DATABASE_URL_MAINT` propriétaire ou superutilisateur en
  production est livré par WP21 (OP-N95 point 3, 04/11/2026) ;
  relecture en mission 13 de l'enveloppe de lecture `event_device_sync_status_api` (migration `0051`, `EXECUTE` à
  `cashless_app`, OP-N96, ADR-148) ; relecture de l'exemption de garde `pwd_pack_enc` dans
  `offline-snapshots.service.ts` (OP-N97, ADR-150) ;
  écart de NFR-005 sur les changements non bloquants (visibles en 60 s plus 2,5 s au plus, `DELTA_AFTER_MS` gardé à 60 s ;
  levée par un délai de 55 s au plus ou une reformulation, OP-N98, ADR-151) ;
  câblage des refus `LEDGER_LOCKED` et `SYNC_DEADLINE_PASSED` (FR-024) à prouver en intégration (OP-N99) ;
- mission 7 : forme de `content_sha256` du registre des numéros reprise de la mission 5b, et trous laissés par un
  corps en ligne invalide levés par la procédure des trous (ADR-128, porteur 26/10/2026) ; snapshots hors ligne inscrits par une fonction qui calcule elle-même la version, pour qu'une version
  plantée ne bloque plus les snapshots suivants (OP-N57) ; historique des politiques hors ligne écrit par son seul
  déclencheur, aux droits du propriétaire (OP-N58) ; deux faiblesses du kit relevées pendant la mission 4, qui
  bloquent toutes deux la production (décision du porteur du 15/10/2026) ; adaptateur AWS KMS réel du service de clés
  des bracelets, écrit avec celui de la signature des snapshots, après le choix de la région (OP-N41, bloque la
  production) ; droit par défaut global qui retire à `PUBLIC` l'exécution des fonctions futures, y compris créées à
  la main hors de `migrate.ts` (OP-N68, ADR-111, mission 5a) ; numérotation, présence et affectation d'un terminal
  écrites par des fonctions de la base, plus directement par l'API (OP-N69, ADR-112, mission 5a) ; adaptateurs réels
  de l'autorité des terminaux et du signataire des jetons d'appareil, avec celui d'OP-N41 (OP-N73, ADR-119,
  mission 5a, bloque la production) ; rôle de maintenance dédié aux purges des nonces et des essais d'enrôlement
  (OP-N75, ADR-114, mission 5a) ;
- mission 9 : enchaînement du guichet de retour (caution, crédits offerts, solde, restitution), servi par la mission 9
  (décision du porteur du 15/10/2026, OP-N51, ADR-91) ; rendu des espèces dues d'un bracelet remplacé (OP-N55,
  ADR-100) ;
- mission 9a, suite (16/11/2026) : OP-N51 et OP-N55 levés ; reste pour la 9b : OP-N123 (création par le back-office,
  `BANK_TRANSFER`), OP-N126 (rapprochements avec les relevés Wave et Orange Money pour borner le recrédit par une seule
  personne), réclamations tardives de `WALLET_REFUND`, OP-N124 et OP-N128 (confirmé par le porteur le 16/11/2026) ; OP-N125
  en 12b (confirmé par le porteur le 16/11/2026) ; OP-N127 clos (décision 15 du 16/11/2026, FR-012 amendée) et OP-N129 levé (décision 14) ; OP-N130 (ordre des états
  d'une demande gardé par l'API seule, ADR-196 : déclencheur de transition en base) en 9b, décidé par le porteur le 16/11/2026 ;
- mission 9b, suite (17/11/2026) : OP-N123, OP-N124, OP-N126, OP-N128 et OP-N130 levés ; pour la 12b : OP-N131 (copie réelle des
  scellements), OP-N132 (envoi des alertes), OP-N133 (`pg_read_all_stats`, lecture partenaire par partenaire) et OP-N139 (code au
  numéro de destination d'un remboursement tardif) ; pour la 11a : OP-N137, OP-N140, OP-N141, OP-N145 (tous levés par la 11a, voir ci-dessous) ; pour la 12b aussi : OP-N148 (alerte dédiée « paiement vu à la banque après recrédit », ADR-212) ; pour la 13 : OP-N149 (balayage d'isolation entre organisateurs d'un même partenaire) ; à fixer avec le porteur : OP-N134, OP-N135, OP-N136, OP-N142, OP-N143, OP-N144 ;
- mission 11a, implémentée le 19/11/2026 (`durcissements-serveur-01M7QAJD`, lots WP01 à WP13
  approuvés) : OP-N79 et OP-N141 **levés le 18/11/2026** ; OP-N60, OP-N76, OP-N116, OP-N137, OP-N140
  et OP-N145 **levés le 19/11/2026** (ADR-216 à ADR-221) ; **OP-N64 « côté serveur prêt », non
  levé** : le serveur garde l'identifiant
  de clé App Attest et vérifie les assertions (vérificateur non branché), borne iOS gardée jusqu'à
  la mission 12, **vecteur réel d'Apple exigé avant la 12** (ADR-222). Décisions du porteur du
  18/11/2026 : IBAN masqué dans les journaux et chiffré au repos aux trois emplacements par une clé
  de configuration de l'API (limite : clé dans le processus public, levée avec le vrai KMS en 12b,
  OP-N150), `refund_deposit(uuid, uuid)` gardée interne et exécutable par personne (OP-N153), un
  seul droit d'exécution nouveau hors lots pour `cashless_app` : le compteur App Attest (OP-N152,
  déni de service accepté) ; grand livre d'une passerelle rendu par son inscription (argument manuel
  refusé). Décisions du 19/11/2026 : cache anti-rejeu de l'appel signé vers `vendor-pin` ; test
  d'ouverture de l'enveloppe à l'exécution des versements ; relance de Colima (conteneur de test
  seulement) ; tests de borne écrits avant la fusion ; `msisdn` et IBAN libres masqués, **OP-N156
  levé le 19/11/2026 par renforcement**. Limites nommées et reportées : PIN en transit (OP-N151,
  missions 12 et 12b), OP-N154 (12b), OP-N157 (12b), OP-N158, OP-N159 et OP-N161 (13), OP-N160
  (mission 11), OP-N153 (mission 13, confirmée par le porteur le 19/11/2026), OP-N162 (voulu),
  OP-N155 (mission
  12b : condition bloquante de passage en production, décision du porteur du 19/11/2026) (ADR-224).
  Contradiction CL058 tranchée par le porteur le 19/11/2026 : `interfaces.md` corrigé (CL058
  traduit par edge-admin, absent de l'API) ;
- mission 10 : identité réelle du festivalier (OP-N43), liste et déclaration de perte de ses bracelets ; le
  rattachement par code, la demande en attente et l'activation depuis l'app sont déjà servis côté serveur.
- mission 10a (**livrée**, décision du porteur du 20/11/2026) : rotation **immédiate** du secret d'empreinte des codes
  imprimés (`CLAIM_CODE_HMAC_KEY`), sans période de double empreinte ; les codes émis avant sont refusés et réémis par
  la commande `reissue-claim-codes` (**OP-N47 levé le 20/11/2026**, ADR-104, ADR-228). Limites nommées et reportées
  (ADR-231) : OP-N163 (agent titulaire non détecté, décision du porteur), OP-N164 (§6.3 point 5 contre le contrat : **levé le 23/11/2026**,
  spécification amendée), OP-N165 (auteur de la révocation : OP-N56, 12b ; messages d'écran : 11), OP-N166 (code en
  mémoire, plafond de 35 s sans repli : 12b), OP-N167, OP-N168 et OP-N169 (mission 13) ; hérité : mission 10b (routes
  réelles, faux fournisseurs, `X-Test-Otp-Code` encore là), mission 11 (écrans d'identification et de révocation à
  deux, règle de l'agent titulaire), mission 12b (trois fournisseurs réels, accusés, retrait de `X-Test-Otp-Code` et
  des trois libellés de refus), mission 13 (procédure de rotation sur un lot réel, délais réels de 10 s et 20 s) ;
- mission 11 : décision d'une demande d'approbation liée à une preuve signée de la personne qui décide (serveur
  d'identité réel ou signature du valideur), pour que la base ne croie plus le valideur que lui passe l'API (OP-N56,
  ADR-94) ; OP-N60 (lots de bracelets par fonctions) et OP-N79 (`vendor_id` dans la clé composite de
  session) levés par la mission 11a (ADR-216) ; hérité de la 11a (OP-N160, ADR-220) : `canSee` ne
  doit pas montrer un lot de versements mixte à un détenteur d'une seule classe (aujourd'hui lecture
  seule, test de borne `payout-mixed-visibility.spec.ts`) ;
- mission 12 : signature d'originalité NXP vérifiée aussi par le serveur à la personnalisation, avec la clé publique
  NXP et les signatures réelles de la validation de la puce (OP-N46) ;
- mission 12, suite : activation et remplacement envoient la lecture complète du bracelet dans la
  requête (`tap`, `new_media_tap`), pas un identifiant de lecture (ADR-103) ;
- mission 12, héritée de la mission 5a : sur iOS, signer les requêtes par assertion App Attest (ou preuve
  équivalente) pour prouver la clé de signature dans la Secure Enclave ; d'ici là iOS reste borné au QR (OP-N64,
  ADR-106, décision du porteur du 19/10/2026) ; le port d'attestation iOS renvoie le `keyId` App Attest, stocké par le
  serveur (fait par la mission 11a, ADR-222), et l'app passe `iosClientDataHash` tel quel à
  `attestKey` ; hérité de la 11a : envoyer les assertions (transport ajouté au contrat, soumis au
  porteur avant), brancher le vérificateur, retirer la borne iOS de `/media/auth-keys`, fournir un
  vecteur d'assertion réel d'Apple, avec le PIN en transit (OP-N151) et le compteur (OP-N152) ;
- mission 12b, héritée de la 11a : vrai KMS pour la clé de l'IBAN (OP-N150, ADR-218), secrets
  distincts par rôle (OP-N154), politique `VENDOR_*` sur l'audit de `cashless_pin` (OP-N157) ;
  **condition bloquante de passage en production (OP-N155, décision du porteur du 19/11/2026)** :
  purger ou chiffrer les lignes anciennes de `refund_request` et `payout`, puis `VALIDATE
  CONSTRAINT` des deux `CHECK` d'IBAN avant la première donnée réelle, et réexaminer le statut des
  superutilisateurs exclus de la garde ;
- mission 13, héritée de la 11a : atomicité de la session de vendeur après une API tombée (OP-N158),
  tests faibles de `vendor-pin` (OP-N159), verrou des lots avant la RLS (OP-N161),
  retrait de `refund_deposit(uuid, uuid)` avec le remaniement du générateur et du schéma (OP-N153,
  confirmé par le porteur le 19/11/2026) ;
- mission 13 : purge du registre des essais de PIN des vendeurs (OP-N78, ADR-127, décision du porteur du
  26/10/2026) ; preuve que la clôture d'un lot, le rattrapage du préchargement et le rechiffrement vont au bout sur un
  lot de 5 000 bracelets (NFR-008, OP-N61, ADR-98, décision du porteur du 15/10/2026, bloque la production) ;
  aiguillage des routes vers leur processus décrit et vérifié sur l'environnement de recette (OP-N45) ; grâce de 60 s
  au rafraîchissement d'un jeton d'appareil réexaminée selon les pertes réseau mesurées (OP-N65, ADR-108, mission 5a) ;
  identité de l'app Android lue dans la liste logicielle de Key Attestation, réexaminée sur les appareils cibles
  (OP-N67, ADR-110, mission 5a) ; limite de débit en amont sur l'enrôlement des terminaux, sans compte (OP-N72,
  ADR-117, mission 5a, confirmé par le porteur le 21/10/2026) ; secrets de l'API lus par processus, chacun ne recevant que les siens (OP-N77, ADR-125,
  mission 5b, décision du porteur du 23/10/2026) ; essai d'`@peculiar/asn1-android` 2.10.0 et d'App Attest réel sur
  les appareils cibles ; à la mise en production, purge des lignes `api_idempotency` antérieures à T + 720 h (OP-N54,
  OP-N71) et réglage de `DEVICE_REQUEST_AUTHORITIES` (ADR-113).

**Missions issues de l'audit (21/12/2026 ; commandes dans `PROMPTS-A-ENVOYER.md`, ordre validé le 18/12/2026, D-046)** :

- RS. Rattrapage de la SPEC 2.0, **avant MU** (décision du porteur du 21/12/2026, ADR-412) : en une mission, avec le code,
  les restes gardés par le tri du 18/12/2026 (ADR-408) :
  - C, guichet « Autre » : `createDeskTopup` (espèces ou « Autre ») à la place de `createCashTopup`, comptes « Autre » par
    moyen, preuve au-delà de 10 000, superviseur au-delà de 50 000, photo chiffrée effacée à 90 jours, comptage par moyen
    (ADR-293, ADR-298, ADR-351, ADR-352) ; spécification et plan déjà faits le 11/12/2026, repris tels quels ;
  - D, bracelet et caution : caution rendue en espèces seulement, mode C jamais rendu, caution figée après la publication,
    confirmation de casse vérifiée par le serveur au guichet de retour (OP-N225, bloque la production) (ADR-299, §7.9) ;
  - F, versements : versement unique préparé par le système à la fin + délai du contrat, jours ouvrés du pays (et du
    partenaire), cycle préparé → bloqué → validé → confirmé → échec, deux personnes pour payé et échec, contestation vers le
    haut, rapprochement de la redevance (ADR-295 à ADR-297, ADR-385, ADR-389, ADR-397) ;
  - G, clôture : rappels (1 h, 6 h, puis quotidiens) et escalade au partenaire après trois, alertes de retard au tableau de
    bord du partenaire, action à deux `OFFLINE_LIMITS_CHANGE`, réglages `enrollment_*_failures_per_hour` ;
  - alignement d'ADR-411 : inventaire des contradictions entre la SPEC et les tests, le schéma et le contrat (hors règles « à
    coder » d'une autre mission) ; les corrections validées le 21/12/2026 n'ont pas été codées par RS : mission AL.
  Écart accepté au plan (ADR-413, OP-N378) : versement validé par une seule personne de la plateforme, levé par HE.
  Abandonnés et non repris : deux détenteurs et compensation, versements par bénéficiaire, « un bracelet = un événement » au
  sens strict, borne. Hors RS : H (avis du juriste), I et applications mobiles. Le collaborateur prépare d'autres changements :
  ils viendront après RS.
- AL. Alignement du code sur la SPEC (ADR-411, décisions du porteur du 21/12/2026, inscrite le 23/12/2026) : corrections de
  l'inventaire de RS (49 lignes, lots `L0` à `L20`), dont vendeurs habilités par point de vente, QR à 60 s, partage de la casse du
  partenaire, règles de frais non appliquées refusées, destruction programmée des clés, écritures manuelles à deux personnes.
  Après MU et avant PE, les changements du collaborateur venant ensuite (ordre du porteur du 24/12/2026) ; bornes fixées par le porteur le 26/12/2026.
  Mission créée le 26/12/2026 (`alignement-spec-01MAR4RK`). Un écart hors ligne se résout à deux administrateurs du partenaire, pour le
  montant réel de l'écart ; un partenaire peut utiliser son compte SMS si la plateforme l'autorise ; les notifications de paiement
  refusées sont gardées 30 jours. Hors de AL : numéro de pièce complet (collaborateur) ; guichet de recharge sur iOS toujours interdit.
  Écarts de sécurité acceptés par le porteur le 26/12/2026 : OP-N407 (écritures manuelles, ADR-433), OP-N408 (compte SMS du
  partenaire, ADR-434), OP-N409 (contenu des notifications refusées, ADR-435), OP-N410 (coupure des transactions longues, ADR-436),
  OP-N412 (lecture `kms:DescribeKey` pour l'administration des clés, ADR-440). Tous bloquent la production jusqu'à relecture.
  Ajouts du porteur du 26/12/2026 : frais d'activation prélevés sur le premier crédit payé, refusé s'il ne les couvre pas avec la
  caution prise sur le solde (lot WP20, ADR-441, OP-N413) ; une clé de bracelets appartient à un seul partenaire (lot WP21, ADR-442).
  Écart accepté : garde des dates du profil de législation limitée aux rôles applicatifs (OP-N414, ADR-443).
  Points de la mission consignés ensuite : OP-N415 (passerelle), OP-N416, OP-N418, OP-N419 (consignes d'exploitation), OP-N417 et
  OP-N420 (corrigés par la base, relecture par une personne due), OP-N421 (mission FE).
  **Clôture (29/12/2026, WP19)** : limites consignées OP-N422 (règles de frais), OP-N423 (destruction des clés), OP-N424 (écritures
  manuelles), OP-N425 (relevés), OP-N426 (vendeurs et PIN), OP-N427 (guichet et bracelets), OP-N428 (compte SMS), OP-N429 (contenus
  refusés), OP-N430 (voies de correction absentes), OP-N431 (porteur des frais PSP), OP-N432 (transactions longues), OP-N433 (écrans),
  OP-N435 (suites de test). **OP-N434 bloque la mise en production** : sous un propriétaire de base sans droits étendus, la base ne
  migre pas et l'API n'identifie personne (constaté en local, à vérifier sur un vrai RDS).
- MU. Modèle d'argent unique (**fusionnée dans `main` le 26/12/2026, PR #87**) : ancien modèle retiré, scénario de référence réécrit, schéma consolidé (ADR-407, ADR-400). Décisions
  du 24/12/2026 : le champ du modèle de fonds retiré du contrat d'API dans la mission (ADR-428) ; **virement d'un PSP vers la banque de la
  plateforme** enregistré par deux administrateurs de la plateforme, avec montant net et référence bancaire, jamais au-delà du
  solde du PSP (ADR-429, ADR-430, OP-N387) : sans lui, l'argent d'une carte ne pouvait pas être versé au partenaire.
  Le justificatif d'un versement refait après un échec garde son détail par partie (ADR-431). La suspension d'une
  configuration PSP de la plateforme, impossible aujourd'hui par l'API, est portée par la mission HE (ADR-432, OP-N392).
  À décider avant le premier événement réel : correction d'un virement mal saisi ou reçu trop tard (OP-N395, OP-N397), identités
  données par l'API à la base (OP-N393), solde du PSP en plusieurs devises (OP-N398).
- RV. Revue v3 : publication et contrat négocié, hors ligne par événement, et tous les changements du contrat d'API de l'audit.
- HE. Hébergement et production : dettes de sécurité levées, second facteur, reprise en 1 heure, alertes, guide d'exploitation.
  Obligatoire avant tout argent réel.
- CT. Contestation de carte tardive (OP-N222). AF. Anonymisation des comptes festivaliers (OP-N328). EA. Événement annulé
  (ADR-399, après les réponses à OP-N373).
- Applications mobiles : non commencées ; elles partent du contrat d'API de RV. Mission H suspendue jusqu'à l'avis du juriste.

*Historique ci-dessous. SPEC 2.0 abandonnée comme cible (D-003) ; C, D, F, G et I sont recadrées par le tri du 18/12/2026 (ADR-408).*

Refonte SPEC 2.0, décidée par le porteur le 01/12/2026 (ADR-307 ; commandes dans `PROMPTS-A-ENVOYER.md`, ordre
et dépendances dans `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.3). Étape 0, documentation seulement : SPEC 2.0 en cible,
ADR des patchs renumérotés 243 à 306. Puis :

- A. Passerelle locale reportée en V2 (garde en base, contrat marqué V2, `sync_protocol.md` aligné) ; mission
  `passerelle-v2-01M8S54V`, ADR-308. **Dette transmise** : OP-N218 et OP-N220 à la mission V2 de la passerelle
  (`PROMPTS-A-ENVOYER.md`, non planifiée en V1) ; OP-N219 (collision des SQLSTATE `CL066` à `CL068`) aux missions B à H,
  avant leurs migrations ; OP-N221 (droit `INSERT` de `cashless_app` sur `ledger`) : non bloquant, étude hors mission (porteur, 02/12/2026) ;
- B. **Implémentée et relue le 02/12/2026, acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main** (lots WP01 à WP10). Retrait des remboursements de solde, de la
  mission 9c et des espèces à rendre ; casse définitive (retraits du
  contrat autorisés, ADR-307) ; mission `retrait-remboursements-01M8VDPK`, ADR-309 : en base, garde
  sur l'historique (valeurs gardées, nouvelles écritures refusées) ; au guichet de retour, le solde payé restant passe
  en casse avant la restitution (SPEC 2.0 §7.9 ; « le montant d'un bracelet non utilisé à la fin reste chez nous ») ;
  cycle `SETTLING` → `CLOSED`, casse en tête du règlement ; recharge au guichet au-delà du plafond refusée
  (`WALLET_LIMIT_EXCEEDED`). **Dette transmise** : OP-N222 (contestation carte reçue après verrouillage écrite nulle
  part, **bloque la production**) à la mission H ; OP-N223 (`edge_counter_op` refuse toute recharge en espèces
  `EDGE_SYNC`, passerelle désactivée) à la V2 de la passerelle ; OP-N225 (casse au guichet de retour sans confirmation
  vérifiée par le serveur, décision du porteur du 02/12/2026 : garder tel quel ; **bloque la production**, confirmé par le porteur
  le 02/12/2026) à la mission D ; OP-N224,
  OP-N226 à OP-N229 : `docs/POINTS_OUVERTS.md` § 19. Note aux équipes : `docs/passation-B/note-equipes.md` ;
- J. Conversion de la monnaie en UV sur un compte de la plateforme (besoin du porteur du 02/12/2026) : à chaque achat
  d'UV, l'argent du festivalier arrive sur un compte de la plateforme, et une écriture de conversion explicite
  (taux fixe 1 UV = 1 FCFA, base toujours en XOF) émet les UV ; la plateforme devient l'émetteur des UV. Modifie les
  détenteurs d'ADR-294 et la compensation : passe avant C, qui en hérite (puis F et H). Juriste non consulté : la
  production reste bloquée par OP-B3. Décisions du porteur du 02/12/2026 (mission `conversion-uv-01M8VE70`) : un
  compte de la plateforme pour tous les partenaires ; le guichet encaisse pour la plateforme (dette du détenteur du
  guichet, versée par lui) ; la plateforme verse au partenaire un versement par événement, et le partenaire paie ses
  organisateurs et commerçants hors système (question au juriste : le partenaire redevient intermédiaire) ;
- C. Guichet sans PSP (`createDeskTopup`, moyen « Autre ») ; **cadrage du porteur du 11/12/2026** (mission
  `guichet-deux-detenteurs-01M9K9KD`) : deux détenteurs, `A-DETENTEUR`, G9 et compensation retirés (remplacés par ADR-313,
  modèle `PLATFORM` seul) ; moyen « Autre » en ligne seulement, preuve au-delà de 10 000 (photo du reçu
  chiffrée effacée 90 jours après le rapprochement, ou 4 derniers caractères), superviseur au-delà de 50 000 ; fermeture
  de caisse par moyen, totaux « Autre » dans la dette du guichet avec les espèces, soldée par le dépôt élargi à tout
  moyen ; rapprochement des relevés « Autre » achat par achat, perte confirmée à deux ; `createCashTopup` retirée du
  contrat (ADR-307), app terminal prévenue avant la fusion ; plan du 11/12/2026 (ADR-351, ADR-352) : photo chiffrée en
  base, clé dans la configuration du processus (écart accepté, OP-N324, levé par la mission d'hébergement), lecture par
  `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`, seuils de l'organisateur sous plafond du partenaire ; OP-N325 (durée de garde
  d'une photo jamais rapprochée, achat contre-passé compris (ADR-416), à la recette avec le juriste) ; demande du porteur du 22/12/2026 :
  archiver les photos à 90 jours dans un stockage objet de la plateforme au lieu de les effacer, **si le juriste le permet**
  (OP-N380, mission AR) ; **stockage S3 privé au lieu de la base** (ADR-417, décision du porteur du 22/12/2026), photos
  de profil comprises (mission PS) ; versements `PLATFORM` : redevance et casse légale demandées à deux, résultat mal saisi
  refusable (ADR-418), droit changé après préparation à trancher (OP-N381) ; annulation partielle d'un achat « Autre »
  à fermer avant toute route qui la permettrait (OP-N379) ;
  décisions d'ADR-420 : compte légal payable par l'API, lectures de la plateforme journalisées, rapprochement refusé après
  une perte (annulation de perte à venir, OP-N384 ; dans une caisse en manque, perte refusée avant le rapprochement des autres achats, décision du 23/12/2026, à coder, OP-N386, ADR-427 ; mission PE), langue préférée du personnel à venir (OP-N383) ;
  comptage d'une caisse au back-office par un superviseur si le terminal est révoqué, fermeture par un autre (ADR-422,
  OP-N385), plafond mensuel comptant les achats « Autre » (ADR-423), connexion récente pour l'export des versements (ADR-424), écrans livrés le 22/12/2026 ;
  OP-N225 levé ; OP-N237 levé en partie : créance d'une dette de guichet et configuration PSP de la plateforme encore fermées ;
- D. Un bracelet = un événement, activation au premier crédit, `deposit_policy` ; passage `RETIRED` placé après la casse
  écrite en tête du règlement par B ;
- E. Personnel et droits (réduction de droits Q1, connexion du personnel, `createApprovalToken`) ; code d'activation d'un caissier
  à affichage unique, attendu par l'écran ORG-12 de la 14f ; **gestion des utilisateurs selon « qui gère qui »** (§2.10,
  ajoutée par le porteur le 13/12/2026) ;
- F. Versements préparés, validés par celui qui paie, et compensation entre détenteurs ; **rapprochement de la redevance de la
  plateforme** (lignes `royalty_line` de la 14i, payées hors système, avec le versement `payout` au bénéficiaire
  `PLATFORM` : risque de double paiement, OP-N292, ADR-328) ; **calendrier des versements** (ADR-295 §5 : fin + délai
  en jours ouvrés, calendrier du pays, virement au jour ouvré suivant) branché sur les jours fermés de la 14i, avec
  jours fermés propres au partenaire et règles de retrait d'un jour fermé (jour passé ou déjà utilisé, bénéficiaires
  prévenus) ;
- G. Clôture par l'organisateur, `SETTLING` et `CLOSED` à deux, rappels et escalade ;
- H. Grand livre de l'app, liaison (G10), `customer_app_mode` par pays, arrêté mensuel ; lève OP-N222 (contestations
  à tout moment dans le grand livre de l'app, héritée de B) ; reprend de la 14f le réglage `customer_app_mode` (déjà au
  catalogue, sans contrôle d'usage) et l'écran OPE-12 partiel, à compléter ;
- I. App festivalier 2.0 (PIN de paiement, QR, envoi vers les bracelets du compte), recadrant 10b et 10c.
- **Priorités du porteur (02/12/2026)** : le back-office web (mission 11) n'est plus délégué ; il est construit dans le
  dépôt (`apps/back-office`), premier lot pour le 04/12/2026 sur les routes déjà servies ; la mission E passe avant J et C.
- **Écarts de sécurité du premier lot du back-office (décision du porteur du 03/12/2026, ADR-310 à ADR-312, OP-N230 à
  OP-N232)** : sessions du personnel en mémoire d'une seule instance (bloque la production à plusieurs instances) ;
  Keycloak de démonstration en mode développement (levé avec l'hébergement, bloque la production) ; connexion sans durée
  absolue de session (inactivité 30 min, jeton de rafraîchissement 8 h), connexions en cours plafonnées à 1000 avec
  éviction de la plus ancienne, `id_token_hint` dans l'URL de déconnexion. Le second lot du back-office les lève ou les
  ressert ; chaque limite est épinglée par un test.
- **Back-office, second lot (mission 14b, lancée par le porteur le 04/12/2026)** : les écritures à deux personnes
  depuis le back-office, sur les routes déjà servies — décision des demandes d'approbation (refus avec note, jamais par
  la personne qui a demandé), identification d'un festivalier (KYC) et sa révocation, suspension, réactivation et
  révocation des terminaux, liste noire, perte et récupération des bracelets, versions de configuration (plateforme,
  partenaire, organisateur) et configurations PSP, import de relevé bancaire et rapprochement ; il lève ou ressert les
  écarts de sécurité du premier lot (ADR-310 à ADR-312) et ajoute une défense en profondeur contre le XSS. Hors
  périmètre : personnel (E), guichet (C), versements (F), clôture (G), écrans de la plateforme de J (avec P).
  **Risques restants (ADR-317, OP-N246, décision du porteur du 04/12/2026 : bloquent la production)** : clé de
  chiffrement des sessions dans la configuration du processus (mission d'hébergement, KMS) ; adresse du client
  dépendante du proxy et plafond global des connexions en cours (mission 13, recette : proxy et limitation de débit).
- **Refonte visuelle du back-office (mission 14c, décision du porteur du 04/12/2026)** : apparence des maquettes PC v2
  transmises par le supérieur du porteur (`docs/maquettes-backoffice-v2/`, référence non normative) appliquée aux
  écrans existants — coque par profil, barre du haut, composants communs, talon à deux signatures, piste des six étapes,
  formats (montants en FCFA, ADR-275, décision du porteur du 06/12/2026) — sans route nouvelle ; carte des 62 écrans des maquettes face au contrat pour découper la suite (les
  maquettes supposent la SPEC 2.0 et des routes absentes de `openapi.yaml`). Précisé à l'entretien du 06/12/2026
  (`kitty-specs/back-office-maquettes-v2-01M95XY3/spec.md`) : barre latérale par profil, entrées des écrans non servis
  grisées ; icônes Lucide recopiées en SVG (aucune dépendance) ; thème Keycloak des pages de connexion et d'activation
  (COM-01, COM-02) dans la mission, apparence seule, flux et réglages du royaume inchangés, gabarits à faire relire.
- **Back-office, écrans du partenaire et de la plateforme (mission 14d, décision du porteur du 06/12/2026)** : sur
  les seules opérations déjà au contrat, la plateforme gère les partenaires, les contrats plateforme–partenaire et
  les profils de législation ; le partenaire gère ses organisateurs, les contrats partenaire–organisateur et les clés
  des bracelets (métadonnées, demandes de clé, rotation et retrait, toutes à deux personnes). Le relais du back-office
  est étendu à ces opérations seulement. Hors périmètre : redevance, jours ouvrés, identité et SMS, indicateurs,
  préférences, grand livre de l'app, journal d'audit (opérations absentes du contrat, décision du porteur requise).
- **Back-office, cycle de l'événement de l'organisateur (mission 14e, décision du porteur du 06/12/2026)** : sur les
  seules opérations déjà au contrat, l'organisateur crée un événement (assistant), en voit la vue d'ensemble avec les
  conditions de clôture, le règle par onglets (dont l'app festivalier), fixe sa politique hors ligne et le clôt étape par
  étape (aperçu puis exécution, transitions d'état). **Exigence transversale** (tous les écrans du back-office, anciens
  et nouveaux) : un identifiant affiché est précédé du nom lisible de l'objet, concaténé à l'identifiant (par exemple
  « Organisateur Démo A · 670e7622… ») ; le nom vient d'une lecture que le rôle a déjà le droit de faire, sinon
  l'identifiant reste seul. Hors périmètre : opérations absentes du contrat, élargissement des droits (`x-roles`).
- **Back-office, mise en place et argent (mission 14f, décision du porteur du 06/12/2026, après la 14e)** : sur les
  opérations déjà au contrat : commerçants et participations, points de vente et catalogue, codes d'enrôlement des
  terminaux, personnel et code d'activation d'un caissier, lots et inventaire des bracelets, actions sur les versements
  (organisateur et partenaire), liste des relevés, fermeture d'une session de caisse, détail d'une anomalie et
  résolution à deux, vendeurs du commerçant, onglets et talon à deux signatures des demandes. Mêmes limites que la 14e.
  **Élargie le 07/12/2026 (décision du porteur) aux écrans restants du partenaire** : réglages des événements par le
  partenaire (OPE-07, ses clés d'`updateEvent` : synchronisation, terminaux, cartes de l'app, l'onglet étant en lecture
  seule dans la 14e), mode de l'app festivalier (OPE-06), et, **avec ajouts rétrocompatibles au contrat et à l'API**
  (accord du porteur du 07/12/2026, à inscrire dans `contract-baseline.json` avec sa décision) : tableau de bord du
  partenaire (OPE-01, indicateurs à définir), préférences du partenaire (OPE-11, compte d'envoi des e-mails) et grand
  livre de l'app (OPE-12, lecture). Droits nouveaux limités à `OPERATOR_ADMIN` (et `PLATFORM_ADMIN` en lecture si la
  spécification le justifie) ; tout écart qui élargit un droit est soumis au porteur avant le code.
  **Dette consignée à la clôture de la 14f (07/12/2026, OP-N271 à OP-N285, ADR-321 à ADR-325)** : mot de passe SMTP scellé
  par l'anneau `SMTP_KEYRING` sans KMS (OP-N271, **bloque la production**, levé par la mission d'hébergement) ; garde
  anti-SSRF de l'e-mail d'essai incomplète (OP-N278) et service `mail.smtp` jamais essayé en réel (OP-N279, **bloque la
  production**) ; limite d'essais en mémoire du processus (OP-N275) ; réauthentification récente exigée par l'API sur les
  deux écritures du compte d'envoi seulement, les autres écritures du personnel restant gardées par le relais (OP-N277,
  mission E) ; `customer_app_mode` sans contrôle d'usage, `NONE` seul en production (OP-N272, mission H) ; OPE-12 partiel
  (OP-N273, mission H), ORG-12 sans code d'activation (OP-N274, mission E), alertes de retard de règlement (OP-N276,
  mission G) ; vérification réelle d'`auth_time` faite de bout en bout le 07/12/2026 (OP-N285 levé) ; fichiers à relire par une personne (OP-N280) ; captures de relecture non produites (OP-N281) ; restes d'écrans, d'indicateurs de l'API et de contrat (OP-N282, OP-N283, OP-N284 ; dont `topups_today` sans les annulations et `by_event` limité à 500).
  **Plan du 07/12/2026** : mot de passe SMTP scellé par un anneau de clés (`SMTP_KEYRING`) et non par le KMS, aucun droit
  KMS au processus public (écart accepté par le porteur, levé avec l'hébergement, mission 13) ; essai SMTP gardé contre
  la SSRF, TLS exigé, envoyé à la seule personne connectée ; grand livre de l'app réduit aux achats de l'app et aux
  anomalies existants (liaisons et comptes de l'app : mission H) ; `customer_app_mode` ajouté au niveau du partenaire,
  sans contrôle d'usage (mission H), `NONE` seul en production ; code d'activation d'un caissier : mission E.
- **Back-office, restes servables sur l'existant (mission 14g, autonomie accordée par le porteur le 07/12/2026)** :
  compléter, sans ajout au contrat ni élargissement de droit, les écrans partiels de la carte : filtres et export CSV des
  ventes (MCH-02), lignes et vendeur du détail d'une vente (MCH-03), graphique des ventes et carte « À traiter » de la vue
  d'ensemble de l'événement (ORG-03), chiffres clés des anomalies (ORG-15) et des événements avec rappel de l'étape
  suivante (ORG-01), blocs de contexte du détail d'une demande à deux (COM-05). L'export ne contient que ce que l'écran
  affiche, sans donnée personnelle de festivalier. Les écrans qui exigent une décision (commerçant sans accès à ses
  événements, superviseur, audit, Mon compte, plateforme) restent hors de ce lot et sont soumis au porteur.
- **Back-office, graphes détaillés d'un événement (mission 14o, demande du porteur du 21/12/2026)** : sur la fiche d'un
  événement, l'administrateur du partenaire et celui de l'organisateur voient les ventes et les recharges dans le temps, le
  classement des commerçants, points de vente et articles, les recharges par moyen et leurs échecs, et l'état du terrain (UV
  vendues, dépensées, restantes ; bracelets ; terminaux ; ventes hors ligne ; anomalies). Totaux calculés par l'API sur tout
  l'événement, dans son fuseau horaire ; lecture seule, aucune donnée personnelle ; export CSV et Excel. L'administrateur d'un
  commerçant voit les graphes de ses propres ventes, et d'aucun autre commerçant. Passe avant MU. Le même lot affiche
  les objets par leur nom et non par leur identifiant ; le nom du vendeur est visible par tous ceux qui voient la vente
  (ADR-410, OP-N377).
- **Back-office, lectures et droits pour les écrans manquants (mission 14h, décision du porteur du 08/12/2026)** :
  le commerçant lit les événements où il participe par une opération dédiée (tableau de bord, ventes, relevés) ; le
  superviseur lit les terminaux de son événement (droit élargi en lecture seule, borné à l'événement) et voit les
  vendeurs bloqués sans pouvoir les débloquer ; journal d'audit consultable et exportable par les administrateurs, dans
  leur périmètre ; page Mon compte (profil et rôles ; mot de passe, double authentification et sessions par Keycloak) ;
  réglages d'identité de la plateforme en lecture, sans secret. Restent à trancher : catalogue autorisé par le
  commerçant (MCH-06), administrateurs du commerçant (MCH-08), demande d'annulation de vente par le superviseur (SUP-08). Limites consignées (08/12/2026) : la plateforme ne lit que ses propres lignes d'audit, la lecture croisée des partenaires revient à la mission P (OP-N286, ADR-327) ; le compte SMS par partenaire n'existe pas (OP-N287) ; MCH-06, MCH-08 et SUP-08 sont à reposer au porteur (OP-N288).
- **Back-office, thème clair ou sombre (mission 14j, demande du porteur du 08/12/2026)** : chaque personne choisit
  l'apparence du back-office (système, clair ou sombre) ; par défaut, celle de l'ordinateur. Le réglage est dans Mon
  compte (section « Apparence », que la maquette COM-07 ne prévoyait pas) et s'applique tout de suite, sans rechargement
  ni flash au chargement. Préférence gardée dans le navigateur (cookie non sensible), sans ajout au contrat ni script
  ajouté à la politique de sécurité (CSP) ; couleurs sombres de `tokens.json`, contraste vérifié dans les deux thèmes,
  QR toujours sur fond blanc ; libellés dans les cinq langues.
- **Back-office, finition (mission 14k, qui absorbe la 14l ; décisions du porteur des 08 et 09/12/2026)** :
  (A) pages des écrans ajoutés aux maquettes v2.1 par l'audit de complétude du 07/12/2026 dont les opérations existent
  déjà au contrat : administrateurs de la plateforme (PLT-10), dette du guichet (PLT-11), administrateurs et postes de
  personnalisation (OPE-13), identifications des clients (OPE-15, ORG-21), rapprochement (OPE-16, ORG-22), règles de
  frais (OPE-17), dépôts d'espèces en banque (ORG-23), portefeuille d'un festivalier (SUP-10), et actions du détail d'un
  terminal (levée du numéro `waiveSeqGap`, import du journal `importDeviceJournal`, SUP-04), et choix, par
  l'organisateur, de la configuration de paiement (Wave, Orange Money, carte) utilisée par chaque événement, au lieu
  de la seule configuration par défaut ; deux configurations du même moyen se distinguent dans les listes (titulaire,
  nom de la référence, auteur, dates) ;
  (B) tout le back-office s'affiche en espagnol, italien et portugais comme en français et en anglais (textes des
  écrans, libellés du menu, valeurs d'énumération, pages de connexion et messages d'erreur, y compris un message propre
  à chaque code d'erreur du contrat au lieu de « Erreur CODE ») ; depuis le 09/12/2026, aucun texte nouveau n'échappe
  aux cinq langues (dette figée, qui ne fait que baisser) ;
  (C) journal d'audit : le détail d'une ligne s'ouvre dans un panneau lisible (avant et après comparés champ par champ,
  champs modifiés mis en évidence) au lieu d'être déplié dans la cellule du tableau ; ses filtres (acteur, action, type
  et objet, dates) se choisissent dans des listes ;
  (E) le formulaire des configurations (plateforme, partenaire, organisateur) est guidé : on choisit un réglage dans
  la liste de ceux qui existent à ce niveau, avec son explication ; sa valeur se saisit selon sa nature (liste, montant
  dans la devise, nombre borné, oui/non), avec le défaut, la valeur héritée et le plafond affichés, au lieu de taper une
  clé, un type et une valeur que l'API refuse si la clé n'est pas au catalogue ;
  (D) partout, un champ dont la valeur appartient à un ensemble connu se choisit dans une liste au lieu d'être tapé :
  pays, devise, fuseau horaire, clé de réglage, valeurs d'énumération, et les identifiants (événement, organisateur,
  commerçant, lot, point de vente, profil, contrat, personne…) tirés des lectures existantes ; inventaire complet,
  écran par écran, chaque champ resté libre justifié.
  Contrat élargi de quatre lectures décidées par le porteur le 09/12/2026, pour les écrans qui n'en avaient pas :
  liste et retrait des administrateurs de la plateforme (retrait après réauthentification, jamais soi-même ni le
  dernier), liste des identifications des clients (partenaire, ou événement de l'organisateur ; 4 derniers caractères
  de la pièce seulement), liste des dépôts d'espèces d'un grand livre ; aucun autre droit élargi ; une liste ne montre
  que ce que la lecture rend au rôle.
  **Reports de la 14k (règle 3, consolidation du 09/12/2026)** :
  - Écarts acceptés : lectures élargies (ADR-330, OP-N297) ; plafond du relais à 256 Kio pour la seule opération
    `importDeviceJournal` (SUP-04 ; ADR-331, OP-N300 ; test de borne `apps/back-office/test/server/bff/route-write.test.ts` ;
    levé par un import par flux ou un dépôt direct, mission de recette ou du relais à proposer).
  - Points ouverts : OP-N298 (relecture native des traductions es, it, pt avant la production, mission de recette) ;
    OP-N299 (relecture humaine) ; OP-N301 (devise du plafond de remboursement en espèces au niveau partenaire : aucune
    source au contrat, montant en unités mineures de la devise de chaque événement ; à lever par un champ de devise au
    contrat ou une règle explicite).
  - Limite fonctionnelle (WP09, gardée par le porteur le 09/12/2026) : le numéro manquant d'un terminal (`waiveSeqGap`)
    est saisi à la main par le superviseur, aucune lecture ouverte ne le donne ; aucun droit élargi.
  - Décision du 09/12/2026 : `limit` hors plage sur `listKycVerifications` et `listCashDeposits` reste refusé en `400`
    par l'API ; la description du contrat (`openapi.yaml`) est alignée, sans changer le code.
  - **WP20, cohérence des écrans et des règles de l'API** (ajouté hors runtime par décision du porteur du 09/12/2026) :
    audit de tous les écrans (action proposée que l'API refusera à coup sûr, identifiant brut à la place d'un nom,
    refus mal expliqué) fait ; corrections fusionnées le 09/12/2026 (`a147cde53`) après relecture distincte. Décisions :
    table « action → rôles » des approbations comparée par un test au tableau de la SPEC §3.2 ; versement dont le
    bénéficiaire n'est pas dans les droits nets : bouton désactivé avec la raison, l'API reste juge ; aucun changement
    de contrat, aucun droit élargi. Détail : `docs/passation-bo14k/wp20-coherence-droits.md`.
    Limites restantes : OP-N302 (règles de l'API recopiées sans test de dérive, droits à versement sur une page).
  - **Fichiers à faire relire par une personne (règle 4)** : WP03 `packages/ledger-sql/migrations/0115_backoffice_finition.sql`
    (`revoke_platform_admin`, SECURITY DEFINER), `packages/ledger-sql/post-roles.sql` § 21,
    `apps/api/src/identity/users/platform-admins.service.ts` ; WP04 `kyc-list.service.ts`, `cash-deposit-list.service.ts`
    et leurs contrôleurs ; WP05 `create-admin-dialog.tsx`, `revoke-admin-dialog.tsx` ; WP06 portée de `grantRole`
    (`features/operator-admins/operator-admins-screen.tsx`) ; WP07 `features/identity-checks/*` et
    `features/cash-deposits/amount.ts` ; WP09 plafond du relais à 256 Kio ; WP13 `app/api/bff/[operation]/route.ts`,
    `app/auth/reauth/done/route.ts` (relais et réauthentification) ; WP15 `kyc-form.tsx`, `email-settings-form.tsx` ; WP20 `approvals/action-roles.ts`,
    `payouts/payout-roles.ts`, `staff/role-scope.ts`, `media/action-statuses.ts`, `config/settings-catalog.ts`.
- **Back-office, appels des stands, redevance et jours fermés (mission 14i, décision du porteur du 08/12/2026)** :
  le terminal d'un stand lance un appel que le superviseur prend en charge et clôt ; la plateforme suit la redevance
  par partenaire, devise et période, et la valide ou la bloque sans effet comptable (paiement hors système) ; elle tient
  les jours fermés par pays, sans effet sur les dates de versement avant la mission F.
- **Back-office, écrans manquants et partiels restants, back-office complet (mission 14m `back-office-ecrans-restants-01M9EW0F`, décisions du porteur du 09/12 et du 10/12/2026)** :
  (1) **Notifications (COM-08)** : rappels de clôture et escalades seulement (maquette v2.1) ; cloche, liste, lu ou non lu
  par personne, **plus e-mail et SMS** ; e-mail par les réglages d'e-mail existants du partenaire, SMS selon le compte SMS
  par partenaire (point 7) ; deux opérations à ajouter au contrat (lecture des notifications de la personne, marquage
  lu) ; au specify : quelles escalades, destinataires, préférences par personne, données personnelles envoyées (minimum) ;
  (2) **Portefeuilles de l'app bloqués (OPE-14)** : déblocage par `OPERATOR_ADMIN`, **à deux personnes** (demande puis
  approbation par une personne distincte) ; `ORGANIZER_ADMIN` **perd** ce droit. La contradiction entre le contrat
  (`ORGANIZER_ADMIN`, qui prime selon SPEC §0.3) et la SPEC 2.0 §3.4 (`OPERATOR_ADMIN`) est tranchée par le porteur en
  faveur de la SPEC 2.0 ; **écart de sécurité accepté au cadrage** (règle 1 : droit nouveau sur un portefeuille contesté,
  ADR-77) : ADR, point ouvert si une limite subsiste, test de non-élargissement (seul `OPERATOR_ADMIN`, seconde personne
  obligatoire), contrat ou SPEC corrigé pour lever la contradiction ;
  (3) **Annulation hors délai (SUP-08)** : le stand demande l'annulation sur le terminal après le délai ; le superviseur
  voit la file des demandes et valide ou refuse depuis le back-office ; validation = écriture `REVERSAL` liée à la vente
  (G4, inverse exact) ; opérations à ajouter (demande côté terminal, liste et décision côté back-office) ; au specify :
  délai, qui demande, effet hors ligne, refus ;
  (4) **Catalogue du commerçant (MCH-06)** : opérations existantes, aucun droit nouveau ; lecture ; ajout et modification
  si l'organisateur a activé `merchant_manages`, sinon lecture seule (« catalogue géré par l'organisateur ») ;
  (5) **Administrateurs du commerçant (MCH-08)** : liste seule, l'organisateur gère, aucun droit d'écriture nouveau ; une
  lecture limitée à son commerce peut être ajoutée (si oui : écart de lecture consigné) ;
  (6) **Versements du commerçant (MCH-07)** : `MERCHANT_ADMIN` lit les versements dont il est bénéficiaire (montant,
  statut, date), jamais ceux des autres ; **élargissement de lecture accepté au cadrage** : ADR et test d'isolement ;
  (7) **Partiels** : compte SMS par partenaire (PLT-09, OP-N287, requis par le point 1) ; agrégats de la vue plateforme
  (PLT-01 : contrôles en cours, redevance, lecture agrégée à ajouter) ; tuile du solde du compte d'attente des anomalies
  (ORG-15, lecture à ajouter) ;
  (8) **Back-office complet (décision du porteur du 10/12/2026)** : la 14m sert aussi COM-06 (lecture croisée de
  l'audit par la plateforme, part écran de la mission P), OPE-12 (liaisons et remboursements de l'app, part écran de la
  mission H) et ORG-12 (code d'activation du caissier, part écran de la mission E), **avec la seule partie serveur
  strictement nécessaire à ces écrans** ; le reste de E, H et P reste dans ces missions (à recadrer au specify si une
  part serveur s'avère indissociable). Ces ajouts portent des écarts de sécurité possibles (accès de la plateforme aux
  données d'un partenaire, connexion du personnel) : soumis au porteur au specify, avant code ;
  (9) **Restes de la revue post-fusion de la 14k** : test de dérive des règles de l'API recopiées par l'écran et
  pagination complète des droits à versement (OP-N302) ; lecture de toutes les pages des configurations de paiement
  actives au choix de l'événement ; inventaire des champs étendu à tout le back-office (`src/components`, `src/app`,
  tout composant de saisie) ; tous les dialogues faits main passent par le piège de focus commun, avec une garde.
  Contraintes communes : contrat élargi par ajouts rétrocompatibles
  (`contract-baseline.json` avec décision du porteur, `x-roles`), cinq langues sans dette, listes de choix, inventaire des
  champs, accessibilité axe ; tout autre écart de sécurité soumis au porteur avant code (règle du porteur du 13/10/2026).
  **Consignation de la 14m (WP15, règle 3 de `CLAUDE.md`)** : écarts **OP-N303 à OP-N312** (ADR-332 à ADR-339) et
  **OP-N313 à OP-N315** (ADR-340), chacun avec son test de borne (`consignation-14m.spec.ts`). Décisions : annulation hors
  délai décidée par une seule personne du personnel réauthentifiée (OP-N303, 09/12) ; déblocage à deux `OPERATOR_ADMIN`
  (OP-N304) ; processus `notifier` avec copie de l'anneau de clés (OP-N305, OP-N308) ; secret SMS scellé par l'anneau SMTP,
  sans KMS (OP-N306, OP-N307) ; lecture de l'audit d'un partenaire par la plateforme (OP-N309) ; lectures élargies
  (OP-N310) ; code d'activation du caissier (OP-N311) ; livraison « au moins une fois » (OP-N312). **Point ouvert bloquant
  pour la production (OP-N313)** : aucun adaptateur SMS réel, donc tout processus qui charge `SmsModule`, API publique
  comprise, refuse de démarrer en production tant qu'un adaptateur réel n'a pas d'essai consigné (fournisseur à choisir par le
  porteur). Limites : secret SMS relu par `cashless_platform` et essai envoyé sous verrou de ligne (OP-N314) ; lien des messages
  vers l'écran des notifications, langue `fr` seule (OP-N315). Renforcements faits, sans dette : mot de passe géré de
  `cashless_notifier`, migration `0121`, empreinte du code du caissier liée à la personne. **Reports** : mission E
  (activation du caissier : recherche par `user_id`, comparaison à temps constant, limite d'essais en base (`attempts`),
  un seul code ouvert de 72 h ; aucune limite d'essais n'est codée en 14m), mission H (OPE-12 et portefeuilles hors
  événement), mission d'hébergement (KMS des secrets d'envoi, OP-N305, OP-N306, OP-N314), mission de recette (fournisseur SMS
  réel, relecture native). Variables de déploiement nouvelles : `CASHIER_CODE_HMAC_KEY`, `CASHLESS_NOTIFIER_PASSWORD`,
  `DATABASE_URL_NOTIFIER`, `NOTIFIER_BACKOFFICE_URL`.
- **Attribution de rôle par liste de choix** (demande du porteur du 08/12/2026, avancée de la 14k-14l, dans `main` le 09/12/2026) : la portée d'un
  rôle (organisateur, événement, commerçant) se choisit par son nom dans une liste tirée des lectures existantes, au
  lieu d'un UUID saisi à la main ; aucun droit nouveau, la liste ne montre que ce que la lecture rend au rôle.
- **Comptabilité et finances de l'événement au back-office** (besoin du directeur, transmis le 02/12/2026) : pour les
  partenaires et les organisateurs, relevés par partie, export comptable, rapprochement, droits à versement et
  versements, soldes restants, sessions de caisse, étapes de clôture, frais ; d'abord en lecture sur les routes servies,
  les écritures et les écrans touchés par C, F et G ensuite.
- **14n. Finition de la démonstration (décisions du porteur du 10/12/2026, après la 14m, avant la démo sur AWS)** :
  (1) **noms réalistes** des données de démonstration (fait dans la recette WP17 de la 14m) ; (2) **aucune mention de
  chantier** dans les écrans (« mission H », « bientôt », « arrive bientôt ») : textes retirés, écrans non servis masqués du
  menu ; un avertissement utile reste sans la mention de mission (redevance : « ne la payez pas aussi par un versement ») ;
  (3) **marque xaamga Ticket** dans le back-office (menu, pages de connexion et d'accès) et dans le thème Keycloak ;
  (4) **logos des moyens de paiement** : Wave, Orange Money (logo **Max it**), carte (CB, Mastercard, Visa), **UV**
  (logo « UV XAAMGA ») ; (5) **UV visibles** comme moyen et comme conversion partout où l'argent apparaît (recharges,
  relevés, grand livre de la plateforme) ; (6) **mode des PSP choisi par PSP hors production** (Stripe en mode test
  `sk_test_`, Wave et Orange Money simulés ; **PayDunya écarté de cette version**, décision du porteur du 10/12/2026, adaptateur gardé), clés de test dans le coffre (Secrets Manager sur
  AWS, fichier privé hors dépôt en local) ; production inchangée (tout réel, refusé sans essai consigné). Aucun paiement
  réel en démo.
  **Amendé le 10/12/2026 (porteur, ADR-345, OP-N321)** : faute de clés de test, la démo locale branche **Stripe et Wave en
  réel** (clés de production de Xaamga Ticket, coffre fichier hors dépôt) pour prouver les connexions ; essais sans paiement
  (page de paiement créée puis abandonnée) ; la simulation de paiement ne vaut plus que pour les PSP simulés. Levé par
  l'hébergement AWS avec des clés de test.

- **Dette du guichet lue par la plateforme (décision du porteur du 11/12/2026, ADR-350)** : l'écran PLT-11 lit la dette
  d'un grand livre par le partenaire choisi ; le passage en créance depuis le back-office reste à ouvrir (OP-N237).
- **Configuration de l'organisateur réglée par le partenaire (décision du porteur du 11/12/2026, ADR-349)** : toutes les
  clés du niveau organisateur sont publiées par le partenaire ; l'organisateur les consulte. Le niveau événement ne change
  pas (l'organisateur y garde ses réglages de festival).
- **Identifiants PSP saisis dans le back-office (décision du porteur du 11/12/2026, ADR-348)** : à la création d'une
  configuration PSP, l'administrateur du partenaire saisit les identifiants du fournisseur (et le titulaire des fonds
  dans une liste) ; l'API les dépose dans le coffre et garde la référence. Écart de sécurité consigné (OP-N323 : transit
  du secret, droit de création dans le coffre) ; levée par l'hébergement et la connexion du personnel.
- **Qui paie les frais PSP (décision du porteur du 11/12/2026, ADR-347)** : `psp_fee_bearer` est un élément du
  contrat partenaire–organisateur (ADR-391) : le partenaire le propose, l'organisateur l'accepte ou le refuse sans le
  modifier, donc il ne peut toujours pas imputer les frais au partenaire ni aux festivaliers de lui-même.
- **Création des comptes du personnel par le back-office (décision du porteur du 10/12/2026, hors mission, « pour aller
  plus vite »)** : un administrateur (plateforme, partenaire, organisateur) crée le compte de connexion d'une personne
  depuis « Personnel » (nom, e-mail ou téléphone), sans passer par la console Keycloak ni saisir `iss`/`sub`. L'API crée le
  compte Keycloak par un compte de service limité à « gérer les utilisateurs » du royaume, puis enregistre la personne ;
  **mot de passe provisoire affiché une seule fois** (à changer à la première connexion), jamais conservé (écriture
  idempotente non rejouable). Remise par **WhatsApp** dès qu'un modèle dédié est approuvé par Meta (le modèle des codes de
  vérification n'est pas détourné). Nouvelle opération du contrat, rétrocompatible (accord du porteur). Risque consigné :
  le secret du compte de service permet de créer ou modifier tout compte du royaume (ADR-346, OP-N322 ; levée par la
  mission « connexion du personnel » et l'hébergement : permissions fines, coffre, invitation).
- **W. WhatsApp réel par l'API Cloud de Meta (décision du porteur du 10/12/2026, après la 14m)** : (1) adaptateur réel
  derrière le port `OtpProvider` existant (`customer-auth/otp-providers.ts`, place WhatsApp de la chaîne ADR-66/ADR-229) :
  modèle d'authentification Meta (bouton « copier le code », code ≤ 15 caractères, validité 10 min par défaut) ; numéro
  sans WhatsApp (131026) = bascule immédiate au SMS principal ; (2) **WhatsApp ajouté comme canal des notifications
  COM-08** (rappels de clôture et escalades) par le processus `notifier`, avec un **compte WhatsApp unique de la
  plateforme** (pas un par partenaire) et un modèle « utility » ; le SMS par partenaire (PLT-09) reste, toujours
  factice ; (3) **webhook public signé** des statuts Meta (`sent`, `delivered`, `read`, `failed`) : ajout rétrocompatible
  au contrat (GET de vérification par `hub.verify_token`, POST signé `X-Hub-Signature-256` = HMAC-SHA256 du corps brut
  avec le secret de l'app, comparaison à temps constant, corps stocké brut, doublons ignorés : Meta réessaie 7 jours) ;
  l'accusé `delivered` alimente `onDelivery` de la chaîne du code ; (4) secrets (jeton d'utilisateur système,
  secret de l'app, jeton de vérification, `phone_number_id`, identifiant WABA) par variables d'environnement, jamais dans
  le dépôt ; aucun numéro ni code journalisé ; (5) garde de production comme la 12b-1 : refus en production jusqu'à
  l'essai réel consigné (`PRODUCTION_ENABLED_SERVICES`), une commande d'essai ; faux gardés pour les tests, aucun appel
  réseau en test (serveur local simulant les réponses documentées). Limites connues : numéro de test du compte
  développeur (destinataires à déclarer chez Meta), modèles à faire approuver par Meta, jeton temporaire à remplacer par
  un jeton d'utilisateur système. Documentation : `developers.facebook.com/documentation/business-messaging/whatsapp/`.
  **État (mission W réalisée sur `feat/whatsapp-meta`)** : adaptateur réel `whatsapp/` derrière `OtpProvider`, canal
  `WHATSAPP` du `notifier` (migration 0122, ADR-343), webhook public signé `/webhooks/whatsapp` (ajout rétrocompatible au
  contrat, ADR-341), variables `WHATSAPP_*`, commande d'essai `whatsapp` (sans envoi par défaut), garde de production
  (`whatsapp` hors `PRODUCTION_ENABLED_SERVICES`). Limites OP-N316 à OP-N320 (ADR-342) : accusés en mémoire du processus,
  jeton d'environnement, numéro de test, livraison « au moins une fois », **OP-N313 non levé** (SMS toujours factice).
- Personnel (demande du porteur du 11/12/2026) : l'écran Personnel couvre tous les rôles d'administration ; un
  `PLATFORM_ADMIN` choisit un partenaire et crée son administrateur ; `OPERATOR_ADMIN` attribue aussi `PERSONALIZER`.
- AS. Activité simulée de démonstration (besoin du porteur du 11/12/2026) : base dédiée remplie par un générateur à
  **horloge simulée** (environ 6 mois, 8 événements à différents stades, 250 festivaliers, 1 500 ventes), **toutes les règles du système respectées** : opérations par les routes de l'API et les fonctions
  de la base, aucun INSERT direct dans le grand livre ni date corrigée après coup (grand livre immuable, tolérance
  d'horloge de 120 s, §9.6) ; PSP simulés seulement ; données personnelles fictives ; refus en production (règle 2).
  La base de l'API partagée n'est pas touchée ; bascule à la demande du porteur.
- CP. Charte performance et sécurité (demande du porteur du 18/12/2026) : meilleures pratiques par domaine, état du projet
  et priorités, dans `docs/10-charte-performance-securite.md` (proposée, à valider). Robustesse de l'API
  face à une coupure de PostgreSQL : faite (ADR-396). Lots non démarrés : banc de charge et mesures (§15), limite de débit
  générale.
- K. Profil de l'utilisateur (besoin du porteur du 02/12/2026) : date de naissance, sexe, téléphone vérifié, adresse,
  photo facultative ; amende la minimisation de la SPEC 2.0 §13.5 (ADR à écrire) ; après I ; avis du juriste avant la
  production.

Points de sécurité à soumettre au porteur au plan de chaque mission (règle du 13/10/2026) :
`CHANGEMENTS-PRODUIT-SPEC-2.0.md` §7.4 (C : `CASH_DEPOSIT` à deux retiré ; D : compte exigible retiré ; E :
`vendor_pin_mode` par le commerçant seul ; F et H : confirmations par le système, achat direct remboursé hors système,
plafond de l'app dépassable, compte de l'app jamais anonymisé). **Aucun mode de l'app autre que `NONE` en production sans
l'avis écrit du juriste (OP-B3).** La mission 11c n'est pas reprise en l'état (refondue dans B et C).

## 9. Notes non classées

- **Points ouverts non bloquants pour le code mais bloquants pour la production** : OP-N3 (taxes, SYSCOHADA),
  OP-N11 (région AWS), OP-N12 (conservation) ; OP-N13 (algorithme de signature) à vérifier par l'agent. (POINTS_OUVERTS §2)
- **Actions préalables du porteur du projet** : validation de la puce sur de vrais bracelets et campagne de mesure NFC
  **avant le code de l'app terminal** (actions 1 et 2) ; accès de test PSP (action 11) ; devis OTP (action 10). (POINTS_OUVERTS §7)
- **Décisions de cadrage (7 octobre 2026)** : le découpage Spec Kitty couvre toute la V1 ; aucun code applicatif
  n'existe avant la première mission (un premier essai écrit hors Spec Kitty a été supprimé) ; la validation de la
  puce et la campagne NFC (actions 1 et 2) ne sont pas faites, donc la mission « app terminal » vient en dernier,
  avec cette condition préalable.
- **Environnement local** : PostgreSQL 17 installé, pgTAP et `pg_prove` absents ; Docker absent ; Flutter présent.
