# Séquences : mission back-office-mise-en-place-argent-01M984P6

> État : **implémentée, revue terminée (13 lots approuvés le 07/12/2026), acceptation et fusion à venir, non mergée** (mission 14f).
> Diagramme `/illustre` régénéré le 07/12/2026 par [`diagrams/generate.py`](diagrams/generate.py) (deux étapes de garde de réauthentification ajoutées côté API, notes recalées) et relu en image.

## Flux internes propres à cette mission

### Compte d'envoi des e-mails : enregistrement, puis e-mail d'essai (réalisé)

![Compte d'envoi des e-mails](diagrams/sequence-compte-envoi-email-essai.png)

Sources : [`sequence-compte-envoi-email-essai.excalidraw`](diagrams/sequence-compte-envoi-email-essai.excalidraw), [`sequence-compte-envoi-email-essai.svg`](diagrams/sequence-compte-envoi-email-essai.svg).

Le navigateur envoie `POST` au relais (liste fermée, 119 opérations) ; le relais appelle l'API en `PUT` (`upstream`) avec le jeton gardé côté serveur ; réauthentification récente (relais **et** API : l'API lit `auth_time` du jeton d'accès, au plus 300 s, sinon `401 REAUTH_REQUIRED`, avant l'idempotence ; même garde sur l'essai) et clé d'idempotence. Un 401 `REAUTH_REQUIRED` sur une écriture garde la session du relais (tout autre 401 la supprime). L'API scelle le mot de passe par l'anneau `SMTP_KEYRING` (aucun droit KMS au processus public), ne le rend jamais (`password_set_at` seul) et le navigateur affiche « enregistré le … ». À l'essai, l'API limite le débit (5 par 10 min), n'envoie qu'à l'adresse de la personne connectée, ouvre le mot de passe en mémoire seule, fait vérifier l'hôte et le port par la garde anti-SSRF (résolution DNS, refus des adresses privées), puis se connecte à l'IP vérifiée en TLS exigé. Le résultat rendu est `{ok, failure_code}` d'une liste fermée, sans texte du serveur.

Écart au plan : la garde côté API est ajoutée (décision du porteur du 07/12/2026, ADR-321). Restent en texte :
- **PUT sans mot de passe** : le mot de passe scellé en place est gardé ; premier `PUT` sans mot de passe, l'essai est refusé `409 SMTP_PASSWORD_MISSING`.
- **Hôte refusé** : `422 SMTP_HOST_NOT_ALLOWED`, aucun détail du réseau interne.
- **Code d'enrôlement** : jamais rejoué après une erreur réseau (route `transient`), l'écran dit « code perdu, en créer un autre ».
- **Demande à deux** : toute réponse `202` affiche « en attente d'une seconde personne » avec le lien de la demande.
- **Tableau de bord d'un autre prestataire** : `404`, aucun chiffre rendu.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux « Écriture au back-office avec authentification récente » (mission 14b) et « Double validation au back-office ». Un renvoi vers ce diagramme local est indexé dans `docs/05-sequence-diagrams.md`.

## Nécessaire pour cette mission ? Oui : interaction navigateur, relais, API, anneau de clés, garde anti-SSRF et serveur externe sur un secret ; proposition de l'Agent le 07/12/2026.
## Complet ? Oui, recalé sur l'implémentation (07/12/2026, garde de réauthentification de l'API ajoutée) ; proposition de l'Agent.
## Validé par : en attente de confirmation du porteur (réponses proposées par l'Agent le 07/12/2026).
