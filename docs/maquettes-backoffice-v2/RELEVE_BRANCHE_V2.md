# Relevé de la branche `feat/back-office-maquettes-v2` (mission AU, lot WP01, T001)

Relevé du 15/12/2026, avant toute fermeture de la branche (décision Q-F du porteur). La branche n'est ni supprimée ni
fusionnée par ce lot : sa fermeture revient à l'orchestrateur, après accord du porteur sur ce relevé.

## Constat

- `git fetch origin feat/back-office-maquettes-v2` : pointe de la branche `f82debc22` (6 décembre 2026, « docs(14c) :
  OP-N248, thème Keycloak conforme à COM-01 »).
- La pointe est **un ancêtre** de `feat/corrections-audit` (`git merge-base --is-ancestor` réussit) : tout ce qu'elle
  contient est déjà dans l'historique de la branche de la mission ; `git log origin/feat/back-office-maquettes-v2..HEAD`
  compte 924 commits, `HEAD..origin/feat/back-office-maquettes-v2` n'en compte aucun. Aucun commit n'est propre à la branche.
- Sous `docs/maquettes-backoffice-v2/`, la branche a 173 fichiers, la branche de la mission 294 (avant ce lot).
  Comparaison `git diff --name-status origin/feat/back-office-maquettes-v2 HEAD -- docs/maquettes-backoffice-v2` :
  128 fichiers ajoutés depuis, 141 modifiés, 7 supprimés, 0 présent seulement sur la branche v2 et toujours utile.

## Tableau

| Fichier ou groupe | État | Utile pour AU | Raison |
| --- | --- | --- | --- |
| `screens.json`, `tokens.json`, `carte-ecrans.md`, `LISEZ_MOI.md`, `GUIDE_IA_CODAGE.md`, `README.md` | différent (version plus ancienne sur v2) | non | La branche de la mission est la suite directe ; la version v2 a 1 655 lignes de moins dans `screens.json` (écrans COM-08, PLT-10 et suivants absents). |
| `html/*.html` et `png/*.png` des 62 écrans d'origine | différent (anciennes versions) | non | Reprises et corrigées depuis (audit Impeccable, thème Poppins, cinq langues). |
| `html/*.html`, `png/*.png` de COM-08, PLT-10, PLT-11, OPE-13 à OPE-17, ORG-21 à ORG-23, SUP-10 et leurs états | absent de la branche v2 | non (déjà ici) | Écrans ajoutés après le 6 décembre, uniquement sur la branche de la mission. |
| `CORRECTIONS_UX_v2.1.md`, `audit-impeccable/`, `captures-14d` à `captures-14f` | absent de la branche v2 | non (déjà ici) | Documents postérieurs au 6 décembre. |
| `html/fonts/outfit-*.woff2`, `html/fonts/public-sans-*.woff2` (7 fichiers) | présent sur v2, supprimé ici | non | Polices de l'ancien thème, remplacées par Poppins (commit `7bb1f3df0`, 7 décembre) ; `styles.css` ne les référence plus. |
| `html/fonts/poppins-*.woff2`, `html/styles.css`, `html/dialog.js` | identique ou plus récent ici | non | Rien à reprendre. |
| Fichiers de la branche v2 hors de `docs/maquettes-backoffice-v2/` | sans objet | non | Même constat : la pointe est dans l'historique de la branche de la mission. |

## Fichiers repris dans ce lot

Aucun : rien n'est utile et absent. Aucune copie n'a été faite dans `docs/maquettes-backoffice-v2/`.

## Conclusion pour le porteur

La branche `feat/back-office-maquettes-v2` peut être fermée sans perte : elle est entièrement contenue dans
`feat/corrections-audit` (et dans `main` si la fusion est déjà faite). Suppression à faire par l'orchestrateur après
l'accord du porteur ; commande : `git push origin --delete feat/back-office-maquettes-v2` (à ne lancer qu'avec cet accord).
