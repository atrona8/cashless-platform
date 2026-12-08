# Séquences : mission back-office-ajouts-contrat-01M99TK8

> État : **implémentée, revue terminée (08/12/2026), non mergée**. Diagramme `/illustre` régénéré et relu en image après la revue.

## Superviseur : terminaux puis vendeurs bloqués de son événement

![Superviseur : lectures de son événement](diagrams/sequence-superviseur-lectures-evenement.png)

Sources : [`sequence-superviseur-lectures-evenement.excalidraw`](diagrams/sequence-superviseur-lectures-evenement.excalidraw), [`.svg`](diagrams/sequence-superviseur-lectures-evenement.svg).

Les trois autres lectures suivent la même forme (navigateur, relais du back-office, API, base), sans écriture :
- événements du commerçant : le commerçant vient du rattachement `MERCHANT` de la personne, jamais d'un paramètre libre ;
  `participation` jointe à `event`, tri `(starts_at desc nulls last, event_id)`, page par décalage derrière un curseur opaque (curseur forgé : 422) ;
- journal d'audit : rôle applicatif (RLS du prestataire) pour l'administrateur du prestataire, rôle de la plateforme
  (`operator_id IS NULL`, ADR-327) pour l'administrateur de la plateforme ; pagination par curseur ; colonnes de chaîne jamais rendues ; export CSV sans avant/après ;
- réglages d'identité : lus dans la configuration chargée et des constantes (signataire et fournisseurs SMS non injectables), liste fermée de champs sans secret, `sms_providers` vide en production.

## Lien avec la synthèse globale
`docs/05-sequence-diagrams.md` : aucun flux nouveau entre composants (mêmes quatre étages que les lectures existantes) ;
non modifié.

## Nécessaire pour cette mission ? Oui : un flux représente l'échange nouveau le plus sensible (borne de périmètre du superviseur).
## Complet ? Oui, recalé sur l'implémentation (08/12/2026) : un superviseur de portée ORGANIZER n'obtient aucun terminal ; l'heure d'un blocage vient de l'audit.
## Validé par : agent (autonomie du porteur du 08/12/2026), à confirmer par le porteur
