---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T01:08:47Z'
reviewer_agent: claude
wp_id: WP07
---

# WP07 : retour de relecture (cycle 1, un seul cycle de correction demandé)

Verdict : à corriger. Deux décisions du porteur prises pendant la relecture, et les défauts ci-dessous.

## Décisions du porteur (à coder)

1. **Vente tardive sur portefeuille bloqué ou clos, ou bracelet bloqué avant la vente** : le refus disparaît. Rien n'est pris au
   festivalier, tout va au porteur de la perte (tableau SPEC §9.6, sync_protocol §7.3, tolérance de 120 s comprise).
   Un bracelet bloqué APRÈS la vente reste débité dans la limite du solde.
2. **Annulation d'une vente dont le manque est soldé** : le refus CL036 disparaît pour ce cas. La base contre-passe exactement la
   vente ET sa résolution, dans la même transaction : festivalier et porteur de la perte récupèrent chacun leur part.
   Conditions relevées à la relecture, à tenir par la base et à tester :
   - contre-passation en miroir exact des deux écritures (compte, montant) : `post_transaction` ne l'impose PAS (sonde sous
     `cashless_app` : `REVERSAL` d'une vente à manque avec `OPE_PERTES -> commerçant` 500 000 ACCEPTÉ ; antérieur à AL), la garde
     doit donc l'exiger pour ce cas ; la résolution ne se contre-passe jamais sans sa vente, ni la vente soldée sans sa résolution,
     contrôlé au COMMIT dans les deux sens ; une seule fois ; `ADJUSTMENT` reste non contre-passable ;
   - source non `BACKOFFICE` pour la contre-passation demandée par un terminal ;
   - ordre des verrous : terminal, bracelet, puis les soldes de l'UNION des deux écritures dans l'ordre d'`account_id` (deux
     `post_transaction` successifs verrouillent sinon le compte de pertes après les autres : interblocage), anomalie ensuite ;
   - résolution validée entre la lecture et l'écriture : le contrôle au COMMIT refuse, et le chemin rejoue (lot hors ligne
     compris : aujourd'hui un refus au COMMIT remonte en 422 et le lot reste `PROCESSING`) ;
   - tous les chemins : annulation en ligne, demande hors délai (409 à retirer), lot hors ligne, passerelle
     (`edge-sync.service.ts`, `edge_post_transaction`) ; retirer `SHORTFALL_RESOLVED` et les tests de CL036 ;
   - ADR-433 et SPEC à mettre à jour ; `anomaly_resolution` étant immuable, tout cumul de pertes doit exclure les résolutions
     contre-passées.

## Défauts constatés

A. **Grave : interblocage résolution / lot hors ligne du même terminal.** La clé étrangère
   `anomaly_resolution.device_id -> device` (0154:27) fait poser par l'INSERT de `record_anomaly_resolution` un `FOR KEY SHARE`
   sur le terminal APRÈS les soldes, à l'inverse de l'ordre imposé (terminal, bracelet, soldes, audit). Reproduit : annulation
   hors ligne lancée, puis résolution du même manque : `40P01` 4 fois sur 4 (« while locking tuple in relation device »).
   Le même cycle vaut pour toute vente en cours de synchronisation du même terminal (lu pour `LATE_SALE` et `INDEMNITY`), et la
   victime peut être le lot du terminal. Attendu : verrouiller le terminal (puis le bracelet) avant les soldes, dans
   `anomaly_resolution_plan(p_lock)` et en tête de `record_…`, ou retirer la clé étrangère ; test de concurrence dans les deux sens.

B. **Grave, devient visible avec la décision 1 : une vente tardive ignore le conflit de la lecture.** Le rejet
   `SYNC_DEADLINE_PASSED` (processeur, étape 6) précède `sell()` : ni `register_tap`, ni UID, ni signature, ni compteur, et
   l'anomalie n'en garde rien. `anomaly_resolution_compute` (branche `LATE_SALE`) débite donc le portefeuille d'un bracelet
   copié, d'UID ou de signature différents, là où §9.6 / §7.3 disent « 0 au portefeuille ». Attendu : faits de la lecture gardés
   au refus (lus en base, jamais repris bruts) et appliqués au calcul ; un test par ligne du tableau.

C. **Moyen : le montant d'une vente tardive ou d'une indemnisation n'est borné par rien que l'API ne puisse écrire.** Sous
   `cashless_app` (sonde) : `record_device_seq` + `INSERT anomaly` forgée de 10 000 000 puis résolution : portefeuille vidé
   (20 000), `ORG_PERTES` 9 980 000, commerçant crédité 10 000 000 ; idem en indemnisation. Une jumelle à 50 000 d'une vraie
   vente de 1 000 passe aussi, et bloque ensuite la vraie (`CL068`). Comparaison : le même rôle écrit DÉJÀ un `PURCHASE`
   `ORG_PERTES -> commerçant` de 10 000 000 et crée deux `OPERATOR_ADMIN` : pas de pouvoir d'argent nouveau, mais la trace dit
   « validé à deux ». Borne simple à coder : n'admettre que l'anomalie désignée par le résultat écrit une seule fois de
   l'opération (`offline_op_result.result ->> 'anomaly_id'`, lié au registre `BATCH`), ce qui ferme la jumelle. Le montant
   lui-même reste une parole de l'API : ADR-433 (« la base refuse un montant différent de l'écart réel ») et OP-N407 ne
   l'acceptent pas ; à consigner ou à soumettre au porteur (colonne de montant immuable au registre).

D. **Mineur : commission.** La résolution prend la règle `ORDER BY version DESC` ; `sql-config-resolver.ts` (vente ordinaire)
   garde la dernière lue, donc la version la PLUS BASSE si deux versions sont en vigueur (lu, non reproduit). Aligner et tester.

E. **Mineur : montages de test.** `executeScenarioCommand` joue désormais `ADJUSTMENT` et `ANOMALY_RESOLUTION` du scénario de
   référence sous le propriétaire et non sous `cashless_app` : ces deux types n'y éprouvent plus ni droits ni RLS. Au minimum
   `SET LOCAL ROLE cashless_app` après la désactivation de la garde.

## Preuves déjà acquises (à garder vertes)

Jest : 59 suites, 881 tests (hors ligne, annulations, demandes hors délai, perte « Autre », clôture, edge/sync, scenario/,
invariants-cloture/). Neuf mutations en base, toutes détectées par la suite du lot (deux administrateurs, reste dû, lignes
comparées, statut d'événement, refus au registre, vente annulée, faits relus en base, unicité par opération, garde de
l'écriture manuelle). pgTAP : 87 suites, seuls `tests_14k_rights` 5 et `tests_9b_rights` 3 échouent (un rôle de trop sur ce
serveur, connu avant AL). `check:schema`, typecheck, ESLint, Prettier : verts ; `tests_grand_livre_cashless.sql` identique à la
sortie de `gen_tests.py`.
