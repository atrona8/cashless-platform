# Description produit — orientée fonctionnelle

> Statut de complétude : voir `06-docs-status.md`. Dernière mise à jour motivée par :
> initialisation du 07/10/2026 (à partir de `PRD.md`, lui-même tiré de `SPECIFICATION.md` v1.2) ; 21/10/2026 :
> domaine « Terminaux et encaissement », identité et enrôlement des terminaux (mergée le 21/10/2026).
> 23/10/2026 : état du projet (5 missions fusionnées, mission 5b en implémentation).
> 26/10/2026 : mission 5b relue (14 lots approuvés). 27/10/2026 : mission 5b acceptée et mergée le 26/10/2026 sur `feat/terminaux-paiement-en-ligne`, dans `main` par la PR #6 le 27/10/2026 ; revue post-fusion faite (publiable avec réserves).
> 27/10/2026 : plan de la mission 6 « Recharges, caisses et PSP » finalisé (`recharges-caisses-psp-01M5YEBA`).
> 29/10/2026 : mission 6 relue (14 lots approuvés), acceptée et mergée sur `feat/recharges-caisses-psp`, dans `main` par la PR #8 le 29/10/2026.
> 30/10/2026 : plan de la mission 7 « Hors ligne : snapshots et lots » finalisé (`hors-ligne-snapshots-lots-01M645RN`).
> 05/11/2026 : mission 7 acceptée puis mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026 (21 lots sur 21 approuvés le 04/11/2026).
> 16/11/2026 : mission 9a « Remboursements des festivaliers » (`remboursements-01M7AG5V`) : review terminée (sept lots approuvés), acceptée le 16/11/2026 (`8cd5ae97`), dans `main` par la PR #15 le 16/11/2026. Plan finalisé le 13/11/2026. La mission 9b (versements, rapprochements, clôture) suit la 9a.
> 17/11/2026 : mission 9b « Versements, rapprochements et clôture » (`versements-rapprochements-cloture-01M7JT4G`) : review terminée le 17/11/2026 (14 lots approuvés) puis mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026. Plan finalisé le même jour ; ajouts au contrat validés par le porteur.
> 18/11/2026 : mission 11a « Durcissements serveur hérités » (`durcissements-serveur-01M7QAJD`) : relue le 19/11/2026 (14 lots sur 14 approuvés), acceptée le 19/11/2026, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`) (revue post-fusion PASS WITH NOTES). Lève OP-N60, OP-N76 (processus `vendor-pin`, appel signé avec anti-rejeu), OP-N79, OP-N116, OP-N137, OP-N140 (IBAN masqué et chiffré, `msisdn` masqué), OP-N141, OP-N145 et OP-N156, et prépare OP-N64 côté serveur (non levé), sans changer aucune route ; décisions du porteur des 18 et 19/11/2026 appliquées. Limites ouvertes OP-N150 à OP-N162 ; OP-N155 bloque la production (levée en 12b), OP-N153 est reportée en mission 13.
> 23/11/2026 : mission 9c « Remboursement partiel en espèces au guichet » (`remboursement-partiel-especes-01M84932`) : relue le 23/11/2026 (6 lots sur 6 approuvés), non acceptée, non fusionnée (code dans les lanes a à f ; lane `f` : toutes les lanes). Le festivalier, avec ou sans compte, récupère en espèces tout ou partie de son solde payé en gardant son bracelet, si le partenaire l'autorise et si l'organisateur l'active (refusé par défaut aux deux niveaux) ; seconde personne au-delà du seuil appliqué au cumul du jour **du portefeuille** (tous ses bracelets, décision du porteur du 23/11/2026, ADR-233 ; le plan disait par bracelet). Frais de remboursement à chaque rendu, espèces remises nettes ; crédits offerts et caution inchangés ; aucun code d'erreur nouveau. Limites consignées OP-N173 à OP-N184 (ADR-234), aucune ne bloque la production ni n'élargit un droit. **Dans `main` le 26/11/2026 par la PR #26 (`29ee220f`, CI verte).**
> 23/11/2026 : mission 10a « Serveur de l'app festivalier » (`serveur-app-festivalier-01M7WB69`) : relue le 23/11/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée (code dans les lanes ; lane `k` : toutes les lanes). Identification au guichet et révocation à deux personnes (`createKycVerification`, `revokeKycVerification`), rotation immédiate du secret des codes de rattachement et réémission par commande d'exploitation (OP-N47 levé, rôle `cashless_claimadmin`), `printed_number` et `pending_offline_notice` dans `/me`, chaîne d'envoi des codes WhatsApp, SMS principal, SMS de repli (faux refusés en production, OP-N120 reste ouvert jusqu'à la 12b). Limites : OP-N163 à OP-N169 ; `SPECIFICATION.md` §6.3 point 5 amendé le 23/11/2026.
> 25/11/2026 : mission 11b « Routes serveur du back-office » (`routes-backoffice-01M86KT6`), **relue le 25/11/2026 (11 lots sur 11 approuvés ; WP11 au cycle 2, `e32df355`, tout le code réuni dans la lane k), non acceptée, non fusionnée**. Le serveur sert maintenant, pour le back-office web (aucun écran livré : mission 11), 11 opérations : profil du personnel (`GET /staff/me`) et rôles autorisés de chaque opération (`x-roles`, 226 opérations annotées, 8 sans route restent sans `x-roles`, OP-N188) ; liste et détail des ventes de la portée (un administrateur de commerçant ne voit que les siennes) ; liste des anomalies et classement « traitée » avec motif, sans écriture d'argent, pour 10 types sur 23 ; recherche d'un bracelet (UID ou code imprimé), d'un portefeuille, et d'un festivalier par numéro exact (numéro masqué, 20 recherches par minute et par personne, trace sans le numéro, administrateurs de partenaire et d'organisateur et superviseur seulement) ; liste des modèles de téléphone et niveau NFC (`RECOMMENDED`, `TOLERATED`, `UNTESTED`) sur les terminaux, sans jamais refuser un enrôlement. Aucune écriture au grand livre. Limites consignées (OP-N185 à OP-N198, ADR-235 et ADR-236) : résolutions d'anomalie qui écrivent de l'argent reportées à la mission 11c ; ventes sans attribution invisibles de la liste ; nom de la plateforme fixe. Note aux équipes : `docs/passation-11b/note-equipes.md`. **Dans `main` le 26/11/2026 par la PR #27 (`825263fc`, CI verte après deux correctifs : droits des vues posés par `post-roles.sql` et non par la migration `0102`, `3503d364` ; deux faux positifs aléatoires de tests de la 11a, `9816a00f`).**
> 13/11/2026 : mission 8 dans `main` par la PR #12 (acceptée et consolidée sur feat le 12/11/2026). 12/11/2026 : review de la mission 8 terminée (25 lots sur 25 approuvés) ; documents recalés sur le code. 05/11/2026 : plan de la mission 8 « Passerelle locale de site » finalisé (`passerelle-locale-01M6NM1S`, planifiée) ; statut de la mission 7 corrigé (dans `main` par la PR #10).
> Le détail normatif de chaque règle est dans `docs/SPECIFICATION.md` (section citée entre parenthèses).
> 26/11/2026 : mission 12b-1 « Adaptateurs conformes aux documentations des fournisseurs choisis » (`adaptateurs-fournisseurs-choisis-01M8BXJA`), **plan finalisé le 26/11/2026, puis review du 27/11/2026 (13 lots sur 13 approuvés, recalé sur le code ; non acceptée, non fusionnée)**. Écrit, derrière les ports existants, les adaptateurs réels de Wave, PayDunya, Stripe (recharges), AWS Secrets Manager (identifiants des PSP), AWS KMS (clés des bracelets et des snapshots) et S3 Object Lock (copie des scellements), conformes à leur documentation publique, pour qu'il ne reste au porteur qu'à poser identifiants et clés puis à lancer un essai réel. Chaque adaptateur reste refusé en production jusqu'à son essai (liste dans le code, levée par une PR relue). PayDunya : la notification n'est qu'un signal, le crédit vient d'une relecture authentifiée (écart de sécurité consigné : OP-N199, ADR-238). **Rien n'a été essayé contre un vrai service et `PRODUCTION_ENABLED_SERVICES` est vide : aucune recharge en ligne n'est servie en production.** Orange Money hors périmètre (documentation derrière un compte Sonatel) ; remboursement d'un paiement non crédité hors plateforme (OP-N82).

## Vision
Un système de paiement fermé (cashless) multi-tenant pour festivals, concerts et lieux permanents : le festivalier
paie avec un bracelet NFC ou un QR code, même quand le réseau tombe, et le système tient une comptabilité exacte,
en partie double, de l'argent encaissé et dû à chaque intervenant (§1.1).

## Personas
| Persona | Objectifs | Frustrations actuelles |
|---|---|---|
| Festivalier (`CUSTOMER`, ou anonyme) | Payer vite, connaître son solde | Files d'attente aux caisses, solde non dépensé perdu à la fin (ADR-302) |
| Vendeur (`VENDOR`) | Encaisser en une seconde, même sans réseau | Terminal qui refuse quand le réseau tombe |
| Caissier de guichet (`CASHIER`) | Recharger, poser et rendre une caution, remplacer un bracelet | Erreurs de caisse, contrôle à deux personnes lourd |
| Commerçant (`MERCHANT_ADMIN`) | Être payé de toutes ses ventes, hors ligne comprises | Ventes hors ligne contestées, relevés incomplets |
| Organisateur (`ORGANIZER_ADMIN`, `SUPERVISOR`) | Configurer l'événement, maîtriser le risque hors ligne, clôturer | Clôture longue, écarts entre caisses, PSP et ventes |
| Partenaire cashless (`OPERATOR_ADMIN`) | Fournir bracelets et terminaux à plusieurs organisateurs, isolés entre eux | Données mélangées, clés de bracelets exposées |
| Plateforme (`PLATFORM_ADMIN`) | Superviser les partenaires, percevoir la redevance | Visibilité sur l'ensemble |

*(Frustrations déduites du contexte : la spécification décrit les exigences, pas les irritants actuels.)*

## Périmètre fonctionnel actuel
Au 27/10/2026, six missions sont fusionnées dans `main` : 1 (grand livre), 2 (identité, rôles, double validation),
3 (configuration, parties, événements), 4 (bracelets NFC), 5a (identité et enrôlement des terminaux) et 5b
(encaissement en ligne, PR #6 : contrat d'API, vendeurs et sessions par PIN, catalogue versionné, paiement par
bracelet et par QR, annulation à deux voies, OP-N74 levé, preuves de bout en bout ; latence du paiement par bracelet
en CI p95 ≈ 29 ms, p99 ≈ 32 ms). Revue post-fusion de la 5b : publiable avec réserves (mineurs de test et de
consignation). La mission 6 (recharges, caisses et PSP) est mergée, dans `main` par la PR #8 le 29/10/2026 ; la mission 8 (passerelle locale) est mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026 ; la mission 6b (adaptateurs PSP réels et coffre des secrets) et les missions 9 à 13 sont planifiées (`PROMPTS-A-ENVOYER.md`) ; la mission 7 (hors ligne : snapshots et lots) est mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026 (21 lots sur 21 approuvés le 04/11/2026).

### Grand livre et moteur d'écritures
- Description : comptabilité en partie double par pool d'argent ; un seul point d'écriture (`post_transaction`) ;
  calculs entiers des frais, taxes et partages ; erreurs métier stables (§5).
- Statut : ✅ mergée le 08/10/2026 (14/14 WP, acceptée) — moteur d'écritures (26 types, matrice des statuts, idempotence par clé), migrations `0001`/`0002`,
  CI complète, garanties transverses de l'API (S21, problem+json, isolation, `X-Request-Id`, langue) ; scénario de
  référence rejoué au centime près jusqu'à `CLOSED`/`LOCKED`
- Mission(s) associée(s) : `fondations-grand-livre-01M4AY8M` (Fondations du grand livre et de l'API)

### Configuration, contrats et détenteur du guichet
- Description : cascade versionnée plateforme → partenaire → organisateur → événement → commerçant, bornée par
  le profil de législation ; contrats ; détenteur du guichet par événement (§4.4 ; l'argent en banque et chez les PSP est à la plateforme). La mission couvre aussi
  l'organisation des parties (partenaires, organisateurs, commerçants, participations, points de vente), les
  profils de législation (gérés par la plateforme), les règles de frais des quatre flux, la création du grand livre
  d'un événement et le passage de ses statuts, par l'API du back-office (sans écran).
- Statut : ✅ mergée le 13/10/2026 (13/13 WP, acceptée, squash `d9e3779` ; dans `main` par la PR #2, CI verte) — migrations `0007`-`0009`, rôle de base `cashless_platform`, 48 opérations back-office servies,
  cascade versionnée avec bornes, grand livre ouvert à la création de l'événement, passages de statut (`LIVE` à deux),
  scénario de référence rejoué sur une configuration construite par l'API
- Mission(s) associée(s) : `configuration-parties-evenements-01M4GCJ9` (Configuration, parties et événements)

### Portefeuilles, identification et plafonds
- Description : portefeuille séparé du bracelet, crédits payés et offerts, plafonds réglementaires, identification
  au guichet, plusieurs devises, règles du réseau limité (§6).
- Statut : 📋 planifié
- Mission(s) associée(s) : à définir

### Bracelets NFC
- Description : format B, mot de passe par bracelet dérivé par KMS et stocké chiffré, personnalisation, lecture
  avec détection de copie, lots, cycle de vie, code de rattachement imprimé, caution (§7).
- Statut : ✅ mergée le 16/10/2026, dans `main` par la PR #3 avec CI verte (20/20 WP relus, WP20 au cycle 9 ; acceptée le 15/10/2026, matrice 46/46 avec réserve OP-N61).
  Livré : bibliothèque de format en TypeScript et en Dart (mêmes vecteurs du kit) ; quatre processus à droits séparés
  sur les clés et une commande d'administration ; rôles de base distincts ; migrations `0010`-`0020` (0020 au correctif post-fusion n° 1) ; 27 opérations
  d'API ajoutées (clés à deux, lots et codes imprimés, personnalisation, mot de passe pour le terminal, lecture,
  activation, caution, restitution, remplacement, espèces dues, remise en stock, perte, liste noire, rattachement par
  code, consultation anonyme) ; contrôle quotidien des mots de passe. Limites : service de clés, identité du terminal
  et identité du festivalier sont des faux qui refusent la production (OP-N41 à OP-N43) ; caution en espèces et espèces
  dues répondent `409` tant que la mission des caisses n'existe pas (ADR-89) ; le guichet de retour n'enchaîne pas les
  étapes (ADR-91, à trancher)
- Mission(s) associée(s) : `bracelets-nfc-01M4TD3W` (Bracelets NFC : format, clés, lots, cycle de vie)

### Terminaux et encaissement
- Description : caisse à catalogue, TPE clavier, guichet de recharge ; enrôlement sans MDM ; paiement QR ;
  recharges, remboursements (§8).
- Statut : ✅ identité et enrôlement des terminaux : mergée le 21/10/2026 (18/18 WP, acceptée), dans `main` par la
  PR #4 le 22/10/2026 avec CI verte, correctif post-fusion n° 1 compris (empreinte des codes illisible par l'API,
  jeton d'appareil de 15 min au plus en production). Livré : code d'enrôlement à usage unique (événement et choix « téléphone personnel »
  obligatoires), enrôlement sans compte avec attestation (Android 12+ ; iOS par App Attest, limite OP-N64), certificat
  client, jeton d'appareil lié et signature de chaque requête exigés ensemble sur toute route de terminal (dont celles
  de la mission « Bracelets NFC »), rafraîchissement à usage unique (grâce de 60 s, OP-N65), configuration et
  battement de cœur, back-office des terminaux (liste, fiche, suspension, réactivation, révocation par une personne) ;
  dettes de base de la mission 4 levées (OP-N44, N50, N54, N59, N62, N63) et OP-N42. Limites : autorité des terminaux
  et signataire des jetons en faux, refusés en production (OP-N73, mission 7) ; pas de limite en amont de l'enrôlement
  (OP-N72, mission 13). Encaissement (vendeurs, catalogue, paiement, QR) : ✅ mergée le 26/10/2026 sur `feat/terminaux-paiement-en-ligne`, dans `main` par la PR #6 le 27/10/2026 (mission 5b ; limites OP-N76 à N80 consignées ; identification au guichet livrée par la mission 10a, relue le 23/11/2026, non fusionnée) ; app terminal
  conditionnée à la validation NFC sur vrais bracelets
- Mission(s) associée(s) : `identite-enrolement-terminaux-01M52R6H` (Identité et enrôlement des terminaux) ;
  `terminaux-paiement-en-ligne-01M52QB9` (encaissement en ligne, mergée le 26/10/2026 sur `feat/terminaux-paiement-en-ligne`, dans `main` par la PR #6 le 27/10/2026)

### Hors ligne et passerelle locale
- Description : snapshot signé, plafonds hors ligne, lots numérotés, conflits, passerelle locale qui prend
  l'autorité de débit pendant une coupure (§9, `sync_protocol.md`).
- Statut : côté serveur, ✅ mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026 (mission 7, 21 lots sur 21 approuvés le 04/11/2026)
  Livré par la mission 7 : politique hors ligne à trois portées (organisateur, événement, terminal) plafonnée par le partenaire,
  avec le risque maximal affiché ; snapshots signés `FULL` ou `DELTA` (60 s après un changement, 5 s après un blocage,
  mots de passe chiffrés pour le seul terminal) ; lots de 500 opérations au plus, une transaction par opération, sans
  double écriture ; conformité du terminal, part non couverte portée par le compte d'attente `S-ATTENTE` avec une
  anomalie ; trous de numéros levés à deux ; import à deux du journal d'un terminal révoqué ; vendeur hors ligne par sa
  session ouverte en ligne (12 h), sans connexion hors ligne ; le terminal consulte ses numéros
  (`GET /device/seq-status`) et le back-office voit la remontée des terminaux d'un événement
  (`GET /events/{event_id}/device-sync-status`). Un lot de 500 opérations se traite en 43 s environ (p95 mesuré sur le
  poste de développement, seuil 60 s) et un `FULL` de 50 000 bracelets se produit en 28 s. **Aucune recharge espèces hors ligne** (décision du
  porteur du 30/10/2026) : un `TOPUP_CASH` porté par un lot est rejeté seul, avec une anomalie qui porte le montant.
  Limite nommée : la signature des snapshots reste en faux (KMS simulé) jusqu'à la mission 12b, refusée en production,
  donc aucun snapshot servi en production avant 12b (OP-N41, OP-N73 restent ouverts). Dettes de droits levées par la
  mission : OP-N57, OP-N58, OP-N68, OP-N69, OP-N75. Limites nommées ouvertes : OP-N89 à OP-N98, dont un changement
  ordinaire de snapshot visible en 60 s plus la boucle (OP-N98). Réserve : le câblage des refus « grand livre verrouillé »
  et « date limite de synchronisation dépassée » n'est prouvé qu'en test de fonction pure. 
  **Passerelle locale : ✅ mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026 (mission 8, 25 lots sur 25 approuvés le 12/11/2026).** Livré
  `feat/passerelle-locale` : une passerelle de site (`apps/gateway`,
  base PostgreSQL locale à schéma réduit) devient la seule autorité de débit de l'événement pendant la coupure, puis rend l'autorité au
  central sans perte ni double écriture ; bascule demandée par un admin, avec le lien (jamais prise par la passerelle) ; 16 opérations
  servies avec les formats du central ; recharges espèces, activations et cautions sur une session de caisse ouverte au central avant la
  bascule ; rendu avec continuité vérifiée ; reprise forcée à deux si la passerelle est perdue ; passerelle de secours `STANDBY` ;
  routes `/edge/*` et `debit-authority` au central, rôle de base `cashless_edge`, contrat inchangé pour les équipes clientes (ajouts
  facultatifs sous `/edge/*` et sur `Problem`, 167 chemins et 202 opérations inchangés) ; purge des secrets à la clôture ou à deux
  personnes, versée au central avant la destruction ; image Docker et procédure d'exploitation. Limites nommées (OP-N100 à OP-N119, dont OP-N117
  et OP-N119 levés ; ADR-155 à ADR-187) : clés de la passerelle simulées jusqu'à la
  mission 12b, donc la passerelle n'est pas utilisable en production avant ; ventes `EDGE_ONLINE` bornées au rejeu ; jetons d'appareil
  de la passerelle sans rotation ; jeton de personne expiré toléré 12 h ; inscription par une personne ; recharge espèces à signaler au
  juriste. Détail : `kitty-specs/passerelle-locale-01M6NM1S/docs/`.
- Mission(s) associée(s) : `hors-ligne-snapshots-lots-01M645RN` (Hors ligne : snapshots et lots, ✅ mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026) ; passerelle : `passerelle-locale-01M6NM1S` (Passerelle locale de site, ✅ mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026)

### Argent réel : PSP, caisses, rapprochements, versements
- Description : Wave, Orange Money, carte (PayDunya, Stripe) ; sessions de caisse ; rapprochements ; versements
  manuels à deux personnes (§11).
- Statut : caisses, recharge en espèces, recharge PSP (demande, notification authentifiée, interrogation, expiration),
  carte (3-D Secure, plafond par carte et par jour, contestations, contestation tardive et déblocage à deux) et dépôt en
  banque : ✅ mergée, dans `main` par la PR #8 le 29/10/2026 (mission 6 ; OP-N49 levé). Limites
  consignées : PSP et coffre des secrets en faux, refusés en production, donc aucune recharge en ligne en production avant
  la mission 6b des adaptateurs réels (OP-N81, ADR-131) ; remboursement d'un paiement non crédité hors plateforme
  (OP-N82) ; reprise de la caution due après un arrêt du processus (OP-N85). Rapprochements et versements : 📋 planifié
  (mission 9b, après la 9a décrite ci-dessous).
- Adaptateurs réels des fournisseurs choisis (mission 12b-1, **relue le 27/11/2026, code livré, jamais essayé en réel**) : recharges par Wave, PayDunya (notification traitée comme un signal, crédit après relecture authentifiée, carte sans preuve 3-D Secure reçue mais non créditée) et Stripe (carte, 3-D Secure strict : seul « authentifié » crédite ; litige relu ; éligibilité Sénégal à vérifier par le porteur) ; identifiants dans AWS Secrets Manager ; clés sur KMS ; copie des scellements sur S3 (10 ans). Orange Money : hors périmètre. Aucune recharge en ligne en production avant l'essai réel de chaque service.
- Mission(s) associée(s) : `adaptateurs-fournisseurs-choisis-01M8BXJA` (Adaptateurs conformes aux documentations des fournisseurs choisis, 🔎 relue le 27/11/2026, non fusionnée)
- Mission(s) associée(s) : `recharges-caisses-psp-01M5YEBA` (Recharges, caisses et PSP, 14 lots approuvés, acceptée et mergée le 29/10/2026 sur `feat/recharges-caisses-psp`, dans `main` par la PR #8 le 29/10/2026)
- Remboursements des festivaliers (mission 9a, **implémentée, acceptée le 16/11/2026 (`8cd5ae97`), dans `main` par la PR #15 le 16/11/2026**) : demande de remboursement du solde payé vers Wave ou Orange Money (numéro vérifié ou autre numéro sous contrôle du titulaire), circuit à deux personnes au back-office, paiement fait hors système puis confirmé (`PAID` ou `FAILED`, ce dernier recrédite et est refusé à qui a proposé ou exécuté le remboursement), guichet de retour enchaîné (caution, crédits offerts, solde payé, espèces dues, restitution ; seconde personne exigée quand le cumul des espèces sorties dépasse le plafond). Un autre numéro exige un compte à identité vérifiée (sinon `422`) et le titulaire reçoit son code avec un lien. Dette consignée : OP-N124 à N126 et N128. Hors périmètre : demande créée par le back-office et virement (OP-N123), versements, rapprochements et clôture (mission 9b), remboursement par carte. Détail : `kitty-specs/remboursements-01M7AG5V/docs/`.
- Mission(s) associée(s) : `remboursements-01M7AG5V` (Remboursements des festivaliers, ✅ acceptée le 16/11/2026, dans `main` par la PR #15 le 16/11/2026)
- Versements, rapprochements et clôture (mission 9b, **implémentée, mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026**) : clôture d'un événement par sept étapes ordonnées avec aperçu (droits de place, frais du partenaire, redevance, régularisation, casse, cautions acquises, crédits offerts), passage jusqu'à `CLOSED` puis verrouillage des grands livres ; lot de versements préparé par un administrateur et validé par un second (montant borné par le droit net), export CSV, paiement hors système puis confirmation ; import CSV des relevés et rapprochement automatique puis manuel ; réclamations tardives à deux ; demande de remboursement créée par le back-office (virement, OP-N123) ; scellement des grands livres toutes les 5 minutes (huit travailleurs du processus `maintenance`) avec copie externe simulée (refusée en production), contrôles permanents et alertes (sans envoi réel avant la 12b) ; relevés des parties (API et CSV) et export comptable configurable. Lève OP-N123, N124, N126, N128, N130 et N147. Détail : `kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/`.
- Modèle d'argent unique (mission MU `modele-unique-01MAMQCC`, ✅ **fusionnée dans `main` le 26/12/2026 par la PR #87 (`5dd92410b` ; squash `32a1fdfd7`, 16 lots)**) : tout l'argent en banque et chez les PSP est à la
  plateforme, sans second modèle (ADR-407). Nouveau : deux administrateurs de la plateforme enregistrent le virement d'un PSP vers la
  banque, jamais au-delà du solde du PSP (ADR-429). Tout résultat de versement est à deux personnes (ADR-397).
- Mission(s) associée(s) : `versements-rapprochements-cloture-01M7JT4G` (Versements, rapprochements et clôture, ✅ mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026)
- Alignement sur la SPEC (mission AL `alignement-spec-01MAR4RK`, ✅ **dans `main` par la PR #89 le 29/12/2026 (`10684d361`)** ; revue post-fusion PASS WITH NOTES (23 lots)) :
  deux administrateurs du partenaire **résolvent les écarts hors ligne** (montant calculé par le système, rien n'est
  saisi), ce qui permet de clore l'événement ; les **frais d'activation** et la caution prise sur le solde sont prélevés
  sur le premier crédit payé, et un crédit trop faible est refusé avec le minimum ; chaque vendeur peut être **habilité
  point de vente par point de vente** ; le partenaire règle **son compte SMS** si la plateforme l'autorise ; le
  commerçant lit ses **ventes par article et par taux** ; la casse destinée au partenaire est partagée selon le contrat ;
  la base refuse une annulation qui n'est pas l'inverse exact et une écriture de versement sans son ordre. Limites
  ouvertes : OP-N407 à OP-N435 ; fichiers P1 relus par une personne selon le porteur (29/12/2026), P2 à P4 non confirmés. Détail :
  `kitty-specs/alignement-spec-01MAR4RK/docs/`.
- Correction d'une recharge en espèces (mission RE `annulation-recharge-especes-01MB1AQJ`, ✅ consolidée le 30/12/2026 (`f319cb91e`), 8 lots, dans `main` par la PR #93 le 30/12/2026 (`04edb15a9`)) : au guichet, le
  caissier corrige un montant trop grand ou annule la recharge, devant le festivalier et avec le code d'un superviseur. Tout
  est écrit en une fois ou pas du tout, et la caisse se ferme sans écart après un nouveau comptage. Le festivalier qui a un
  compte est prévenu dans l'application, par WhatsApp ou SMS. Limites : aucun envoi réel (OP-N455, OP-N457), rien après le
  départ du festivalier. Détail : `kitty-specs/annulation-recharge-especes-01MB1AQJ/docs/`.

### Cycle de l'événement et clôture
- Description : statuts `DRAFT` à `CLOSED`, conditions de clôture vérifiées par la base, droit de place, casse
  réversible, contrôles permanents, relevés et export comptable (§12).
- Statut : ✅ mergée, dans main par la PR #18 le 18/11/2026 (mission 9b : 14 lots, acceptée le 17/11/2026, squash `b4b81d8c`)
- Mission(s) associée(s) : `versements-rapprochements-cloture-01M7JT4G` (étapes de clôture, passage jusqu'à `CLOSED`, verrouillage, réclamations tardives, scellement, contrôles, relevés et export comptable ; ✅ mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026)

### App festivalier
- Description : compte par téléphone vérifié, solde et historique, recharge, paiement QR, rattachement, perte,
  remboursement ; consultation anonyme du solde par code (§8.5).
- Statut : 📋 planifié
- Mission(s) associée(s) : à définir
- Remboursements (demande, suivi, décision du titulaire) : mission 9a `remboursements-01M7AG5V`, ✅ acceptée le 16/11/2026, dans `main` par la PR #15 le 16/11/2026 ; les sept routes sont servies dans `main`.

### Back-office web
- Description : interfaces plateforme, partenaire, organisateur, commerçant ; double validation par demande puis
  approbation (§1.2, §3.2, §10.4).
- Statut : ✅ acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves ; premier lot, lecture d'abord, démonstration le 04/12/2026 : application
  `apps/back-office` (Next.js, relais côté serveur, jetons jamais dans le navigateur), connexion par Keycloak
  auto-hébergé, menus selon les rôles (`x-roles`), événements, ventes, anomalies (classement, seule écriture),
  recherche, terminaux et modèles, demandes à deux personnes en lecture, et **finances de l'événement en lecture**
  (relevés, soldes restants, caisses, versements, rapprochement, export comptable ; besoin du directeur). Français et
  anglais. Contrat inchangé. Écritures à deux personnes au second lot.
- Mission(s) associée(s) : `back-office-web-01M8W82D` (Back-office web, premier lot) ; détail :
  `kitty-specs/back-office-web-01M8W82D/docs/`
- Second lot (mission 14b `back-office-ecritures-01M90MS5`, ✅ **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion, pas encore dans `main`**) : écritures à deux personnes depuis le back-office (décider les demandes, agir sur terminaux et bracelets, identifier un festivalier, publier une configuration et configurer le PSP, importer un relevé et le rapprocher), authentification de moins de 5 min avant toute écriture, sessions durables en base dédiée, durée absolue de 12 h ; contrat inchangé ; limites : parcours Playwright et vérification Keycloak écrits, non exécutés ; démarrage en production refusé sans proxy de tête (`BO_TRUSTED_PROXY_HOPS` ≥ 1) ; OP-N246 points 1 à 3 bloquent la production (décision du porteur du 04/12/2026) ; détail : `kitty-specs/back-office-ecritures-01M90MS5/docs/`
- Refonte visuelle (mission 14c `back-office-maquettes-v2-01M95XY3`, 🔍 **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** ; plan `054790a2`, artefacts `ba94a7b2`, code dans la lane k) : le back-office prend (implémenté dans la lane k) l'apparence des maquettes PC v2 (barre latérale par profil avec entrées non servies grisées, barre du haut, composants communs, talon à deux signatures, piste des six étapes, montants en FCFA), carte des 62 écrans pour le porteur, thème Keycloak des pages de connexion ; aucune route ni dépendance nouvelle, contrat inchangé ; limites : captures Playwright et essai du thème Keycloak non faits (OP-N247, OP-N248), 62 écrans = 0 servi, 22 partiels, 40 manquants ; ADR-318 ; détail : `kitty-specs/back-office-maquettes-v2-01M95XY3/docs/`
- Écrans du partenaire et de la plateforme (mission 14d `back-office-prestataire-plateforme-01M96BW6`, ✅ **implémentée, revue terminée le 06/12/2026 (7 lots approuvés, lane-g `165e4daf`), non consolidée sur feat, non fusionnée ; ADR-319**) : partenaires, organisateurs, contrats plateforme–partenaire et partenaire–organisateur (nouvelles versions par demande à deux personnes), profils de législation (champs typés seuls, règles libres en lecture), clés des bracelets (métadonnées seulement, aucun secret ; nouvelle clé, rotation, retrait par demande à deux), position de trésorerie de la plateforme ; 10 écrans servis et 1 partiel (PLT-01 : position de trésorerie seule) sur des opérations déjà au contrat, 22 opérations de plus relayées par le back-office (73 au total), 9 routes, aucun secret de clé ; restes OP-N256 à OP-N261 (captures à produire, relecture humaine) ; détail : `kitty-specs/back-office-prestataire-plateforme-01M96BW6/docs/`
- Écrans de l'organisateur pour le cycle de l'événement (mission 14e `back-office-cycle-evenement-01M96NC3`, 🗓️ **implémentée, revue terminée (9 lots approuvés le 07/12/2026), acceptation et consolidation à venir, non mergée**) : création par assistant, vue d'ensemble (valeurs de l'API seules), réglages par onglets dont l'app festivalier, politique hors ligne (événement et terminal), clôture étape par étape (aperçu obligatoire, confirmation, réauthentification récente) ; libellé « Nom · identifiant abrégé » dans tout le back-office (nom lu seulement par une opération que le rôle peut déjà appeler) ; 7 écrans sur des opérations déjà au contrat, 14 opérations de plus relayées par le back-office (87 au total, `PATCH`/`PUT` amont sur 3) ; écrans nouveaux réservés à l'organisateur, liste et fiche d'événement inchangées pour les autres rôles ; restes de FR-013 et captures non produites consignés (OP-N263 à N270, dans la lane i) ; détail : `kitty-specs/back-office-cycle-evenement-01M96NC3/docs/`
- Mise en place, argent et écrans du partenaire (mission 14f `back-office-mise-en-place-argent-01M984P6`, ✅ **dans main (PR #46, avec la #45, fusionnée le 08/12/2026, `9663c5aa8`) ; relecture humaine OP-N280 à faire**) : l'organisateur prépare l'événement (commerçants, points de vente et catalogue, codes d'enrôlement à affichage unique, personnel et rôles, lots de bracelets), l'organisateur et le partenaire agissent sur l'argent (versements, relevés, export comptable), le superviseur ferme une session de caisse comptée, le commerçant gère ses vendeurs et leur PIN ; le partenaire règle ses clés d'événement et le mode de l'app, et dispose de trois écrans nouveaux (tableau de bord, compte d'envoi des e-mails avec e-mail d'essai, grand livre de l'app en lecture seule) ; réalisé : 20 écrans servis et 2 partiels (ORG-12, OPE-12), relais de 88 à 119 opérations, 5 opérations nouvelles de l'API réservées à `OPERATOR_ADMIN`, réauthentification récente exigée aussi par l'API sur le compte d'envoi ; écarts de sécurité acceptés par le porteur et consignés (anneau de clés au lieu du KMS pour le mot de passe SMTP, garde anti-SSRF incomplète, écritures du personnel gardées au relais seul : ADR-321 à 325, OP-N271 à N285) ; détail : `kitty-specs/back-office-mise-en-place-argent-01M984P6/docs/`
- Lectures et droits pour les écrans manquants (mission 14h `back-office-ajouts-contrat-01M99TK8`, 🗓️ **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptation et consolidation à venir, non mergée ; ADR-326 et 327, OP-N286 à N289 dans la lane i**) : le commerçant retrouve ses événements (nouvel écran « Mes événements », BO-14), son tableau de bord, ses ventes et ses relevés ; le superviseur lit les terminaux de son événement et ses vendeurs bloqués (lecture seule, déblocage au commerçant ou au partenaire) ; les administrateurs du partenaire et de la plateforme lisent le journal d'audit (la plateforme ses seules lignes, ADR-327) et l'exportent en CSV ; Mon compte pour toute personne connectée (un lien vers la console du serveur d'identité) ; la plateforme lit ses réglages d'identité (sans secret). Réalisé : 4 opérations ajoutées au contrat, relais de 119 à 123 opérations, un seul élargissement de droit (`SUPERVISOR` en lecture sur `listDevices` et `getDevice`, borné à son événement, ADR-326), aucune écriture, aucune migration ; écrans servis : MCH-01, MCH-02, SUP-03, SUP-07, COM-07 ; partiels : MCH-07, SUP-01, SUP-04, COM-06, PLT-09 ; écarts consignés dans OP-N286 à N289 ; appels des stands, redevance et jours fermés : mission 14i. Détail : `kitty-specs/back-office-ajouts-contrat-01M99TK8/docs/`.
- Appels des stands, redevance et jours fermés (mission 14i `back-office-appels-redevance-01M9ATR7`, 🗓️ **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptation et consolidation à venir, non mergée ; ADR-328 et OP-N290 à N295 dans la lane i**) : le terminal d'un stand appelle le superviseur, qui prend l'appel en charge (le terminal lit son nom) puis le clôt ; la plateforme valide, bloque ou débloque la redevance de chaque événement clôturé et le partenaire confirme son paiement ou conteste (aucune écriture d'argent, rapprochement en mission F) ; la plateforme tient les jours fermés par pays. Réalisé : 19 opérations ajoutées au contrat, relais de 123 à 139 opérations, 4 tables (migrations `0112` à `0114`), écrans servis SUP-01 (complété), SUP-02, PLT-07, PLT-08 et la vue de la redevance du partenaire (nouvelle entrée de carte BO-15, `/royalty`) ; données de démonstration gardées contre la production. **Écarts de sécurité acceptés par le porteur le 08/12/2026 avant le code** : première écriture du `SUPERVISOR`, nom du superviseur lu par le terminal, droit nouveau de la plateforme sur une table par partenaire, second chemin de « paiement » de la redevance sans écriture. Détail : `kitty-specs/back-office-appels-redevance-01M9ATR7/docs/`.
- Finition du back-office (mission 14k `back-office-finition-01M9DCFY`, qui absorbe la 14l, 🔍 **implémentée, relue et approuvée (19 lots sur 19) le 09/12/2026, acceptée le 10/12/2026, PR #52, non mergée dans main**) : dix écrans manquants (administrateurs de la plateforme PLT-10, dette du guichet PLT-11, administrateurs et postes de personnalisation OPE-13, identifications des clients OPE-15 et ORG-21, rapprochement OPE-16 et ORG-22, règles de frais OPE-17, dépôts d'espèces ORG-23, portefeuille d'un festivalier SUP-10) et les actions du détail d'un terminal (SUP-04) ; l'organisateur choisit la configuration de paiement de l'événement par moyen et deux configurations d'un même moyen se distinguent à l'écran ; tout le back-office en cinq langues (dette de traduction vidée) ; journal d'audit avec détail en panneau et filtres en listes générées du code ; formulaire des configurations guidé par une copie du catalogue des réglages, tenue par un test ; toute valeur connue se choisit dans une liste. **Écart au « front seul », décidé par le porteur le 09/12/2026** : quatre opérations ajoutées au contrat (`listPlatformAdmins`, `revokePlatformAdmin` avec réauthentification, `listKycVerifications`, `listCashDeposits`) avec les droits confirmés au plan (ADR-330, OP-N297 à N299) ; migration 0115 (`revoke_platform_admin`, retrait sous verrou) ; dépendance de développement `@axe-core/playwright` (installée, 15 écrans contrôlés, 0 violation critique ; listes de choix p95 308 et 389 ms). Autre écart de sécurité accepté : plafond du relais relevé à 256 Kio pour l'import du journal d'un terminal (SUP-04), ADR et point ouvert à écrire à la consolidation. Corrections de cohérence entre écrans et règles de l'API (WP20) à venir. Détail : `kitty-specs/back-office-finition-01M9DCFY/docs/`.
- Écrans restants du back-office (mission 14m `back-office-ecrans-restants-01M9EW0F`, **acceptée le 10/12/2026, consolidée, revue post-fusion faite (PASS WITH NOTES), non mergée dans `main` ; 17 lots approuvés** ; ADR-332 à ADR-340, OP-N303 à OP-N315) : annulation hors délai demandée par le terminal en ligne puis décidée par le superviseur réauthentifié (SUP-08, écriture d'annulation liée) ; liste des portefeuilles de l'app bloqués et déblocage par deux `OPERATOR_ADMIN` distincts (OPE-14, `ORGANIZER_ADMIN` perd le droit) ; rappels de clôture (1 h après la fin prévue, puis 6 h, puis chaque jour) et escalade au partenaire après 3 rappels, par la cloche, l'e-mail et le SMS (COM-08), avec un **nouveau processus d'envoi `notifier`** et un rôle de base `cashless_notifier` ; compte SMS par partenaire (PLT-09) ; catalogue, administrateurs et versements du commerçant (MCH-06 à MCH-08) ; contrôles en cours et redevance de la plateforme (PLT-01), solde du compte d'attente (ORG-15), lecture de l'audit d'un partenaire par la plateforme avec motif et trace visible du partenaire (COM-06) ; émission du code d'activation du caissier (ORG-12, **émission seule**) ; restes de la revue de la 14k. 19 opérations ajoutées au contrat, `requestWalletUnblock` passé de `ORGANIZER_ADMIN` à `OPERATOR_ADMIN`, six tables (migrations `0116` à `0121`), aucune dépendance nouvelle. Carte des écrans : 84 servis, 7 partiels, 0 manquant ; **restent partiels** OPE-12 (attend la mission H) et ORG-12 (activation, PIN et session : mission E). Réalisé. **Écarts au plan** : migration `0121` hors plan, mot de passe géré du rôle `cashless_notifier`, clé `CASHIER_CODE_HMAC_KEY`, empreinte du code du caissier liée à la personne ; **OP-N313 bloque la production** : aucun adaptateur SMS réel, le `notifier` et l'API publique refusent de démarrer en production tant qu'un adaptateur n'a pas d'essai consigné.
- Guichet : moyen « Autre » et fermeture de caisse par moyen (mission C de la SPEC 2.0 `guichet-deux-detenteurs-01M9K9KD`, 📐 **planifiée** : plan finalisé le 11/12/2026, rien n'est codé ; ADR-351, ADR-352, OP-N324, OP-N325) : le caissier vend des UV payées par Wave, Orange Money, carte sur TPE, virement ou divers (une seule opération du guichet, `createDeskTopup`, remplace celle des espèces), avec preuve au-delà de 10 000 et validation d'un superviseur au-delà de 50 000 ; il déclare chaque moyen au comptage, et les totaux rejoignent la dette du guichet soldée par le dépôt ; les relevés « Autre » sont rapprochés et une perte confirmée s'écrit à deux ; la photo du reçu est chiffrée et effacée 90 jours après le rapprochement. Aucun domaine, persona ni glossaire nouveau hors « moyen Autre » et « dette du guichet » (déjà introduite par la mission J)
- Profil de l'utilisateur, festivaliers et personnel (mission K `profil-utilisateur-01M9MNK0`, ✅ **mergée dans `main` le 13/12/2026 (PR #66, `37a96ea3c`) ; 10 lots approuvés, acceptée, consolidée, revue post-fusion PASS WITH NOTES ; ADR-353 à ADR-357, OP-N326 à OP-N330** ; code dans les lanes a à j ; ADR-353 à ADR-355, OP-N326 à OP-N328 écrits dans la lane a ; OP-N326 à OP-N328 bloquent la production) : un compte de festivalier ou du personnel a un profil (date de naissance, sexe, ville, quartier, photo facultative chiffrée en base) ; date de naissance, sexe et, pour le personnel, téléphone vérifié par code à usage unique rendent le profil complet ; l'invitation à le compléter n'est jamais bloquante ; seuls l'utilisateur, l'administrateur de son partenaire et l'administrateur de la plateforme (en désignant le partenaire) le lisent, chaque lecture d'un tiers est journalisée ; l'organisateur voit une grille d'âge par sexe de son événement, cases de moins de 5 masquées, sans total ; les profils échus sont anonymisés. Élargit la minimisation de la SPEC 2.0 §13.5 (amendement ADR-353) ; avis écrit du juriste exigé avant la production (OP-N327). Réalisé en plus du plan : un lien « Profil » sur la fiche festivalier du back-office pour l'administrateur du partenaire seul (décision du porteur, E13). Le contrôle d'âge à la vente est la mission suivante KA, hors de K. Aucun persona ni terme de glossaire nouveau hors « profil » et « profil complet ».
- Personnel et droits (mission E `personnel-droits-01M9R1ES`, ✅ **livrée, 14 lots approuvés, acceptée le 15/12/2026 (`b7882bffb`) et consolidée sur `feat/personnel-droits` (squash `67e7c81b1`) ; dans `main` par la PR #70 le 15/12/2026 (`8a858bedd`)** ; ADR-358 à ADR-372, OP-N331 à OP-N344) : chaque administrateur gère au back-office les seules personnes que sa place dans la hiérarchie lui donne (« qui gère qui », SPEC 2.0 §3.2, table unique `role-rules.ts`) et lit le reste de sa descendance ; l'`OPERATOR_ADMIN` perd `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, commerçants et vendeurs (ADR-370) ; le caissier active son compte par code et PIN et ouvre une session de 12 h au plus liée au terminal, le superviseur valide sur place par jeton d'approbation et débloque un vendeur ou un caissier, même depuis un terminal sans session (ADR-367) ; le code du caissier ne se remet qu'en personne (ADR-366, SMS et e-mail refusés en `409`) ; un `PLATFORM_ADMIN` réactive un `OPERATOR_ADMIN` (ADR-371). Écran ORG-12 servi (85 écrans servis sur 91).
- Corrections issues de l'audit UI/UX du back-office (mission AU `corrections-audit-01M9XGQ7`, 🚧 **implémentée, revue (19 lots approuvés le 16/12/2026), acceptée et consolidée sur feat/corrections-audit (squash ae4b3bdf9) le 16/12/2026, fusionnée dans main (PR #72, 16/12/2026)** ; ADR-377 à ADR-382, OP-N348 à OP-N353 ; reprise de la PR #68 en premier) : chaque administrateur trouve et accomplit ses tâches au back-office (invitation des administrateurs, menu en 7 thèmes, réglages hors ligne, fiches modifiables, redevance, comptes, clés, lots de bracelets, détails) ; l'organisateur lit les vendeurs de ses commerçants internes ; le `MERCHANT_ADMIN` gère les administrateurs de son commerçant (MCH-08) ; les 31 scénarios sont rejoués (passage final du 16/12/2026 : 44 tests passés, 1 `fixme` CU-24 mission G, 0 échec ; partiels CU-16, CU-21, CU-28, ce dernier accepté par le porteur).

### Identité, rôles et double validation
- Description : personnes du personnel authentifiées par le serveur d'identité OIDC, rôles par portée
  (plateforme, partenaire, organisateur, événement, commerçant), journal d'audit en ajout seul chaîné et scellé,
  double validation (jeton sur place au guichet, demande puis approbation au back-office) (§3.2, §10.3, §13.3).
- Statut : ✅ mergée le 09/10/2026 (10/10 WP, acceptée)
- Mission(s) associée(s) : `identite-roles-double-validation-01M4DNDN` (Identité, rôles et double validation)

## Hors périmètre (confirmé)
- Caisses tierces : intentions de paiement, TPE associé (`PAIRED_TPE`), webhooks sortants, SDK (V2, ADR-43).
- Contrôle d'accès, billetterie, bracelet-billet (ADR-41).
- Versements automatiques ; portail web festivalier ; paiement NFC sur iOS.
- Puces anti-clonage cryptographiques ; conversion de devises dans un grand livre.
- Remboursement par carte ; vérification d'identité en ligne (interface prévue seulement).
- Variantes, remises et stock au catalogue.

## Glossaire métier
Les termes du domaine sont définis dans [`SPECIFICATION.md`](SPECIFICATION.md), annexe A, seule référence. Ci-dessous, seulement les termes du hors ligne qu'elle ne détaille pas.

| Terme | Définition |
|---|---|
| Version (de snapshot) | Numéro strictement croissant d'un snapshot, par grand livre ; calculé par la base (mission 7) |
| `FULL` / `DELTA` | Snapshot complet / changements depuis la version précédente (mission 7) |
| Politique hors ligne | Réglage par organisateur, événement ou terminal : hors ligne permis, plafonds, âge maximal du snapshot ; la recharge espèces hors ligne est toujours interdite (mission 7) |
| Plafonds du partenaire | Valeurs maximales que la politique d'un organisateur ne peut pas dépasser (mission 7) |
| Politique effective | Politique calculée pour un terminal (héritage, plafonds du partenaire) ; `capped` si un plafond l'a réduite (mission 7) |
| Risque maximal | Somme des plafonds par terminal des terminaux de l'événement (mission 7) |
| Lot | Suite d'opérations de numéros continus envoyée par un terminal : 500 au plus, 1 Mio au plus (mission 7) |
| Registre des numéros | Table serveur : un résultat final par numéro de terminal (mission 7) |
| Trou | Numéro consommé, jamais reçu ; anomalie `SEQ_GAP`, levée par deux personnes (mission 7) |
| Part non couverte | Part d'une vente que le solde ne couvre pas ; portée par le compte `S-ATTENTE` avec une anomalie (mission 7) |
| Terminal conforme | Terminal dont l'opération respecte la politique en vigueur et le protocole ; le commerçant est alors garanti (mission 7) |
| Époque d'autorité | Entier incrémenté à chaque bascule de l'autorité de débit |
| `seq` | Numéro d'opération d'un terminal, unique et croissant |
| PSP | Prestataire de services de paiement (Wave, Orange Money, carte) |
| HT, TTC | Hors taxe, toutes taxes comprises |

## Questions de nécessité/complétude posées lors de la dernière révision
- Nécessaire pour ce projet ? Voir `06-docs-status.md`.
- Complet au vu de l'état actuel du système ? Voir `06-docs-status.md`.
- Validé par : en attente.
