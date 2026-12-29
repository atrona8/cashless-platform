# Preuves de la mission AL (WP19)

Jouées le 29/12/2026 sur la lane r (toutes les lanes réunies), PostgreSQL local `127.0.0.1:5433`, bases `cashless_al19*`
seulement. Ce qui n'a pas été vérifié est listé à la fin.

## Critères de succès

| Critère | Preuve | Ce qui manque |
|---|---|---|
| SC-001 : un événement avec un écart hors ligne se clôt sans intervention technique | `anomalies/anomaly-resolution-closing.spec.ts` | Joué par l'API de test, pas au navigateur |
| SC-002 : écriture à la main seul, hors vente tardive sur un portefeuille, au-delà de l'écart ou deux fois : refusée | pgTAP `tests_al_anomaly_resolution.sql` ; `anomalies/anomaly-resolution-api.spec.ts` (20 validations simultanées : une écriture, NFR-003) ; `offline/anomaly-resolution.spec.ts` | Les cas essayés sont refusés ; « 100 % des essais » ne se prouve pas au-delà d'eux |
| SC-003 : aucune règle de frais acceptée ne reste sans effet | `organization/fee-rules-applied.spec.ts` (mutation : contrôle retiré, suite rouge) | Les règles **déjà enregistrées** avant la mission ne sont pas relues (OP-N422) |
| SC-004 : vendeur non habilité refusé, quel que soit le chemin | pgTAP `tests_al_vendor_pos_access.sql` (mutation) ; suites `vendors` | La passerelle V2 ne contrôle pas l'habilitation (OP-N426) ; elle ne démarre pas en production |
| SC-005 : les 49 lignes de l'inventaire ont une issue | `docs/registre-regles-tests.md`, `unit/rules-register.spec.ts` | Aucune |
| SC-006 : après 30 minutes de coupure sur 10 terminaux, 0 doublon, 0 franc inexpliqué | `offline-outage/outage.spec.ts` | Simulation, sans vrais terminaux |
| SC-007 : aucun secret dans une réponse, un journal ou l'audit | Surfaces ajoutées par la mission : `sms-operator.spec.ts` (« secret absent des réponses, journaux, audit, idempotence ») et `webhooks/rejected-body-cases.ts` (empreinte masquée, journal sans contenu) | **Pas de balayage global** de la mission sur toutes les réponses et tous les journaux. Masquage des contenus refusés incomplet (OP-N429) |

## Exigences non fonctionnelles de `spec.md`

| Exigence | Preuve | Ce qui manque |
|---|---|---|
| NFR-001 : écritures nouvelles à somme nulle, soldes du scénario de référence gardés | `post_transaction` refuse toute écriture non équilibrée ; pgTAP `tests_al_resolution_compensation.sql` et `scenario_reference_test.sql` ; `test/scenario` | Aucune |
| NFR-002 : p95 d'un paiement en ligne à 200 ms au plus, +10 % au plus | `end-to-end/payment-latency`, mesures ci-dessous | Poste local seulement |
| NFR-003 : 20 validations simultanées, une écriture | `anomalies/anomaly-resolution-api.spec.ts` | Aucune |
| NFR-004 : notification refusée gardée à 64 Ko au plus, 30 jours, lignes par jour plafonnées | pgTAP `tests_al_rejected_body.sql`, assertions 17 (taille), 18 (durée) et 24 (1 000 par jour et par compte, les inconnus partageant un plafond) ; rouges quand les contraintes sont retirées (rejoué par la relecture de WP19) | Le plafond est par compte : le total croît avec le nombre de comptes configurés |
| NFR-005 : 0 ligne « à faire » de `revalidation.md` sans test ou texte corrigé | `revalidation.md` (issues du 29/12/2026, plus aucune ligne « à faire ») ; `docs/registre-regles-tests.md`, `unit/rules-register.spec.ts` | Le test vérifie que le fichier cité existe, pas qu'il couvre la règle |

## Règles vérifiées par mutation

La règle est retirée sur une copie de la base ou dans le code, le test cité devient rouge, puis tout est rétabli.

| Règle | Retrait | Résultat |
|---|---|---|
| AL-089, vues en `security_invoker` | `vendor_public` remise sous les droits du propriétaire | `tests_al_security_invoker.sql`, assertion 1 rouge |
| AL-022, profil jamais rétroactif | déclencheur supprimé | `tests_al_jurisdiction_psp.sql`, 1 et 5 rouges |
| AL-008, vendeur habilité | `vendor_allowed_at_pos` rend toujours vrai | `tests_al_vendor_pos_access.sql`, 3, 4, 5, 23 rouges |
| ADR-442, une clé par prestataire | clé étrangère supprimée | `tests_al_key_single_operator.sql`, 5, 6, 7, 9 rouges |
| ADR-448, versement lié à son ordre | contrôle au `COMMIT` vidé | `tests_al_payout_entry.sql`, 12 à 15 rouges |
| ADR-447, inverse exact | contrôle au `COMMIT` vidé | `tests_al_reversal_mirror.sql`, 6 à 9 rouges |
| AL-053, agent identifié | contrôle du téléphone retiré | `tests_al_identity_guards.sql`, 1 et 2 rouges |
| AL-064, QR à 60 s | contrôle de durée retiré | suite du QR rouge |
| AL-051, règle de frais appliquée | contrôle sans effet | `fee-rules-applied.spec.ts` rouge |
| AL-080, casse et clé de caisse en `SETTLING` | clé admise | suite `status-matrix` rouge |

## Latence

Mesures retenues : 29/12/2026, 06:28 à 06:43, machine du porteur (i7, 16 Gio), Docker, **seules** (autre session au
repos). Charge moyenne : 2,1 au début, entre 1,9 et 2,7 pendant le paiement, 1,9 à la fin. Des mesures faites plus tôt
(05:05 à 05:21) ont chevauché d'autres suites : non retenues.

**NFR-002, paiement par bracelet** (`end-to-end/payment-latency`, 200 paiements en série, temps serveur), six passages
alternés par code, dans la même séance, chaque base remise à zéro au début de la série.

| | p95 des six passages (ms) | Moyenne p95 | Moyenne p50 |
|---|---|---|---|
| Départ `9dc17e226` | 71,7 ; 71,3 ; 75,3 ; 84,2 ; 66,3 ; 70,1 | 73,1 | 63,1 |
| Version finale | 69,7 ; 75,2 ; 78,5 ; 81,2 ; 70,5 ; 70,3 | 74,2 | 63,7 |

**Tenu** : p95 maximal 81,2 ms (seuil 200 ms) ; +1,5 % sur la moyenne des p95 et +0,8 % sur la médiane (seuil +10 %).
La dispersion d'un passage à l'autre (66 à 84 ms sur le départ) dépasse l'écart mesuré.

**Non-régression d'autres missions.** Les deux mesures qui suivent ne portent aucune exigence de la mission AL.

`device-latency` (seul, version finale) : 26 tests verts ; surcoût d'identification p95 16,5 ms,
enrôlement p95 63,5 ms, configuration p95 43,7 ms.

`snapshot-latency` (seul, version finale) : 5 tests verts ; FULL de 50 000 entrées 27,5 s (seuil 30 s) ;
DELTA servi p95 40 ms ; blocage maximal 3,7 s (seuil 5 s) ; « autre changement » maximal 60,3 s pour un seuil de 60 s,
dans la marge de 2,5 s déjà connue (OP-N98). Les marges sont faibles sur ce poste.

## Suites

| Suite | Résultat |
|---|---|
| Migrations `0001` à `0164`, rôles et droits, base neuve | Code 0 ; `check:schema` à jour |
| pgTAP, toutes (140 sur 140) | Trois assertions rouges connues avant la mission, dues au rôle `cashless_bo_app` présent sur le serveur : `tests_refund_drops` 44, `tests_14k_rights` 5, `tests_9b_rights` 3 |
| `test/scenario`, `test/integration/invariants-cloture`, `unit/rules-register` | 15 suites, 455 tests verts |
| `test/integration/webhooks/retry` (A33) et `test/unit` de l'API | 174 suites, 3 195 tests verts |
| Jest du back-office (245 suites, `test/server` et préférences comprises) | 3 960 verts, 17 écartés, 1 rouge : carte des rôles non régénérée (PLATFORM_ADMIN retiré du relevé par article) ; régénérée, puis **suite entière rejouée : 245 suites, 3 961 verts, 17 écartés** |
| Typecheck des espaces de travail | Code 0 |
| ESLint | Une variable inutilisée dans le générateur de démonstration, corrigée |
| Prettier | 5 fichiers signalés, aucun modifié par la mission |
| `check:generated` | Code 0 |
| Contrat (`check:stability`) | Vert après correction (79 tests sur 79 ; 693 différences admises, 0 refusée). Deux oublis de WP16 : `x-roles/roles.json` gardait `PLATFORM_ADMIN`, et le compte épinglé restait à 688 |

La batterie complète de l'API n'a pas été jouée par ce lot ; elle l'a été ensuite (section suivante).

## Batterie du 29/12/2026, après le lot

Jouée sur la version `3d3347508`, sur des bases PostgreSQL 17 neuves. Résultats rapportés par la session
d'orchestration ; la documentation ne les a pas rejoués.

| Suite | Résultat |
|---|---|
| Jest de l'API, en deux moitiés | Des suites ont été corrigées, puis rejouées : 776 tests sur 776 |
| Passerelle, 933 tests | 2 délais dépassés sous charge ; la suite concernée, rejouée seule : 12 sur 12 |
| pgTAP, complet | Aucun rouge |
| Back-office, suites en série, lint, types, contrat | Verts |

| Latence | Mesure |
|---|---|
| Paiement, p95 | 75,6 ms |
| Recharge en espèces | 163,4 ms |
| Notification PSP | 129,4 ms |
| Lot de 500 opérations | 50,4 s pour un seuil de 60 s |
| Instantané de 50 000 bracelets, base fraîche | 19,6 s ; sur la base chargée par toute la batterie, il a dépassé 30 s |

## Démonstration depuis une base vide

`tools/activite-simulee/generer.sh`, conteneur d'essai créé puis supprimé (port 5446 ; ni 5434 ni 5435). Il échouait
depuis la mission (règle de frais refusée, `422`) : règle retirée du générateur. Ensuite : 11 contrôles sans faute,
9 événements (4 `CLOSED`, 1 `SETTLING`, 1 `RECONCILING`, 2 `LIVE`, 1 en brouillon), 2 295 écritures, horloge rendue à l'heure réelle. Les deux requêtes
de détection de la consigne d'exploitation n'y rendent rien. La démonstration du porteur n'a pas été touchée.

## Non vérifié

- Aucun essai dans un vrai navigateur, ni à 390 px, ni capture (OP-N433).
- Aucun essai sur un vrai service AWS (KMS), PSP ou SMS, ni sur un vrai RDS (OP-N434).
- Aucune relecture par une personne (`relecture-humaine.md`).
