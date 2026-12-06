# Cas d'usage : mission back-office-maquettes-v2-01M95XY3

> État : **planifiée (plan finalisé le 06/12/2026, plan `054790a2`, artefacts `ba94a7b2`), prévu, non implémenté** (mission 14c, refonte visuelle du back-office). Rien n'est codé ; tout ce qui suit est un engagement du plan.
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image (un débordement corrigé : libellé du serveur d'identité de la séquence).

## Cas d'usage propres à cette mission

![Cas d'usage de la refonte visuelle du back-office](diagrams/usecase-back-office-maquettes-v2.png)

Sources : [`usecase-back-office-maquettes-v2.excalidraw`](diagrams/usecase-back-office-maquettes-v2.excalidraw), [`usecase-back-office-maquettes-v2.svg`](diagrams/usecase-back-office-maquettes-v2.svg).

| Cas d'usage | Acteurs | Règle | Opérations du contrat (aucune nouvelle) |
|---|---|---|---|
| Se connecter sur la page thémée (US5) | toute personne du personnel | pages de connexion et d'activation d'invité aux couleurs de COM-01 et COM-02, fr et en ; parcours, code à usage unique et réglages du royaume inchangés ; aucune ressource d'une autre origine | aucune (thème Keycloak `cashless`, gabarits et CSS seulement) |
| Naviguer dans la coque de son profil (US1) | toute personne du personnel | barre latérale par profil (PLT, OPE, ORG, SUP, MCH, « Personnel » pour CASHIER et PERSONALIZER) ; entrées non servies ou non permises grisées et annoncées ; griser n'est pas protéger, le serveur reste seul juge | `getStaffProfile` (déjà appelée) |
| Changer d'espace (US1) | personne à plusieurs espaces | sélecteur en haut de la barre ; un seul espace : son nom sans liste ; le choix ne change ni `can(op)` ni aucune requête | aucune |
| Choisir un événement (US1) | toute personne du personnel | le sélecteur ouvre l'écran correspondant de l'événement (route existante) et montre son étape | aucune nouvelle |
| Lire un écran servi (US2) | toute personne du personnel | composants des maquettes, états en mots colorés, or réservé à l'action attendue, montants `1 184 500 FCFA` (ADR-275, décision du porteur du 06/12/2026), dates `4 déc., 10:12` ; piste des six étapes sur le détail d'un événement (US4) | celles des écrans existants |
| Décider une demande avec le talon (US3) | rôles de l'action (mission 14b) | talon à deux signatures : auteur, date, seconde signature attendue ou faite ; boutons et conditions de la 14b inchangés, jamais proposés à l'auteur | `approveApprovalRequest`, `rejectApprovalRequest` (inchangées) |
| Consulter la carte des écrans (US6) | porteur du projet | 62 lignes, une par identifiant de `screens.json` : servi, partiel, manquant, opérations utilisées, manques ; la barre latérale en découle (FR-017) | aucune (fichier `screen-map.json` et Markdown généré) |

Captures Playwright 1440 × 900 de chaque écran servi, posées à côté des PNG des maquettes pour relecture humaine (NFR-001) : livrable de relecture, pas un cas d'usage.

Hors périmètre : écrans non servis (entrées grisées), tablette et téléphone, URL proposées par les maquettes, toute route ou opération nouvelle, modification des sessions, du relais, de la CSP ou des gardes.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (coque par profil, talon à deux signatures, piste des étapes, carte des écrans) ; la connexion sur la page thémée relève du même domaine (identité du personnel). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : sept cas d'usage nouveaux ou changés pour la personne du personnel (coque par profil, espace, connexion thémée, talon, piste, carte), même sans route nouvelle ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Complet ? Oui pour le plan (les six récits de la spec et la carte des écrans sont couverts) ; réserve : tout est prévu, non implémenté, aucun écran n'a été comparé aux PNG ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
