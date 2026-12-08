# Research — 14i

Recherche dans le code du 08/12/2026 (agent de lecture), puis décisions du porteur au plan (DM `01M9AW9X…`,
`01M9AWA4…`, `01M9AWAB…`, `01M9AWAK…`). Prochain ADR libre : ADR-328 ; prochaine migration : 0112.

## R-01 — Redevance : objet séparé, coexistence avec `payout`

- **Decision** : table `royalty_line` séparée, sans écriture ; la créance `L-PLT-REDEV`/`PLT_TAX` reste ouverte au
  grand livre ; rapprochement avec le versement `payout` au bénéficiaire `PLATFORM` dans la mission F. Bandeau de
  rappel sur PLT-07 et sur l'écran des versements du prestataire. ADR-328 et point ouvert.
- **Rationale** : `payout` est lié au grand livre (CHECK `payout_tx_required`, `amount > 0`, deux personnes) ; le
  réutiliser imposerait de relâcher ses contraintes (C-002, C-003). Décision du porteur du 08/12/2026.
- **Alternatives** : payer par le versement existant (écritures, contraire à la décision du 08/12) ; fermer le chemin
  `payout` PLATFORM (retrait d'un droit existant).
- **Risque nommé** : double paiement ou états divergents jusqu'à la mission F.

## R-02 — Naissance de la ligne

- **Decision** : à la transition `CLOSED` de l'événement, par déclencheur SQL sur `event` (toute voie de passage),
  fonction `SECURITY DEFINER`, une seule fois (`UNIQUE (event_id)`), montant figé = somme `PLT_REDEV` + `PLT_TAX`.
- **Rationale** : les écritures existent dès l'étape `PLATFORM_FEE` (`SETTLING`) mais le montant n'est définitif
  qu'au `CLOSED` ; choix du porteur.
- **Alternatives** : à l'étape faite ; dans `status.service.apply` (contournable par une autre voie).

## R-03 — Mode `INVOICED`

- **Constat** : `contract.platform_fee_mode` n'est lu par aucune étape de clôture ; `PLATFORM_FEE` est écrit quel que
  soit le mode. L'hypothèse A-2 de la spec est fausse : une ligne naît aussi pour un prestataire `INVOICED`.
- **Decision** : la 14i ne corrige pas la clôture (hors périmètre) ; spec A-2 amendée ; point ouvert pour la mission
  qui tient la clôture (G) ou F.

## R-04 — Contestation et délai

- **Decision** : contestation possible tant que la ligne n'est pas payée ni bloquée ; le délai réglable est la durée
  maximale d'une contestation (défaut 15 j, provisoire, comme la levée automatique d'ADR-297) ; échéance calculée à la
  lecture ; table `royalty_contest_delay` écrite par `PLATFORM_ADMIN` seul, réauthentification, audit.
- **Rationale** : la cascade de configuration ne permet pas à la plateforme d'écrire le niveau `OPERATOR`
  (`createOperatorConfigVersion` réservé à `OPERATOR_ADMIN`, rôle `cashless_platform` borné au niveau `PLATFORM`) ;
  `contract` exigerait deux personnes. Pas d'ordonnanceur (`cashless_maint` sans accès métier).
- **Écart avec ADR-297** : pas de mode `NONE`/`CONTEST`/`BLOCK` par partenaire ; la contestation suspend la
  validation au lieu de laisser partir le versement. Conforme à la maquette PLT-07 et à la décision du porteur ;
  consigné dans ADR-328.

## R-05 — Terminal

- **Decision** : `@DeviceAuth()` + `requestDevice(req)` ; refus si `pos_id` nul (terminal de guichet) ou événement non
  `LIVE` ; idempotence `keyUuid` transitoire (pas de numéro de séquence consommé) ; « appel courant » toujours cherché
  par `device_id` du contexte, jamais par un identifiant du chemin ; un appel clos reste lisible 10 min (message « clos »).
- **Motif** : `apps/api/src/vendors/vendor-sessions.controller.ts`, tests `vendor-sessions.spec.ts`, `seedPos`.

## R-06 — Superviseur

- **Decision** : périmètre `scopesHeld(principal, 'SUPERVISOR', 'EVENT')` comme `deviceScope` (14h) ; écritures
  refusées si l'événement est `CLOSED` (renforce : la fin du rôle n'est aujourd'hui que `revoked_at`) ; nom montré au
  terminal = nom d'affichage de la personne. `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` lisent sans écrire.
- **Élargissement** : première écriture du superviseur, décision du porteur (règle 1 de `CLAUDE.md`), ADR-328, test
  de borne.

## R-07 — Réauthentification

- **Decision** : `@RequireRecentAuth()` sur les 6 écritures de redevance et `setRoyaltyContestDelay` (NFR-003) et sur
  `addClosedDay`/`removeClosedDay` ; **pas** sur prendre ou clore un appel (aucun argent, usage de terrain répété,
  tablette de nuit) — la 14f n'en exige pas pour les écritures sans argent.

## R-08 — Rafraîchissement du poste de supervision

- **Decision** : `refetchInterval` de 5 s sur la liste des appels (TanStack Query), seulement sur SUP-01/SUP-02 et
  onglet visible ; aucun canal temps réel (NFR-004 < 10 s).

## R-09 — Jours fermés

- **Decision** : table plateforme sans tenant ; liste ISO 3166-1 embarquée dans l'API (validation) et
  `Intl.DisplayNames` au back-office ; bandeau calculé (aucune fête `DATED` de l'année). Aucun effet sur les
  versements (C-004) ; le rappel automatique d'ADR-295 est remplacé par le bandeau.

## R-10 — Alerte d'échéance

- **Decision** : la ligne échue porte `contest_expired = true` ; PLT-07 l'affiche en tête avec un bandeau ; une ligne
  d'audit plateforme `OPS_ALERT` n'est pas écrite (pas de travailleur) — la vue suffit à la spec (US3-5).

## R-11 — Démonstration

- **Decision** : `tools/demo-data` gagne un événement clôturé avec étape `PLATFORM_FEE`, des appels de stand et un
  calendrier du Sénégal (SC-001, SC-002) ; seulement sur bases de dev/test (garde existante).

## Dépendances

Aucune dépendance ajoutée (DIRECTIVE_051 sans objet) ; aucun passage adversarial requis à ce titre.
