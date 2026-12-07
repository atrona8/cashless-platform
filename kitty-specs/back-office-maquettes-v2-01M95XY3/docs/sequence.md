# Séquences : mission back-office-maquettes-v2-01M95XY3

> État : **implémentée, revue terminée le 06/12/2026 (11 lots sur 11 approuvés), non acceptée, non fusionnée** (mission 14c ; code testé dans la lane k, plan `054790a2`, artefacts `ba94a7b2`). Addendum post-review du 06/12/2026 : documentation recalée sur le code de la lane k. **Non prouvés** : les captures Playwright (`captures.spec.ts`, OP-N247) et l'essai du thème Keycloak (`verifier-theme.sh`, OP-N248), faute de Docker : NFR-001, NFR-003 et SC-001 ne sont donc pas mesurés. Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image ; **régénéré à la review pour le seul bandeau et les notes (devenus « implémenté »), flux et acteurs inchangés** : le flux dessiné (connexion inchangée de la 14, profil lu par l'opération déjà relayée, barre calculée depuis la carte et `can(op)`) correspond au code (`shell-context.tsx`, `profile.ts`, `nav-model.ts`). **Le thème n'a pas été joué sur un Keycloak** (OP-N248).

## Flux internes propres à cette mission

### Connexion thémée, puis rendu de la coque

![Connexion thémée, puis rendu de la coque](diagrams/sequence-connexion-et-coque.png)

Sources : [`sequence-connexion-et-coque.excalidraw`](diagrams/sequence-connexion-et-coque.excalidraw), [`sequence-connexion-et-coque.svg`](diagrams/sequence-connexion-et-coque.svg).

La connexion garde le flux de la mission 14 (code d'autorisation avec PKCE) ; seul change l'habillage de la page servie par Keycloak : thème `cashless` (gabarits et CSS, polices et images du même serveur, aucun script, `#username`, `#password` et `#kc-login` gardés). Après l'ouverture de session, le rendu de la coque appelle l'opération déjà relayée `getStaffProfile` (aucun appel ajouté), en déduit le profil et les espaces, puis calcule chaque entrée de la barre latérale depuis `screen-map.json` et `can(op)` : active si l'écran est servi ou partiel, qu'une route existe et que l'opération est permise ; sinon grisée (« bientôt disponible » ou « non disponible »). Le choix d'espace est gardé dans `sessionStorage` (affichage seulement) et revalidé contre les attributions à chaque rendu.

Restent en texte :
- **Personne sans espace reconnu** : écran « accès refusé » actuel, sans coque de profil.
- **Plusieurs profils** : changer d'espace change la barre, sans recharger vers un écran que le nouvel espace ne permet pas.
- **Accès direct par l'URL d'une entrée grisée** : refusé par le serveur comme aujourd'hui (C-005).
- **Piste des étapes** : état d'événement inconnu, aucune étape mise en avant, état brut affiché.
- **Talon** : demande décidée ou expirée entre-temps, état actuel affiché (comportement de la 14b).

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Connexion du personnel et relais du back-office vers l'API » (mission 14, dont la page de connexion change d'apparence seulement) et « Double validation au back-office » (talon, mission 14b). Un renvoi vers ce diagramme local est indexé dans `docs/05-sequence-diagrams.md`, sans flux global nouveau.

## Nécessaire pour cette mission ? Oui : interaction navigateur, Keycloak thémé, back-office, API qui porte FR-002, FR-003, FR-014 et C-005 ; confirmé par le code ; proposition de l'Agent le 06/12/2026 (post-review), en attente de confirmation du porteur.
## Complet ? Oui pour ce qui est dessiné (un flux, cas limites en texte, recalés sur le code) ; réserve : flux non joué de bout en bout, thème non essayé (OP-N248) ; proposition de l'Agent le 06/12/2026, en attente de confirmation du porteur.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
