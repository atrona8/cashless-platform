---
affected_files: []
cycle_number: 1
mission_slug: back-office-finition-01M9DCFY
reproduction_command:
reviewed_at: '2026-12-09T15:25:30Z'
reviewer_agent: claude
wp_id: WP15
---

# Retour de relecture WP15 (cycle 1) : rejet

Base de relecture : lane o après fusion de la lane n (Combobox repris par WP14 : options non montées liste fermée ; 100 premiers résultats filtrés seulement).

## Constats bloquants

1. **Tests qui cliquent un pays au-delà des 100 premières options sans taper de filtre** (18 tests en échec) : le helper `pick` de `test/ui/kyc/kyc.test.tsx`, `test/ui/operators/operators.test.tsx`, `test/ui/organizers/organizers.test.tsx` ne filtre pas. Échec : `Unable to find role="option" and name /Sénégal/`. Correctif : reprendre le helper `pick` de `test/ui/jurisdictions/jurisdictions.test.tsx` (taper le nom dans le combobox s'il n'est pas `readonly` avant de cliquer l'option). Relancer ensuite les trois suites.
2. **`test/ui/media-batches/batches.test.tsx`, « liste les lots ; création réservée au rôle qui la détient »** (ligne 97) : `getAllByText('Commandé').length > 1` échoue (1). Le filtre d'état est un Combobox dont la liste fermée ne monte plus ses options. Adapter l'assertion (le libellé de l'état n'apparaît plus qu'une fois liste fermée) sans affaiblir le sens du test.

## À faire après le correctif

3. Retirer `jest.setTimeout(30_000)` de `test/ui/kyc/kyc.test.tsx` (devenu inutile car la liste fermée ne rend plus les 250 options) et le justifier ou le garder seulement si un test dépasse 5 s une fois relancé.
4. `kyc.test.tsx` ligne 126 : `not.toHaveValue('Sénégal')` est plus faible que l'ancien `toHaveValue('')` ; rétablir une vérification de champ vide (valeur `''`) si le Combobox le permet.

## Points vérifiés sans écart

eslint (0) et typecheck (0) ; `field-inventory`, i18n-translations, i18n-keys et `test/ui/finance` passent ; aucun attribut `style` ajouté ; wp15.json : justifications des champs libres recevables ; listOrganizers/listEvents appelés avec des opérations dont `x-roles` couvre le rôle appelant (aucun droit élargi) ; mot de passe SMTP en écriture seule ; kyc : seuls les 4 derniers caractères, rien dans l'URL.
Modification de `test/ui/finance/payout-cash-actions.test.tsx` hors des fichiers du lot : acceptée (nécessaire car les dialogues de payouts sont montés par cette suite).
