# Frais d'activation prélevés : note de conception (WP20, T085)

Validée par le porteur le 26/12/2026, avec les réponses ci-dessous. Règle : ADR-441 (SPEC 1.6). Rien n'est codé.

## 0. Réponses du porteur (26/12/2026) : elles priment sur la suite de la note

1. **Portefeuille déjà chargé quand le bracelet est rattaché** : frais et caution sont pris au rattachement si le solde
   payé couvre les deux ; sinon rien n'est pris et la recharge suivante doit les couvrir (question 3, option C).
2. **Cautions de mode C déjà `DUE` à la livraison** : ancienne règle gardée pour elles seules. La recharge est acceptée
   et la caution est prise quand le solde suffit. Aucune nouvelle caution `DUE` n'est créée (question 1, option B).
3. **Anciennes règles de frais `EVENT`** : toutes fermées à la livraison (question 2, option A).
4. **Contrat** : liste de la section 2 acceptée, `TOPUP_BELOW_MINIMUM` compris (question 4, option A).
5. **Crédit PSP confirmé après la fin des ventes** (`CLOSING`) : crédité en entier, sans frais ni caution, et sans
   minimum. Aucune écriture nouvelle n'est autorisée en `CLOSING` : la ligne « PSP en retard » de la section 3 ne
   s'applique pas. Un rattachement hors des statuts où ces écritures sont admises ne prélève rien non plus.

Réponses du 27/12/2026, après la première relecture :

6. **PSP encaissé trop faible, puis notification renvoyée** : si le minimum est alors atteint ou déjà payé, le crédit est
   écrit et l'anomalie est fermée dans la même transaction. Une anomalie déjà fermée n'est jamais suivie d'un crédit.
   Risque accepté : double paiement si l'argent a été rendu à la main sans fermer l'anomalie (OP-N416).
7. **Bracelet bloqué ou perdu, jamais crédité** : il ne compte pas dans le minimum et rien n'est pris pour lui. Débloqué
   ou remplacé, ses frais et sa caution redeviennent dus à la recharge suivante.
8. **Frais et caution au-dessus du plafond anonyme de l'événement** : réglage refusé (422), quel que soit le réglage changé
   en dernier (frais, caution ou plafond). Frais du moyen de paiement compris s'ils sont à la charge du festivalier.
9. **Reprise 0160** (l'ADR-441 le tranche) : seul un crédit payé reçu depuis le rattachement vaut « déjà crédité ».

## 1. La règle

1. Les frais d'activation, puis la caution de mode C (prélevée sur le solde), sont pris sur le premier crédit payé
   du bracelet depuis son rattachement, dans la même opération que ce crédit (tout ou rien).
2. Ce crédit doit couvrir les deux ensemble, sinon il est refusé, rien n'est écrit, et le refus donne le minimum.
3. Les crédits offerts ne les paient jamais, et ils ne sont pris qu'une fois par rattachement.

Exemple : frais 1 000 F, caution 2 000 F, minimum 3 000 F. Une recharge de 2 999 F est refusée. Une recharge de
5 000 F donne 1 000 F de frais (taxe comprise), 2 000 F de caution et 2 000 F à dépenser.
Si le festivalier paie aussi les frais du moyen de paiement (1 %), le minimum à payer est 3 030 F.

## 2. Contrat (ajouts seulement, aucun retrait)

| Élément | Ajout |
|---|---|
| Code d'erreur | `TOPUP_BELOW_MINIMUM` (422). Aucun code existant ne dit « recharge trop faible » |
| `Problem` | `minimum_amount` (facultatif) : montant minimal à payer, frais du moyen compris |
| `TapResponse` | `minimum_first_credit` (facultatif), même si `NOT_ACTIVATED` : lu avant la saisie |
| `GET /me/wallets` | Même champ, par portefeuille, pour l'app festivalier |
| `DeskTopupResult` | `activation_fee` (facultatif) ; `deposit` rend la caution prise (`HELD`) |
| `activateMedia` | Description : une caution de mode C n'est plus prise à l'activation. `DUE` reste lisible |
| Motif d'échec PSP | Valeur `BELOW_MINIMUM` dans `failure_reason` (texte libre ; contrainte en base à élargir) |

`minimum_first_credit` absent ou 0 : aucun minimum. Le guichet l'affiche dans les cinq langues.
La liste des changements acceptée le 26/12 disait « aucun code nouveau » : voir question 4.

## 3. Cas

Fichiers (`apps/api/src`, lanes approuvées) : DT = `topups/desk/desk-topup.service.ts`, AC =
`media/lifecycle/activation.service.ts`, DS = `media/lifecycle/deposit.service.ts`, PS et PP =
`topups/psp/psp-topups.service.ts` et `psp-payment-processor.ts`, CL = `media/claims/claims.service.ts`,
SQL = `packages/ledger-sql/schema_grand_livre_cashless.sql`, M105 = migration `0105_refund_drops.sql`.
Partout aujourd'hui : aucun frais n'est prélevé (`promo.ts:54` sait l'écrire, personne ne l'appelle).

| Cas | Aujourd'hui | Proposé | Pourquoi |
|---|---|---|---|
| Guichet, espèces | DT:372 crédit seul ; | Frais et caution dans la même transaction ; | ADR-441 |
| ou moyen « Autre » | caution après (DT:199) | refus avant écriture et avant envoi de la photo | |
| Activation par la | DT:479, AC:57 | Activation, crédit et frais ensemble ; | Tout ou rien |
| première recharge | | un refus annule aussi l'activation | |
| Activé au guichet | AC:134 caution prise | Rien n'est pris ni mis `DUE` ; | ADR-305 (3) |
| sans recharge | ou `DUE` (SQL:1596) | la première recharge paie tout | |
| Activé par l'app | CL:241 : `DUE` | Idem | Idem |
| Route de caution | `deposit.controller.ts:89` | Mode C jamais crédité : ne fait rien (`NONE`) | Pas de `DUE` |
| Caution mode D | DS:96, espèces | Inchangée, payée à part | ADR-305 (4) |
| PSP, au lancement | PS:243 plafonds seuls | Refus avant d'appeler le PSP si trop faible | Rien encaissé |
| PSP, déjà encaissé | PP:235 crédite | Aucune écriture ; recharge `FAILED` et anomalie | ADR-441 (2) |
| et trop faible | | `PSP_TOPUP_NOT_CREDITED` avec le montant à rendre | Argent tracé |
| (règle changée) | PP:349 (refus existants) | Retour au payeur à la main, hors plateforme | (OP-N82) |
| PSP en retard, | crédit accepté | Autoriser frais et caution en `CLOSING` pour ce | Sinon payé |
| événement `CLOSING` | `status-matrix.ts:95` | seul crédit PSP (SPEC §12.1 à compléter) | puis refusé |
| PSP depuis le guichet | PS:313 bracelet actif exigé | Inchangé ; même minimum | |
| Portefeuille de l'app | PS:177 crédité | Aucun minimum ni frais | Pas de support |
| sans bracelet | | Les frais viendront après un rattachement | (question 3) |
| Portefeuille à | frais nuls | Tous les bracelets non encore payés du portefeuille, | Un débit par |
| plusieurs bracelets | | minimum = somme | support |
| Vente hors ligne | recharge hors ligne | Aucun changement : aucun crédit payé hors ligne | SPEC §12.1 |
| ou recharge hors ligne | refusée (note a) | (les offerts restent dépensables avant) | |
| Passerelle (V2) | `edge_topup_cash` | Non touchée, refusée en production ; dette à noter | ADR-304 |
| Crédits offerts, | SQL:1336 `preload_media` | Ne paient rien et ne déclenchent rien | ADR-441 (1) |
| lot préchargé | | | |
| Deux crédits en | sans objet | Verrou du bracelet, puis marque relue : | Un seul |
| même temps, rejeu | | le second ne prélève rien | prélèvement |
| Second crédit | crédit | Rien de plus, pas de minimum | Déjà payé |
| Annulation du | impossible (note b) | Rien à coder. Seule la contestation carte existe : | Règle |
| premier crédit | | les frais restent acquis, la perte suit le contrat | actuelle |
| Bracelet remplacé | M105:286 | La marque « payé » ou « à payer » suit le bracelet | Aucun second |
| ou retrouvé | | | prélèvement |
| Réattribué (`POOL`) | SQL:1387, puis activation | Nouveau rattachement : nouveaux frais et caution | ADR-441 (1) |
| Règle créée, changée | lue à l'heure de | La règle en vigueur à l'heure du crédit s'applique ; | Pas de |
| ou fermée | l'écriture | jamais de rattrapage sur un premier crédit passé | rétroactif |
| Bracelet déjà | aucun frais | Déjà crédité : rien. Jamais crédité : paiera à | ADR-441 (1) |
| actif à la livraison | | son premier crédit (marque reprise par migration) | |
| Caution déjà `DUE` | prise plus tard (DS:202) | Question 1 | |
| Ancienne règle | enregistrée, sans effet | Question 2 | |

Note a : `offline/processing/offline-operation.processor.ts:148` répond `OFFLINE_NOT_ALLOWED`, avec anomalie.
Note b : l'annulation n'admet que les ventes (`0116_sale_reversal_requests.sql:133`).

La règle de portée `EVENT` redevient acceptée sous une seule forme : montant fixe par bracelet (`PER_MEDIA`),
débit du solde payé (`WALLET_PAID`), crédit `ORG_FFEST`, taxe comprise, une seule en vigueur par événement.

## 4. Questions au porteur

**1. Cautions de mode C déjà dues (bracelet déjà crédité, caution pas encore prise).**
- A (recommandé) : la prochaine recharge doit la couvrir, sinon elle est refusée. L'état `DUE` disparaît partout.
  Une petite recharge peut être refusée à un festivalier déjà sur place.
- B : garder l'ancien fonctionnement pour elles seules : recharge acceptée, caution prise quand le solde suffit.
  Deux façons de faire restent dans le code.
- C : les annuler. L'organisateur perd ces cautions.

**2. Règles de frais d'événement enregistrées avant, et jamais appliquées.**
- A (recommandé) : les fermer toutes à la livraison. L'organisateur ressaisit ses frais s'il les veut.
  Aucun festivalier n'est débité par surprise.
- B : appliquer celles qui ont la bonne forme, fermer les autres. Des frais oubliés commencent à être prélevés.

**3. Bracelet rattaché à un portefeuille qui a déjà de l'argent payé.**
- A (recommandé, conforme à l'ADR-441) : les frais sont pris sur la prochaine recharge.
  S'il ne recharge jamais, ils ne sont jamais payés.
- B : les prendre sur le solde au rattachement, et refuser le rattachement s'il ne suffit pas (ADR à modifier).
- C : les prendre sur le solde s'il suffit, sinon sur la prochaine recharge (ADR à modifier).

**4. Changements du contrat (exigé par l'ADR-441, point 4).**
- A (recommandé) : accepter la liste de la section 2, code `TOPUP_BELOW_MINIMUM` compris.
- B : sans code nouveau, réutiliser `VALIDATION_FAILED`. Le terminal ne peut pas reconnaître le cas à coup sûr,
  et il faut réécrire le point 4 de l'ADR-441.

## 5. Risques techniques

- Double prélèvement : marque sur le rattachement (migration `0160`), relue sous verrou ; une clé d'écriture par
  bracelet et par rattachement. Ordre des verrous inchangé : terminal, bracelet, soldes, audit.
- Le chemin PSP ne verrouille pas le bracelet aujourd'hui : l'ajouter avant les soldes, par identifiant croissant.
- `take_deposit` (SQL:1596) écrit en source `ONLINE` et met `DUE` : à reprendre pour le crédit PSP et le tout ou rien.
- Plafonds : ils jugent le crédit avant déduction. Frais et caution au-dessus du plafond anonyme : aucune recharge
  possible. À signaler à la saisie de la règle.
- PSP rejoué après un refus : le code actuel rejuge et peut créditer si la situation a changé. À tester : jamais
  de crédit après une anomalie fermée.
- Écritures d'argent : migration et fonctions à faire relire par une personne.

## 6. Contradictions relevées

- ADR-441 (point 4) ajoute un code d'erreur ; `contract-delta.md` dit « aucun `ProblemCode` nouveau ».
- SPEC §5.3, §7.8 et §7.9 décrivent encore `DUE` et la prise après coup ; l'ADR-305 (point 3), repris par
  l'ADR-441, les supprime. À corriger avec le code (T089).
- SPEC §12.1 accepte un crédit PSP en retard en `CLOSING`, mais ni les frais ni la caution qui l'accompagnent.
- L'ADR-305 cite `APP_LOAD` (envoi de l'app vers un bracelet) : ni la SPEC §5.3 ni le code ne l'ont.
