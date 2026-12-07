# Data Model: Back-office, refonte visuelle selon les maquettes PC v2

Aucune donnée persistante nouvelle ; aucune donnée nouvelle demandée à l'API. Modèles d'affichage seulement.

## ScreenMapEntry (`src/lib/nav/screen-map.json`)
| Champ | Type | Règle |
|---|---|---|
| `id` | chaîne `^(COM\|PLT\|OPE\|ORG\|SUP\|MCH)-\d{2}$` | un identifiant de `screens.json`, une seule fois |
| `profile` | `COM\|PLT\|OPE\|ORG\|SUP\|MCH` | celui de `screens.json` |
| `title_fr`, `title_en` | chaîne | titre affiché dans la barre |
| `classement` | `servi\|partiel\|manquant` | obligatoire |
| `route` | chaîne ou `null` | route actuelle du back-office (motif `/[locale]/...`) ; `null` si `manquant` |
| `operations` | liste d'`OperationId` | opérations du contrat utilisées ; vide si aucune |
| `manques` | liste de chaînes | obligatoire et non vide si `partiel` ou `manquant` |
| `nav` | `{ group, order, profiles[] }` ou `null` | place dans la barre ; `null` pour les écrans sans entrée (fenêtres, détails) |

Entrées supplémentaires `hors_maquette: true` (identifiant `BO-xx`) pour les écrans servis sans équivalent.

## Profile et Space (calculés au rendu)
- `Profile` = `PLT | OPE | ORG | SUP | MCH | STAFF` (« Personnel »).
- `Space` = `{ profile, role, scope_type, scope_id }` ; un par attribution, regroupés par profil.
- Invariant : le choix d'espace ne modifie jamais `can(op)` ni aucune requête ; il ne choisit que la barre affichée.

## NavItem (calculé)
`{ id, label, href | null, state: 'active' | 'current' | 'soon' | 'forbidden', icon }`
- `current` si la route courante correspond ; `soon` si l'écran n'est pas servi ; `forbidden` si servi mais
  `can(op)` faux ; seuls `active` et `current` ont un `href`.

## EventStep (piste)
Ordre fixe : `DRAFT → LIVE → CLOSING → RECONCILING → SETTLING → CLOSED`. État de chaque étape : `done | current | todo`.
Valeur hors liste : toutes `todo`, valeur brute affichée.

## SignatureStub (talon)
`{ requester: { who, at }, second: { state: 'waiting' | 'approved' | 'rejected' | 'expired' | …, who?, at?, note? } }`
dérivé d'`ApprovalRequest` sans transformation des données.
