# Séquences : mission retrait-remboursements-01M8VDPK

> État : **plan finalisé, rien n'est codé**. Diagramme `/illustre`, police sans empattement, généré le 02/12/2026 par `diagrams/generate.py` avec le bandeau « Plan, non implémenté », relu en image (un cadre `alt` abusif retiré et un libellé raccourci après la première relecture). Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Guichet de retour : caution rendue, solde en casse

![Guichet de retour](diagrams/sequence-guichet-retour.png)

Sources : [`sequence-guichet-retour.excalidraw`](diagrams/sequence-guichet-retour.excalidraw), [`sequence-guichet-retour.svg`](diagrams/sequence-guichet-retour.svg).

Le terminal affiche les UV perdues, puis appelle `releaseMedia` (l'appel vaut confirmation). En une transaction, l'API écrit la caution rendue si elle est remboursable, l'expiration des crédits offerts (`PROMO_EXPIRY`), la casse du solde payé (`BREAKAGE`), puis restitue le bracelet : la base exige un solde nul (`CL020`). Aucune écriture ne crédite une caisse ou un PSP depuis le solde.

Restent en texte :
- **Casse en tête du règlement** : le serveur de clôture exécute l'étape `BREAKAGE` en premier en `SETTLING` (une écriture par portefeuille non vide, aucune si le solde est nul), puis les autres étapes, puis l'événement passe en `CLOSED` et le grand livre se verrouille ; toute écriture ensuite est refusée (`CL003`).
- **Recharge au plafond** : la base refuse une recharge qui dépasserait le plafond (`CL008`), l'API répond `422 WALLET_LIMIT_EXCEEDED`, rien n'est écrit.
- **Contestation tardive** : sur grand livre verrouillé, refusée (`CL003`), webhook brut gardé et marqué en échec (OP-N222).

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Clôture d'un événement (§12.1) » (la fenêtre de remboursement disparaît ; casse en tête du règlement). Aucun flux global de restitution n'existe dans 05 : le guichet de retour reste local.

## Nécessaire pour cette mission ? Oui : le guichet de retour change l'ordre et la nature des écritures, et ce qu'un festivalier reçoit (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (02/12/2026) : guichet de retour dessiné (1 diagramme `/illustre` relu), casse en tête du règlement, plafond et contestation tardive en texte ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.
