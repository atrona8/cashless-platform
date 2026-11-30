# Contrat — configuration (variables et fichiers)

| Variable | Mode | Défaut | Règle |
|---|---|---|---|
| `DEVICE_KEYS` | tous | `fake` hors production, `real` en production | `fake` refusé en production |
| `DEVICE_CA_CERT_FILE` | tous | — | faisceau PEM (1 à 4 autorités) ; déjà obligatoire avec TLS |
| `DEVICE_CA_ACTIVE_CERT_SHA256` | `real` | — | hexadécimal ; doit désigner une autorité du faisceau |
| `DEVICE_CA_KEY_REF` | `real`, processus public | — | ARN ou alias KMS de la clé active |
| `DEVICE_CA_FAKE_KEY_FILE` | `fake` | — | inchangé ; refusé en production et en `real` |
| `DEVICE_TOKEN_PUBLIC_KEYS_FILE` | `real` | — | JWKS, 1 à 4 clés publiques, jamais `d` |
| `DEVICE_TOKEN_ACTIVE_KID` | `real` | — | doit figurer dans le JWKS |
| `DEVICE_TOKEN_KEY_REF` | `real`, processus public | — | ARN ou alias KMS de la clé active |
| `DEVICE_KEYS_KMS_TIMEOUT_MS` | `real` | `5000` | 500 à 30 000 (NFR-004) |
| `DEVICE_CA_VALIDITY_DAYS` | commande `device-keys` | `1825` | doit dépasser `DEVICE_CERT_VALIDITY_DAYS` |

Les réglages AWS existants (`AWS_REGION`, `AWS_ENDPOINT_URL` hors production) sont réutilisés.

Refus au démarrage (message qui nomme le réglage) :
- une variable `real` manque ;
- un fichier est illisible ;
- zéro ou plusieurs autorités, ou clés, sont désignées actives ;
- une clé privée figure dans un fichier ;
- un `kid` ne correspond pas à l'empreinte de sa clé ;
- une autorité n'est pas auto-signée ou n'est pas P-256.
