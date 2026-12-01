# Quickstart — mettre en service l'autorité et le signataire réels

À faire par l'exploitant après la fusion, avec un compte AWS (région `eu-west-3` provisoire, OP-N11).

## 1. Créer les clés et le matériel public

Dans le processus d'administration des clés (droits `kms:CreateKey`, `kms:GetPublicKey` et `kms:Sign` sur la clé
d'autorité, pour l'auto-signature seulement) :

```bash
npm run device-keys -w @cashless/api -- create-ca --out ca-2026.pem          # clé KMS + certificat auto-signé
npm run device-keys -w @cashless/api -- create-token-key --jwks jwks.json      # clé KMS + JWKS (ajout à l'existant)
```

La commande affiche l'ARN de chaque clé, l'empreinte du certificat et le `kid`. Elle n'écrit jamais de clé privée.

**Une seule personne lance `create-token-key` à la fois** : deux exécutions simultanées peuvent perdre une entrée du JWKS
(OP-N215).

## 2. Droits IAM du processus public (écart C-006)

```json
{ "Effect": "Allow", "Action": ["kms:Sign", "kms:GetPublicKey"],
  "Resource": ["<ARN clé autorité active et retirées>", "<ARN clé jetons active et retirées>"] }
```

Aucun autre droit KMS. Le processus `tag-keys` ne reçoit aucun droit sur ces clés.

## 3. Réglages

Voir `contracts/configuration.md` : `DEVICE_KEYS=real`, le faisceau `DEVICE_CA_CERT_FILE`, `DEVICE_CA_ACTIVE_CERT_SHA256`,
`DEVICE_CA_KEY_REF`, `DEVICE_TOKEN_PUBLIC_KEYS_FILE`, `DEVICE_TOKEN_ACTIVE_KID`, `DEVICE_TOKEN_KEY_REF`.

## 4. Essai, puis levée

```bash
npm run essai -w @cashless/api -- device-ca
npm run essai -w @cashless/api -- device-token-signer
```

1. Commiter les comptes rendus `docs/essais/device-ca.json` et `docs/essais/device-token-signer.json`.
2. Ajouter les deux services à `PRODUCTION_ENABLED_SERVICES` dans la même PR.
3. Faire relire la PR par une personne.

## 5. Rotation

1. Créer la nouvelle clé (étape 1). Ajouter son certificat au faisceau, ou sa clé publique au JWKS.
2. Ajouter son ARN à la politique IAM.
3. Désigner la nouvelle clé active (`…_ACTIVE_…`, `…_KEY_REF`), puis redémarrer. L'ancienne ne signe plus.
4. Fin du recouvrement :
   - **Jetons** : après la durée d'un jeton plus la tolérance d'horloge, retirer l'ancienne clé du JWKS et de la
     politique IAM.
   - **Autorité** : après l'échéance du dernier certificat qu'elle a signé (730 jours au plus), retirer l'ancienne du
     faisceau.

### Clé compromise (sans recouvrement)

Le code n'impose aucune durée à une clé retirée (OP-N217, bloque la production) : tant qu'elle figure dans le faisceau ou
le JWKS, ce qu'elle a signé est accepté.

1. Créer la nouvelle clé et la désigner active.
2. Dans le même déploiement, retirer l'ancienne du faisceau ou du JWKS, sur **tous** les processus (API publique et
   `tag-keys`), et de la politique IAM ; désactiver la clé dans KMS.
3. Redémarrer, puis vérifier qu'un jeton ou un certificat signé par l'ancienne clé est refusé.
4. Conséquence : les terminaux concernés renouvellent leur jeton, ou se réenrôlent si l'autorité est compromise.

À jouer en recette (mission 13) avant toute mise en production.
