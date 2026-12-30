# Rapport de revue : `pertes-autre-01MB24S9`

**Mission** : PE, pertes « Autre » groupées et annulables, 6 lots terminés
**Date** : 2026-12-30
**Base** : `04edb15a9` ; **consolidation** : `c0f1bd388` ; **dans `main`** : `eb4cea9f9` (PR #94)
**Relecteur** : l'agent qui orchestre les missions. Ce n'est pas une relecture indépendante ; celle d'une personne a été confirmée par le
porteur le 30/12/2026 (`docs/passation-PE/relecture-humaine.md`).
**Verdict** : **PASS WITH NOTES**. Aucun constat bloquant, aucun écart de sécurité non consigné, une mesure de durée à reprendre (NOTE-4).

## Déroulé

Lus ligne à ligne : migration `0168`, `post-roles.sql` §44, `status-matrix.ts`, les deux nouvelles actions, le code commun, la trace
des refus, les deux listes, les différences des contrôleurs et de la perte simple, le panneau de demande. Le reste s'appuie sur les
relectures de lots et sur la CI. Aucun test n'a été rejoué localement pendant cette revue : base locale arrêtée.

Aucun lot renvoyé. Les retours forcés `approved -> for_review` de 03:27 à 03:37 servent à relire des commits tardifs ; chacun est suivi
d'une nouvelle relecture, aucune approbation finale n'est forcée. Implémenteur et relecteur portent le même nom d'outil dans le journal
des statuts : il ne prouve pas leur séparation.

## Vérifications

| Contrôle | Résultat |
|---|---|
| CI de `main` sur `eb4cea9f9` (exécution 52691513153) | Verte |
| Jest de l'API, quatre parts | 572 suites réussies, 5 sautées ; 7 734 tests réussis, 28 sautés |
| pgTAP | 145 fichiers, 10 948 tests, tous verts (les 3 rouges du poste local n'y sont pas) |
| Back-office | 247 suites, 4 018 tests réussis, 4 sautés |
| Code entre la consolidation et `main` | Deux fichiers de test seulement (ADR-478) |
| Usages de `loss_tx_id` et des comptes de pertes | Aucun ne suppose encore « une perte, un achat » |

Contrôles 1 à 4 du modèle Spec Kitty : ils visent le dépôt de l'outil, pas celui-ci. Équivalents ici : contrat, règles partagées et
parcours de bout en bout, dans la CI ci-dessus. Pas de matrice de tickets : la spécification n'en cite aucun.

## Trace des exigences

| Exigence | Lots | Preuves | Portée |
|---|---|---|---|
| FR-001, FR-002 | WP02, WP04, WP05 | `group-loss.spec.ts` ; `tests_pe_other_loss.sql` ; `other-payment-losses.test.tsx` | SUFFISANTE |
| FR-003 à FR-005 | WP02, WP04 | `group-loss.spec.ts` ; `tests_pe_other_loss.sql` | SUFFISANTE |
| FR-006 | WP02 | `tests_pe_other_loss.sql` | SUFFISANTE |
| FR-007, FR-008 | WP02, WP04 | `loss-cancellation.spec.ts` ; `tests_pe_loss_cancellation.sql` | SUFFISANTE |
| FR-009 | WP02, WP04 | `group-loss.spec.ts` ; `tests_pe_other_loss.sql` | SUFFISANTE |
| FR-010 | WP02 | pgTAP ci-dessus ; `loss-locks.spec.ts` | SUFFISANTE pour les règles visées ; perte simple : OP-N470 |
| FR-011 | WP02, WP04 | `loss-locks.spec.ts` ; `loss-concurrency.spec.ts` | SUFFISANTE |
| FR-012 | WP02 | `tests_pe_loss_cancellation.sql` | SUFFISANTE, en base seulement |
| FR-013 | WP04 | `other-loss-journey.spec.ts` ; `group-loss.spec.ts` | PARTIELLE : NOTE-2 |
| FR-014 | WP05 | `other-payment-losses.test.tsx` ; `losses-list.spec.ts` ; `gaps.spec.ts` | SUFFISANTE, sans navigateur |
| NFR-001 | WP04 | `loss-concurrency.spec.ts` | PARTIELLE : NOTE-3 |
| NFR-002 | WP04 | `loss-concurrency.spec.ts` | PARTIELLE : NOTE-4 ; p95 en CI de `main`, demande 104 ms, validation 217 ms |
| NFR-003 | WP05 | `i18n-translations.test.ts` | SUFFISANTE |

Contraintes C-001 à C-006 : tenues. La liste fermée des annulations ne s'ouvre qu'à un `ADJUSTMENT` désigné par une preuve de la même
transaction, à l'insertion comme au `COMMIT`.

## Notes, toutes de gravité basse

- **NOTE-1, maximum faux dans le panneau de perte simple.** `loss-request-panel.tsx` calcule `gap.loss_max_amount || gap.amount` : le 0
  d'une ligne sans voie de perte (`NONE`) se lit comme « absent ». *Déclencheur* : panneau ouvert, refus `409`, liste relue, ligne devenue
  `NONE`. *Effet* : le montant de l'achat est annoncé comme maximum ; la demande suivante est encore refusée par le serveur. Aucun effet
  sur l'argent. *Correction* : distinguer 0 et absent (`??`), fermer le formulaire en `NONE`, avec un test.
- **NOTE-2, trace des refus.** Le refus tracé n'est testé que pour la demande groupée. Le code est commun aux trois demandes. Un corps
  mal formé (`422`) ou un rôle refusé (`403`) est écarté avant la trace : aucune ligne `OTHER_PAYMENT_LOSS_REFUSED`.
- **NOTE-3, concurrence.** Au moins 50 réponses en trois vagues, pas 50 demandes au même instant. Les verrous sont prouvés à part, à deux
  connexions.
- **NOTE-4, lenteur passagère à 500 achats** (vue le 30/12/2026 en CI de la PR #95, exécution 52727149115, suites jouées une à une).
  Les deux premiers tours après la création des 500 achats prennent 1,13 à 1,18 s, au-delà de la seconde de NFR-002 ; les 18 suivants,
  21 à 24 ms par demande et environ 70 ms par validation. Deux autres exécutions n'ont rien montré (19 et 29 ms). *Cause probable, non
  prouvée* : mauvais plan de requête tant que les statistiques de la base ne sont pas à jour ; suspect,
  `cash_session_other_totals` (antérieure à PE), dont la jointure porte un `OR`. *Effet* : une attente d'environ 1 s, aucun effet sur
  l'argent ; le test rougit par moments. *À faire* : reproduire, lire le plan, corriger par une migration si la cause est confirmée ;
  ne pas relever le seuil.

## Écarts de sécurité ouverts

| Point | Risque | Consigné | Test de borne |
|---|---|---|---|
| OP-N470 (antérieur) | Une API compromise écrit une perte simple sans approbation réelle, dans la limite du reste imputable | ADR-478 ; mission VQ, avant le pilote | `tests_pe_other_loss.sql`, `loss.spec.ts` |
| ADR-447 modifié | La liste fermée des annulations s'ouvre à la perte « Autre », sous preuve seulement | ADR-477 | `tests_pe_loss_cancellation.sql` |

Aucun faux ajouté.

## Décisions du porteur après la revue (30/12/2026, ADR-479)

- OP-N468 : gardé ainsi, aucun geste de classement.
- OP-N469 : une voie est prévue par la mission VQ.

## Rétrospective

`retrospective.yaml` est présent. Lecture : `spec-kitty retrospect summary`, puis
`spec-kitty agent retrospect synthesize --mission pertes-autre-01MB24S9` (à blanc par défaut).
