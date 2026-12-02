---
affected_files: []
cycle_number: 1
mission_slug: passerelle-v2-01M8S54V
reproduction_command:
reviewed_at: '2026-12-02T07:48:27Z'
reviewer_agent: claude
wp_id: WP01
---

# Retour de relecture WP01 (cycle 1) : un constat bloquant

## Constat unique (bloquant, FR-002)
`cashless_app` peut creer un grand livre directement en autorite EDGE : `INSERT INTO ledger (..., debit_authority,
authority_epoch) ... 'EDGE', 5` reussit sous `SET ROLE cashless_app` (reproduction en transaction annulee, sur
`cashless_rv01`). Le droit INSERT sur `ledger` vient de `roles.sql` et couvre `debit_authority`, `authority_epoch` et
`edge_gateway_id`. La garde CL070 des trois enveloppes est donc contournable : FR-002 n'est pas tenu.

## Correction demandee
Dans la migration `0103` : declencheur `BEFORE INSERT ON ledger` defini par `interfaces.md` §1.4 bis (feat, c6a6fc65) :
refus CL070 (« Passerelle locale reportee en V2 (ADR-304) ») si `debit_authority <> 'CENTRAL'` ou `edge_gateway_id`
non nul, tant que l'interrupteur du prestataire du grand livre est ferme. Aucun nom de role cashless_* dans la migration.

## Tests pgTAP attendus (tests_gateway_v2_guard.sql)
- insertion en EDGE refusee CL070 interrupteur ferme, en proprietaire et par `cashless_app` (`SET ROLE`) ;
- idem avec `edge_gateway_id` non nulle ;
- insertion CENTRAL inchangee ;
- autorisee interrupteur ouvert pour CE prestataire seulement (un autre reste refuse) ;
- fonction du declencheur non executable par un role applicatif ;
- suite de reference (`tests_grand_livre_cashless.sql`, `scenario_reference_test.sql`) toujours verte.
- Mutation verifiee : declencheur retire -> suite rouge (sauvegarde, `cmp`, `git status` propre).

## Ce qui est bon et ne doit pas changer
Corps des trois enveloppes identiques aux dernieres definitions (garde seule ajoutee), attributs identiques, garde avant
verrou et ecriture, refus sans ecriture, par prestataire, aucun droit de table sur `gateway_v2_switch`, EXECUTE conforme
a §1.3, suites existantes retouchees sans attente affaiblie, 95 suites vertes. Mes mutations (garde ack, any_enabled,
GRANT INSERT, garde grant) font toutes echouer la suite.
