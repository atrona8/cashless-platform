# Analyse d'impact — refonte réglementaire du modèle d'argent

État au 30/11/2026, revalidé contre la SPEC 2.0 le 01/12/2026 (§8). Point ouvert : **OP-B3** (`docs/POINTS_OUVERTS.md`). Document de travail pour la réécriture des
specs. Il ne tranche **aucune question juridique** : il dit ce que le code fait aujourd'hui, ce qui dépend du modèle
d'argent, et ce que coûterait chaque orientation possible.

## 1. Le point de départ

- Le modèle actuel est celui de **crédits prépayés stockés**. Le festivalier recharge un portefeuille (Wave, carte,
  espèces), dépense chez les commerçants avec son bracelet, se fait rembourser le solde restant, et le solde non réclamé
  part en casse.
- Ce modèle repose sur l'exemption **« réseau limité »** (SPEC §6.5, ADR-48). ADR-48 a été **acceptée sous condition**
  d'un avis juridique. Elle notait déjà, le 30/09/2026, que l'existence de cette exclusion dans l'instruction BCEAO
  n° 001-01-2024 « n'est pas établie ».
- La spec avait prévu une sortie (§6.5, règle 7 ; ADR-11) : si l'exemption tombe, le **détenteur des fonds** peut être
  un **établissement agréé partenaire** (`funds_holder = THIRD_PARTY`), « sans changer le grand livre ni les API ».
  Cette sortie n'a jamais été éprouvée de bout en bout (voir §4, scénario A).

## 2. Faits techniques utiles à la refonte

1. **Le bracelet ne porte aucune valeur.** Le format B 1.0 (`packages/tag-format/src/format-b.ts`, 28 octets)
   contient une version, un index de clé, une identité aléatoire de 16 octets, des drapeaux et un CRC. Il n'y a ni
   montant ni compteur (SPEC §7.1). Le bracelet est un **identifiant** d'un compte central.
2. **Le solde existe seulement côté serveur, mais il est copié jusqu'aux terminaux.** Il est tenu dans le grand livre
   central, répliqué dans la passerelle locale (`edge_wallet`, plus des deltas locaux), puis transmis aux terminaux
   dans le snapshot hors ligne (champ `spendable`, `docs/sync_protocol.md` l. 167 ;
   `apps/gateway/src/snapshots/snapshot-builder.ts:312`). Le paiement hors ligne débite ce solde local.
3. **Les adaptateurs de paiement sont génériques.** Wave, Stripe et PayDunya (`apps/api/src/psp/`) encaissent et
   notifient un paiement, sans aucune notion de portefeuille. C'est `topups/psp/` qui transforme l'encaissement en
   recharge. Orange Money n'a pas d'adaptateur réel.
4. **Le grand livre est un moteur générique à double entrée** (`post_transaction`, écritures immuables, scellement).
   Le modèle de monnaie stockée est porté par les **types de transaction** (`TOPUP`, `TOPUP_CASH`, `WALLET_PAID`,
   `WALLET_PROMO`, `WALLET_REFUND`, `BREAKAGE`, `PROMO_CREDIT`, …), par les comptes de portefeuille (payé et offert)
   et par les colonnes `ledger.issuer_id` et `ledger.funds_holder_id`.
5. **Les ordres de grandeur.** Le contrat (`openapi.yaml`) compte environ 100 opérations sur 238 qui touchent un
   solde, une recharge, un remboursement, la casse ou un versement. Côté API, environ 100 fichiers source forment le
   cœur du modèle. Côté SQL, environ 50 des 93 fichiers de tests portent sur des domaines indépendants du modèle.

## 3. Inventaire par domaine

Légende : **Indépendant** (survit tel quel), **À adapter** (la mécanique reste, la sémantique change), **Cœur** (à
refaire si le modèle de solde stocké disparaît).

| Domaine | SPEC | Code principal | Jugement |
|---|---|---|---|
| Moteur à double entrée, scellement, audit | §5.1, §13.3, §13.7 | `schema_grand_livre_cashless.sql` (`post_transaction`, `seal_ledger`), migrations 0004, 0087 | Indépendant |
| Identité, rôles, double validation, multi-tenant | §3 | migrations 0003, 0005, 0006 ; `identity`, `approval`, `tenancy`, `roles.sql` | Indépendant |
| Bracelets : format, clés, lots, cycle de vie matériel | §7.1 à §7.8, §7.10 | `packages/tag-format`, `media/` (hors caution et remboursement), migrations 0010 à 0025 | Indépendant |
| Terminaux : enrôlement, PKI, attestation, KMS | §8.1, §8.2, §13.4 | `devices`, `device-ca`, `attestation`, `kms` | Indépendant |
| Commerçants, catalogue, points de vente | §3, §5.6 | `vendors`, `catalog`, `vendor-pin`, migrations 0031, 0032 | Indépendant |
| Adaptateurs de paiement, webhooks | §11.1 | `psp/`, `webhooks/`, `psp_configuration` | Indépendant (seul le branchement change) |
| Configuration en cascade, profils de législation | §4.1, §4.2, §6.3 | `configuration/`, `jurisdiction_profile` | À adapter (paramètres du réseau limité, plafonds) |
| KYC | §6.3 | `kyc/`, migration 0096, `wallet_kyc_level` | À adapter (exigences probablement renforcées) |
| Caisses d'espèces | §11.2 | `cash-sessions/`, migration 0036 | À adapter (le comptage est générique, la recharge en espèces est du cœur) |
| Versements, rapprochements, export comptable | §11.3, §11.4, §12.3 | `payouts/`, `reconciliation/`, `statements/`, migrations 0083, 0085, 0088 | À adapter (l'origine des fonds change) |
| Caution du bracelet | §7.9 | `take_deposit`, `refund_deposit`, migration 0041 | À adapter (concept distinct de la monnaie, sauf les variantes « depuis le solde ») |
| Contestations carte, annulations | §11.1, ADR-77 | `chargebacks/`, `reversals/` | À adapter |
| Hors ligne et passerelle locale | §9, `sync_protocol.md` | `apps/gateway`, `offline/`, `edge/`, `debit-authority/`, `shared-rules/offline-rules` | À adapter, avec une forte dépendance : le transport est générique, mais le débit d'un solde local en est le centre |
| Portefeuilles, soldes payé et offert, ordre de consommation | §6.1, §6.2, §6.4 | table `wallet`, `wallet_spendable`, `shared-rules/money/spend.ts`, `effective-balance.ts` | Cœur |
| Recharges | §8.5 | `topups/`, `create_psp_topup`, `edge_topup_cash`, builder `topup.ts` | Cœur |
| Paiement par débit du portefeuille | §8.2, §8.3 | `payments/`, `payment-requests/`, `consume_tap`, builder `purchase.ts` | Cœur pour le débit ; commerçant et frais à garder |
| Remboursement du solde | §8.5, §11.4, ADR-53 | `refunds/`, `refund_request`, migrations 0081, 0086, 0100 | Cœur (la machine à états des demandes est réutilisable) |
| Casse, réclamations tardives, soldes restants | §12, ADR-67, ADR-75 | `closing/calculators`, `late-claims/`, `BREAKAGE` | Cœur |
| Crédits offerts | §6.1 | `PROMO_CREDIT`, `WALLET_PROMO` | Cœur |
| Clôture de l'événement | §12.1 | migration 0084, `set_event_status`, `closing/` | À adapter (ses conditions supposent des soldes) |
| App festivalier | §8.5 (app) | `customer-app/` (`/me`), `public/balance-lookups` | À adapter (l'authentification survit, l'écran de solde dépend du modèle) |
| Données de référence | — | `scenario_reference.json`, `moteur_ecritures_reference.py`, tests générés | À refaire avec les nouveaux types de transaction |

**Mission en cours touchée** : la 11c (résolutions des anomalies d'argent) est **en pause** depuis le 30/11/2026.

## 4. Coût selon l'orientation retenue

Ces scénarios sont des hypothèses de travail destinées à chiffrer l'effort. Leur validité juridique relève du juriste.

### A. Adossement à un établissement agréé (émetteur de monnaie électronique ou banque)

L'établissement émet la valeur et détient les fonds. La plateforme devient prestataire technique ou distributeur.

- **C'est la sortie prévue par la spec** : `funds_holder = THIRD_PARTY`, `ledger.issuer_id` pointant vers
  l'établissement. Le grand livre et la plupart des API restent.
- **Il faut ajouter** :
  - un port d'intégration avec l'établissement (ouverture de compte, plafonds et KYC qu'il impose, relevés du compte
    de cantonnement pour le rapprochement) ;
  - les règles de KYC et de plafonds de la monnaie électronique dans `jurisdiction_profile` ;
  - une revue de la casse : qui garde un solde non réclamé ? La réponse dépend probablement de la réglementation et du
    contrat avec l'établissement.
- **Point dur** : le paiement **hors ligne** débite un solde copié sur le terminal. Il faut savoir si l'établissement
  accepte qu'un tiers autorise des débits hors ligne, avec une part non couverte portée par le compte d'attente.
- **Ordre de grandeur** : impact modéré, concentré sur la configuration, le KYC, la clôture, la casse et une nouvelle
  intégration. Les données de référence sont à reprendre en partie (émetteur et détenteur des fonds).

### B. Paiement direct, sans solde stocké

Chaque achat est payé tout de suite (Wave, carte, espèces au stand). Le bracelet ne sert plus qu'à identifier, ou il
disparaît.

- **Ce qui disparaît** : portefeuilles, recharges, remboursement du solde, casse, crédits offerts, réclamations
  tardives, soit environ 100 opérations du contrat et la majorité des tests financiers.
- **Ce qui reste** : la vente chez le commerçant, les frais, les versements et rapprochements, les caisses (avec un
  nouveau sens), les adaptateurs de paiement (réutilisables tels quels), et tout le socle indépendant.
- **Point dur** : le **hors ligne** devient presque impossible pour les paiements électroniques. Un paiement Wave ou
  carte exige le réseau. L'intérêt du bracelet et de la passerelle locale est à réévaluer.
- **Ordre de grandeur** : refonte lourde du domaine argent, et remise en question du produit lui-même.

### C. Formules intermédiaires

Exemples : ventes de bons prépayés à usage unique par événement, ou paiement différé (compte ouvert réglé en fin
d'événement). Chacune a sa propre qualification juridique ; le paiement différé ressemble à du crédit. À n'étudier que
si le juriste en ouvre une.

## 5. Ce qui survit dans tous les cas

Le socle représente plus de la moitié du code de l'API et environ la moitié des tests SQL :

- identité, rôles, double validation, multi-tenant, audit et scellement ;
- terminaux, PKI, attestation, KMS ;
- format et cycle de vie matériel des bracelets ;
- commerçants, catalogue, frais ;
- adaptateurs de paiement et webhooks ;
- moteur à double entrée ;
- transport de la passerelle (réplication, lots, signatures) ;
- infrastructure et CI.

## 6. Questions pour la refonte

1. **Quelle orientation** : A, B ou une formule C ? Avec quel établissement partenaire en cas de A ?
2. **Le hors ligne reste-t-il une exigence ?** C'est le principal facteur de coût dans les deux scénarios.
3. **Les espèces** : peut-on encore les convertir en valeur électronique au guichet ? Si non, qui les encaisse ?
4. **La casse** : qui garde un solde non réclamé, et sous quelle forme ?
5. **Les crédits offerts** (promotions, préchargements) : sont-ils encore permis, et sous quelle forme ?
6. **Le KYC et les plafonds** : quelles valeurs, et qui les applique (la plateforme ou l'établissement) ?
7. **Le portefeuille durable** (`wallet_scope = ORGANIZER`, réutilisé d'un événement à l'autre) : est-il encore permis ?
8. **Le code existant** : la refonte part-elle de `main` (nouvelles migrations 0103 et suivantes, qui ne modifient
   jamais les anciennes), ou d'une nouvelle base ?

## 7. Travail possible en attendant les nouvelles specs

- Aucun code sur les domaines **Cœur** ou **À adapter** tant que l'orientation n'est pas choisie.
- Les domaines **Indépendants** peuvent avancer : durcissements, CI, points ouverts de sécurité et d'infrastructure
  (par exemple OP-N45 et OP-N120), reformatage du code à 100 caractères.
- Dès que l'orientation est connue : faire valider ce tableau contre la nouvelle spec, puis découper les missions.

## 8. Revalidation contre la SPEC 2.0 (01/12/2026)

La SPEC 2.0 (reçue le 30/11/2026, cible sans valeur normative : `docs/archive/SPECIFICATION-2.0-CIBLE.md`, ADR-307) répond
aux questions du §6. Les jugements du §3 sont repris ci-dessous ; ils servent à cadrer les missions A à I
(`PROMPTS-A-ENVOYER.md`, `docs/archive/CHANGEMENTS-PRODUIT-SPEC-2.0.md` §8.3).

### 8.1 Réponses de la SPEC 2.0 aux questions du §6

1. **Orientation** : ni A ni B. Le modèle de crédits stockés est **gardé** sous l'hypothèse du réseau limité (SPEC 2.0
   §6.5, ADR-48 maintenue, toujours à confirmer par le juriste), **resserré** : plus aucun remboursement ni retrait de
   solde (règle 3), UV d'un bracelet perdues à la fin de l'événement (règle 5). La sortie par un établissement agréé
   (règle 7, ADR-11) reste prévue ; avec deux détenteurs, son application à l'argent de l'app est un point ouvert.
2. **Hors ligne** : gardé pour les stands, dans leurs limites ; la **passerelle locale est reportée en V2** (ADR-304) ;
   le guichet, le QR et l'app s'arrêtent pendant une coupure d'Internet du site.
3. **Espèces** : encore converties en UV au guichet (`createDeskTopup`, moyens `CASH` et `OTHER`), toujours en ligne,
   encaissées par le **détenteur du guichet** (ADR-292, ADR-294).
4. **Casse** : définitive à la fin de l'événement ; partage selon `breakage_organizer_bps` (inchangé) ; plus de
   réclamation tardive (ADR-302).
5. **Crédits offerts** : gardés (lots préchargés, activation au guichet, ADR-305 R2).
6. **KYC et plafonds** : paramétrables par profil de législation (SPEC 2.0 §6.3 et §6.5 règle 6), sans valeur codée
   en dur ; le comptage des plafonds par portefeuille est à faire confirmer par le juriste.
7. **Portefeuille durable** : `wallet_scope` réduit à `EVENT` ; la durée longue passe au **portefeuille de l'app**
   (grand livre `APP` par prestataire), **exception** aux règles 1 et 5, fermée en production sans avis écrit du juriste
   (mode `APP_WALLET`).
8. **Code existant** : la refonte part de `main`, migrations au premier numéro libre, **sans reprise de données**
   (SPEC 2.0 §14 ; le dépôt n'est pas en production).

### 8.2 Jugements du §3 revus

| Domaine | Jugement au 30/11 | Avec la SPEC 2.0 | Mission |
|---|---|---|---|
| Moteur à double entrée, scellement, audit | Indépendant | Indépendant ; ajout des transactions liées (`link_id`, `post_linked_pair`) et de G9, G10 | C, H |
| Identité, rôles, double validation | Indépendant | **À adapter** : réduction de droits (Q1), `PERSONALIZER`, connexion du personnel, `EVENT_SETTLE`, `EVENT_CLOSE`, `OFFLINE_LIMITS_CHANGE` | E, G |
| Bracelets : format, clés, lots | Indépendant | Indépendant pour le format et les clés ; **À adapter** pour le cycle de vie (un bracelet = un événement, activation, retrait au règlement) | D |
| Terminaux : enrôlement, PKI, KMS | Indépendant | Indépendant (enrôlement par l'`ORGANIZER_ADMIN`, code de 8 caractères : à vérifier contre le code) | E |
| Commerçants, catalogue | Indépendant | **À adapter** : commerçant rattaché à l'organisateur (`party.parent_id`) | E |
| Adaptateurs PSP, webhooks | Indépendant | Gardés ; branchés sur le compte PSP **du prestataire** et l'app seulement ; retirés du guichet | C, H |
| Configuration, profils de législation | À adapter | À adapter : `customer_app_mode` par pays, réglages retirés et ajoutés (§2 de la synthèse) | B à H |
| KYC | À adapter | À adapter peu : anonymat toujours permis (ADR-304) | D, I |
| Caisses d'espèces | À adapter | À adapter : fermeture par moyen, `A-DETENTEUR`, plus de `CASH_DEPOSIT` | C |
| Versements, rapprochements | À adapter | **Cœur de F** : versements préparés, calendriers, compensation entre détenteurs | F |
| Caution | À adapter | À adapter : `deposit_policy`, mode C au premier crédit, mode D en espèces | D |
| Contestations, annulations | À adapter | À adapter : `CHARGEBACK` dans le grand livre de l'app | H |
| Hors ligne, passerelle | À adapter | Hors ligne des stands **gardé** ; passerelle **désactivée** (garde en base, contrat V2) | A |
| Portefeuilles | Cœur | Gardés, réduits (un portefeuille par bracelet) ; portefeuille de l'app ajouté | D, H |
| Recharges | Cœur | Guichet sans PSP ; achats PSP dans l'app ou en achat direct | C, H |
| Paiement par débit | Cœur | **Gardé** tel quel pour le bracelet ; QR selon le mode de l'app | I |
| Remboursement du solde | Cœur | **Retiré** (avec la 9c) | B |
| Casse, réclamations tardives | Cœur | Casse gardée, réclamations tardives retirées | B |
| Crédits offerts | Cœur | Gardés | — |
| Clôture | À adapter | À adapter : par l'organisateur, à deux, rappels, `liaison_drift` | G |
| App festivalier | À adapter | À adapter : PIN de paiement, portefeuille de l'app, modes par pays | I |
| Données de référence | À refaire | À refaire à chaque mission (générateurs seulement) | B à H |

### 8.3 Ce qui reste ouvert

- **Avis écrit du juriste** : réseau limité (ADR-48), exceptions du portefeuille de l'app, perte des UV non consommées
  (droit de la consommation), plafonds par portefeuille. Sans lui, seul le mode `NONE` en production.
- **Réversibilité avec deux détenteurs** (SPEC 2.0 §6.5 règle 7) et **délais de conservation** (§17) : points ouverts
  de la SPEC 2.0.
- **OP-B3** : la levée de « bloque le code » pour les missions A à I est une décision du porteur.

## Sources

Cartographie faite le 30/11/2026 en lecture seule. Elle porte sur `packages/ledger-sql`, `apps/api`, `apps/gateway`,
`packages/contracts`, `packages/shared-rules` et `packages/tag-format`, ainsi que sur SPEC §4.4, §6.5, §7.1, §8.5,
ADR-11 et ADR-48. Les comptes de fichiers et de tests sont approximatifs (recherches par nom et par mot-clé, sans
lecture détaillée de chaque fonction).
