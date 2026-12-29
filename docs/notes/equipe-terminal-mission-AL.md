# Note à l'équipe terminal : mission AL (alignement sur la SPEC)

**Non envoyée. Le porteur décide de l'envoi.**

Version du 26 décembre 2026. Changements applicables dès la fusion de la mission AL dans `main`. `info.version` reste `1.0.0`.
Le contrat fait foi : `packages/contracts/openapi.yaml`.

## En premier : le QR dure 60 s, et rien d'autre (peut casser votre app)

`createPaymentRequest.ttl_seconds` n'accepte plus que `60` (avant : 15 à 300). **Toute autre valeur reçoit
`422 VALIDATION_FAILED` et aucun QR n'est créé.** À faire avant la mise en ligne : **ne plus envoyer le champ** ; le serveur
applique 60 s. Vérifiez aussi que le compte à rebours affiché vient de `expires_at`, pas d'une durée en dur.

## Autres changements

| Ce qui change                                                                                             | Effet pour le terminal                                                                                   |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `listTerminalVendors` : au plus 100 vendeurs (`maxItems`)                                                 | Rien à changer                                                                                           |
| Habilitation des vendeurs par point de vente : `403 VENDOR_NOT_ALLOWED` (déjà au contrat) sera renvoyé    | Prévoir un message « vendeur non autorisé sur ce point de vente » à l'ouverture de session et à la vente |
| Réponse de `createDeskTopup` : `media_activated`, booléen facultatif                                      | Facultatif : annoncer « bracelet activé » quand il vaut `true`                                           |
| `getDebitAuthority` : la passerelle n'y figure plus (`x-roles`) ; webhooks PSP et WhatsApp notés `PUBLIC` | Rien : la sécurité des routes ne change pas                                                              |
| `Vendor.pos_access`, `Anomaly.resolvable` et `resolution`, `sms_mode`, nouveaux schémas                   | Régénérer les types                                                                                      |

Nouvelles opérations, toutes au back-office, jamais appelées par le terminal : `requestAnomalyResolution`,
`setVendorPosAccess`, `getMerchantArticleStatement`, `getPlatformSmsPolicy`, `setPlatformSmsPolicy`.
Aucun autre code d'erreur nouveau.

## Frais d'activation et caution « sur le solde » (ADR-441) : à traiter avant la mise en ligne

Les frais d'activation, puis la caution de mode C, sont pris sur la **première recharge** du bracelet, qui doit couvrir les deux.

| Ce qui change                                                                                 | À faire                                                                                                                                            |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nouveau `422 TOPUP_BELOW_MINIMUM`, avec `minimum_amount` (`createDeskTopup`, recharge PSP)    | Afficher « montant minimal : X ». Rien n'est écrit : pas de crédit, pas d'activation, ne pas encaisser                                             |
| `TapResponse.minimum_first_credit` (présent seulement si un minimum s'applique)               | L'afficher **avant** la saisie du montant, y compris pour un bracelet neuf                                                                         |
| `createDeskTopup` : `activation_fee` (absent si nul) ; `deposit` rend la caution prise `HELD` | Détailler au reçu : montant encaissé, frais, caution, solde. La caution de mode C n'est jamais annoncée comme rendue                               |
| `activateMedia` : plus de caution `DUE` à l'activation                                        | Ne pas attendre `DUE` : la caution reste `NONE` (`amount` à 0) jusqu'à la première recharge (ou est prise tout de suite si le portefeuille couvre) |

## Calendrier

Le contrat est publié avant le serveur : les nouveautés répondent quand leur lot est livré, avant la fin de la mission.
