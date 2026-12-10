# Diagrammes de séquence (message) — flux transverses clés

> Statut de complétude : voir `06-docs-status.md`. Un diagramme par flux critique
> qui traverse plusieurs composants (les flux internes à un seul composant vivent
> dans le détail local de la mission concernée). Tous les flux sont désormais en `/illustre` (préférence du porteur du 13/10/2026 ;
> les six flux des missions 1 à 3, d'abord en Mermaid, ont été redessinés et uniformisés le 27/10/2026, décision du
> porteur), sources dans [`diagrams/`](diagrams/).
> Dernière mise à jour : 12/11/2026 (review de la mission 8 : flux « Bascule vers la passerelle et retour » relu, image globale conservée car encore juste, renvoi aux cinq diagrammes locaux) ; 05/11/2026 (plan de la mission 8 : flux « Bascule vers la passerelle et retour » renvoyé aux diagrammes locaux ; statut de la mission 7 corrigé) ; 05/11/2026 (flux « Vente hors ligne » recalé sur la mission 7 implémentée, image non redessinée) ; 30/10/2026 (flux « Vente hors ligne » recalé sur le plan de la mission 7) ; 29/10/2026 (lignes de la mission 6 recalées à la review, aucun flux global redessiné) ; 21/10/2026 (flux « Enrôlement et requête signée d'un terminal », mission « Identité et
> enrôlement des terminaux », mergée le 21/10/2026).
> Flux **cibles**, tirés de `SPECIFICATION.md` et `sync_protocol.md`.
> Complément du 16/11/2026 : mission 9a (remboursements), review terminée, non fusionnée à cette date (depuis dans `main` par la PR #15 le 16/11/2026) : trois diagrammes locaux `/illustre` régénérés sur le code livré (confirmeur tiers du `FAILED`, lien du titulaire, cumul du guichet) ; images globales non redessinées.
> Complément du 17/11/2026 : mission 9b (versements, rapprochements, clôture), review terminée puis mergée sur feat le 17/11/2026 (dans main par la PR #18 le 18/11/2026), **flux implémentés** (servis dans `main` depuis la PR #18 du 18/11/2026), décrits par quatre diagrammes locaux `/illustre` régénérés ; images globales non redessinées.
> Complément du 18/11/2026 : mission 11a (durcissements serveur), relue le 19/11/2026, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`) : un flux interne nouveau, l'ouverture d'une session de vendeur passe par le processus `vendor-pin` avec appel signé et rejeu refusé (diagramme local `sequence-pin-vendeur`, recalé le 19/11/2026) ; cycle de vie de l'IBAN d'un versement (diagramme local `sequence-iban`) ; flux global « Paiement en ligne » inchangé vu du terminal. Aucun flux global à redessiner au plan.
> Complément du 23/11/2026 (mission 9c, relue le 23/11/2026, 6 lots approuvés, non fusionnée) : deux flux locaux recalés sur le code (rendu partiel au guichet, cumul du portefeuille lu sous verrou ; réglages prestataire et organisateur), une ligne d'index ; flux global « Remboursement d'un festivalier » non redessiné (le rendu partiel en est une variante au guichet).
> Complément du 25/11/2026 (mission 11b, relue le 25/11/2026 (11 lots sur 11 approuvés ; WP11 au cycle 2, `e32df355`, tout le code réuni dans la lane k), non acceptée, non fusionnée) : deux flux locaux recalés sur le code (classement d'une anomalie, recherche par numéro), diagrammes régénérés et relus ; flux globaux non redessinés.
> Recalé le 23/11/2026 : mission 10a relue (11 lots sur 11 approuvés), non fusionnée ; les trois diagrammes locaux sont régénérés sur le code réel (fichier de réémission à cinq colonnes, plafond de 35 s sans repli, révocation d'une identification déjà révoquée refusée à l'exécution) ; flux global non redessiné.
> Complément du 20/11/2026 : mission 10a (serveur de l'app festivalier), plan finalisé le 20/11/2026 : trois flux internes nouveaux, identification et révocation à deux, chaîne d'envoi des codes (WhatsApp, SMS principal, SMS de repli), rotation du secret des codes de rattachement et réémission (diagrammes locaux `sequence-kyc`, `sequence-chaine-codes`, `sequence-rotation`). Aucun flux global à redessiner au plan.
> Complément du 26/11/2026 (mission 12b-1, plan finalisé, **review du 27/11/2026, recalé sur le code**) : un flux local nouveau, « Signal, relecture, puis crédit » (PayDunya ; Stripe carte pour la relecture), diagramme `/illustre` dans le détail local ; le flux global « Recharge mobile money » est complété d'un renvoi, non redessiné.

## Flux : Paiement en ligne par bracelet (un seul aller-retour, §7.6)

![Paiement en ligne par bracelet](diagrams/sequence-paiement-en-ligne.png)

Sources : [`sequence-paiement-en-ligne.excalidraw`](diagrams/sequence-paiement-en-ligne.excalidraw), [`sequence-paiement-en-ligne.svg`](diagrams/sequence-paiement-en-ligne.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

## Flux : Enrôlement et requête signée d'un terminal (§8.1, §8.2, §10.3 ; `sync_protocol.md` §3.1)

![Enrôlement et requête signée d'un terminal](diagrams/sequence-terminal-transverse.png)

Sources : [`sequence-terminal-transverse.excalidraw`](diagrams/sequence-terminal-transverse.excalidraw),
[`sequence-terminal-transverse.svg`](diagrams/sequence-terminal-transverse.svg), produits par
[`diagrams/generate.py`](diagrams/generate.py). Implémenté (mission « Identité et enrôlement des terminaux ») :
code d'enrôlement émis par un administrateur, enrôlement sans compte (attestation, certificat client, jetons), puis
chaque requête du terminal avec ses trois preuves. Les flux détaillés (limites et refus audités, ordre des contrôles,
rafraîchissement avec grâce de 60 s, révocation) sont dans le `sequence.md` de la mission. Autorité des terminaux et
signataire des jetons : faux seulement, refusés en production (OP-N73).

## Flux : Vente hors ligne puis synchronisation (§9.3 à §9.6)

![Vente hors ligne puis synchronisation](diagrams/sequence-vente-hors-ligne.png)

Sources : [`sequence-vente-hors-ligne.excalidraw`](diagrams/sequence-vente-hors-ligne.excalidraw), [`sequence-vente-hors-ligne.svg`](diagrams/sequence-vente-hors-ligne.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

> **Recalage du 30/10/2026, confirmé le 05/11/2026 (mission 7 mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026).** L'image ci-dessus date de l'initialisation ; elle
> n'est pas redessinée. La mission 7 la précise sur quatre points. (1) **Aucune recharge espèces hors ligne**
> (décision du porteur du 30/10/2026 ; l'image, relue le 30/10/2026, n'en montre pas) ; un `TOPUP_CASH`
> porté par un lot est rejeté seul (`OFFLINE_NOT_ALLOWED`) avec une anomalie `NON_COMPLIANT_OPERATION` qui porte le
> montant. (2) **Deux processus de snapshots** : `snapshot-content` prépare le contenu (mots de passe chiffrés, enveloppes
> par terminal) et `snapshot-signer` signe, vérifie sa signature contre la clé publique et publie, un grand livre à la fois ; le terminal ne parle qu'à l'API publique, qui ne détient aucun
> secret. (3) Au retour du réseau, un lot signé et chaîné est traité **une transaction par opération** ; le vendeur
> hors ligne garde la session ouverte en ligne (12 h), sans nouvelle connexion. (4) Le terminal peut consulter ses numéros (`GET /device/seq-status`). Détail des flux locaux (politique, snapshot,
> lot, conflit, trou, import du journal) : [`sequence.md`](../kitty-specs/hors-ligne-snapshots-lots-01M645RN/docs/sequence.md)
> de la mission 7 (diagrammes `/illustre` recalés à la review).

## Flux : Bascule vers la passerelle et retour (§9.7)

![Bascule vers la passerelle et retour](diagrams/sequence-bascule-passerelle.png)

Sources : [`sequence-bascule-passerelle.excalidraw`](diagrams/sequence-bascule-passerelle.excalidraw), [`sequence-bascule-passerelle.svg`](diagrams/sequence-bascule-passerelle.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

> **Mission 8 (relue le 12/11/2026, 25 lots approuvés ; dans `main` par la PR #12 le 13/11/2026).** L'image date de l'initialisation ; relue contre le code, elle reste juste et n'est pas redessinée. La mission la précise par cinq flux locaux : bascule (accord, rattrapage jusqu'au filigrane, accusé, `200`), vente sur la passerelle, rendu (`RELEASING` persisté, vidage d'un lot en vol à la fois, continuité vérifiée), reprise forcée à deux et purge manuelle versée au central avant la destruction. Détail : [`sequence.md`](../kitty-specs/passerelle-locale-01M6NM1S/docs/sequence.md) de la mission.

## Flux : Recharge mobile money (§8.5, §11.1)

![Recharge mobile money](diagrams/sequence-recharge-mobile-money.png)

Sources : [`sequence-recharge-mobile-money.excalidraw`](diagrams/sequence-recharge-mobile-money.excalidraw), [`sequence-recharge-mobile-money.svg`](diagrams/sequence-recharge-mobile-money.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

Complément du 27/11/2026 (mission 12b-1, **review du 27/11/2026, code livré, jamais essayé en réel**) : pour PayDunya, la notification n'est qu'un **signal** (preuve d'origine seule, contenu non cru) ; elle est conservée sans effet, puis, la réponse écrite, la réception lance la relecture de la facture auprès de PayDunya (le travailleur d'interrogation reste le filet à 2 minutes) et seule cette relecture authentifiée peut créditer. Stripe carte : même relecture. Wave : le flux ci-dessus reste juste. Voir [`sequence.md`](../kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/docs/sequence.md).

## Flux : Double validation au back-office (§3.2)

![Double validation au back-office](diagrams/sequence-double-validation.png)

Sources : [`sequence-double-validation.excalidraw`](diagrams/sequence-double-validation.excalidraw), [`sequence-double-validation.svg`](diagrams/sequence-double-validation.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

> **Mission 9a (acceptée le 16/11/2026, dans `main` par la PR #15 le 16/11/2026).** L'action d'approbation `WALLET_REFUND` s'ajoute à ce flux : proposition par une personne (`202`), exécution par une autre qui écrit le remboursement et passe la demande `PROCESSING`, puis confirmation `PAID` ou `FAILED` (contre-passation ; `FAILED` refusé en `403` à qui a proposé ou exécuté). Trois diagrammes locaux : [demande et approbation](../kitty-specs/remboursements-01M7AG5V/docs/diagrams/sequence-demande-approbation.png), [autre numéro et décision du titulaire](../kitty-specs/remboursements-01M7AG5V/docs/diagrams/sequence-autre-numero.png), [guichet de retour enchaîné](../kitty-specs/remboursements-01M7AG5V/docs/diagrams/sequence-guichet-retour.png) ; texte dans `kitty-specs/remboursements-01M7AG5V/docs/sequence.md`.

> **Mission 9b (mergée sur feat le 17/11/2026, dans main par la PR #18 le 18/11/2026).** Les actions d'approbation `PAYOUT` (lot de versements, rôle selon le bénéficiaire), `LATE_CLAIM` et `ADJUSTMENT` s'ajoutent à ce flux, sur le même circuit : proposition par une personne (`202`), exécution par une autre. Texte et diagramme : [lot de versements](../kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/diagrams/sequence-lot-versements.png).

## Flux : Clôture d'un événement (§12.1)

![Clôture d'un événement](diagrams/sequence-cloture-evenement.png)

Sources : [`sequence-cloture-evenement.excalidraw`](diagrams/sequence-cloture-evenement.excalidraw), [`sequence-cloture-evenement.svg`](diagrams/sequence-cloture-evenement.svg), produits par [`diagrams/generate.py`](diagrams/generate.py).

> **Mission 9b (mergée sur feat le 17/11/2026, dans main par la PR #18 le 18/11/2026).** Conditions de passage nouvelles (aucune caisse ouverte, échéance de remboursement atteinte, étapes de clôture faites, comptes PSP rapprochés), sept étapes avec aperçu puis exécution unique, verrouillage des grands livres soldés. Diagrammes locaux : [clôture par étapes](../kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/diagrams/sequence-cloture.png), [import et rapprochement](../kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/diagrams/sequence-import-rapprochement.png), [scellement et alertes](../kitty-specs/versements-rapprochements-cloture-01M7JT4G/docs/diagrams/sequence-scellement-alertes.png).

## Flux : Annulation d'une vente, au terminal et au back-office (mission « Encaissement en ligne » ; ADR-122, ADR-123, ADR-129)

Au terminal, les contrôles se font dans l'ordre terminal, vendeur, puis fenêtre (heure de la base) : l'autre vendeur
reçoit `422 REVERSAL_NOT_ALLOWED` sans connaître l'âge de la vente. Hors fenêtre, un `SUPERVISOR` donne un jeton sur place,
lié à la vente et à usage unique.

![Annulation au terminal](../kitty-specs/terminaux-paiement-en-ligne-01M52QB9/docs/diagrams/sequence-annulation.png)

Au back-office, `reversePayment` ne touche pas au grand livre : il crée une demande `SALE_REVERSAL` (`202`) qu'une seconde
personne distincte approuve, ce qui exécute l'annulation.

![Annulation au back-office](../kitty-specs/terminaux-paiement-en-ligne-01M52QB9/docs/diagrams/sequence-annulation-backoffice.png)

Sources et autres flux de la mission (session de vendeur, paiement par bracelet, QR commerçant, QR client) :
[`sequence.md`](../kitty-specs/terminaux-paiement-en-ligne-01M52QB9/docs/sequence.md).

## Index des flux couverts

| Flux | Domaines traversés | Mission(s) source |
|---|---|---|
| Paiement en ligne par bracelet | Terminal, bracelets, API, grand livre | `bracelets-nfc-01M4TD3W` (✅ mergée le 16/10/2026, dans `main` par la PR #3 : demande de mot de passe au processus des clés et lecture `POST /taps` servies ; lecture embarquée dans une opération, avec lecture suspecte persistée malgré l'échec ; le paiement lui-même vient en mission 5) ; `terminaux-paiement-en-ligne-01M52QB9` (✅ mergée le 26/10/2026 sur `feat/terminaux-paiement-en-ligne`, dans `main` par la PR #6 le 27/10/2026) : vente attribuée au vendeur, lignes, annulation à deux voies, QR commerçant et client — flux remonté dans la section « Annulation d'une vente » ci-dessus, six flux locaux dans [`sequence.md`](../kitty-specs/terminaux-paiement-en-ligne-01M52QB9/docs/sequence.md)) |
| Enrôlement et requête signée d'un terminal | Back-office, terminal, API, autorité des terminaux, attestation, base | `identite-enrolement-terminaux-01M52R6H` (✅ mergée le 21/10/2026, dans `main` par la PR #4 : flux remonté ici, détail dans [`sequence.md`](../kitty-specs/identite-enrolement-terminaux-01M52R6H/docs/sequence.md) ; la demande de mot de passe et la lecture du flux « Paiement en ligne par bracelet » passent par les trois preuves) |
| Vente hors ligne puis synchronisation | Terminal, synchronisation, grand livre | `hors-ligne-snapshots-lots-01M645RN` (✅ mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026) : côté serveur, snapshot signé servi au terminal (processus `snapshot-content` puis `snapshot-signer`), lot signé traité une transaction par opération, conflits et trous, import du journal d'un terminal révoqué ; aucune recharge espèces hors ligne ; flux locaux dans [`sequence.md`](../kitty-specs/hors-ligne-snapshots-lots-01M645RN/docs/sequence.md) ; passerelle : mission 8 |
| Bascule vers la passerelle et retour | Passerelle, API, grand livre | `passerelle-locale-01M6NM1S` (✅ mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026) : flux précisé par cinq diagrammes locaux `/illustre` (bascule, vente sur la passerelle, rendu, reprise forcée à deux, purge manuelle), voir [`sequence.md`](../kitty-specs/passerelle-locale-01M6NM1S/docs/sequence.md) ; l'image globale ci-dessus est relue et conservée |
| Recharge mobile money | App festivalier, PSP, API, grand livre | `recharges-caisses-psp-01M5YEBA` (✅ mergée le 29/10/2026 sur `feat/recharges-caisses-psp` (squash `a865462c`), acceptée (`d62258a2`), dans `main` par la PR #8 le 29/10/2026 (CI verte)) : demande, notification conservée puis traitée, interrogation planifiée, notification refusée, contestation carte — flux locaux dans [`sequence.md`](../kitty-specs/recharges-caisses-psp-01M5YEBA/docs/sequence.md) ; flux global ci-dessus recalé le 29/10/2026 (200 dès la conservation du corps brut, traitement à part, `take_deposit_from_balance`) |
| Session de caisse et recharge en espèces | Terminal, back-office, API, moteur, base | `recharges-caisses-psp-01M5YEBA` (✅ mergée le 29/10/2026 sur `feat/recharges-caisses-psp` (squash `a865462c`), acceptée (`d62258a2`), dans `main` par la PR #8 le 29/10/2026 (CI verte)) : ouverture, comptage, fermeture, recharge espèces et caution due — flux locaux dans [`sequence.md`](../kitty-specs/recharges-caisses-psp-01M5YEBA/docs/sequence.md) |
| Double validation au back-office | Back-office, API, base | `terminaux-paiement-en-ligne-01M52QB9` (annulation d'une vente `SALE_REVERSAL`, ADR-129 : demande `202` puis approbation par une seconde personne) ; `identite-roles-double-validation-01M4DNDN` (✅ mergée le 09/10/2026 (10/10 WP, acceptée) : mécanisme générique livré et prouvé par une action de démonstration ; actions branchées par les missions suivantes) ; `configuration-parties-evenements-01M4GCJ9` (✅ mergée le 13/10/2026 : huit actions de configuration, dont deux de niveau plateforme) ; `bracelets-nfc-01M4TD3W` (✅ mergée le 16/10/2026, dans `main` par la PR #3 : trois actions de clé `TAG_KEY_CREATE`, `TAG_DEK_ROTATE`, `TAG_KEY_RETIRE`, exécutées par un travail de clé, et sortie de liste noire `REINSTATE_MEDIA`) |
| Clôture d'un événement | Back-office, API, base | `fondations-grand-livre-01M4AY8M` (passages de statut exercés par le rejeu du scénario, tous acceptés sans `CL019` ; pas encore de back-office) ; `configuration-parties-evenements-01M4GCJ9` (✅ mergée le 13/10/2026 : conditions et passages de statut servis par l'API, `LIVE` à deux par `EVENT_GO_LIVE`) |
| Remboursement d'un festivalier (demande, approbation à deux, confirmation, guichet de retour) | App festivalier, API, base, back-office, caissier | `remboursements-01M7AG5V` (✅ acceptée le 16/11/2026, dans `main` par la PR #15 le 16/11/2026) : trois diagrammes locaux `/illustre` |
| Versements, rapprochements et clôture (clôture par étapes, lot à deux, import et rapprochement, scellement et alertes) | Back-office, API, base, processus maintenance, copie externe simulée | `versements-rapprochements-cloture-01M7JT4G` (✅ **mergée sur feat le 17/11/2026, dans main par la PR #18 le 18/11/2026**) : quatre diagrammes locaux régénérés `/illustre` |
| Ouverture d'une session de vendeur par le processus du PIN ; lot de bracelets par fonction contrôlée ; cycle de vie de l'IBAN d'un versement | Terminal, back-office, API, processus `vendor-pin`, base | `durcissements-serveur-01M7QAJD` (✅ mergée, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`)) : diagrammes locaux dans `kitty-specs/durcissements-serveur-01M7QAJD/docs/sequence.md` |
| Identification d'un festivalier au guichet et révocation à deux ; chaîne d'envoi des codes ; rotation du secret des codes de rattachement et réémission | Caissier, administrateurs, app festivalier, API, base, commande d'exploitation | `serveur-app-festivalier-01M7WB69` (🔍 relue le 23/11/2026, non fusionnée) : diagrammes locaux dans `kitty-specs/serveur-app-festivalier-01M7WB69/docs/sequence.md` |
| Rendu partiel en espèces au guichet ; réglages prestataire et organisateur | Caissier, seconde personne, prestataire, organisateur, API, base | `remboursement-partiel-especes-01M84932` (🔍 relue le 23/11/2026, non fusionnée) : deux diagrammes locaux `/illustre` régénérés, détail dans [`sequence.md`](../kitty-specs/remboursement-partiel-especes-01M84932/docs/sequence.md) |
| Recherche et classement au back-office (ventes, anomalies, numéro de festivalier) | Personnel, API, base | `routes-backoffice-01M86KT6` (🔎 relue le 25/11/2026, non fusionnée) : deux diagrammes locaux `/illustre`, détail dans [`sequence.md`](../kitty-specs/routes-backoffice-01M86KT6/docs/sequence.md) |
| Connexion du personnel et relais du back-office vers l'API | Navigateur, back-office, Keycloak, API | `back-office-web-01M8W82D` (✅ acceptée (`61e7a99b`) et fusionnée sur `feat/back-office-web` (`6ad347c7`) le 03/12/2026, dans `main` par la PR #36 (`4eb9f247`) le 03/12/2026 ; revue post-fusion : conforme avec réserves) : un diagramme local `/illustre` régénéré et relu, détail dans [`sequence.md`](../kitty-specs/back-office-web-01M8W82D/docs/sequence.md) |
| Signal, relecture, puis crédit (PayDunya ; Stripe carte) | PSP, API, base, travailleur d'interrogation | `adaptateurs-fournisseurs-choisis-01M8BXJA` (🔎 relue le 27/11/2026, non fusionnée) : un diagramme local `/illustre`, détail dans [`sequence.md`](../kitty-specs/adaptateurs-fournisseurs-choisis-01M8BXJA/docs/sequence.md) |
| Enrôlement avec signature par KMS, et branche KMS injoignable (`503`, code non consommé) | Terminal, API publique, AWS KMS, base | `autorite-terminaux-kms-01M8NZVS` (relue le 01/12/2026, 8 lots approuvés, non fusionnée) : un diagramme local `/illustre`, détail dans [`sequence.md`](../kitty-specs/autorite-terminaux-kms-01M8NZVS/docs/sequence.md) |
| Bascule vers une passerelle refusée (`422 GATEWAY_V2_ONLY`, garde `CL070`) | Client, API, base | `passerelle-v2-01M8S54V` (🔍 implémentée, revue terminée le 02/12/2026, non mergée) : un diagramme local `/illustre` régénéré et relu, détail dans [`sequence.md`](../kitty-specs/passerelle-v2-01M8S54V/docs/sequence.md) |
| Guichet de retour : caution rendue, solde en casse (`PROMO_EXPIRY`, `BREAKAGE`, `release_media` à solde nul) | Terminal du guichet, API, base | `retrait-remboursements-01M8VDPK` (review terminée (10/10 approuvés le 02/12/2026), acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main ; code dans la lane `j`, commit `59fa7a9a`) : un diagramme local `/illustre`, régénéré à la review (flux exact, bandeau « Implémenté, revue terminée »), relu en image ; casse en tête du règlement, plafond et contestation tardive en texte, détail dans [`sequence.md`](../kitty-specs/retrait-remboursements-01M8VDPK/docs/sequence.md). Vues globales (clôture §12.1) non redessinées ; l'appel de restitution vaut confirmation (OP-N225, bloque la production) |
| Achat d'UV au guichet : conversion, dette du guichet, règlement refusé (`DESK_DEBT_OPEN`) puis accepté après le dépôt | Terminal du guichet, organisateur, plateforme, API, base | `conversion-uv-01M8VE70` (🔀 acceptée (`0c8408c6`) et fusionnée sur `feat/conversion-uv` (`ad10ed58`) le 04/12/2026, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026 ; review terminée le 04/12/2026 ; plan finalisé le 03/12/2026) : un diagramme local `/illustre` régénéré le 04/12/2026 avec bandeau « Implémenté, approuvé, fusionné, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026 », relu en image (garde `CL007`, refus 409) ; achat par PSP, dette non versée, versement unique et couverture en texte, détail dans [`sequence.md`](../kitty-specs/conversion-uv-01M8VE70/docs/sequence.md). Vues globales (clôture §12.1) non redessinées |
| Écriture au back-office avec authentification récente (`401 REAUTH_REQUIRED`, fenêtre Keycloak `max_age=300`, vérification d'`auth_time` et du même `sub`, nouvel envoi avec la même clé d'idempotence) | Navigateur, back-office, Keycloak, API | `back-office-ecritures-01M90MS5` (✅ **implémenté, approuvé (13 lots sur 13, 04/12/2026), en cours de fusion (pas encore dans `main`)** ; plan `0eda0082`, `3aece676`) : un diagramme local `/illustre` généré et relu, code conforme au flux dessiné, parcours Playwright non exécuté, détail dans [`sequence.md`](../kitty-specs/back-office-ecritures-01M90MS5/docs/sequence.md) |
| Connexion sur la page thémée puis rendu de la coque (profil lu par `getStaffProfile`, entrées actives ou grisées d'après la carte des écrans et `can(op)`) | Navigateur, Keycloak thémé, back-office, API | `back-office-maquettes-v2-01M95XY3` (🔍 **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** ; plan `054790a2`, artefacts `ba94a7b2`, code dans la lane k) : un diagramme local `/illustre`, non redessiné à la review (le flux dessiné est exact) ; le flux global « Connexion du personnel et relais du back-office vers l'API » reste juste, seule la page de connexion change d'apparence ; détail dans [`sequence.md`](../kitty-specs/back-office-maquettes-v2-01M95XY3/docs/sequence.md) |
| Écriture à deux personnes par un écran du prestataire ou de la plateforme (version de contrat, de profil ou clé : relais à liste fermée, `202`, demande dans les approbations, seconde personne) | Navigateur, relais du back-office, API, seconde personne | `back-office-prestataire-plateforme-01M96BW6` (✅ **implémentée, revue terminée le 06/12/2026 (7 lots approuvés, lane-g `165e4daf`), non consolidée sur feat, non fusionnée ; ADR-319**) : un diagramme local `/illustre` regénéré le 07/12/2026 (double envoi bloqué, clé neuve après refus 4xx, étapes en `SETTLING`) ; les flux globaux « Écriture au back-office avec authentification récente » et « Double validation au back-office » restent justes ; détail dans [`sequence.md`](../kitty-specs/back-office-prestataire-plateforme-01M96BW6/docs/sequence.md) |
| Clôture d'une étape d'événement par l'organisateur (aperçu obligatoire, confirmation, réauthentification récente, `409` avec condition manquante, transition en `202`) | Navigateur, relais du back-office, API | `back-office-cycle-evenement-01M96NC3` (🗓️ **implémentée, revue terminée (9 lots approuvés le 07/12/2026), acceptation et consolidation à venir, non mergée**) : un diagramme local `/illustre` regénéré le 07/12/2026 (double envoi bloqué, clé neuve après refus 4xx, étapes en `SETTLING`) ; les flux globaux « Écriture au back-office avec authentification récente » et « Double validation au back-office » restent justes ; détail dans [`sequence.md`](../kitty-specs/back-office-cycle-evenement-01M96NC3/docs/sequence.md) |
| Compte d'envoi des e-mails du prestataire : enregistrement (mot de passe scellé, jamais rendu), puis e-mail d'essai derrière la garde anti-SSRF | Navigateur, relais du back-office, API, anneau `SMTP_KEYRING`, garde anti-SSRF, serveur SMTP | `back-office-mise-en-place-argent-01M984P6` (🗓️ **implémentée, revue terminée (13 lots approuvés le 07/12/2026), non mergée**) : un diagramme local `/illustre` (garde de réauthentification de l'API ajoutée) ; détail dans [`sequence.md`](../kitty-specs/back-office-mise-en-place-argent-01M984P6/docs/sequence.md) |
| Retrait d'un administrateur de la plateforme (réauthentification récente avant l'idempotence, `revoke_platform_admin` : verrou des attributions actives, refus de soi-même et du dernier administrateur, audit dans la même transaction) | Navigateur, relais du back-office, API, base | `back-office-finition-01M9DCFY` (🔍 **implémentée, relue (19 lots approuvés le 09/12/2026), consolidation en cours, non mergée ; ADR-330**) : un diagramme local `/illustre` régénéré à la revue (bandeau « Implémenté ») et relu, flux conforme au code (`platform-admins.list.controller.ts`, migration 0115) ; détail dans [`sequence.md`](../kitty-specs/back-office-finition-01M9DCFY/docs/sequence.md) |

> Complément du 01/12/2026 (mission 12b-2, relue le 01/12/2026, 8 lots approuvés, non fusionnée) : le flux « Enrôlement et requête signée d'un terminal » reste juste ; la mission y ajoute la signature du certificat puis du jeton par AWS KMS et une branche d'échec `503 SERVICE_UNAVAILABLE` (KMS injoignable : rien n'est écrit, le code n'est pas consommé). Diagramme local `/illustre`, flux global non redessiné. Proposition de l'Agent recalée à la review, en attente de confirmation du porteur.

## Questions de nécessité/complétude posées lors de la dernière révision
- Nécessaire pour ce projet ? Voir `06-docs-status.md`.
- Complet au vu des flux transverses réellement implémentés à ce jour ? Voir `06-docs-status.md`.
- Validé par : en attente.
