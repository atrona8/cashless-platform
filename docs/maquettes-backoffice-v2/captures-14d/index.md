# Captures des écrans du prestataire et de la plateforme (mission 14d)

**État : captures non encore produites.** Le parcours est écrit ; l'orchestrateur le lance sur le code de la lane
finale (back-office en `next start`, API partagée et Keycloak permanent) et complète ce fichier : date, commit de
base, liens vers les PNG. À relire par une personne (colonne « Écarts visibles »).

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
