# Séquences : mission back-office-ajouts-contrat-01M99TK8

> État : **plan finalisé (08/12/2026)**. Diagramme `/illustre` relu en image.

## Superviseur : terminaux puis vendeurs bloqués de son événement

![Superviseur : lectures de son événement](diagrams/sequence-superviseur-lectures-evenement.png)

Sources : [`sequence-superviseur-lectures-evenement.excalidraw`](diagrams/sequence-superviseur-lectures-evenement.excalidraw), [`.svg`](diagrams/sequence-superviseur-lectures-evenement.svg).

Les trois autres lectures suivent la même forme (navigateur, relais du back-office, API, base), sans écriture :
- événements du commerçant : le commerçant vient du rattachement `MERCHANT` de la personne, jamais d'un paramètre libre ;
  `participation` jointe à `event` ;
- journal d'audit : rôle applicatif (RLS du prestataire) pour l'administrateur du prestataire, rôle de la plateforme
  (lignes sans prestataire) pour l'administrateur de la plateforme ; pagination par curseur ; colonnes de chaîne jamais rendues ;
- réglages d'identité : lus dans la configuration chargée, liste fermée de champs sans secret.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : aucun flux nouveau entre composants (mêmes quatre étages que les lectures existantes) ;
non modifié.

## Nécessaire pour cette mission ? Oui : un flux représente l'échange nouveau le plus sensible (borne de périmètre du superviseur).
## Complet ? Oui pour le plan.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
