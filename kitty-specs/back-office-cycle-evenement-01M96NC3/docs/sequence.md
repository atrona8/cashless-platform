# Séquences : mission back-office-cycle-evenement-01M96NC3

> État : **planifiée (plan finalisé le 06/12/2026, plan `5284e750`, artefacts `824fad71`), prévu, non implémenté** (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan).
> Diagramme `/illustre` généré le 06/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) et relu en image.

## Flux internes propres à cette mission

### Clôture d'une étape : aperçu obligatoire, puis confirmation

![Clôture d'une étape](diagrams/sequence-cloture-apercu-confirmation.png)

Sources : [`sequence-cloture-apercu-confirmation.excalidraw`](diagrams/sequence-cloture-apercu-confirmation.excalidraw), [`sequence-cloture-apercu-confirmation.svg`](diagrams/sequence-cloture-apercu-confirmation.svg).

Le navigateur demande l'aperçu de l'étape au relais `/api/bff/previewEventClosingStep` ; le relais, à **liste fermée** (73 opérations aujourd'hui, 87 après la mission), le transmet à l'API avec le jeton gardé côté serveur. Tant que l'aperçu n'a pas répondu `200`, le bouton d'exécution n'est pas proposé (FR-010). L'organisateur confirme explicitement ; la réauthentification récente de la 14b précède l'écriture, envoyée avec une clé d'idempotence. L'API répond `200` (étape faite, piste mise à jour) ou `409` (condition manquante, nommée à l'écran par `getEventStatusConditions`) ; elle reste seule juge.

Restent en texte :
- **Transition d'état** (`transitionEventStatus`) : même chemin d'écriture ; `202` affiché « en attente d'une seconde personne » avec lien vers `/[locale]/approvals/<id>`, jamais un succès.
- **Étape déjà exécutée** : affichée comme faite, sans action.
- **Réglage soumis à deux** (`updateEvent`) : `202`, aucune valeur locale présentée comme appliquée ; `409` invite à recharger.
- **Résolution d'un nom** (libellé d'objet) : si le rôle peut appeler l'opération de lecture, une lecture par (type, identifiant) et par page, mise en cache ; sinon, ou en cas d'erreur, identifiant abrégé seul, sans appel refusé.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Écriture au back-office avec authentification récente » (mission 14b) et « Double validation au back-office ». Un renvoi vers ce diagramme local est indexé dans `docs/05-sequence-diagrams.md`, sans flux global nouveau.

## Nécessaire pour cette mission ? Oui : interaction navigateur, relais borné, API sur une opération irréversible (FR-009 à FR-012, NFR-001, NFR-002) ; proposition de l'Agent le 06/12/2026.
## Complet ? Oui pour le plan (flux de clôture dessiné, variantes en texte ; à recaler après la revue) ; proposition de l'Agent le 06/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 06/12/2026).
