# Modèle de données — mission MU

## Grand livre (`ledger`, `event`)

| Élément | Avant | Après |
|---|---|---|
| `event.funds_model`, `ledger.funds_model` | `LEGACY` (défaut) ou `PLATFORM` | supprimées en fin de mission |
| `ledger.funds_holder_id` | détenteur des fonds ou plateforme | plateforme, vérifié en base |
| Titulaire de `A-BANQUE`, `A-PSP-*` | selon le modèle | plateforme, vérifié en base |
| Titulaire de `A-CAISSE-*`, `A-AUTRE-*`, `A-TRANSIT` | détenteur du guichet | inchangé |
| `C-CONVERSION` | en `PLATFORM` seulement | toujours présent |

Invariants : tout achat d'UV passe par `C-CONVERSION`, qui finit à 0 ; la somme des lignes d'une écriture est nulle ; UV émises = argent converti.

## Virement PSP (`psp_settlement`, nouvelle table)

| Champ | Règle |
|---|---|
| `id` | identifiant |
| `operator_id` | prestataire du grand livre ; RLS forcée |
| `ledger_id` | grand livre d'un événement |
| `channel` | PSP dont le compte `A-PSP-<canal>` existe dans ce grand livre |
| `amount` | entier strictement positif, en unités mineures |
| `bank_reference` | 1 à 200 caractères ; comparée sans espaces de bord ni casse |
| `approval_request_id` | demande exécutée, unique |
| `transaction_id` | écriture `PSP_SETTLEMENT`, unique |
| `created_by`, `approved_by` | deux personnes distinctes de la plateforme |
| `created_at` | horodatage de la base |

- Unicité : (`ledger_id`, `channel`, référence normalisée).
- Ajout seul : ni modification ni suppression, pour tout rôle applicatif.
- Écrite seulement par une fonction `SECURITY DEFINER`, dans la transaction de l'écriture comptable.

## États d'une demande de virement

`PENDING` → `EXECUTED` (approuvée, écrite), `REJECTED` (refusée, note obligatoire), `EXPIRED` (24 h) ou `FAILED` (solde du PSP
insuffisant, statut non admis, référence déjà enregistrée, grand livre verrouillé). Seul `EXECUTED` écrit au grand livre.
