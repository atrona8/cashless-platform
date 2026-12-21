# Research: Rattrapage de la SPEC 2.0 (mission RS)

Relevé du code du 21/12/2026 (trois lectures en parallèle) et recherche de la mission C (`research/guichet.md`, reprise
telle quelle, numéros renumérotés).

## R-01 — Casse confirmée (OP-N225)
- **Decision**: champ `confirmed_breakage` (UV) dans le corps de `releaseMedia`, obligatoire si un solde payé reste ;
  comparé à la somme `paid` lue sous verrou dans `release.service.ts` (après la caution, avant `BREAKAGE`) ; refus `409`
  sans écriture s'il diffère.
- **Rationale**: le solde peut changer entre l'affichage et l'appel ; le verrou existant rend la comparaison exacte.
- **Alternatives considered**: simple drapeau « confirmé » (ne voit pas un solde changé), écarté par le porteur.

## R-02 — Caution de mode C et gel
- **Decision**: refus de `refund_deposit_by` pour une caution `FROM_BALANCE` ; garde de base qui refuse tout changement
  de `deposit_amount`/`deposit_mode` d'un lot dont l'événement a quitté `DRAFT`.
- **Rationale**: SPEC §7.9 « jamais rendue » ; aujourd'hui `release.service.ts` l'accepte. Le gel en base protège aussi
  les écritures hors API.
- **Alternatives considered**: gel dans l'API seule (contournable).

## R-03 — Préparation des versements par le système
- **Decision**: fonction DEFINER `ops_prepare_due_payouts(p_now)` accordée à `cashless_maint`, qui prépare (statut
  `PREPARED`, sans écriture au grand livre) le versement unique de chaque événement réglé dont la date est passée ;
  auteur « système » explicite ; la validation par un `PLATFORM_ADMIN` écrit `PAYOUT_INITIATED` (montant relu et borné au
  justificatif au moment de la validation).
- **Rationale**: `cashless_maint` ne lit ni n'écrit de montants hors fonctions étroites ; la préparation sans écriture
  garde le grand livre inchangé tant qu'aucune personne n'a validé.
- **Alternatives considered**: réutiliser `create_payout_batch` (exige deux humains) ; écrire `PAYOUT_INITIATED` dès la
  préparation (argent gelé sans humain).

## R-04 — Date de versement
- **Decision**: date = `ends_at` + délai (contrat de l'organisateur, sinon défaut du profil), en jours ouvrés (calendrier
  du pays moins jours fermés du prestataire) ou calendaires ; jamais avant l'entrée en `SETTLING` (lue dans
  `event_status_history`). Calcul en SQL, testé en pgTAP sur des dates fixes.
- **Rationale**: ADR-295 (options A) ; `closed_day` existe déjà par pays.
- **Alternatives considered**: calcul dans l'API (deux sources de vérité).

## R-05 — Résultat à deux personnes (ADR-397)
- **Decision**: `settle_payout` exige une saisie et une validation par deux `PLATFORM_ADMIN` distincts, payé comme en
  échec ; la règle propre à l'échec (personne distincte du valideur) reste.
- **Rationale**: renforcement déjà décidé (D-009), avancé de RV à RS.

## R-06 — Redevance
- **Decision**: `royalty_line.payout_id` ; `confirmRoyaltyPayment` exige un versement `CONFIRMED` au bénéficiaire
  `PLATFORM`, même événement, même montant ; unicité du lien.
- **Rationale**: décision du porteur ; la redevance reste à part (SPEC §11.4).

## R-07 — Rappels
- **Decision**: redéfinir `ops_issue_closing_reminders` : échéances 1 h, 6 h, puis 24 h après l'entrée dans l'état
  courant (`event_status_history`), escalade aux `OPERATOR_ADMIN` au 4e envoi (soit après 3 rappels), arrêt à `CLOSED` ;
  textes en cinq langues dans `notifier/messages.ts`.
- **Rationale**: résumé validé par le porteur ; la 14m comptait depuis `ends_at` et escaladait au 4e rappel.

## R-08 — Enrôlement
- **Decision**: réglages au niveau `OPERATOR` : `enrollment_max_failures_per_hour` 6 par défaut, **3 à 10** (décision du
  porteur `DM-01MACH926V50BT9M2G62QKSQ82` : aucun élargissement par rapport au seuil fixe actuel de 10) ;
  `enrollment_alert_failures_per_hour` 20, 5 à 200 ; lus par `enrollment_attempts_exceeded`. Écart avec ADR-285 (3 à 20) :
  renforcement, consigné dans un ADR au lot des documents.
- **Rationale**: une borne à 20 aurait permis plus d'essais qu'aujourd'hui.

## R-09 — Inventaire (A)
- **Decision**: une ligne par règle normative contredite ; sources : SPEC §0 à §17, `openapi.yaml`, schéma réel (base
  recréée, `\d`), tests pgTAP et Jest ; relevé par domaine en lecture, sans code.
