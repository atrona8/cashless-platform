# Cas d'usage : mission back-office-maquettes-v2-01M95XY3

> État : **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** (mission 14c ; code testé dans la lane k, plan `054790a2`, artefacts `ba94a7b2`). Addendum post-review du 06/12/2026 : documentation recalée sur le code de la lane k. **Non prouvés** : les captures Playwright (`captures.spec.ts`, OP-N247) et l'essai du thème Keycloak (`verifier-theme.sh`, OP-N248), faute de Docker : NFR-001, NFR-003 et SC-001 ne sont donc pas mesurés.
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image ; **régénéré à la review pour le seul bandeau et les notes (devenus « implémenté »), flux et acteurs inchangés** : il montre des acteurs et des cas d'usage, aucun des écarts ci-dessous n'en change un.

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

## Écarts plan / implémentation (post-review du 06/12/2026)

- **Entrées servies par un onglet** (décision du porteur du 06/12/2026) : ORG-18 et OPE-09 mènent à `finance/<eventId>?tab=payouts`, ORG-19 et MCH-07 à `?tab=statement`, SUP-09 à `?tab=cash` (table `TAB_SERVED` de `nav-model.ts`) ; sans événement choisi, l'entrée reste grisée ; `forbidden` si l'opération de l'onglet n'est pas permise.
- **Carte des écrans** : 62 écrans = **0 servi, 22 partiels, 40 manquants**, plus 13 entrées `BO-xx` hors maquette (75 entrées). Aucun écran n'est classé « servi » : chacun a un manque nommé (OP-N254, OP-N255).
- **Entrée Ventes du commerçant (MCH-02)** : grisée, impasse (`/sales` sans `eventId`, `listEvents` non permis au rôle) ; OP-N253.
- **Aucune pastille de nombre** : aucune opération de compteur au contrat (OP-N250).
- **Talon** : `can-decide.ts` est partagé entre la liste et le panneau de décision, la règle « jamais à l'auteur » n'a qu'une source.
- **Piste** : `EventTrack` porte en plus `stepLabel` et `ariaLabel`.
- **Libellés de la barre** (`nav.events`, etc.) gardés, car lus par le parcours e2e.
- **Configuration** : pas de colonne « valeur en vigueur » dans la table ; `finance-table.tsx` est un composant nouveau.

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Administration et exploitation » (coque par profil, talon à deux signatures, piste des étapes, carte des écrans) ; la connexion sur la page thémée relève du même domaine (identité du personnel). Aucun domaine nouveau.

## Nécessaire pour cette mission ? Oui : sept cas d'usage nouveaux ou changés pour la personne du personnel, confirmés par le code de la lane k (coque, sélecteur d'espace, talon, piste, carte, thème) ; proposition de l'Agent le 06/12/2026 (post-review), en attente de confirmation du porteur.
## Complet ? Oui, avec réserves : les cas d'usage dessinés correspondent au code ; écarts au plan consignés ci-dessus ; la ressemblance aux maquettes (captures) et la page de connexion thémée ne sont pas prouvées (OP-N247, OP-N248) ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
