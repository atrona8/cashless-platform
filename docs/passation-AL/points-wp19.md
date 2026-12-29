# Mission AL : tous les points « WP19 » de la fiche, avec leur issue

Source : `fiche-implementation.md` (notes du 26/12 au 29/12/2026). « Consigné » veut dire écrit dans
`docs/POINTS_OUVERTS.md` (OP-N) ou `docs/DECISIONS_ADR.md` (ADR) ; rien n'y est déclaré levé sans test.

| N° | Point | Issue |
|---|---|---|
| 1 | Mesure de départ NFR-002 sur `9dc17e226`, même machine et même séance | Mesuré : `preuves.md`, « Latence » |
| 2 | Ligne d'OP-N185 du tableau | Corrigé (documents) |
| 3 | `tools/nfc-bench` juge sur un p99 que la SPEC ne demande pas | Corrigé, `9974e8d62` (p99 affiché ; `test_analyse_mesures.py`) |
| 4 | ADR-336 absente de l'index des ADR | Corrigé (index, et statut « modifiée par ADR-434 ») |
| 5 | Extension `.sql` des suites pgTAP citées | Corrigé dans le registre (`rules-register.spec.ts` refuse un fichier cité absent) |
| 6 | Liste des opérations écartées des balayages d'isolement, à vider et supprimer | Corrigé, `b18d5e5eb` |
| 7 | OP-N163, agent sans téléphone ; numéros fictifs au personnel de démonstration | Corrigé, `b18d5e5eb` ; OP-N163 annoté |
| 8 | Aucun frais d'activation au central (OP-N413) | Sans objet : levé par WP20 |
| 9 | Résolveur de frais sans `payer_purpose`, règles anciennes sans fermeture, back-office qui propose des valeurs refusées, version de 1970 sans audit, OP-N228 | Consigné : OP-N422 ; OP-N228 annoté |
| 10 | Clé désactivée avant `0159`, report sans alerte | Consigné : OP-N423 |
| 11 | Recherche de clé partagée bornée au prestataire | Sans objet : ADR-442 et `0161` |
| 12 | Répliques `mrk-` ; `0161` s'arrête sur une base de démonstration amorcée | Consigné : OP-N423 ; procédure dans `exploitation-et-deploiement.md` §1 |
| 13 | Rejouer les migrations sur une base neuve | Fait : `0001` à `0164`, rôles et droits, code 0 |
| 14 | `tests_edge_replication` sensible à une autre base | Consigné : OP-N435 |
| 15 | Le formulaire du back-office n'interdit pas une date de profil passée | Consigné : OP-N433 (la base refuse : `tests_al_jurisdiction_psp`) |
| 16 | `cashless_edge` sans lecture directe d'`edge_device_seq_acked` | Corrigé (ADR-439, SPEC §13.1) |
| 17 | Audit avant `PROMO_EXPIRY` et `BREAKAGE` ; dépôt sans verrou du bracelet ; `activateMedia` sans liste noire | Consigné : OP-N427 |
| 18 | Anomalie sans grand livre d'un bracelet neuf en liste noire | Vérifié par lecture, consigné : OP-N427 |
| 19 | Restitution refusée en `SETTLING` : message technique | Consigné : OP-N427 |
| 20 | Consigne pour relever le plafond de 50 000 XOF | Corrigé : `exploitation-et-deploiement.md` §3 |
| 21 | Garde `CL160` contournable par les frais PSP | Sans objet : remplacé le 28/12, corrigé par WP20 |
| 22 | Détail du refus `CL160` en français seulement | Consigné : OP-N424 |
| 23 | Version la plus basse d'une règle de frais (deux endroits) | Consigné : OP-N422 |
| 24 | Refus de la passerelle non réglables | Consigné : OP-N424, OP-N415 |
| 25 | `record_offline_operation_fact` et recul d'horloge (`CL001` intermittent) | Sans objet : corrigé par WP08 |
| 26 | Contre-passation aux lignes libres | Corrigé par WP22 (`0163`) ; OP-N417 à jour |
| 27 | Anomalie de manque ouverte après une contre-passation à deux | Consigné : OP-N424 |
| 28 | `setVendorStatus` sans connexion récente, `409` au lieu de `401`, passerelle sans habilitation, PIN jugé par commerçant | Consigné : OP-N426 |
| 29 | Plus de 100 vendeurs sans point de vente ; événements passés comptés | Consigné : OP-N426 |
| 30 | Latence à refaire au calme ; `device-latency` et `snapshot-latency` seuls | Mesuré : `preuves.md`, « Latence » |
| 31 | Commission supérieure à la vente tardive, pas d'aperçu, `resolvable` sans motif, textes en français, devise et demande cherchées dans une liste bornée | Consigné : OP-N424 |
| 32 | Lot d'annulation arrivé avant sa vente | Consigné : OP-N424 |
| 33 | Ouvertures de session simultanées au bon PIN (gardé par le porteur) | SPEC §3 précisée ; OP-N426 |
| 34 | Barre latérale de 248 px à 390 px ; demande sans signal d'anomalie close | Consigné : OP-N433, OP-N424 |
| 35 | `setVendorPosAccess` sans version ; points de vente lus événement par événement | Consigné : OP-N426 (lenteur non mesurée) |
| 36 | Compte SMS en SQL brut sous `cashless_app` ; en-tête de `0156` | Consigné : OP-N428 |
| 37 | Verrou pendant l'essai, SMS déjà pris, aucun compte réel, ADR-288, retrait et audit, deux lectures de plus à l'accueil (rappelé deux fois) | Consigné : OP-N428 (coût des deux lectures : **non mesuré**) |
| 38 | Changement de fournisseur sous réglage ouvert ou fermé | Consigné : OP-N428 |
| 39 | `own.closed` et `own.hint` | `own.closed` : fait par WP13 ; `own.hint` corrigé, `8cc3469b6` |
| 40 | `consignation.spec` à étendre aux OP de la mission | Corrigé (OP-N407 à N435, fiche §21 et test) |
| 41 | ADR-336, ADR-434, OP-N307 à mettre à jour | Corrigé (documents) |
| 42 | Après 5 minutes, session fermée sur le détail d'une demande et les virements PSP | Vérifié par lecture seulement, consigné : OP-N433 |
| 43 | Consigne de déploiement et fiche DevOps du rôle dédié de la coupure | Corrigé : `exploitation-et-deploiement.md` §2 (la consigne sur le propriétaire est remplacée par le rôle dédié) |
| 44 | Purge horaire ; statut de l'ADR-435 | Corrigé (ADR-435) |
| 45 | `PLATFORM_ADMIN` lecteur de `getMerchantArticleStatement` | Sans objet : tranché et retiré du contrat (WP16) |
| 46 | Relevé par article non paginé, totaux différents, libellés, CSV | Consigné : OP-N425 |
| 47 | Scellement sous `cashless_maint`, `application_name`, transaction préparée | Consigné : OP-N432 |
| 48 | `ledger_tx_cutter` hors préfixe, hérite des 14 rôles | Consigné : OP-N432 |
| 49 | Propriétaire sans droits étendus : **bloque la production** | Consigné : OP-N434 et consigne §2, « constaté en local, à vérifier sur un vrai RDS » |
| 50 | Bornes des gros relevés par processus, données lues avant la demande | Consigné : OP-N425 |
| 51 | Captures de « préparation en cours » | **Non faites** : OP-N433 |
| 52 | Réponses d'erreur sans `request_id` | Consigné : OP-N433 |
| 53 | Contenus refusés : part d'un compte, débit, masquage, compte des abandons | Consigné : OP-N429 |
| 54 | Bandeau SMS : captures et essai au navigateur | **Non faits** : OP-N433 |
| 55 | `test/server` et préférences du back-office non rejoués depuis `65b7df734` | Rejoués : `preuves.md`, « Suites » |
| 56 | Motif vide d'un changement de plafond refusé par `CL160` | Sans objet : `failure_reason` est rempli |
| 57 | `fee_rule_id` et `memo` non comparés ; requête de détection | Consigné (OP-N417) ; requête dans la consigne §1, jouée sur la base de démonstration (aucune ligne) |
| 58 | OP-N413 « Levé », statut et titre de l'ADR-447, OP-N417 | Corrigé (documents) |
| 59 | ADR du classement de la commission rendue ; liste fermée dans l'ADR, l'OP et la SPEC §5.1, §5.3, §5.4 | Corrigé : ADR-450, SPEC 1.7 |
| 60 | `OPE_PERTES` en « Autres mouvements » | Consigné : OP-N425, ADR-450 |
| 61 | Recharge en espèces erronée sans correction ; retrait d'un événement accepté | Consigné : OP-N430 |
| 62 | `PRD.md` : versement en échec et `PAYOUT_FAILED` | Corrigé. La ligne visée décrit un remboursement, circuit retiré (mission B) : les deux voies sont nommées |
| 63 | Plafond commun à la base qui fait rougir une suite en parallèle | Consigné : OP-N435 |
| 64 | `psp_fee_bearer` dans la cascade, au contrat selon la SPEC | Consigné : OP-N431 |
| 65 | A33 à rejouer après reprise de la lane s | Fait : suites `webhooks/retry` vertes |
| 66 | Mêmes clés prévisibles pour la mission FE ; `TOPUP_OTHER` sans session | Consigné : OP-N421, `PROMPTS-A-ENVOYER.md` |
| 67 | Données descriptives d'une écriture de versement ; contrôle d'une base existante | Consigné : OP-N420 ; contrôle dans la consigne §1 |
| 68 | ADR-448 « À coder » ; OP-N420 levé seulement après relecture | Corrigé ; OP-N420 **reste ouvert** |
| 69 | Versement légitime retardé par une autre transaction (dernière relecture de WP23) | Consigné : OP-N420 |
| 70 | Alerte répétée après une contestation de carte | Déjà consignée (§21) ; rappelée dans la consigne §3 |
| 71 | Consignes d'exploitation d'OP-N416, N418, N419 | Corrigé : consigne §3 |
| 72 | Écrans dans un vrai navigateur et à 390 px avant la clôture (WP20) ; relecture de la garde de `0160` | **Non faits** : OP-N433 ; relecture : `relecture-humaine.md` |
| 73 | Vérifier que la liste des versions des lanes est la dernière | Fait : chaque tête de lane est ancêtre de la lane r |

## Hors fiche, trouvé par WP19

| N° | Point | Issue |
|---|---|---|
| H1 | `tools/activite-simulee` échouait depuis la mission : sa règle `OPERATOR_CONTRACT` en `SALE_AMOUNT` est refusée (422) | Corrigé : règle retirée (elle n'était prélevée par rien) |
| H2 | La carte des rôles du back-office ne suivait plus le contrat (`PLATFORM_ADMIN` sur `getMerchantArticleStatement`), suite rouge | Corrigé, `8d3235533` : WP16 (`32856b28a`) a changé le contrat sans lancer `gen:roles` (droit en moins) |
| H3 | Contrôle du contrat rouge : `x-roles/roles.json` et le compte épinglé non suivis par WP16 | Corrigé (droit en moins ; empreintes de `contract-baseline.json` inchangées, ordre seul) |

## À signaler hors de cette lane (artefacts de planification, non modifiés)

- `revalidation.md` : plus aucune ligne « à faire » depuis le 29/12/2026 (NFR-005, `preuves.md`).
