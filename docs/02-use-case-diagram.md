# Diagramme de cas d'utilisation — synthèse globale

> Statut de complétude : voir `06-docs-status.md`. Mermaid n'a pas de notation UML
> "cas d'utilisation" native — on la simule avec un flowchart : acteurs en
> rectangles arrondis (stadium), cas d'usage en ellipses, relations "include" en
> pointillés. Vue globale restée en Mermaid (créée avant l'installation de `/illustre`) ; les diagrammes de mission
> le sont en `/illustre` depuis la mission « Bracelets NFC » (préférence du porteur du 13/10/2026).
> Dernière mise à jour : 12/11/2026 (ligne de la mission 8 recalée à la review, vue globale non redessinée) ; 05/11/2026 (plan de la mission 8 : ligne de détail ajoutée, vue globale non redessinée ; statut de la mission 7 corrigé) ; 05/11/2026 (ligne de la mission 7 recalée à la review, vue globale non redessinée) ; 30/10/2026 (ligne de la mission 7, plan finalisé) ; 29/10/2026 (ligne de la mission 6 recalée à la review, vue globale non redessinée) ; 27/10/2026 (ligne de la mission 6, plan) ; 21/10/2026 (cas d'usage livrés par la mission « Identité et enrôlement des terminaux »,
> mergée le 21/10/2026). Cas d'usage tirés de `SPECIFICATION.md` §3.2, §7, §8, §11, §12.
> Complément du 16/11/2026 : review de la mission 9a (remboursements) : ligne de détail recalée (acteur confirmeur du `FAILED`, cumul du guichet, lien du titulaire), vue globale non redessinée (le cas « Demander un remboursement » y figure déjà).
> Complément du 17/11/2026 (mission 9b, review terminée le 17/11/2026 (14 lots approuvés) puis mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026) : ligne de détail recalée sur le code réel (versements, rapprochements, clôture) ; vue globale non redessinée (aucun cas d'usage global fusionné ni renommé). Routes servies sur la branche de la mission seulement.
> Complément du 18/11/2026 (mission 11a, relue le 19/11/2026, acceptée, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`)) : aucun cas d'usage nouveau vu des personnes ; les parcours existants (session de vendeur, lots de bracelets, demande de remboursement, lot de versements, inscription de passerelle) gardent leurs réponses ; ce qui change, ce sont les refus opposés à une API compromise. Diagramme local `usecase-durcissements`, recalé le 19/11/2026 (IBAN chiffré, rejeu refusé, option `--ledger` refusée).
> Complément du 23/11/2026 (mission 9c, relue le 23/11/2026, 6 lots approuvés, non fusionnée) : ligne de détail recalée sur le code (cinq cas d'usage livrés, dont le réglage à deux niveaux prestataire et organisateur ; cumul du jour par portefeuille, décision du porteur ADR-233) ; vue globale non redessinée (aucun domaine nouveau).
> Complément du 25/11/2026 (mission 11b, relue le 25/11/2026 (11 lots sur 11 approuvés ; WP11 au cycle 2, `e32df355`, tout le code réuni dans la lane k), non acceptée, non fusionnée) : ligne de détail recalée sur le code livré (six cas d'usage, quatre acteurs) ; vue globale non redessinée (aucun domaine nouveau). Décisions D1 à D10 et ajouts au contrat validés par le porteur les 24 et 25/11/2026.
> Recalé le 23/11/2026 (mission 10a relue, 11 lots sur 11 approuvés, non fusionnée) : le diagramme local `usecase-festivalier-serveur` est régénéré sur le code réel ; vue globale non redessinée (aucun domaine nouveau).
> Complément du 20/11/2026 (mission 10a, plan finalisé le 20/11/2026) : cas d'usage servis ou ajoutés dans des domaines existants (identifier un festivalier au guichet, révoquer une identification à deux personnes, faire tourner le secret des codes de rattachement et réémettre les codes, recevoir son code par WhatsApp puis SMS, voir numéro imprimé et solde provisoire). Diagramme local `usecase-festivalier-serveur`. Vue globale non redessinée (aucun acteur ni domaine nouveau).

## Vue d'ensemble — terrain (festivalier, vendeur, guichet)

```mermaid
flowchart LR
    Fest([Festivalier])
    Vend([Vendeur])
    Cais([Caissier])
    Sup([Superviseur])

    U1((Payer par bracelet))
    U2((Payer par QR))
    U3((Recharger en ligne))
    U4((Consulter son solde))
    U5((Rattacher un bracelet))
    U6((Déclarer une perte))
    U7((Demander un remboursement))
    U8((Encaisser une vente))
    U9((Annuler une vente))
    U10((Recharger en espèces))
    U11((Activer un bracelet))
    U12((Gérer la caution))
    U13((Rembourser en espèces))
    U14((Remplacer un bracelet))
    U15((Identifier un festivalier))
    U16((Valider à deux))
    U17((Lever un trou de séquence))
    U18((Sortir de liste noire))
    U19((Rendre les espèces dues))
    U20((Remettre en stock))
    U21((Mettre en liste noire))
    U22((Consulter un solde par code))
    Term([Terminal])
    U23((Lire un bracelet))
    U24((S'enrôler et s'authentifier))

    Fest --> U1
    Fest --> U2
    Fest --> U3
    Fest --> U4
    Fest --> U5
    Fest --> U6
    Fest --> U7
    Fest --> U22
    Term --> U23
    Term --> U24
    Vend --> U8
    Vend --> U9
    Cais --> U10
    Cais --> U11
    Cais --> U12
    Cais --> U13
    Cais --> U14
    Cais --> U15
    Cais --> U19
    Cais --> U20
    Sup --> U16
    Sup --> U17
    Sup --> U18
    Sup --> U21

    U8 -.include.-> U1
    U8 -.include.-> U2
    U13 -.include.-> U16
    U18 -.include.-> U16
    U17 -.include.-> U16
    U11 -.include.-> U23
    U14 -.include.-> U23
    U5 -.include.-> U23
```

## Vue d'ensemble — administration (back-office)

```mermaid
flowchart LR
    Plat([Admin plateforme])
    Ope([Admin prestataire])
    Org([Admin organisateur])
    Mch([Admin commerçant])
    Perso([Agent de personnalisation])
    Expl([Exploitant])

    A1((Gérer les prestataires))
    A2((Gérer les organisateurs))
    A3((Gérer clés et lots))
    A4((Configurer un PSP))
    A5((Configurer l'événement))
    A6((Régler le hors ligne))
    A7((Gérer catalogues))
    A8((Enrôler un terminal))
    A9((Clôturer l'événement))
    A10((Verser les droits))
    A11((Approuver une demande))
    A12((Consulter ses relevés))
    A13((Exporter la comptabilité))
    A14((Personnaliser un bracelet))
    A15((Contrôler les clés))
    A16((Suspendre ou révoquer un terminal))

    Plat --> A1
    Ope --> A2
    Ope --> A3
    Ope --> A4
    Org --> A5
    Org --> A6
    Org --> A7
    Ope --> A8
    Ope --> A16
    Org --> A8
    Org --> A16
    Org --> A9
    Org --> A10
    Org --> A11
    Org --> A13
    Mch --> A7
    Mch --> A12
    Perso --> A14
    Ope --> A15
    Expl --> A3
    Expl --> A15

    A10 -.include.-> A11
    A4 -.include.-> A11
    A3 -.include.-> A11
```

## Détail par mission

| Mission | Cas d'usage propres | Lien vers détail local |
|---|---|---|
| `fondations-grand-livre-01M4AY8M` — Fondations du grand livre et de l'API (✅ mergée le 08/10/2026) | Domaine « Grand livre et moteur d'écritures » : vérifier la base (local, CI), écrire au grand livre par le moteur, rejouer le festival de référence, garanties transverses de l'API. Aucun cas d'usage terrain nouveau | [`kitty-specs/fondations-grand-livre-01M4AY8M/docs/use-case.md`](../kitty-specs/fondations-grand-livre-01M4AY8M/docs/use-case.md) |
| `identite-roles-double-validation-01M4DNDN` — Identité, rôles et double validation (✅ mergée le 09/10/2026 (10/10 WP, acceptée)) | Vue administration : se connecter et agir dans son prestataire, gérer personnes et rôles (sauf retrait d'un `PLATFORM_ADMIN`, sans route), demander / approuver / refuser une action à deux, valider sur place au guichet, amorcer le premier administrateur, vérifier le journal d'audit | [`kitty-specs/identite-roles-double-validation-01M4DNDN/docs/use-case.md`](../kitty-specs/identite-roles-double-validation-01M4DNDN/docs/use-case.md) |
| `configuration-parties-evenements-01M4GCJ9` — Configuration, parties et événements (✅ mergée le 13/10/2026 (13/13 WP, acceptée, squash `d9e3779` ; dans `main` par la PR #2, CI verte)) | Vue administration : gérer les lois par pays, ouvrir un prestataire, ouvrir un organisateur, fixer contrats et frais, créer un événement, inscrire des commerçants, faire avancer l'événement, modifier en cours d'événement (à deux) | [`kitty-specs/configuration-parties-evenements-01M4GCJ9/docs/use-case.md`](../kitty-specs/configuration-parties-evenements-01M4GCJ9/docs/use-case.md) |
| `bracelets-nfc-01M4TD3W` — Bracelets NFC : format, clés, lots, cycle de vie (✅ mergée le 16/10/2026 (20/20 WP, acceptée le 15/10/2026, squash `7b1b8c2` ; dans `main` par la PR #3, CI verte)) | Domaine « Bracelets NFC ». Administration : gérer les clés (à deux), contrôler les clés, gérer un lot et commander ses codes, personnaliser un bracelet (nouvel acteur : agent de personnalisation), mettre en liste noire, sortir de liste noire (à deux). Terrain : lire un bracelet, activer et cautionner, rendre ou remplacer, rendre les espèces dues (`409` sans caisse ouverte), remettre en stock (lot réutilisable), déclarer perdu ou retrouvé, confirmer au guichet, rattacher par code (avec activation depuis l'app si l'événement l'autorise), consulter un solde par code sans compte. Restitution sans enchaînement des étapes (ADR-91, à trancher) | [`kitty-specs/bracelets-nfc-01M4TD3W/docs/use-case.md`](../kitty-specs/bracelets-nfc-01M4TD3W/docs/use-case.md) |
| `identite-enrolement-terminaux-01M52R6H` — Identité et enrôlement des terminaux (✅ mergée le 21/10/2026, 18/18 WP ; dans `main` par la PR #4 le 22/10/2026, CI verte ; correctif post-fusion n° 1 compris) | Domaine « Terminaux ». Administration (`OPERATOR_ADMIN` sur tout le prestataire, `ORGANIZER_ADMIN` sur ses événements, une personne) : émettre un code d'enrôlement (événement et choix « téléphone personnel » obligatoires) et lister les codes, suivre les terminaux, suspendre ou réactiver, révoquer. Terrain : le terminal s'enrôle sans compte (attestation Android 12+ ou App Attest, limites par code et par adresse, tout refus audité), renouvelle son jeton (grâce de 60 s), lit sa configuration et signale sa présence (permis s'il est suspendu), appelle toute route signée (trois preuves ; révoqué : `403 DEVICE_REVOKED`) ; au guichet, la personne passe dans `X-Staff-Authorization` | [`kitty-specs/identite-enrolement-terminaux-01M52R6H/docs/use-case.md`](../kitty-specs/identite-enrolement-terminaux-01M52R6H/docs/use-case.md) |
| `terminaux-paiement-en-ligne-01M52QB9` — Encaissement en ligne (✅ mergée le 26/10/2026 sur `feat/terminaux-paiement-en-ligne`, dans `main` par la PR #6 le 27/10/2026) | Domaine « Terminaux et encaissement ». Vue administration : gérer les vendeurs (`MERCHANT_ADMIN`) et le catalogue (`ORGANIZER_ADMIN`, commerçant si délégué) ; annuler hors fenêtre au back-office : un `SUPERVISOR` ou un `ORGANIZER_ADMIN` demande (`202`), une seconde personne approuve (ADR-122, ADR-129). Vue terrain : ouvrir sa session par PIN (un essai à la fois, 5 échecs bloquent), encaisser par bracelet ou par QR, annuler sa vente (terminal, vendeur, puis fenêtre) ; `SUPERVISOR` hors fenêtre par jeton sur place. Vue festivalier : payer un QR commerçant, créer un QR client (identité réelle en mission 10, faux refusé en production). Enrôlement refusé sur événement clos (OP-N74 levé). Identification au guichet reportée à la mission 10. Détail : [`use-case.md`](../kitty-specs/terminaux-paiement-en-ligne-01M52QB9/docs/use-case.md) |
| `recharges-caisses-psp-01M5YEBA` — Recharges, caisses et PSP (✅ mergée le 29/10/2026 sur `feat/recharges-caisses-psp` (squash `a865462c`), acceptée (`d62258a2`), dans `main` par la PR #8 le 29/10/2026 (CI verte)) | Domaine « Argent réel : PSP, caisses » (et « Bracelets NFC » pour la caution). Vue terrain : ouvrir une session de caisse, compter à l'aveugle, recharger en espèces (caution due prise ensuite), caution et espèces dues par la session (OP-N49), fermer la session (`SUPERVISOR` n'ayant pas compté ; `CASH_DIFF`), demander une recharge Wave, Orange Money ou carte, suivre ou annuler sa recharge. Vue administration : configurer un PSP et l'activer à deux, choisir le PSP de l'événement (à deux pendant `LIVE`), déposer en banque (à deux), débloquer un portefeuille bloqué par une contestation (à deux), accepter une contestation tardive (`ORGANIZER_ADMIN` ou `OPERATOR_ADMIN`, puis seconde personne). Acteur externe : le PSP (notifications, contestations ; faux, refusé en production, OP-N81) | [`kitty-specs/recharges-caisses-psp-01M5YEBA/docs/use-case.md`](../kitty-specs/recharges-caisses-psp-01M5YEBA/docs/use-case.md) |
| `hors-ligne-snapshots-lots-01M645RN` — Hors ligne : snapshots et lots (✅ mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026) | Cas d'usage **livrés** par la mission 7. Domaine « Hors ligne et passerelle locale » (côté serveur). Vue administration : régler la politique hors ligne d'un organisateur, d'un événement ou d'un terminal (`ORGANIZER_ADMIN`) sous les plafonds du prestataire (`OPERATOR_ADMIN`, qui peut aussi couper un terminal) ; lire le risque maximal d'un événement et la remontée des terminaux (date limite de synchronisation, terminaux à jour ou non) ; lever à deux un trou de numéros ; importer à deux le journal d'un terminal révoqué. Vue terrain : recevoir un snapshot signé (complet ou delta) et l'accuser ; vendre hors ligne sous plafonds avec la session de vendeur ouverte en ligne (12 h, aucune connexion hors ligne) ; envoyer ses lots au retour du réseau et lire le résultat de chaque opération ; consulter ses numéros ; la part non couverte d'une vente va au compte d'attente avec une anomalie. **Aucune recharge espèces hors ligne** (décision du porteur du 30/10/2026) : un `TOPUP_CASH` dans un lot est rejeté seul, anomalie portant le montant. Sans le rôle voulu, ou pour un objet d'un autre prestataire, le serveur répond `404` neutre. Acteur externe : AWS KMS pour la signature des snapshots, en faux jusqu'à la mission 12b (refusé en production) | [`kitty-specs/hors-ligne-snapshots-lots-01M645RN/docs/use-case.md`](../kitty-specs/hors-ligne-snapshots-lots-01M645RN/docs/use-case.md) (deux diagrammes `/illustre` : back-office et terminal) |
| `passerelle-locale-01M6NM1S` (Passerelle locale de site) (✅ mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026) | Cas d'usage **livrés** par la mission 8 (dans `main` par la PR #12 le 13/11/2026). Domaine « Hors ligne et passerelle locale » (moitié passerelle). Vue administration : inscrire une passerelle (outil d'administration, hors API publique), demander la bascule vers la passerelle, l'abandonner si elle n'est pas accusée, demander le rendu, lire l'autorité et l'époque (`OPERATOR_ADMIN`), reprise forcée à deux si la passerelle est perdue, purger les secrets du site (deux titulaires de clés de site, ordre versé au central avant la destruction, ou automatique à la clôture), lever `STALE` à deux sur la passerelle, recevoir les alertes. Vue terrain (réseau du site pendant la coupure) : vendre, annuler et lire un solde sur la passerelle (16 opérations `x-edge-available`), recharger en espèces, activer et prendre une caution sur une session de caisse ouverte avant la bascule, renouveler son jeton d'appareil, lire l'accusé du central, envoyer un lot hors ligne, refus des opérations non servies ; une passerelle `STANDBY` refuse tout débit. Vue globale non redessinée | [`kitty-specs/passerelle-locale-01M6NM1S/docs/use-case.md`](../kitty-specs/passerelle-locale-01M6NM1S/docs/use-case.md) |
| `remboursements-01M7AG5V` — Remboursements des festivaliers (✅ **acceptée le 16/11/2026 (`8cd5ae97`), dans `main` par la PR #15 le 16/11/2026**) | Domaines « App festivalier » (demander un remboursement, suivre ses demandes, demander vers un autre numéro), « Argent réel : PSP, caisses, rapprochements, versements » (confirmer ou bloquer par le titulaire (par le lien reçu avec son code), lister et refuser, proposer l'approbation, approuver à deux, confirmer le paiement `PAID` ou `FAILED`, ce dernier refusé à l'auteur et au valideur) et « Bracelets NFC » (restituer et solder au guichet de retour, rendre le solde payé en espèces et les espèces dues, approuver sur place quand le cumul des espèces sorties dépasse le plafond). Acteurs : festivalier, titulaire du numéro vérifié, back-office auteur, valideur et confirmeur, caissier, superviseur. Hors périmètre : demande créée par le back-office et virement (OP-N123), versements et rapprochements (mission 9b). | [`kitty-specs/remboursements-01M7AG5V/docs/use-case.md`](../kitty-specs/remboursements-01M7AG5V/docs/use-case.md) |
| `versements-rapprochements-cloture-01M7JT4G` — Versements, rapprochements et clôture (✅ **mergée sur `feat/versements-rapprochements-cloture` (acceptée le 17/11/2026, `15f1a19c` ; squash `b4b81d8c`, 14 lots), dans `main` par la PR #18 le 18/11/2026**) | Domaines « Argent réel : PSP, caisses, rapprochements, versements » (voir les droits nets, préparer un lot de versements, valider le lot à deux, exporter le CSV, confirmer ou déclarer en échec une ligne, importer un relevé, rapprocher une ligne, créer une demande de remboursement par virement, obtenir son relevé) et « Administration et exploitation » (voir les conditions de passage, aperçu et exécution des sept étapes de clôture, passer l'événement en `CLOSED`, voir les soldes restants, proposer puis valider une réclamation tardive, configurer et exporter la comptabilité). Acteurs : administrateur auteur, administrateur valideur, back-office, second administrateur, superviseur (lecture), partie concernée (commerçant, festivalier, organisateur, prestataire, plateforme), exploitant. Rôle du lot selon le bénéficiaire (décision du porteur du 17/11/2026). Règles tranchées à l'implémentation : réclamation sur grand livre `LOCKED` sans frais, remboursement tardif vers un autre numéro avec seconde personne et preuve, relevé de l'organisateur avec « Ventes internes ». Hors périmètre : paiement envoyé par l'API (manuel), PDF, adaptateurs réels (12b). | [`kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/use-case.md`](../kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/use-case.md) |
| `durcissements-serveur-01M7QAJD` — Durcissements serveur hérités (✅ **mergée : acceptée le 19/11/2026, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`)**) | Domaines « Bracelets NFC : format, clés, lots, cycle de vie », « Argent réel : PSP, caisses, rapprochements, versements » et « Administration et exploitation » : mêmes cas d'usage que les missions 4, 5b, 8 et 9b, avec les refus d'une API compromise (écrire un lot directement, ouvrir une session de vendeur sans PIN, insérer une demande déjà payée). Détail : `kitty-specs/durcissements-serveur-01M7QAJD/docs/use-case.md` |
| `serveur-app-festivalier-01M7WB69` — Serveur de l'app festivalier (🔍 **relue le 23/11/2026, 11 lots approuvés, non fusionnée**) | Domaines « Argent réel : PSP, caisses, rapprochements, versements » (identification au guichet, révocation à deux, plafonds selon le niveau calculé), « Bracelets NFC : format, clés, lots, cycle de vie » (rotation du secret, réémission des codes, numéro imprimé) et « App festivalier » (chaîne d'envoi des codes, avis de solde provisoire) ; un refus : l'agent titulaire ne peut pas identifier son propre compte. Détail : `kitty-specs/serveur-app-festivalier-01M7WB69/docs/use-case.md` |
| `remboursement-partiel-especes-01M84932` — Remboursement partiel en espèces au guichet (🔍 **relue le 23/11/2026, 6 lots approuvés, non fusionnée**) | Domaines « Bracelets NFC : format, clés, lots, cycle de vie » (rendre une partie du solde payé en gardant son bracelet) et « Argent réel : PSP, caisses, rapprochements, versements » (autoriser par le prestataire, activer par l'organisateur, seconde personne sur le cumul du jour du portefeuille). Vue administration : régler `cash_partial_refund_allowed` (prestataire) et `cash_partial_refund_enabled` (événement), refusés par défaut. Vue terrain : rendre une partie du solde payé au guichet, refus avec motif distinct (`REFUND_NOT_ALLOWED`, `AMOUNT_OUT_OF_RANGE`, `INSUFFICIENT_FUNDS`, `WALLET_BLOCKED`, phase), jeton d'une seconde personne au-dessus du seuil. Détail dans [`use-case.md`](../kitty-specs/remboursement-partiel-especes-01M84932/docs/use-case.md). |
| `routes-backoffice-01M86KT6` — Routes serveur du back-office (🔎 **relue le 25/11/2026, 11 lots approuvés, non fusionnée**) | Domaines « Administration et exploitation » (profil du personnel et rôles autorisés par opération, lister et ouvrir les ventes, lister et classer les anomalies sans écriture d'argent (10 types classables), retrouver un bracelet ou un portefeuille, chercher un festivalier par numéro exact : administrateurs de prestataire et d'organisateur et superviseur, `PLATFORM_ADMIN` refusé) et « Terminaux et encaissement » (tenir les modèles de téléphone, niveau NFC sur les terminaux, sans refus d'enrôlement). Acteurs : personnel connecté, administrateurs dans leur portée, superviseur, administrateur plateforme. Détail dans [`use-case.md`](../kitty-specs/routes-backoffice-01M86KT6/docs/use-case.md). |
| `back-office-web-01M8W82D` — Back-office web, premier lot (✅ **acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves**, démonstration le 04/12/2026) | Domaines « Administration et exploitation » (se connecter par Keycloak, menus selon les rôles, écran « aucun accès », suivre événements et ventes, classer une anomalie classable, rechercher bracelet, portefeuille ou client, suivre terminaux et modèles, voir les demandes à deux personnes) et « Argent réel : PSP, caisses, rapprochements, versements » (lecture seule : relevé par partie, soldes restants, caisses, droits à versement, versements, rapprochement, export comptable). Acteurs : personne organisatrice, personne du prestataire, superviseur, commerçant, personne sans rôle. Hors périmètre : écritures à deux personnes, versements, clôture, gestion du personnel. Écart : pas de solde de clôture dans le relevé (OP-N234). | [`kitty-specs/back-office-web-01M8W82D/docs/use-case.md`](../kitty-specs/back-office-web-01M8W82D/docs/use-case.md) (diagramme `/illustre`) |
| `adaptateurs-fournisseurs-choisis-01M8BXJA` — Adaptateurs conformes aux documentations des fournisseurs choisis (🔎 **relue le 27/11/2026 (13 lots approuvés), recalée sur le code, non acceptée, non fusionnée ; aucun essai réel, aucun service autorisé en production**) | Domaine « Argent réel : PSP, caisses, rapprochements, versements » : recharger par Wave, par PayDunya (notification traitée comme un signal, crédit après relecture) et par carte avec Stripe, rapprocher les paiements ; actions du porteur : ranger les identifiants dans le coffre, essayer un service puis le passer en production. Acteurs : festivalier, prestataire, porteur. Orange Money hors périmètre. Vue globale non redessinée (aucun acteur ni domaine nouveau). Doc du plan recalée : le plan révisé le 26/11/2026 (R-07, `9dba7396`) fait lancer la relecture du signal par la réception après la réponse, le travailleur d'interrogation restant le filet ; le code le suit (pas d'écart plan/code). Détail dans [`use-case.md`](../kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/docs/use-case.md). |
| `autorite-terminaux-kms-01M8NZVS` — Autorité des terminaux et signataire des jetons sur AWS KMS (**mission 12b-2, relue le 01/12/2026, 8 lots approuvés, non fusionnée**) | Domaine « Terminaux » : le terminal s'enrôle avec un certificat signé par une clé KMS et renouvelle son jeton signé par KMS (réponse `503` si KMS est injoignable, rien n'est consommé) ; l'exploitant crée les clés, les fait tourner sans couper les terminaux, lance l'essai réel et lève la garde de production (OP-N73). Vue globale non redessinée (aucun acteur ni domaine nouveau). Un diagramme `/illustre` local. Détail dans [`use-case.md`](../kitty-specs/autorite-terminaux-kms-01M8NZVS/docs/use-case.md). |
| `passerelle-v2-01M8S54V` — Passerelle locale reportée en V2 (🔍 **mission A de la refonte SPEC 2.0, implémentée, revue terminée le 02/12/2026 (6 lots approuvés), acceptation et consolidation à venir, non mergée**) | Domaines « Passerelle locale de site » et « Hors ligne : snapshots et lots » : inscription d'une passerelle, octroi et accusé d'autorité, création d'un grand livre sous autorité `EDGE`, et bascule d'autorité vers elle refusés (`422 GATEWAY_V2_ONLY`, garde en base `CL070`, interrupteur par prestataire), opérations de la passerelle marquées V2, processus refusés en production, recharge en espèces hors ligne non permise ; l'autorité reste au central. Vue globale non redessinée. Écarts plan/implémentation listés dans le fichier local. Proposition de l'Agent (recalée à la review), en attente de confirmation du porteur. | [`use-case.md`](../kitty-specs/passerelle-v2-01M8S54V/docs/use-case.md) |
| `retrait-remboursements-01M8VDPK` — Retrait des remboursements de solde (**mission B de la refonte SPEC 2.0 : review terminée (10/10 approuvés le 02/12/2026), acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main ; code dans la lane `j`, commit `59fa7a9a`**) | Domaines « Bracelets NFC : format, clés, lots, cycle de vie », « Argent réel : PSP, caisses, rapprochements, versements » et « Clôture et règlement » (implémenté dans la lane, relu, non fusionné) : plus aucune demande de remboursement de solde ni réclamation tardive (routes retirées) ; restitution d'un bracelet avec casse du solde payé au guichet (caution rendue, crédits offerts expirés, casse, restitution à solde nul) ; recharge au guichet refusée au plafond (`422 WALLET_LIMIT_EXCEEDED`) ; casse définitive en tête du règlement, `SETTLING` vers `CLOSED` ; contestation carte tardive refusée, 5 reprises du webhook puis abandon avec alarme (écart de sécurité accepté, **bloque la production** : OP-N222, ADR-309) ; casse au guichet sans confirmation vérifiée par le serveur (**bloque la production** : OP-N225). Écarts plan/implémentation dans `architecture-notes.md`. Vue globale non redessinée. Nécessaire : Oui · Complet : Oui pour la review (02/12/2026) ; proposition de l'Agent, à confirmer par le porteur. | [`use-case.md`](../kitty-specs/retrait-remboursements-01M8VDPK/docs/use-case.md) |
| `conversion-uv-01M8VE70` — Conversion en UV sur un compte de la plateforme (🔀 **mission J de la refonte SPEC 2.0, 10 lots approuvés le 04/12/2026, acceptée (`0c8408c6`) et fusionnée sur `feat/conversion-uv` (`ad10ed58`) le 04/12/2026, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026**) | Domaines « Argent réel : PSP, caisses, rapprochements, versements » et « Clôture et règlement » (réalisé, fusionné, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026) : tout achat d'UV (PSP, guichet en espèces) arrive sur un compte de la plateforme puis est converti en UV (1 UV = 1 FCFA) dans la même transaction ; dette du guichet envers la plateforme, arrêtée à la fermeture de caisse, versée par le dépôt ; règlement refusé tant qu'elle est ouverte (`DESK_DEBT_OPEN`, `CL019`) ; passage en créance sur le prestataire après 15 jours, à deux personnes (prouvé par les services ; accès HTTP d'un `PLATFORM_ADMIN` reporté, ADR-315, OP-N237) ; un seul versement au prestataire par événement (somme signée des droits, créance retenue), justifié par bénéficiaire ; lecture de la position de la plateforme (409 s'il y a plusieurs devises, OP-N238) et de la couverture de l'émission ; création d'événement sans `issuer`. Écarts de sécurité acceptés : concentration des fonds (OP-N236, ADR-313) et accès HTTP de la plateforme reporté (OP-N237, ADR-315). Vue globale non redessinée. Proposition de l'Agent, en attente de confirmation du porteur. | [`use-case.md`](../kitty-specs/conversion-uv-01M8VE70/docs/use-case.md) |
| `back-office-ecritures-01M90MS5` — Back-office web, second lot : écritures à deux personnes (✅ **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion (pas encore dans `main`)** ; plan `0eda0082`, `3aece676`) | Domaines « Administration et exploitation » (décider une demande à deux personnes, suspendre, réactiver et révoquer un terminal, agir sur un bracelet : liste noire, perte, récupération, demande de réintégration ; identifier un festivalier ou révoquer son identification ; publier une version de configuration avec aperçu des différences ; configuration PSP en brouillon et demande d'activation ; se reconnecter avant d'écrire : authentification de moins de 5 min) et « Argent réel : PSP, caisses, rapprochements, versements » (importer un relevé et rattacher une ligne). Acteurs : personne habilitée, prestataire, organisateur, superviseur, caissier. Aucun cas d'usage n'est ajouté à la vue d'ensemble. Révocation d'une identification : demande à deux (`202`). Parcours Playwright de démonstration écrit, non exécuté. Hors périmètre : personnel (E), guichet (C), versements (F), clôture (G). | [`kitty-specs/back-office-ecritures-01M90MS5/docs/use-case.md`](../kitty-specs/back-office-ecritures-01M90MS5/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-maquettes-v2-01M95XY3` — Back-office, refonte visuelle selon les maquettes PC v2 (🔍 **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** ; plan `054790a2`, artefacts `ba94a7b2`, code dans la lane k) | Domaine « Administration et exploitation » : se connecter sur la page thémée, naviguer dans la coque de son profil (entrées non servies grisées), changer d'espace, choisir un événement, lire un écran servi (piste des six étapes, montants en FCFA), décider une demande avec le talon à deux signatures, consulter la carte des écrans (porteur). Aucune route nouvelle ; la barre est calculée depuis la carte (22 écrans partiels, 40 manquants, 13 entrées hors maquette) et cinq entrées sont servies par un onglet de la finance. Hors périmètre : écrans non servis, tablette et téléphone. | [`kitty-specs/back-office-maquettes-v2-01M95XY3/docs/use-case.md`](../kitty-specs/back-office-maquettes-v2-01M95XY3/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-prestataire-plateforme-01M96BW6` — Back-office, écrans du prestataire et de la plateforme (✅ **implémentée, revue terminée le 06/12/2026 (7 lots approuvés, lane-g `165e4daf`), non consolidée sur feat, non fusionnée ; ADR-319**) | Domaine « Administration et exploitation » (gestion du réseau) : gérer les prestataires, faire évoluer un contrat par une demande à deux personnes, gérer les organisateurs, tenir les profils de législation, suivre et demander les clés des bracelets, voir la position de trésorerie, décider la demande dans les approbations. Créations directes : prestataire, organisateur, premiers contrats, profil d'un nouveau pays. Réalisé : PLT-02, PLT-03, PLT-05, OPE-02, OPE-04 et OPE-08 servis, PLT-04, PLT-06, OPE-03 et OPE-05 en fenêtres des fiches, PLT-01 partiel. Hors périmètre : redevance, jours ouvrés, identité et SMS, indicateurs, journal d'audit, écrans organisateur, clôture. | [`kitty-specs/back-office-prestataire-plateforme-01M96BW6/docs/use-case.md`](../kitty-specs/back-office-prestataire-plateforme-01M96BW6/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-cycle-evenement-01M96NC3` — Back-office, cycle de l'événement de l'organisateur (🗓️ **implémentée, revue terminée (9 lots approuvés le 07/12/2026), acceptation et consolidation à venir, non mergée**) | Domaine « Administration et exploitation » (cycle de vie d'un événement) : créer un événement par assistant, suivre la vue d'ensemble, régler l'événement par onglets (dont l'app festivalier), fixer la politique hors ligne, clore étape par étape (aperçu puis confirmation), lire « Nom · identifiant abrégé » dans tout le back-office, décider la demande à deux dans les approbations. Réalisé : 4 pages nouvelles, vue d'ensemble dans la fiche, ORG-20 en onglet des réglages, `updateEvent` réparti par rôle, clé d'idempotence neuve après refus 4xx, clôture à aperçu obligatoire et double envoi bloqué. Hors périmètre : opérations absentes du contrat, élargissement des droits, écrans de la 14f, position de trésorerie. | [`kitty-specs/back-office-cycle-evenement-01M96NC3/docs/use-case.md`](../kitty-specs/back-office-cycle-evenement-01M96NC3/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-mise-en-place-argent-01M984P6` — Back-office, mise en place, argent et écrans du prestataire (✅ **dans main (PR #46, avec la #45, fusionnée le 08/12/2026, `9663c5aa8`) ; relecture humaine OP-N280 à faire**) | Domaine « Administration et exploitation » : préparer l'événement (organisateur), agir sur l'argent (organisateur, prestataire), fermer une session de caisse (superviseur), gérer les vendeurs (commerçant), régler événements et mode de l'app, suivre le tableau de bord, régler le compte d'envoi des e-mails, lire le grand livre de l'app (prestataire). Réalisé : 20 écrans servis ; ORG-12 (sans code d'activation, mission E) et OPE-12 (sans liaisons ni remboursements, mission H) partiels ; OPE-11 limité à l'onglet E-mails. Hors périmètre : onglets Versements, SMS et Jours fermés, remboursement manuel, liaisons de l'app (mission H), code d'activation (mission E). | [`kitty-specs/back-office-mise-en-place-argent-01M984P6/docs/use-case.md`](../kitty-specs/back-office-mise-en-place-argent-01M984P6/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-ajouts-contrat-01M99TK8` : Back-office, lectures et droits pour les écrans manquants (🗓️ **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptation et consolidation à venir, non mergée ; ADR-326 et 327, OP-N286 à N289 dans la lane i**) | Domaine « Administration et exploitation » : lire ses événements, ventes et relevés (commerçant), voir les terminaux et les vendeurs bloqués de son événement en lecture seule (superviseur), lire et exporter le journal d'audit (prestataire, plateforme limitée à ses lignes), ouvrir Mon compte, lire les réglages d'identité (plateforme). Réalisé : MCH-01, MCH-02, SUP-03, SUP-07 et COM-07 servis ; MCH-07, SUP-01, SUP-04, COM-06 et PLT-09 partiels ; nouvel écran BO-14. Complément de détail, aucun cas d'usage global nouveau | [`kitty-specs/back-office-ajouts-contrat-01M99TK8/docs/use-case.md`](../kitty-specs/back-office-ajouts-contrat-01M99TK8/docs/use-case.md) (diagramme `/illustre`) |
| `back-office-appels-redevance-01M9ATR7` : Back-office, appels des stands, redevance et jours fermés (🗓️ **implémentée, revue terminée le 08/12/2026, acceptation et consolidation à venir, non mergée ; ADR-328 et OP-N290 à N295 dans la lane i**) | Domaines « Administration et exploitation » et « Argent et clôture » : appeler le superviseur et lire l'état (terminal), prendre en charge et clore un appel (superviseur), valider, bloquer ou débloquer la redevance (plateforme), confirmer le paiement ou contester (prestataire), tenir les jours fermés par pays (plateforme). Réalisé : SUP-01 complété, SUP-02, PLT-07, PLT-08 et vue du prestataire (BO-15), tous servis. Complément de détail, aucun cas d'usage global nouveau | [`kitty-specs/back-office-appels-redevance-01M9ATR7/docs/use-case.md`](../kitty-specs/back-office-appels-redevance-01M9ATR7/docs/use-case.md) (diagramme `/illustre`) |

## Questions de nécessité/complétude posées lors de la dernière révision
- Nécessaire pour ce projet ? Voir `06-docs-status.md`.
- Complet au vu des missions mergées à ce jour ? Voir `06-docs-status.md`.
- Validé par : en attente.
