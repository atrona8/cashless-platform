# Séquences : mission back-office-cycle-evenement-01M96NC3

> État : **implémentée, revue terminée (WP01 à WP09 approuvés le 07/12/2026), acceptation et consolidation à venir (non mergée)** ; code dans la lane i (fusion des lanes c à h), pas encore sur `feat` (mission 14e, cycle de l'événement de l'organisateur). Décisions de l'entretien : 5 DM (4 au specify, 1 au plan).
> Diagramme `/illustre` généré le 06/12/2026, regénéré le 07/12/2026 (pastille « Implémenté, revu », note recalée ; un débordement de la note corrigé par deux lignes) et relu en image.

## Flux internes propres à cette mission

### Clôture d'une étape : aperçu obligatoire, puis confirmation

![Clôture d'une étape](diagrams/sequence-cloture-apercu-confirmation.png)

Sources : [`sequence-cloture-apercu-confirmation.excalidraw`](diagrams/sequence-cloture-apercu-confirmation.excalidraw), [`sequence-cloture-apercu-confirmation.svg`](diagrams/sequence-cloture-apercu-confirmation.svg).

Le navigateur demande l'aperçu de l'étape au relais `/api/bff/previewEventClosingStep` ; le relais, à **liste fermée** (87 opérations, 73 avant la mission), le transmet à l'API avec le jeton gardé côté serveur. Tant que l'aperçu n'a pas répondu `200`, le bouton d'exécution n'est pas proposé (FR-010). L'organisateur confirme explicitement ; la réauthentification récente de la 14b précède l'écriture, envoyée avec une clé d'idempotence. L'API répond `200` (étape faite, piste mise à jour) ou `409` (condition manquante, nommée à l'écran par `getEventStatusConditions`) ; elle reste seule juge.

Restent en texte :
- **Après un refus 4xx définitif** : la saisie corrigée repart avec une **clé d'idempotence neuve** (remontage du composant porteur de `useWrite`), car l'API rejoue le refus sous la même clé (`409`) ; jamais de clé neuve après `REAUTH_REQUIRED`, une 5xx ou une erreur réseau (écrans de la 14e ; défaut restant dans la 14b, OP-N267).
- **Double envoi** : l'aperçu est remis à zéro après l'exécution et le bouton est bloqué pendant l'envoi ; étapes exécutables seulement en `SETTLING` ; le `202` d'une étape est défensif (non déclaré au contrat) et l'attente d'approbation n'est gardée qu'en mémoire (OP-N270).
- **Écriture `PATCH`/`PUT`** (`updateEvent`, politiques hors ligne) : le navigateur envoie `POST` au relais, qui appelle l'API avec la méthode du contrat (`upstream`).
- **Transition d'état** (`transitionEventStatus`) : même chemin d'écriture ; `202` affiché « en attente d'une seconde personne » avec lien vers `/[locale]/approvals/<id>`, jamais un succès.
- **Étape déjà exécutée** : affichée comme faite, sans action.
- **Réglage soumis à deux** (`updateEvent`, un envoi par rôle, `status` jamais envoyée) : `202`, aucune valeur locale présentée comme appliquée ; `409` invite à recharger.
- **Résolution d'un nom** (libellé d'objet) : si le rôle peut appeler l'opération de lecture, une lecture par (type, identifiant) et par page, mise en cache ; sinon, ou en cas d'erreur, identifiant abrégé seul, sans appel refusé.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Écriture au back-office avec authentification récente » (mission 14b) et « Double validation au back-office ». Un renvoi vers ce diagramme local est indexé dans `docs/05-sequence-diagrams.md`, sans flux global nouveau.

## Nécessaire pour cette mission ? Oui : interaction navigateur, relais borné, API sur une opération irréversible (FR-009 à FR-012, NFR-001, NFR-002), confirmée par l'implémentation ; proposition de l'Agent le 07/12/2026.
## Complet ? Oui, recalé sur la lane i (flux de clôture dessiné, variantes en texte) ; proposition de l'Agent le 07/12/2026.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
