# Séquences : mission retrait-remboursements-01M8VDPK

> État : **review terminée (10/10 approuvés le 02/12/2026), acceptée (925e665e) et consolidée sur feat/retrait-remboursements (b81e66bd) le 02/12/2026, non fusionnée dans main** ; code dans la lane `j` (`59fa7a9a`). Diagramme `/illustre` régénéré le 02/12/2026 par `diagrams/generate.py` et relu en image : le flux du plan était exact (ordre vérifié dans `release.service.ts`), seuls le bandeau (« Implémenté, revue terminée ») et la note ont changé. Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Guichet de retour : caution rendue, solde en casse

![Guichet de retour](diagrams/sequence-guichet-retour.png)

Sources : [`sequence-guichet-retour.excalidraw`](diagrams/sequence-guichet-retour.excalidraw), [`sequence-guichet-retour.svg`](diagrams/sequence-guichet-retour.svg).

Le terminal affiche les UV perdues, puis appelle `releaseMedia` (l'appel vaut confirmation). En une transaction, l'API écrit la caution rendue si elle est remboursable, l'expiration des crédits offerts (`PROMO_EXPIRY`), la casse du solde payé (`BREAKAGE`), puis restitue le bracelet : la base exige un solde nul (`CL020`). Une caution détenue sans `refund_deposit_by` est refusée avant toute écriture (`409 DEPOSIT_OUTSTANDING`). **L'appel vaut confirmation** : le serveur ne vérifie pas que l'écran a été montré (OP-N225, bloque la production). Aucune écriture ne crédite une caisse ou un PSP depuis le solde.

Restent en texte :
- **Casse en tête du règlement** : le serveur de clôture exécute les six étapes en `SETTLING`, `BREAKAGE` en premier (une écriture par portefeuille non vide, aucune si le solde est nul), puis les autres étapes, puis l'événement passe en `CLOSED` et le grand livre se verrouille ; toute écriture ensuite est refusée (`CL003`).
- **Recharge au plafond** : la base refuse une recharge qui dépasserait le plafond (`CL008`), l'API répond `422 WALLET_LIMIT_EXCEEDED`, rien n'est écrit.
- **Contestation tardive** : sur grand livre verrouillé, refusée (`CL003`) ; l'événement du webhook reste en `RETRY`, 5 reprises puis abandon avec alarme, aucune écriture (OP-N222, bloque la production).

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Clôture d'un événement (§12.1) » (la fenêtre de remboursement disparaît ; casse en tête du règlement). Aucun flux global de restitution n'existe dans 05 : le guichet de retour reste local.

## Nécessaire pour cette mission ? Oui : le guichet de retour change l'ordre et la nature des écritures, et ce qu'un festivalier reçoit (proposition de l'Agent, à confirmer par le porteur).
## Complet ? Oui pour la review (02/12/2026) : guichet de retour dessiné (1 diagramme `/illustre` régénéré et relu), casse en tête du règlement, plafond et contestation tardive en texte, recalés sur le code (proposition de l'Agent, à confirmer par le porteur).
## Validé par : le porteur, le 02/12/2026 (nécessaires et complets pour la review).
