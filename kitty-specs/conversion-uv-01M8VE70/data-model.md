# Modèle de données — mission J

## Grand livre (`ledger`)

| Champ | Changement | Règle |
|---|---|---|
| `funds_model` | **nouveau**, `LEGACY` ou `PLATFORM`, non nul | `PLATFORM` pour tout grand livre ouvert après la migration 0106 ; les grands livres existants reçoivent `LEGACY` et ne changent plus (P6) |
| `issuer_id` | sens inchangé | en `PLATFORM` : la partie `PLATFORM` |
| `funds_holder_id` | sens inchangé (titulaire des `A-*` hors caisse) | en `PLATFORM` : la partie `PLATFORM` |

## Événement (`event`)

| Champ | Changement |
|---|---|
| `funds_holder`, `funds_holder_party_id` | en `PLATFORM`, désignent le **détenteur du guichet** (titulaire des `A-CAISSE-*`) |
| `issuer` | plus lu pour un grand livre `PLATFORM` ; retiré du contrat |

## Comptes (grand livre `PLATFORM`)

| Code | Famille / purpose | Titulaire | Rôle |
|---|---|---|---|
| `A-BANQUE`, `A-PSP-<moyen>` | ASSET | plateforme | argent reçu par la plateforme pour cet événement |
| `A-CAISSE-<série>` | ASSET / `CASH_DESK` | détenteur du guichet | espèces encaissées pour la plateforme pendant la session = **dette du guichet** |
| `A-TRANSIT` | ASSET / `CASH_TRANSIT` | détenteur du guichet | compté des caisses fermées, pas encore déposé = **dette arrêtée** |
| `C-CONVERSION` | SUSPENSE / `CONVERSION` (nouveau) | aucun | compte de passage, soldé à la fin de chaque transaction |
| `L-WAL-P` | CLAIM | — | UV des festivaliers (inchangé) |
| `L-OPE-PERTES` | CLAIM (débit normal, négatif permis) | prestataire | reçoit la dette passée en créance (P3) |

## Transactions

| Type | Lignes | Garde |
|---|---|---|
| `TOPUP` (PSP) | D `A-PSP-*` / C `C-CONVERSION` ; D `C-CONVERSION` / C `L-WAL-P` ; frais PSP inchangés | idempotence `<psp>:<id>` inchangée |
| `TOPUP_CASH` | D `A-CAISSE-<série>` / C `C-CONVERSION` ; D `C-CONVERSION` / C `L-WAL-P` | session de caisse ouverte (inchangé) |
| `CASH_CLOSE` | D `A-TRANSIT` / C `A-CAISSE-<série>`, écart aux pertes (inchangé) | arrête la dette de la session |
| `CASH_DEPOSIT` | D `A-BANQUE` / C `A-TRANSIT` (inchangé) | réception ; au-delà de la dette, refus par le solde non négatif de `A-TRANSIT` (règle existante) |
| `DESK_DEBT_TO_OPERATOR` (**nouveau**) | D `L-OPE-PERTES` / C `A-TRANSIT` | demande `DESK_DEBT_WRITEOFF` approuvée par deux personnes de la plateforme, au plus tôt `ends_at` + délai |
| versement au prestataire | lignes qui soldent chaque droit (`L-ORG-*`, commerçants, `L-OPE-*`) vers `L-VERS-ENCOURS` | un seul versement par événement, bénéficiaire = prestataire |

**Invariants** (garde de fin de transaction et tests) :
1. `C-CONVERSION` a un solde nul à la fin de toute transaction.
2. En `PLATFORM`, un crédit de `L-WAL-P` par un achat d'UV est accompagné, dans la même transaction, d'un débit de `C-CONVERSION` du même montant.
3. Une transaction ne touche qu'un grand livre (test de borne, P4).
4. Couverture par événement et devise : UV en circulation = converti − dépensé − casse ; écart ≠ 0 → anomalie.

## Conditions de passage

| Passage | Condition nouvelle | Refus |
|---|---|---|
| vers `SETTLING` (grand livre `PLATFORM`) | `DESK_DEBT_OPEN` : `A-TRANSIT` et toute `A-CAISSE-*` soldés | `CL019`, motif nommant le montant dû |

## Vues (lecture plateforme)

- `platform_cash_position` : par devise, somme des `A-*` de titulaire plateforme de tous les grands livres `PLATFORM`, détail par événement.
- `desk_debt` : par événement et détenteur : encaissé par caisse et session, arrêté, reçu, passé en créance, reste.
- `issuance_coverage` : par événement et devise, les quatre termes de l'invariant 4 et l'écart.
- `operator_payout_justification` : par événement, une ligne par bénéficiaire et par droit soldé par le versement unique.

## Réglage

- `desk_debt_writeoff_delay_days` (plateforme), défaut provisoire **15** (§17.2 : jamais présenté comme validé).
