# Captures de la refonte visuelle du back-office (mission 14c)

**État : captures produites le 06/12/2026** (32 écrans, plus la connexion et l'accès refusé), sur le code de la
lane finale (commit de base `040bb05e`, back-office en `next start`, API partagée et Keycloak permanent, Chrome du
poste). À relire par une personne (colonne « Écarts visibles », OP-N247).

- **Non résolues** (aucun élément à ouvrir dans les données de démonstration, donc pas de capture) : COM-05 pour les
  trois comptes (aucune demande d'approbation), BO-08 et BO-11 (`orga.demo`), BO-13 (session de caisse),
  SUP-04 (`superviseur.demo`). Les liens vers ces fichiers restent vides.
- Comptes de démonstration : `orga.demo` (ORG), `presta.demo` (OPE), `superviseur.demo` (SUP), `sansrole.demo`
  (accès refusé). Aucun compte commerçant : les écrans MCH ne sont pas capturés.
- Les données de démonstration diffèrent de celles des maquettes : comparer la structure et les composants, pas le
  pixel. Le parcours est en lecture seule (aucune écriture).
- Commande : `BO_E2E_PASSWORD_<COMPTE>=… npx playwright test e2e/demo/captures.spec.ts` depuis `apps/back-office`
  (`BO_CAPTURES_DIR` change le dossier de sortie, défaut : ce dossier).
- Thème Keycloak de WP10 (COM-01), pris sur l'instance jetable `kc-theme-14c` : ![Connexion, thème](COM-01-theme-keycloak.png).
  `tools/keycloak/verifier-theme.sh` est passé le 06/12/2026 (champs, une seule origine, aucun script ajouté ; seule
  absence : la bascule en mode sombre, `darkMode=false`). Écart visible : la marque affiche « Cashless » et non
  « Xaamga ». Le Keycloak partagé n'a pas encore le thème : ![Connexion actuelle](LOGIN-keycloak.png).
- Accès refusé : ![Accès refusé](NO-ACCESS-sansrole.demo.png).
- Les écrans dont une liste n'a donné aucun élément sont signalés dans la sortie du parcours (« Captures non résolues »).

## Organisateur (`orga.demo`)

| Identifiant | Titre | Capture | PNG de référence | Écarts visibles |
|---|---|---|---|---|
| COM-04 | Demandes d’approbation | [COM-04-orga.demo.png](COM-04-orga.demo.png) | [COM-04.png](../png/COM-04.png) | |
| COM-05 | Détail d’une demande et décision | [COM-05-orga.demo.png](COM-05-orga.demo.png) | [COM-05.png](../png/COM-05.png) | |
| ORG-01 | Mes événements | [ORG-01-orga.demo.png](ORG-01-orga.demo.png) | [ORG-01.png](../png/ORG-01.png) | |
| ORG-03 | Vue d’ensemble de l’événement | [ORG-03-orga.demo.png](ORG-03-orga.demo.png) | [ORG-03.png](../png/ORG-03.png) | |
| ORG-09 | Terminaux | [ORG-09-orga.demo.png](ORG-09-orga.demo.png) | [ORG-09.png](../png/ORG-09.png) | |
| ORG-15 | Anomalies | [ORG-15-orga.demo.png](ORG-15-orga.demo.png) | [ORG-15.png](../png/ORG-15.png) | |
| BO-01 | Accueil (tableau de bord actuel) | [BO-01-orga.demo.png](BO-01-orga.demo.png) | aucun (hors maquette) | |
| BO-02 | Recherche par téléphone ou bracelet | [BO-02-orga.demo.png](BO-02-orga.demo.png) | aucun (hors maquette) | |
| BO-03 | Bracelets (liste actuelle) | [BO-03-orga.demo.png](BO-03-orga.demo.png) | aucun (hors maquette) | |
| BO-04 | Fiche d'un bracelet | [BO-04-orga.demo.png](BO-04-orga.demo.png) | aucun (hors maquette) | |
| BO-05 | Modèles de téléphone | [BO-05-orga.demo.png](BO-05-orga.demo.png) | aucun (hors maquette) | |
| BO-06 | Configuration à trois niveaux | [BO-06-orga.demo.png](BO-06-orga.demo.png) | aucun (hors maquette) | |
| BO-07 | Configuration d'un niveau | [BO-07-orga.demo.png](BO-07-orga.demo.png) | aucun (hors maquette) | |
| BO-08 | Configuration d'un organisateur | [BO-08-orga.demo.png](BO-08-orga.demo.png) | aucun (hors maquette) | |
| BO-09 | Moyens de paiement (PSP) | [BO-09-orga.demo.png](BO-09-orga.demo.png) | aucun (hors maquette) | |
| BO-10 | PSP d'un organisateur | [BO-10-orga.demo.png](BO-10-orga.demo.png) | aucun (hors maquette) | |
| BO-11 | Configuration PSP | [BO-11-orga.demo.png](BO-11-orga.demo.png) | aucun (hors maquette) | |
| BO-12 | Finances d'un événement | [BO-12-orga.demo.png](BO-12-orga.demo.png) | aucun (hors maquette) | |
| BO-13 | Session de caisse | [BO-13-orga.demo.png](BO-13-orga.demo.png) | aucun (hors maquette) | |

## Prestataire (`presta.demo`)

| Identifiant | Titre | Capture | PNG de référence | Écarts visibles |
|---|---|---|---|---|
| COM-04 | Demandes d’approbation | [COM-04-presta.demo.png](COM-04-presta.demo.png) | [COM-04.png](../png/COM-04.png) | |
| COM-05 | Détail d’une demande et décision | [COM-05-presta.demo.png](COM-05-presta.demo.png) | [COM-05.png](../png/COM-05.png) | |
| ORG-01 | Mes événements | [ORG-01-presta.demo.png](ORG-01-presta.demo.png) | [ORG-01.png](../png/ORG-01.png) | |
| ORG-09 | Terminaux | [ORG-09-presta.demo.png](ORG-09-presta.demo.png) | [ORG-09.png](../png/ORG-09.png) | |
| ORG-15 | Anomalies | [ORG-15-presta.demo.png](ORG-15-presta.demo.png) | [ORG-15.png](../png/ORG-15.png) | |
| BO-01 | Accueil (tableau de bord actuel) | [BO-01-presta.demo.png](BO-01-presta.demo.png) | aucun (hors maquette) | |
| BO-02 | Recherche par téléphone ou bracelet | [BO-02-presta.demo.png](BO-02-presta.demo.png) | aucun (hors maquette) | |
| BO-03 | Bracelets (liste actuelle) | [BO-03-presta.demo.png](BO-03-presta.demo.png) | aucun (hors maquette) | |
| BO-05 | Modèles de téléphone | [BO-05-presta.demo.png](BO-05-presta.demo.png) | aucun (hors maquette) | |
| BO-06 | Configuration à trois niveaux | [BO-06-presta.demo.png](BO-06-presta.demo.png) | aucun (hors maquette) | |
| BO-09 | Moyens de paiement (PSP) | [BO-09-presta.demo.png](BO-09-presta.demo.png) | aucun (hors maquette) | |

## Superviseur (`superviseur.demo`)

| Identifiant | Titre | Capture | PNG de référence | Écarts visibles |
|---|---|---|---|---|
| COM-04 | Demandes d’approbation | [COM-04-superviseur.demo.png](COM-04-superviseur.demo.png) | [COM-04.png](../png/COM-04.png) | |
| COM-05 | Détail d’une demande et décision | [COM-05-superviseur.demo.png](COM-05-superviseur.demo.png) | [COM-05.png](../png/COM-05.png) | |
| ORG-01 | Mes événements | [ORG-01-superviseur.demo.png](ORG-01-superviseur.demo.png) | [ORG-01.png](../png/ORG-01.png) | |
| SUP-04 | Détail d’un terminal | [SUP-04-superviseur.demo.png](SUP-04-superviseur.demo.png) | [SUP-04.png](../png/SUP-04.png) | |
| BO-01 | Accueil (tableau de bord actuel) | [BO-01-superviseur.demo.png](BO-01-superviseur.demo.png) | aucun (hors maquette) | |
| BO-02 | Recherche par téléphone ou bracelet | [BO-02-superviseur.demo.png](BO-02-superviseur.demo.png) | aucun (hors maquette) | |
| BO-03 | Bracelets (liste actuelle) | [BO-03-superviseur.demo.png](BO-03-superviseur.demo.png) | aucun (hors maquette) | |

