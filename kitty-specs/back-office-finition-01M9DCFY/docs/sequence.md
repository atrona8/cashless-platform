# Séquences : mission back-office-finition-01M9DCFY

> État : **implémentée, 19 lots approuvés le 09/12/2026, acceptée le 10/12/2026 après revue post-fusion, consolidée sur `feat/back-office-finition`, PR #52 vers main ouverte, non mergée dans main**. Flux recalé sur le code (`platform-admins.list.controller.ts`, migration 0115) : exact ; seul le bandeau du diagramme a changé.

## Retrait d'un administrateur de la plateforme (PLT-10)

![Retrait d'un administrateur de la plateforme](diagrams/sequence-retrait-admin-plateforme.png)

Sources : [`sequence-retrait-admin-plateforme.excalidraw`](diagrams/sequence-retrait-admin-plateforme.excalidraw), [`.svg`](diagrams/sequence-retrait-admin-plateforme.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

C'est le flux le plus sensible de la mission : lecture et retrait nouveaux au contrat, retrait mieux gardé que `revokeRole` (réauthentification récente contrôlée avant l'idempotence, donc rien d'écrit et aucune clé consommée ; refus de soi-même et du dernier administrateur par la fonction `revoke_platform_admin` qui verrouille d'abord toutes les attributions actives ; `404` si l'attribution est inconnue, `409` si déjà retirée ; audit `PLATFORM_ADMIN_REVOKED` sans donnée personnelle, dans la même transaction).

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- écritures à deux personnes (abandon de dette, révocation d'identification, dépôt d'espèces, levée d'un numéro, import du journal (corps jusqu'à 256 Kio au relais pour cette seule opération), règle de frais ou choix de configuration pendant LIVE) : réponse 202, l'écran affiche « demande créée, en attente d'une autre personne » avec le lien vers les demandes à approuver ;
- choix de la configuration de paiement : lecture des choix, liste des configurations admissibles, écriture (200 hors LIVE, 202 pendant LIVE) ;
- listes de choix : alimentées par une lecture que le rôle a déjà ; lecture en échec ou liste vide expliquée, jamais de repli sur une saisie libre ;
- audit : panneau de détail construit à partir de la ligne lue, texte jamais interprété ; listes d'action et de type générées par `gen-audit-codes.mjs --check`.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : flux nouveau pour les deux lectures et le retrait ; **réévalué à la revue : ajout au global fait** (ligne « Retrait d'un administrateur de la plateforme » de l'index de `docs/05-sequence-diagrams.md`, qui renvoie au diagramme local) : seul flux de la mission avec un verrou de base et deux refus propres à l'état des administrateurs.

## Nécessaire pour cette mission ? Oui : le retrait d'un administrateur est l'interaction nouvelle la plus sensible (réauthentification, dernier administrateur).
## Complet ? Oui, recalé après la revue (09/12/2026) : un diagramme `/illustre` régénéré (bandeau « Implémenté ») et relu en image ; les autres flux en texte, faute d'interaction nouvelle entre composants. Proposition de l'Agent, questions posées au porteur, réponse en attente.
## Validé par : agent (proposition), à confirmer par le porteur
