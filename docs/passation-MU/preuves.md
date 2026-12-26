# Preuves de la mission « modèle unique » (WP14)

Jouées le 25/12/2026 sur la branche de la lane n (WP01 à WP13 et WP16 fusionnés), PostgreSQL local `127.0.0.1:5433`,
bases `cashless_mu14*` seulement. Ce qui n'a pas été vérifié est listé à la fin.

## Critères de succès

| Critère | Preuve | Commande | Résultat |
|---|---|---|---|
| SC-001 : aucun chemin vers l'ancien modèle | `psp-settlement-journey.spec.ts`, « SC-001 par l'API » ; pgTAP `tests_single_funds_model.sql` (colonnes absentes, grands livres et comptes refusés au propriétaire et à `cashless_app`), `tests_single_funds_model_upgrade.sql` | Jest sur le fichier ; `pgtap-par.sh` | Vert |
| SC-002 : scénario de référence à 100 % | `scenario_reference_test.sql` (84), `test/scenario/replay`, `api-config-replay`, `closing-journey` | `pgtap-par.sh` ; batterie de l'API | Vert : 84 assertions pgTAP ; suites `scenario/` vertes dans la batterie de WP16 et après WP13 |
| SC-003 : de la recharge par carte au versement sans intervention technique | `psp-settlement-journey.spec.ts`, les neuf tests du parcours (le dixième du fichier est SC-001) | Jest sur le fichier, base neuve | Vert : 10 tests sur 10, sur base neuve, rejoué par la relecture. Limites : « Exceptions » ci-dessous |
| SC-004 : virement seul, autre rôle, au-delà du solde : refusés | table « Refus » ci-dessous | Jest et pgTAP | Vert : 100 % des essais refusés |
| SC-005 : note aux équipes, 100 % des écarts du contrat | comparaison structurée d'`openapi.yaml` entre `ab731e4b0` et la mission (hors textes) avec `contracts/contract-delta.md`, puis avec `docs/notes/equipe-terminal-mission-MU.md` et `equipe-festivalier-mission-MU.md` | script de comparaison du lot | Vert : les écarts sont exactement R1 à R5 et A1 à A4, tous dans les deux notes. Aucun `ProblemCode` nouveau |
| SC-006 : schéma consolidé périmé détecté | contrôle `check:schema` de WP13 et ses mutations (`protection/WP13.md`) | `npm run check:schema -w @cashless/ledger-sql` | Vert : schéma à jour ; les mutations de WP13 sont détectées |
| SC-007 : démonstration régénérée depuis une base vide | `tools/activite-simulee/generer.sh` | conteneur d'essai, port 5446 | Vert, rejoué après la suppression de la colonne (WP13) : 11 contrôles sans faute, 9 événements, 18 virements PSP, 12 min |
| FR-014 : les écrans d'argent des trois profils ne changent pas hors annonces | comparaison du texte des écrans, point de départ et mission, mêmes données | voir « Écrans » | Vert : 90 lectures sur 96 identiques au mot près, les 6 autres sont des changements annoncés |
| Latence du paiement en ligne | `end-to-end/payment-latency`, trois passages alternés par code | voir « Latence » | Vert : p95 maximal 93,9 ms (seuil 200 ms), moyenne de 5 % sous le départ (seuil + 10 %) |

## Parcours SC-003

Tout ce qui touche l'argent passe par HTTP : frais, recharge et notification du PSP, ventes, clôture, virement PSP,
rapprochement des relevés, étapes de règlement, versement (justificatif, validation, échec, reprise), redevance, `CLOSED`.

Exceptions, écritures directes en préparation :

- la configuration PSP de la plateforme est amorcée : aucune route ne la crée (OP-N237) ;
- la préparation des versements passe par le vrai travail planifié (`PayoutDueWorker`, processus de maintenance), sans
  route HTTP ;
- préparation sans argent : personnes et rôles, point de vente, commerçant, catalogue, portefeuille et bracelet, et la
  date de fin de l'événement posée dans le passé.

État final vérifié : somme nulle et aucune dérive, `money_held = total_claims`, couverture à 0, banque et PSP à 0 après
les versements (la banque égale ce qui reste dû avant de payer), grand livre `LOCKED`.

## Refus (T071)

Suites pgTAP : `tests_single_funds_model` (S) et `tests_psp_settlement` (V). Les essais « `cashless_app` » portent ce nom au
début de leur intitulé et tournent sous ce rôle ; ceux du virement ont un contrôle positif (« virement à deux administrateurs
accepté »).

| Essai | Par l'API | En base, `cashless_app` | En base, propriétaire | Refus attendu |
|---|---|---|---|---|
| Créer un événement de l'ancien modèle | parcours, « SC-001 par l'API » : champ sans effet, `201`, comptes à la plateforme | S : « grand livre tenu par l'organisateur refusé », « banque au nom de l'organisateur refusée », « impossible de se fabriquer une partie plateforme » | S : « le modèle ne s'écrit plus », « grand livre de l'ancien modèle … refusé », parties 2 et 3 | `42703` (colonne absente) ; `CL001` ; `42501` (fausse partie) |
| Changer le titulaire ensuite | aucune route | S : « changer le titulaire du grand livre refusé », « … de A-BANQUE refusé », « … de A-PSP-WAVE refusé » | S : « changement de titulaire après coup : refusé », « A-BANQUE : … » et « A-PSP-WAVE : changement de titulaire après coup refusé » | `42501` (aucun droit) sous `cashless_app` ; `CL001` pour le propriétaire |
| Virement avec un autre rôle | parcours (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`) ; `psp-settlement.spec`, « autre rôle : 403 » ; `psp-settlement-access.spec` | V : « auteur qui n'est pas de la plateforme », « valideur … », « auteur au rôle retiré » | V, partie 5 : mêmes cas | `403` ; `CL041` |
| Virement par une seule personne | parcours et `psp-settlement.spec`, « auteur refusé » | V : « une seule personne » | V, partie 5 : même cas ; « auteur = valideur refusé par la table » | `403`, demande `PENDING` ; `CL023` ; `23514` (table) |
| Virement au-delà du solde | parcours et `psp-settlement.spec`, « montant supérieur au solde » ; concurrence, « somme de deux virements » | V : « solde dépassé d'une unité », « refus, rien n'est écrit » | V, partie 6 : mêmes cas, « PSP vide : refus » | demande `FAILED`, aucune écriture ; `CL007` |
| Écrire la table sans la fonction | aucune route | V : « insertion directe refusée », « UPDATE direct refusé », « DELETE direct refusé » | V : « UPDATE refusé », « DELETE refusé », « TRUNCATE refusé » | `42501` ; `P0001` (table immuable) |

Mutations sur une copie de la base, chacune rouge sur les essais `cashless_app` visés, et sur eux seuls parmi ces essais (les
autres lignes des suites n'ont pas été comparées) : contrôle du rôle retiré
(`CL041`), contrôle de la seconde personne retiré (`CL023`), contrôle du solde retiré (`CL007`), droit `UPDATE` sur `ledger` et
`account` donné à `cashless_app`.

Limite connue (OP-N393, hors de ce lot) : la règle à deux personnes de la base croit les identités transmises par
l'API ; le rôle `cashless_app` garde `post_transaction`. Le propriétaire de la base peut tout, y compris retirer les
gardes : les colonnes « propriétaire » disent que les gardes valent aussi pour lui tant qu'elles sont en place.

## Vérifications jouées

Les décomptes pgTAP complets précèdent les 8 assertions ajoutées à V et les 3 ajoutées à S en relecture ; ces deux suites
ont été rejouées depuis (98 et 65, vertes).

| Vérification | Résultat |
|---|---|
| pgTAP, mission | 125 suites sur 125 jouées ; 3 rouges connus, identiques au départ (`tests_9b_rights`, `tests_14k_rights`, `tests_refund_drops` : un rôle de trop sur ce serveur) |
| pgTAP, départ | 120 suites sur 120 jouées, les 3 mêmes rouges |
| Parcours, accès `PSP_SETTLEMENT`, `occurrence-map-c` | 18 tests verts, base neuve |
| Concurrence (6 suites) ; `psp-poller` (8) ; lots concurrents (1) | 24, 61 et 3 tests verts |
| Parcours hors ligne (2) ; clés des snapshots (2) ; codes de rattachement (2) | 15, 10 et 24 tests verts |
| Contrôles, scellement et reçus (8) | 127 tests verts au rejeu ; au premier passage, 13 rouges dans `receipt-purge` : préparation (`beforeAll`) au-delà de 60 s |
| Batterie parallèle de l'API après WP13 (4 parts, lane m) | 6 908 tests passés, 28 ignorés, 4 rouges dans 3 suites : `migrate-notifier-password` (verte rejouée seule), `psp-settlement-access` et `occurrence-map-c` (corrigées dans ce lot, vertes ci-dessus) |
| Matrice des rôles `x-roles` | 6 tests verts |
| Latences : configuration, bracelets, codes imprimés, recharges, PIN vendeur, snapshots, relevés (consultation, p95 332 ms au plus, et import), ventes | vertes |
| Latences : terminaux, lots hors ligne | seuils dépassés, voir « Latence » |
| ESLint, Prettier (fichier de test), typecheck de l'API, `check:schema` | verts |

Mutation : l'accès de la plateforme élargi à une action de plus que `PSP_SETTLEMENT` fait échouer `psp-settlement-access`.

## Écrans (FR-014)

Deux piles complètes (Keycloak, API, back-office, base neuve), l'une au départ, l'autre sur la mission, avec le même semis et
le même argent : un événement en règlement, 75 000 FCFA dus au prestataire et son versement préparé. Texte de l'écran relevé
par Chrome en français pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` : 25 adresses chacun, puis 7 écrans à
sélecteur avec le prestataire et l'événement choisis. Identifiants, dates et heures sont neutralisés avant comparaison.

| Écart | Profil | Raison |
|---|---|---|
| Écran et entrée de menu « Virements PSP » | plateforme | ajout FR-012 |
| `platform/psp-settlements` : « page introuvable » devient « pas accès » (2) | prestataire, organisateur | l'adresse existe maintenant, réservée à la plateforme |
| `payouts` (avant et après choix) et onglet « Versements » de l'événement : « pas accès » (3) | organisateur | ADR-420, WP11 ; le départ n'y montrait aucun montant, seulement un renvoi vers le prestataire et la plateforme |

L'ordre des lignes de « Droits à versement » varie d'un semis à l'autre, départ compris : tri par identifiant, tiré au hasard.

## Latence (T073)

Même machine (i7-7820HQ, 8 cœurs), une suite à la fois, départ et mission alternés, base remise à zéro avant chaque passage.
La machine n'était pas tout à fait au repos : un autre programme (Godot) a tourné pendant une partie des passages, des deux côtés.

| Mesure (p95) | Départ : 1, 2, 3 | Mission : 1, 2, 3 | Écart des moyennes |
|---|---|---|---|
| Paiement en ligne (200 ms) | 94,3 ; 92,1 ; 91,0 ms | 85,0 ; 93,9 ; 84,8 ms | - 5 % |
| Preuves des terminaux (20 ms) | 17,57 ; 19,61 ; 17,99 ms | 17,83 ; 17,35 ; **20,47** ms | + 1 % |
| Lots hors ligne, série réduite à 3 lots de 500 | 42,9 ; 42,9 s | 42,9 ; 43,9 s | + 1 % |

Deux seuils sans lien avec le paiement sont dépassés sur ce poste :

- **Preuves des terminaux** (`device-latency`, 20 ms) : 23,1 ms dans la première série, puis un passage sur trois. Le départ
  monte lui-même à 19,6 ms : la marge est presque nulle ici, et aucun ralentissement n'est mesuré.
- **Lots hors ligne** (`offline-latency`, 20 lots, 60 s) : 63,2 s sur la mission. La série entière n'a pas été jouée au
  départ : la série réduite ne montre pas de ralentissement, mais elle ne remplace pas ce verdict. La CI le donne.

## Non vérifié

- Le seuil des lots hors ligne (60 s sur 20 lots) n'est pas tenu sur ce poste ; à lire sur la CI de la PR.
- Écrans : texte seulement, en français, sur un événement en règlement ; ni la mise en page ni les fenêtres d'action. Le
  semis n'a ni caisse ni redevance : ces écrans sont comparés vides ou à zéro.
