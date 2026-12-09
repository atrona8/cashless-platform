# Séquences : mission back-office-appels-redevance-01M9ATR7

> État : **implémentée, revue terminée le 08/12/2026, acceptée non encore, non mergée**. Diagramme `/illustre` recalé (pastille « Implémenté », notes) et relu en image.

## Appel d'un stand : du terminal au superviseur

![Appel d'un stand, du terminal au superviseur](diagrams/sequence-appel-stand-superviseur.png)

Sources : [`sequence-appel-stand-superviseur.excalidraw`](diagrams/sequence-appel-stand-superviseur.excalidraw), [`.svg`](diagrams/sequence-appel-stand-superviseur.svg).

Le flux le plus sensible est celui-ci : c'est la première écriture du superviseur (écart accepté le 08/12/2026) et le nom du superviseur est lu par le terminal. Les écritures passent par des fonctions `SECURITY DEFINER` qui verrouillent la ligne (`FOR UPDATE`) et contrôlent le statut de l'événement.

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- redevance : la ligne naît par un déclencheur sur `event` au passage `CLOSED` (somme des écritures `PLT_REDEV` et `PLT_TAX`, figée) ; chaque action exige une authentification de moins de 300 s, est auditée et n'écrit rien au grand livre ; l'échéance d'une contestation est calculée à la lecture (aucun ordonnanceur) ;
- jours fermés : trois opérations de la plateforme, liste ISO 3166 embarquée, doublons refusés (409) ;
- idempotence : écritures de la plateforme (redevance, jours fermés) en portée `plt:`, confirmation et contestation du prestataire en `bo:` ;
- l'annulation par le terminal vaut pour un appel ouvert ou pris en charge ; un appel clos reste lisible du terminal 10 minutes, puis 404.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : flux nouveau entre composants (terminal, API, base, poste de supervision) ; ajout d'un flux dans `docs/05-sequence-diagrams.md` : jugé non nécessaire après la revue (le flux est dans la séquence locale ; la forme navigateur, relais, API, base est celle des autres missions du back-office), à confirmer par le porteur.

## Nécessaire pour cette mission ? Oui : le flux représente l'échange nouveau le plus sensible (borne de périmètre du superviseur, conflit de prise en charge).
## Complet ? Oui, recalé sur l'implémentation (08/12/2026, après la revue) ; les flux de la redevance et des jours fermés restent décrits en texte, faute d'interaction nouvelle entre composants. Proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : agent (proposition), à confirmer par le porteur
