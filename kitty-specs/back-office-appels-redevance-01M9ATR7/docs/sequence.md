# Séquences : mission back-office-appels-redevance-01M9ATR7

> État : **plan finalisé le 08/12/2026, non mergée**. Diagramme `/illustre` relu en image.

## Appel d'un stand : du terminal au superviseur

![Appel d'un stand, du terminal au superviseur](diagrams/sequence-appel-stand-superviseur.png)

Sources : [`sequence-appel-stand-superviseur.excalidraw`](diagrams/sequence-appel-stand-superviseur.excalidraw), [`.svg`](diagrams/sequence-appel-stand-superviseur.svg).

Le flux le plus sensible est celui-ci : c'est la première écriture du superviseur (écart accepté le 08/12/2026) et le nom du superviseur est lu par le terminal. Les écritures passent par des fonctions `SECURITY DEFINER` qui verrouillent la ligne (`FOR UPDATE`) et contrôlent le statut de l'événement.

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- redevance : la ligne naît par un déclencheur sur `event` au passage `CLOSED` (somme des écritures `PLT_REDEV` et `PLT_TAX`, figée) ; chaque action exige une authentification de moins de 300 s, est auditée et n'écrit rien au grand livre ; l'échéance d'une contestation est calculée à la lecture (aucun ordonnanceur) ;
- jours fermés : trois opérations de la plateforme, liste ISO 3166 embarquée, doublons refusés (409).

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : flux nouveau entre composants (terminal, API, base, poste de supervision) ; ajout au document global proposé après la revue, une fois les échanges réels connus (jugé non nécessaire au plan, voir `docs/06-docs-status.md`).

## Nécessaire pour cette mission ? Oui : le flux représente l'échange nouveau le plus sensible (borne de périmètre du superviseur, conflit de prise en charge).
## Complet ? Oui pour le plan (08/12/2026) ; les flux de la redevance et des jours fermés sont décrits en texte. Proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : agent (proposition), à confirmer par le porteur
