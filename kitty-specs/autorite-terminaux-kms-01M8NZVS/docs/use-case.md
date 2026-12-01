# Cas d'usage : mission autorite-terminaux-kms-01M8NZVS

> État : **relue le 01/12/2026** (8 lots sur 8 approuvés, recalé sur le code de la lane h ; non acceptée, non fusionnée ; aucun essai réel contre AWS) ; mission 12b-2, OP-N73 levé côté code. Décisions D1 à D5 du porteur du 30/11/2026.
> Diagramme `/illustre` (police sans empattement, rendu relu en image le 01/12/2026), source et générateur dans [`diagrams/`](diagrams/) (`generate.py`).

## Cas d'usage propres à cette mission

![Cas d'usage de l'autorité des terminaux sur KMS](diagrams/usecase-autorite-terminaux-kms.png)

Sources : [`usecase-autorite-terminaux-kms.excalidraw`](diagrams/usecase-autorite-terminaux-kms.excalidraw), [`usecase-autorite-terminaux-kms.svg`](diagrams/usecase-autorite-terminaux-kms.svg).

| Cas d'usage | Acteur | Règle | Opération concernée |
|---|---|---|---|
| S'enrôler et recevoir un certificat signé dans KMS | Terminal | Certificat client signé par la clé P-256 de l'autorité (auto-signée, clé jamais hors KMS) selon les règles d'émission actuelles (sujet imposé, P-256, série aléatoire de 128 bits, usage « authentification client ») ; demande de certificat vérifiée avant tout appel KMS ; certificat relu et vérifié localement avant remise ; échéance bornée par celle de l'autorité active ; KMS indisponible : `503 SERVICE_UNAVAILABLE`, code d'enrôlement non consommé | `enrollDevice` (existante, ajout D5 : réponse `503`) |
| Renouveler son jeton d'appareil | Terminal | Jeton ES256 signé par la clé KMS active (signature DER convertie en `r\|\|s`), `kid` de la clé active ; vérification locale par clés publiques, sans appel KMS ; KMS indisponible : `503`, jeton de renouvellement non consommé | `refreshDeviceToken` (existante, ajout D5 : réponse `503`) |
| Créer les clés | Exploitant | Clés P-256 de l'autorité et des jetons créées par la commande d'administration des clés ; certificat auto-signé de l'autorité produit avec la clé KMS ; aucune clé privée écrite | commande `device-keys` (`create-ca`, `create-token-key`) |
| Faire tourner les clés | Exploitant | Recouvrement : une seule clé active par usage ; la clé retirée ne signe plus mais reste acceptée (jetons jusqu'à expiration, autorité jusqu'à l'échéance de ses certificats) ; aucun terminal coupé | réglages `DEVICE_CA_*` et `DEVICE_TOKEN_*` (procédure du `quickstart.md`) |
| Lancer l'essai réel | Exploitant | Une commande par service contre le vrai KMS, hors production : signe, vérifie, compte rendu sans secret sous `docs/essais/` ; refuse de tourner en production | `npm run essai -w @cashless/api -- device-ca` et `-- device-token-signer` |
| Lever la garde de production | Exploitant | Faux toujours refusé en production ; réel refusé tant que `device-ca` et `device-token-signer` ne sont pas dans `PRODUCTION_ENABLED_SERVICES` (liste vide), par une PR relue après essai réel | `PRODUCTION_ENABLED_SERVICES` |

**Recalé à la review (01/12/2026)** : réponse invalide de KMS ou clé refusée en fond : `500`, rien n'est remis (le plan disait `503`). Les commandes `device-keys` et d'essai refusent la production. Retrait d'une clé **compromise** : procédure au `quickstart.md`, non jouée, et aucune durée codée pour une clé retirée (**OP-N217, bloque la production**).

Hors périmètre : AWS Private CA (écarté, coût), liste de révocation ou OCSP (C-007), autorité et signataire de la passerelle (OP-N100, OP-N101), serveur d'identité, envoi des codes, modèle d'argent (OP-B3).

## Lien avec la synthèse globale

Contribue à : `docs/02-use-case-diagram.md`, domaine « Terminaux » (enrôlement et jeton d'appareil, qui passent du faux au réel) et aux actions du porteur de « Argent réel : PSP, caisses, rapprochements, versements » pour l'essai et la levée de la garde ; aucun domaine nouveau, aucun renommage ni fusion de cas d'usage globaux.

## Nécessaire pour cette mission ? Oui : six cas d'usage (deux du terminal, quatre de l'exploitant), dont le refus propre en cas d'indisponibilité de KMS qui change le contrat (proposition de l'Agent recalée à la review le 01/12/2026, en attente de confirmation du porteur).
## Complet ? Oui : acteurs terminal et exploitant, six cas d'usage, hors périmètre listé, diagramme relu en image ; rattachement au domaine « Terminaux » confirmé à la review (proposition de l'Agent recalée à la review le 01/12/2026, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent recalée à la review le 01/12/2026, en attente de confirmation du porteur.
