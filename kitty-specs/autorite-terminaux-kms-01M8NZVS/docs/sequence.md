# Séquences : mission autorite-terminaux-kms-01M8NZVS

> État : **plan du 30/11/2026, non implémenté**. Diagramme `/illustre`, police sans empattement, rendu relu en image le 30/11/2026, source et générateur dans [`diagrams/`](diagrams/) (`generate.py`).

## Flux internes propres à cette mission

### Enrôlement : certificat puis jeton signés par KMS, et branche KMS injoignable

![Enrôlement avec signature par KMS](diagrams/sequence-enrolement-kms.png)

Sources : [`sequence-enrolement-kms.excalidraw`](diagrams/sequence-enrolement-kms.excalidraw), [`sequence-enrolement-kms.svg`](diagrams/sequence-enrolement-kms.svg).

L'API vérifie d'abord la demande et les preuves, sans appel à KMS (une demande non signée par sa propre clé, ou dont la clé n'est pas P-256, est refusée comme aujourd'hui). Elle fait ensuite signer le certificat par la clé d'autorité active (`kms:Sign`, signature DER), le relit et le vérifie localement. Dans la transaction, elle fait signer le jeton d'appareil par la clé de jetons active (signature DER convertie en `r||s`, 64 octets), le vérifie localement, puis valide : terminal enrôlé, code consommé. Le terminal reçoit le certificat et le jeton. **Branche d'échec (D4, D5)** : KMS injoignable, lent (limite de 5 s, réglable) ou réponse invalide, ou clés non vérifiées (état `UNVERIFIED` ou `MISMATCH`) : `503 SERVICE_UNAVAILABLE`, rien n'est écrit, le code n'est pas consommé, le terminal peut réessayer, une alarme est émise.

Restent en texte :
- **Renouvellement** : même branche du jeton, signature dans la transaction ; un échec l'annule et le jeton de renouvellement n'est pas consommé.
- **Vérification d'un jeton** : locale, par le JWKS des clés publiques (`kid` inconnu refusé avant toute cryptographie), aucun appel KMS ; le processus `tag-keys` n'a aucun droit KMS.
- **Démarrage du processus public** : `GetPublicKey` confronté au certificat actif et au `kid` actif ; clé absente, désactivée, d'un autre type ou discordante : refus de démarrer ; KMS en panne : démarrage dégradé, nouvelle tentative en fond.
- **Rotation** : nouvelle clé créée, ajoutée au faisceau ou au JWKS, désignée active, redémarrage ; l'ancienne ne signe plus et reste acceptée jusqu'à la fin du recouvrement.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Enrôlement d'un terminal » et « Requête signée d'un terminal » (flux globaux inchangés ; la signature par KMS et la branche `503` sont ajoutées en complément, prévues, non implémentées).

## Nécessaire pour cette mission ? Oui : interaction nouvelle et sensible entre l'API et KMS, avec une branche d'échec qui change la réponse au terminal (proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur).
## Complet ? Oui pour le plan : flux d'enrôlement et branche KMS injoignable dessinés, renouvellement, vérification, démarrage et rotation en texte ; à recaler sur le code à la review (proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 30/11/2026, en attente de confirmation du porteur.
