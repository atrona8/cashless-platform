# Séquences : mission back-office-ecrans-restants-01M9EW0F

> État : **acceptée le 10/12/2026 (`d52147088`), consolidée sur `feat/back-office-ecrans-restants` (squash `edfeeff8e`, retouches de WP17 reprises `d2a5fbd5e`), revue post-fusion faite (PASS WITH NOTES), non mergée dans `main`**. Flux recalés sur le code réel (migrations `0116` à `0121`, `apps/api/src/notifier/`, lane `lane-planning`).

## Annulation hors délai demandée par le stand (SUP-08)

![Annulation hors délai demandée par le stand](diagrams/sequence-annulation-hors-delai.png)

Sources : [`sequence-annulation-hors-delai.excalidraw`](diagrams/sequence-annulation-hors-delai.excalidraw), [`.svg`](diagrams/sequence-annulation-hors-delai.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

Le terminal de la vente demande en ligne ; la demande entre dans la file de l'événement. Le superviseur, réauthentifié, valide : `assert_reversible` (nouveau mode `SUPERVISOR_REQUEST`, 7 paramètres) accepte la demande, le moteur passe l'écriture d'annulation liée en source `ONLINE` avec le superviseur comme approbateur. Un refus n'écrit rien au grand livre et son motif revient au terminal. Les demandes en attente sont refusées d'office quand l'événement quitte LIVE ou CLOSING. Écart de sécurité accepté : décision d'une seule personne du personnel, hors présence du vendeur.

## Rappels de clôture, escalade et envoi (COM-08)

![Rappels de clôture, escalade et envoi](diagrams/sequence-rappels-de-cloture.png)

Sources : [`sequence-rappels-de-cloture.excalidraw`](diagrams/sequence-rappels-de-cloture.excalidraw), [`.svg`](diagrams/sequence-rappels-de-cloture.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

Le travailleur `closing-reminders` du processus de maintenance appelle `ops_issue_closing_reminders` (horloge de la base, `SKIP LOCKED`, idempotence par `ON CONFLICT DO NOTHING`) : une notification par administrateur de l'organisateur, une escalade unique par (événement, étape) aux administrateurs du prestataire. Le nouveau processus `notifier` (rôle de base `cashless_notifier`, limité à `ops_claim_deliveries` et `ops_finish_delivery`) réclame les envois avec un bail, envoie l'e-mail et le SMS (contenu minimal, aucune donnée de festivalier) et marque le résultat (5 tentatives au plus). Livraison « au moins une fois » (OP-N312). **Recalé sur le code** : la migration `0121` (hors plan) fait lire à `ops_closing_conditions_met` toutes les conditions de `set_event_status` (le rappel « l'étape suivante est possible » ne part que si le passage serait accepté) et fait passer en `FAILED (TIMEOUT)` une livraison dont le bail expire à la 5e tentative ; le mot de passe du rôle `cashless_notifier` est géré (`CASHLESS_NOTIFIER_PASSWORD`) ; en production, le processus et l'API publique refusent de démarrer sans adaptateur SMS réel essayé (OP-N313). Le lien des messages mène à l'écran des notifications, en `fr` seulement (OP-N315). La cloche lit les notifications de la personne seule.

Les autres flux suivent la forme navigateur, relais du back-office, API, base :
- déblocage de portefeuille : demande (réauthentification) puis approbation par un second `OPERATOR_ADMIN`, réponse 202 puis déblocage par `unblock_wallet` révisée ;
- compte SMS : enregistrement (secret scellé par l'anneau SMTP, AAD distincte, jamais relu par l'API), essai vers le téléphone de l'appelant (5 essais par 10 min, limite tenue par un déclencheur, CL077 ; l'envoi se fait sous le verrou de ligne, OP-N314), activation après essai réussi sur la version courante ;
- lecture croisée de l'audit : motif en en-tête, réauthentification, lecture et trace `AUDIT_READ_BY_PLATFORM` dans la même transaction cloisonnée du prestataire ;
- code d'activation du caissier : route `transient`, code jamais journalisé ni rejoué, empreinte `HMAC(CASHIER_CODE_HMAC_KEY, <user_id>:<code>)` liée à la personne, un seul code ouvert, 72 h ;
- lectures du commerçant, agrégats de la plateforme, solde du compte d'attente : lectures simples, 404 neutre hors portée.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)
Voir `docs/05-sequence-diagrams.md`, flux : « Annulation hors délai demandée par le stand (SUP-08) » et « Rappels de clôture, escalade et envoi (COM-08) » (index renvoyant aux diagrammes locaux).

## Nécessaire pour cette mission ? Oui (jugement motivé de l'Agent, non soumis au porteur) : SUP-08 et COM-08 introduisent des interactions nouvelles entre composants (terminal, file, validation réauthentifiée, processus d'envoi).
## Complet ? Oui (jugement motivé de l'Agent) : les deux diagrammes `/illustre` du plan restent exacts sur le code (la `0121` change des conditions internes, pas l'enchaînement) ; les autres flux sont en texte, recalés. Manque assumé : aucun diagramme pour la lecture croisée de l'audit ni le code du caissier (flux linéaires, décrits en une ligne).
## Validé par : plan, porteur le 10/12/2026 ; post-review, Agent documentaliste le 10/12/2026 (jugement motivé, confirmation du porteur non demandée)
