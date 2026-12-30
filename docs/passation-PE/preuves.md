# Mission PE : preuves

Chaque exigence de `kitty-specs/pertes-autre-01MB24S9/spec.md` avec le test qui la prouve. État au 30/12/2026.
Les nombres entre crochets renvoient à la liste des fichiers. Les titres entre guillemets sont ceux des tests.

## Fichiers de preuve

- [1] `apps/api/test/integration/end-to-end/other-loss-journey.spec.ts` (parcours complet)
- [2] `apps/api/test/integration/other-payments/group-loss.spec.ts`
- [3] `apps/api/test/integration/other-payments/loss-cancellation.spec.ts`
- [4] `apps/api/test/integration/other-payments/loss-concurrency.spec.ts`
- [5] `apps/api/test/integration/other-payments/loss-locks.spec.ts`
- [6] `apps/api/test/integration/other-payments/loss.spec.ts`
- [7] `apps/api/test/integration/other-payments/losses-list.spec.ts`
- [8] `apps/api/test/integration/other-payments/gaps.spec.ts`
- [9] `packages/ledger-sql/tests/tests_pe_other_loss.sql`
- [10] `packages/ledger-sql/tests/tests_pe_loss_cancellation.sql`
- [11] `apps/api/test/unit/status-matrix.spec.ts`
- [12] `apps/api/test/unit/contracts/mission-pe-contract.spec.ts`
- [13] `apps/back-office/test/ui/finance/other-payment-losses.test.tsx`
- [14] `apps/back-office/test/ui/i18n-translations.test.ts` et `apps/back-office/test/ui/i18n-complete.test.ts`

## Exigences fonctionnelles

| Exigence | Sujet | Preuve |
|---|---|---|
| FR-001 | Perte simple refusée dans une caisse en manque | [2] « perte simple refusée tant que l’autre reste… » ; [9] « manque et autre achat restant : perte simple refusée » |
| FR-002 | Le refus dit combien il en reste | [2] « perte simple refusée : trois achats, accord au pluriel » ; [13] « perte simple refusée : le nombre d’achats restants est affiché » |
| FR-003 | Perte groupée, au moins deux achats | [2] « aucun n’arrive : une perte groupée de 100… » et « sans manque, un seul restant, reste nul, caisse ouverte » |
| FR-004 | Montant calculé par le serveur | [2] « ni montant ni liste dans le corps » ; [9] « 280 dépasse la somme des achats », « perte groupée de 200, pas 280 » ; [12] « les deux corps sont fermés » |
| FR-005 | Liste et montant figés puis revérifiés | [2] « achat rapproché entre la demande et la validation : FAILED » ; [9] « montant plus petit », « achat oublié », « achat en trop » |
| FR-006 | Une seule écriture ; achats couverts non rapprochables | [9] « une seule écriture pour les deux », « un achat couvert ne se rapproche pas » |
| FR-007 | Annulation entière, une fois, inverse exact | [3] « perte simple annulée de même », « deux demandes, deux validations simultanées… » ; [10] « inverse exact », « seconde annulation : refusée » |
| FR-008 | Achat de nouveau restant | [3] « après l’annulation, une nouvelle perte groupée reste possible » ; [1] parcours avec annulation |
| FR-009 | Deux personnes, rôles admis | [2] « rôles des trois actions : bornés », « rôle, portée, identifiant inconnu… » ; [9] « superviseur : rôle insuffisant », « rôle retiré », « personne désactivée », « même personne » |
| FR-010 | La base refuse seule | [9] « même par mise à jour directe » ; [10] « liaison non retirée sans preuve » ; [5] « une écriture déjà validée ne devient pas… ». Perte simple : voir OP-N470 |
| FR-011 | Pertes et rapprochements s’attendent | [5] « perte contre rapprochement », « les rapprochements partagent le verrou » ; [4] « verrou de la session avant toute écriture » |
| FR-012 | Échéance de la photo retirée | [10] « photo présente : échéance retirée », « effacement réservé : échéance gardée » ; [5] « ne permet pas de retirer une nouvelle échéance de photo ». En base seulement, pas par HTTP |
| FR-013 | Journal d’audit | [1] « journal d’audit : chaque demande et chaque validation » ; [2] refus tracé (demande groupée). Aucun test nommé sur le refus tracé d’une perte simple ou d’une annulation |
| FR-014 | Écran des écarts | [13] « voie de perte dite par le serveur », « perte groupée », « pertes en vigueur » ; [7] ; [8] « champs du contrat seulement » |

## Exigences non fonctionnelles

| Exigence | Sujet | Preuve |
|---|---|---|
| NFR-001 | Concurrence : ni dépassement, ni double état, ni écart | [4] « cinquante opérations mêlées ». **Preuve partielle** : au moins 50 réponses en trois vagues, pas 50 demandes au même instant |
| NFR-002 | p95 sous 1 s à 500 achats | [4] « p95 à 500 achats : demande et validation sous une seconde » (chiffres ci-dessous) |
| NFR-003 | Cinq langues | [14] « aucune clé manquante, en trop, vide ou à variables différentes » |

## Critères de succès

| Critère | Sujet | Preuve |
|---|---|---|
| SC-001 | Le payeur supporte l’argent jamais arrivé | [1], dix ordres sur une caisse de trois achats : charge attendue obtenue, grand livre équilibré après chaque geste, argent en transit égal à l’argent arrivé. **Limite ci-dessous** |
| SC-002 | Aucun achat sans issue | [1] : à la fin de chaque ordre, le nombre d’achats restants est celui attendu, et un achat ni rapproché ni en perte n’a plus d’argent en jeu (voie `NONE`, OP-N468) |
| SC-003 | Deux gestes : annuler, rapprocher | [1] « perte groupée, puis un achat arrive… » ; [3] « exemple chiffré » ; [13] annulation depuis l’écran |
| SC-004 | OP-N384 et OP-N386 levés | [1], [2], [3], [9], [10]. Levée à la fusion, après relecture par une personne |

Contrat (C-002) : [12] « sans ses ajouts, le contrat est exactement celui d’avant ». Matrice des statuts : [11] « ADJUSTMENT : source
BACKOFFICE, en LIVE et RECONCILING seulement ».

## Limite de SC-001, constatée en jouant le parcours

SC-001 tient quand l’argent arrivé ne dépasse pas le total déclaré au comptage. Exemple : trois achats de 100,
déclaré 100, deux achats arrivés et rapprochés. Le payeur reste chargé de 200 alors que 100 seulement ne sont jamais arrivés.
La charge vient de la fermeture, que PE ne change pas. Règle voulue par le porteur le 30/12/2026 (ADR-478), prouvée par le parcours « deux arrivent pour 100 déclarés ».

## Résultats obtenus

Lot WP06, base `cashless_pe06` (niveau 0168), poste local chargé par la batterie complète jouée en même temps.

| Passe | Résultat |
|---|---|
| `other-payments/` et le parcours [1] | 8 suites, 91/91 (81 et 10) |
| [4], p95 seul, 20 tours à 500 achats | demande 130 ms, validation 668 ms (charge du poste : environ 6) |
| Back-office : `finance/other-payment*`, langues, approbations | 17 suites, 503/503 |

Chiffres antérieurs, poste local moins chargé : demande p95 79 à 86 ms et validation 234 à 260 ms à 500 achats ;
`other-payments/` 81/81 après correction ; back-office 489/489 en finance et langues. Les durées sont prises avec `supertest`,
API en processus : ni réseau ni HTTPS.

Batterie complète, jouée par l’orchestrateur sur le poste local chargé (charge d’environ 12 pour 8 cœurs) :

| Passe | Résultat |
|---|---|
| API, base `cashless_pe06b` | 567 suites réussies, **5 en échec**, 5 sautées ; 7 720 tests réussis, 13 en échec, 28 sautés |
| Back-office | 247 suites réussies ; 4 005 tests réussis, 17 sautés |
| pgTAP | 142 suites sur 145 ; `tests_9b_rights`, `tests_14k_rights` et `tests_refund_drops` (44) en échec, connus avant PE (un rôle de trop sur ce serveur) |
| Règles partagées, lint, typecheck | verts |

Les cinq suites de l’API en échec, rejouées ensuite, passent toutes. La batterie entière n’a pas été rejouée.

- `loss-locks` et `loss-concurrency` (PE) : défaut du test, corrigé. La somme nulle était cherchée dans toute la base, où
  `royalty-fixtures.ts` et `event-charts.spec.ts` montent exprès des écritures déséquilibrées. Le contrôle porte maintenant sur le
  grand livre du test, écriture par écriture, soldes compris (`ledgerIsSound`). Rejouées sur la même base : 17/17, sans le p95
  (`SKIP_LATENCY=1`).
- `claim-code-order` et `platform-tx` : délai de 5 s dépassé sous charge. Seules, base remise à zéro : 33/33.
- `migrate-claimadmin-password` : `tuple concurrently updated` sur les rôles, communs à toutes les bases du serveur. Seule : 3/3.

Commandes, depuis `apps/api`, avec une base à soi :

```bash
export PGDATABASE=cashless_revue
source ../../tools/dev-db/env.sh
npx jest test/integration/other-payments test/integration/end-to-end/other-loss-journey --maxWorkers=3 --forceExit
```

Le parcours [1] n’est pas nommé dans `.github/workflows/ledger-tests.yml` : il part avec les quatre parts de `jest-api`, comme
les suites de `other-payments/`. La mesure p95 de [4] y part aussi, en parallèle d’autres suites : elle peut être instable.

## Ce qui n’est pas joué

- Application réelle dans un navigateur : aucune, les écrans sont prouvés par les tests de composants.
- Envoi réel (message, fournisseur, relevé d’un vrai compte de réception) : aucun.
- CI : rien n’a été poussé.
- L’ouverture de caisse et les terminaux du parcours viennent des mondes de test, pas de HTTP.
