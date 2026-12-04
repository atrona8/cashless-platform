# Note aux équipes : le modèle « plateforme » (mission J, conversion en UV)

Version du 4 décembre 2026. Ce document dit ce qui change pour le serveur, l'application et la
passerelle. Le contrat (`packages/contracts/openapi.yaml`) fait foi. Décisions : ADR-313 (modèle),
ADR-314 (`0109`), ADR-315 (accès de la plateforme, reporté), ADR-307 (retraits autorisés) ; points
ouverts : OP-N236 à OP-N244.

Principe : pour tout événement créé après la migration `0106`, la **plateforme** est l'émetteur des
UV et la titulaire des comptes d'argent. Chaque achat d'UV (PSP ou espèces) passe par un compte de
passage `C-CONVERSION` : l'argent entre, puis il est converti en UV (1 UV = 1 FCFA), dans la même
transaction. Les événements anciens (`LEGACY`) ne changent pas. **Production fermée** (OP-B3,
OP-N236).

## 1. Ce qui change dans le contrat

| Élément | Changement | Qui est touché |
|---|---|---|
| `issuer` (`EventCreate`, `EventUpdate`, `Event`) | **retiré** (sorti de `required` aussi) | serveur, back-office : ne plus l'envoyer ni le lire |
| `funds_holder` | désigne le **détenteur du guichet** (qui doit les espèces à la plateforme) | back-office |
| `Event.funds_model`, `Ledger` | **nouveau**, lecture seule : `LEGACY` ou `PLATFORM` ; facultatif dans les types générés, toujours émis | tous |
| Création d'événement | le serveur pose `PLATFORM` ; le champ n'est pas accepté | back-office |
| `TransactionType` | + `DESK_DEBT_TO_OPERATOR` | lecteurs de relevés |
| `ApprovalAction` | + `DESK_DEBT_WRITEOFF` | back-office |
| `Anomaly.kind` | + `ISSUANCE_COVERAGE_GAP` | back-office |
| Passage vers `SETTLING` | nouvelle condition `DESK_DEBT_OPEN` : 409 `CLOSING_CONDITION_NOT_MET`, motif avec le montant dû | back-office |

Aucun SQLSTATE nouveau. Aucun changement de protocole pour les terminaux.

## 2. Routes ajoutées (5)

| operationId | Chemin | Rôles annoncés |
|---|---|---|
| `getDeskDebt` | `GET /ledgers/{ledger_id}/desk-debt` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` |
| `requestDeskDebtWriteoff` | `POST /ledgers/{ledger_id}/desk-debt-writeoffs/approval-requests` | `PLATFORM_ADMIN` |
| `getOperatorPayoutJustification` | `GET /ledgers/{ledger_id}/operator-payout-justification?payout_id=…` (paramètre obligatoire) | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` |
| `getPlatformCashPosition` | `GET /platform/cash-position` | `PLATFORM_ADMIN` |
| `listIssuanceCoverage` | `GET /platform/issuance-coverage` | `PLATFORM_ADMIN` |

`getDeskDebt` sur un grand livre `LEGACY` répond selon le contrat (pas de dette).
`getOperatorPayoutJustification` répond 404 sans justificatif (`LEGACY`).

## 3. Route retirée

Pas de route retirée : seul le **champ** `issuer` disparaît (retrait cité dans
`contract-baseline.json`, ADR-307). À la création d'un événement, `issuer` et `funds_model` envoyés
par un client sont **ignorés** (201, `funds_model` posé à `PLATFORM`, `issuer` absent de la réponse
; test `platform-reads.spec.ts`).

## 4. Par équipe

- **Serveur** : le moteur construit en deux temps les achats d'UV (`TOPUP`, `TOPUP_CASH`) en
  `PLATFORM` ; la base refuse une conversion incomplète (`CL001`) ou un `C-CONVERSION` non soldé
  (`CL007`). Un versement au prestataire est un seul lot (somme signée des droits, créance retenue)
  ; `PAYOUT_INITIATED` peut porter des lignes de crédit (retenue), le constructeur de registre
  refuse les négatifs : seule la base (`create_payout_batch`) les produit. Les lectures de
  plateforme passent par la transaction cloisonnée de chaque prestataire.
- **Application festivalier** : le **relevé CSV** montre toujours **une ligne par recharge**
  (OP-N240) ; les deux temps se lisent dans les lignes du grand livre. Aucun changement de parcours
  ni de montant.
- **Back-office** : écrans de dette du guichet, de passage en créance (deux `PLATFORM_ADMIN`, après
  15 jours, provisoire), de justificatif de versement et de lectures de plateforme ; message de
  refus `DESK_DEBT_OPEN` au passage en règlement.
- **Terminaux et passerelle** : aucun changement de protocole. La passerelle locale reste désactivée
  en V1 (mission A) ; `edge_ref_event` ne réplique pas `funds_model` (OP-N243) et la recharge de la
  passerelle est refusée en `PLATFORM` (refus fermé). À reprendre par la mission V2.

## 5. Limites connues (à ne pas contourner côté client)

1. **Un `PLATFORM_ADMIN` reçoit 403 par HTTP** sur `/ledgers/{id}/…` et sur les décisions de
   `/approval-requests`, donc sur `requestDeskDebtWriteoff`, `getDeskDebt` et
   `getOperatorPayoutJustification`, bien que le contrat l'annonce (ADR-315, OP-N237). Le passage en
   créance n'est prouvé que par les services. Ne pas bâtir d'écran de plateforme sur ces routes
   avant la mission d'accès.
2. **Configuration PSP au nom de la plateforme** : aucune route ne la crée (réservée à
   `OPERATOR_ADMIN`, qui reçoit 403 pour ce titulaire). La démo la pose avec le rôle propriétaire de
   la base, en développement seulement.
3. `/platform/cash-position` renvoie 409 s'il y a plusieurs devises (OP-N238) ; un seul pays
   aujourd'hui (XOF).
4. L'export comptable refuse la plateforme comme entité (404, OP-N239) ; `C-CONVERSION` n'a pas de
   correspondance comptable (OP-N241).
5. Depuis la migration `0110` (ADR-316), une écriture autre qu'un achat d'UV ne peut plus créditer
   un portefeuille payé (`CL001`) ; la vue `issuance_coverage` gagne `spent`, `breakage`, `other_out`
   et son écart suit la formule de la spec (OP-N242 levé).
6. `plateforme.demo` (`PLATFORM_ADMIN`) est dans le royaume Keycloak de démonstration ; reste à la
   semer sur l'API partagée, qui doit d'abord porter la mission J (OP-N244).
7. Le délai de 15 jours avant le passage en créance est **provisoire** (§17.2), non validé.
