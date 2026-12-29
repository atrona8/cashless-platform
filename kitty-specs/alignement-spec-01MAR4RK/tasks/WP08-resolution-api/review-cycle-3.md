---
affected_files: []
cycle_number: 3
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T21:01:14Z'
reviewer_agent: claude
wp_id: WP08
---

# WP08, relecture de 919975b6e : changements demandés

La compensation elle-même n'a pas pu être cassée (voir la fin). Quatre points à reprendre.

## 1. Suite pgTAP rouge (bloquant)
`tests/tests_offline_rights.sql`, assertion 1 : `have: anomaly_resolution_compensation`. La table
de 0162 manque à l'inventaire (`packages/ledger-sql/tests/tests_offline_rights.sql:136-137`).
L'y inscrire avec sa migration et la suite qui borne ses droits.

## 2. Borne sans test : droit à verser positif
`0162_resolution_compensation.sql:60`. Ligne retirée : les 17 tests de
`anomaly-resolution-closing.spec.ts` passent. Ajouter le cas qui l'exerce : première vente tardive
avec part prise au portefeuille après versement (droit restant positif), puis, avant le versement
complémentaire, une seconde à somme nulle : aucune compensation, versement complémentaire, CLOSED.
Dans le test « portefeuille resté crédité » (ligne 290), ajouter `await close()` : son titre dit
CLOSED et il ne le joue pas (vérifié par la relecture : la clôture passe).

## 3. Commission supérieure ou égale à la vente : résolution impossible après le versement
`0162_resolution_compensation.sql:22` (`CHECK (merchant_amount > 0)`) et `:83`. Règle de commission
à 10000 bps, ou part fixe de 12 000 sur une vente de 9 000 : avant le versement la résolution est
`EXECUTED` ; après le versement la demande passe `FAILED` (`VALIDATION_FAILED`, sans motif) et
l'anomalie reste `OPEN` sans issue. Décider du cas (compensation écrite avec un net nul ou négatif,
ou rien dans la table) et le couvrir par un test. Ce que le commerçant doit alors, si le net est
négatif, se signale au porteur.

## 4. Libellé faux sur les relevés de l'organisateur et du prestataire
`apps/api/src/statements/party-statement.service.ts:241`. Le libellé « à payer hors système »
s'applique à toutes les parties : le relevé de l'organisateur montre « Compensation après versement,
à payer hors système » sur -915 et -165 (et perd « Commissions » et « Taxe collectée ») ; celui du
prestataire sur +9000 de perte. Limiter ce libellé au commerçant, donner aux autres la catégorie
ordinaire avec une mention de compensation sans ordre de paiement, et le tester (CSV compris).

## Vérifié sans défaut
Appel direct et écriture par les rôles applicatifs refusés ; rejeu CL163 ; INITIATED puis FAILED puis
refait ; deux résolutions autour d'un versement complémentaire échoué ; trois approbations
simultanées ; verrou contre `validate_payout` (mutation détectée) ; portefeuille gardant un solde
jusqu'à CLOSED ; fonctions reprises identiques hors lignes annoncées.
`recorded_xid` et `NOT EXISTS` : chacun retiré seul passe, les deux retirés ensemble échouent.
