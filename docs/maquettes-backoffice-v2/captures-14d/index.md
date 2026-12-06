# Captures des écrans du prestataire et de la plateforme (mission 14d)

**État : captures produites le 06/12/2026** par l'orchestrateur, sur le code de la lane finale (`165e4daf`,
identique au squash `9b1b66e3` de `feat/back-office-prestataire`), back-office en `next start` sur l'API partagée
(`main` du 03/12, `e47fd7d8`) et le Keycloak permanent. `plateforme.demo` a été semé sur l'API partagée le même jour
(accord du porteur ; OP-N244). **À relire par une personne** (colonne « Écarts visibles », OP-N256).

- **PLT-01** affiche « Cet élément est introuvable » : l'API partagée ne porte pas encore la mission J, donc pas la
  route `GET /platform/cash-position` (404). Ce n'est pas un défaut du back-office (tests d'écran verts) ; la capture
  est à refaire après le redéploiement de l'API sur un `main` qui contient la mission J.
- Captures non résolues (aucun élément de liste) : `COM-05` pour les deux comptes. Liste des travaux de clé vide
  (« Aucun travail ») faute de données.
- Le parcours capture aussi, pour `plateforme.demo`, les écrans communs ou de sa barre (`BO-01`, `BO-05`, `BO-06`,
  `COM-04`, `ORG-01`), dans ce dossier. Les captures de `presta.demo` dans `captures-14c/` ont été refaites (barre
  dégrisée par la 14d).

- Comptes de démonstration : `plateforme.demo` (PLT, nouveau), `presta.demo` (OPE). Le mot de passe de chacun vient de
  `BO_E2E_PASSWORD_<IDENTIFIANT>` (`BO_E2E_PASSWORD_PLATEFORME_DEMO`, `BO_E2E_PASSWORD_PRESTA_DEMO`), jamais écrit dans
  le dépôt.
- Commande, depuis `apps/back-office` : `BO_E2E_PASSWORD_PLATEFORME_DEMO=… BO_E2E_PASSWORD_PRESTA_DEMO=… npx playwright test e2e/demo/captures.spec.ts`.
  Les écrans de la 14d et tout le compte `plateforme.demo` sortent dans ce dossier ; `BO_CAPTURES_DIR` change la sortie.
- Parcours en lecture seule : il navigue et photographie, il ne clique sur aucune action ni confirmation.
- Les données de démonstration diffèrent de celles des maquettes : comparer la structure et les composants, pas le pixel.
- **Écrans vides faute de données de démonstration** : à signaler ici après le parcours. Ceux qui en dépendent sont les
  fiches ouvertes depuis une liste (fiche d'un prestataire, d'un organisateur, d'un profil de législation, d'une clé de
  bracelet) : sans élément dans la liste, le parcours ne les capture pas (sortie « Captures non résolues »), et une
  liste sans donnée (demandes de clé, tâches de clé, contrats) se capture à vide.
- Les fenêtres (PLT-04, PLT-06, OPE-03, OPE-05) s'ouvrent depuis la fiche ou la liste parente et ne sont pas capturées
  seules : l'écriture est exclue du parcours.

## Plateforme (`plateforme.demo`)

| Identifiant | Titre | Capture | PNG de référence | Écarts visibles |
|---|---|---|---|---|
| PLT-01 | Vue d’ensemble de la plateforme | PLT-01-plateforme.demo.png | [PLT-01.png](../png/PLT-01.png) | |
| PLT-02 | Prestataires | PLT-02-plateforme.demo.png | [PLT-02.png](../png/PLT-02.png) | |
| PLT-03 | Fiche d’un prestataire | PLT-03-plateforme.demo.png | [PLT-03.png](../png/PLT-03.png) | |
| PLT-05 | Profils de législation | PLT-05-plateforme.demo.png | [PLT-05.png](../png/PLT-05.png) | |

## Prestataire (`presta.demo`)

| Identifiant | Titre | Capture | PNG de référence | Écarts visibles |
|---|---|---|---|---|
| OPE-02 | Organisateurs | OPE-02-presta.demo.png | [OPE-02.png](../png/OPE-02.png) | |
| OPE-04 | Fiche d’un organisateur | OPE-04-presta.demo.png | [OPE-04.png](../png/OPE-04.png) | |
| OPE-08 | Clés des bracelets | OPE-08-presta.demo.png | [OPE-08.png](../png/OPE-08.png) | |
