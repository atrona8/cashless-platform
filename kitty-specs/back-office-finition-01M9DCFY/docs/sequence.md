# Séquences : mission back-office-finition-01M9DCFY

> État : **plan finalisé le 09/12/2026, non mergée**, rien n'est implémenté.

## Retrait d'un administrateur de la plateforme (PLT-10)

![Retrait d'un administrateur de la plateforme](diagrams/sequence-retrait-admin-plateforme.png)

Sources : [`sequence-retrait-admin-plateforme.excalidraw`](diagrams/sequence-retrait-admin-plateforme.excalidraw), [`.svg`](diagrams/sequence-retrait-admin-plateforme.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

C'est le flux le plus sensible de la mission : lecture et retrait nouveaux au contrat, retrait mieux gardé que `revokeRole` (réauthentification récente, refus de soi-même et du dernier administrateur, vérification et écriture dans une même transaction avec verrou, audit `PLATFORM_ADMIN_REVOKED`).

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- écritures à deux personnes (abandon de dette, révocation d'identification, dépôt d'espèces, levée d'un numéro, import du journal, règle de frais ou choix de configuration pendant LIVE) : réponse 202, l'écran affiche « demande créée, en attente d'une autre personne » avec le lien vers les demandes à approuver ;
- choix de la configuration de paiement : lecture des choix, liste des configurations admissibles, écriture (200 hors LIVE, 202 pendant LIVE) ;
- listes de choix : alimentées par une lecture que le rôle a déjà ; lecture en échec ou liste vide expliquée, jamais de repli sur une saisie libre ;
- audit : panneau de détail construit à partir de la ligne lue, texte jamais interprété ; listes d'action et de type générées par `gen-audit-codes.mjs --check`.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : flux nouveau pour les deux lectures et le retrait ; ajout global jugé non nécessaire au plan (le flux est dans la séquence locale ; forme navigateur, relais, API, base identique aux autres missions du back-office), à reconsidérer après la revue.

## Nécessaire pour cette mission ? Oui : le retrait d'un administrateur est l'interaction nouvelle la plus sensible (réauthentification, dernier administrateur).
## Complet ? Oui pour le plan (09/12/2026) : un diagramme `/illustre` relu en image ; les autres flux en texte, faute d'interaction nouvelle entre composants. Proposition de l'Agent, questions posées au porteur, réponse en attente.
## Validé par : agent (proposition), à confirmer par le porteur
