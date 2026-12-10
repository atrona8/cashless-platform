# Séquences : mission back-office-ecrans-restants-01M9EW0F

> État : **plan finalisé le 10/12/2026, non implémentée**. Flux **prévus**, à recaler sur le code après la revue.

## Annulation hors délai demandée par le stand (SUP-08)

![Annulation hors délai demandée par le stand](diagrams/sequence-annulation-hors-delai.png)

Sources : [`sequence-annulation-hors-delai.excalidraw`](diagrams/sequence-annulation-hors-delai.excalidraw), [`.svg`](diagrams/sequence-annulation-hors-delai.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

Le terminal de la vente demande en ligne ; la demande entre dans la file de l'événement. Le superviseur, réauthentifié, valide : `assert_reversible` (nouveau mode `SUPERVISOR_REQUEST`, 7 paramètres) accepte la demande, le moteur passe l'écriture d'annulation liée en source `ONLINE` avec le superviseur comme approbateur. Un refus n'écrit rien au grand livre et son motif revient au terminal. Les demandes en attente sont refusées d'office quand l'événement quitte LIVE ou CLOSING. Écart de sécurité accepté : décision d'une seule personne du personnel, hors présence du vendeur.

## Rappels de clôture, escalade et envoi (COM-08)

![Rappels de clôture, escalade et envoi](diagrams/sequence-rappels-de-cloture.png)

Sources : [`sequence-rappels-de-cloture.excalidraw`](diagrams/sequence-rappels-de-cloture.excalidraw), [`.svg`](diagrams/sequence-rappels-de-cloture.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

Le travailleur `closing-reminders` du processus de maintenance appelle `ops_issue_closing_reminders` (horloge de la base, `SKIP LOCKED`, idempotence par `ON CONFLICT DO NOTHING`) : une notification par administrateur de l'organisateur, une escalade unique par (événement, étape) aux administrateurs du prestataire. Le nouveau processus `notifier` (rôle de base `cashless_notifier`, limité à `ops_claim_deliveries` et `ops_finish_delivery`) réclame les envois avec un bail, envoie l'e-mail et le SMS (contenu minimal, aucune donnée de festivalier) et marque le résultat (5 tentatives au plus). Livraison « au moins une fois » : point ouvert. La cloche lit les notifications de la personne seule.

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- déblocage de portefeuille : demande (réauthentification) puis approbation par un second `OPERATOR_ADMIN`, réponse 202 puis déblocage par `unblock_wallet` révisée ;
- compte SMS : enregistrement (secret scellé par l'anneau SMTP, AAD distincte), essai vers le téléphone de l'appelant (5 essais par 10 min en base), activation après essai réussi ;
- lecture croisée de l'audit : motif en en-tête, réauthentification, lecture et trace `AUDIT_READ_BY_PLATFORM` dans la même transaction cloisonnée du prestataire ;
- code d'activation du caissier : route `transient`, code jamais journalisé ni rejoué, empreinte HMAC à clé dédiée ;
- lectures du commerçant, agrégats de la plateforme, solde du compte d'attente : lectures simples, 404 neutre hors portée.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)
Voir `docs/05-sequence-diagrams.md`, flux : « Annulation hors délai demandée par le stand (SUP-08) » et « Rappels de clôture, escalade et envoi (COM-08) » (index ajouté, renvoyant aux diagrammes locaux).

## Nécessaire pour cette mission ? Oui (proposition de l'Agent) : SUP-08 et COM-08 introduisent des interactions nouvelles entre composants (terminal, file, validation réauthentifiée, processus d'envoi).
## Complet ? Oui pour le plan (proposition de l'Agent), à recaler après la revue : deux diagrammes `/illustre` générés et relus en image ; les autres flux en texte.
## Validé par : porteur, le 10/12/2026 (nécessaire : oui, sans 03 ni 08 ; complet : oui pour le plan)
