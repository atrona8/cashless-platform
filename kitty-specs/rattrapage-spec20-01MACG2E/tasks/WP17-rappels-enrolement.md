---
work_package_id: WP17
title: 'Base et API : rappels de clôture, escalade, alertes, enrôlement (G)'
dependencies:
- WP02
- WP06
- WP08
- WP14
requirement_refs:
- FR-401
- FR-402
- FR-403
- FR-404
- NFR-006
- SC-006
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T089
- T090
- T091
- T092
- T093
- T094
- T095
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/notifications/
create_intent:
- packages/ledger-sql/migrations/0141_reminders_enrollment.sql
- packages/ledger-sql/tests/tests_reminders_enrollment.sql
- apps/api/src/processes/controls/enrollment-alerts.worker.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0141_reminders_enrollment.sql
- packages/ledger-sql/tests/tests_reminders_enrollment.sql
- packages/ledger-sql/tests/tests_14m_reminders.sql
- packages/ledger-sql/tests/tests_enrollment_limits.sql
- apps/api/src/notifications/**
- apps/api/src/notifier/messages.ts
- apps/api/src/operator-console/operator-dashboard.service.ts
- apps/api/src/devices/enrollment/enrollment.service.ts
- apps/api/src/processes/controls/enrollment-alerts.worker.ts
- apps/api/test/integration/notifications/**
- apps/api/test/integration/operator-console/dashboard.spec.ts
- apps/api/test/integration/devices/enrollment-limits.spec.ts
- apps/api/test/integration/offline/policy.spec.ts
role: implementer
---
# Work Package Prompt: WP17 : Base et API : rappels de clôture, escalade, alertes, enrôlement (G)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP02, WP06, WP08, WP14.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP17 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Aligner ce que la 14m a livré (rappels, escalade, envoi) sur la SPEC écrite par WP02, et ajouter ce qui manque :
cadence depuis l'entrée dans l'état, escalade après 3 rappels, arrêt à `CLOSED`, cinq langues, alertes de retard au
tableau de bord du prestataire (OP-N276), réglages d'enrôlement **3 à 10** (décision `DM-01MACH926V50BT9M2G62QKSQ82`)
et leur alerte, vérification que `OFFLINE_LIMITS_CHANGE` couvre les quatre écritures hors ligne (FR-401 à FR-404).

## Lire
- `<M>/interfaces.md` §0 (rappels, tableau de bord, enrôlement, plafonds), §2, §3 (G), §4, §5.
- `0118_closing_reminders.sql:108-185`, `0119_notifier.sql`, `0121_reminders_fixes.sql`, `0122_whatsapp_channel.sql`,
  `0030_enrollment_limit_atomic.sql:68`, `notifications/closing-reminders.worker.ts`, `notifier/messages.ts`
  (`MessageLocale`), `operator-console/operator-dashboard.service.ts:27-77`, `operator-console.sql.ts` (fichier de WP08 :
  retouche annoncée pour la requête des alertes), `devices/enrollment/enrollment.service.ts:275`,
  `offline/policy/offline-limits-action.ts`, `offline-policy.controller.ts:61-112`.

## Subtasks

### T089 — Tests qui échouent d'abord (pgTAP `tests_reminders_enrollment.sql`, Jest)
- Événement entré en `CLOSING` à T : rappels à T+1 h, T+6 h, puis T+30 h, T+54 h… ; le 4e envoi part aussi aux
  `OPERATOR_ADMIN` (escalade après 3) ; aucun rappel après `CLOSED` ; aucun doublon sur deux passages ; la cadence
  repart à l'entrée de l'état suivant.
- Événement `LIVE` après sa fin : 1er rappel à `ends_at` + 1 h (jamais avant), puis toutes les 6 h (ADR-306, SPEC §12.1).
- Canaux (ADR-414) : un rappel ou une escalade crée une notification et une livraison `EMAIL`, aucune `SMS` ni `WHATSAPP`
  (`0118` écrit `ARRAY['EMAIL', 'SMS']` ; vérifier aussi `0121` et `0122`). Les autres usages du SMS et de WhatsApp restent.
- Réglage d'enrôlement : 11 refusé, 2 refusé, 6 par défaut ; avec 6, le 7e échec dans l'heure est refusé ; alerte au
  prestataire quand le seuil d'alerte est atteint (une fois par heure).
- `getOperatorDashboard` : alertes `CLOSING_LATE` (événement avec escalade en cours), `PAYOUT_BLOCKED` (versement
  `BLOCKED` du prestataire), `ENROLLMENT_FAILURES`.
- `offline/policy.spec.ts` : chacune des quatre écritures (`setOfflineCeiling`, `setOrganizerOfflinePolicy`,
  `setEventOfflinePolicy`, `setDeviceOfflinePolicy`) répond `202` et ne s'applique qu'après l'accord d'une seconde
  personne ; sinon s'arrêter et signaler l'écart à l'orchestrateur (droit plus large existant).

### T090 — Migration `0141_reminders_enrollment.sql`
- `ops_issue_closing_reminders(p_now)` redéfinie (corps repris mot à mot de la dernière définition, puis changé) ;
  réglages d'enrôlement au niveau `OPERATOR` (CHECK 3 à 10 et 5 à 200) ; `enrollment_attempts_exceeded` lit le réglage
  (défaut 6 : **renforcement** par rapport à 10, à signaler) ; `ops_enrollment_failure_alerts(p_now)` (DEFINER,
  `cashless_maint`, ne rend que des identifiants et des compteurs).
- Droits : bloc « Mission RS, G » dans `post-roles.sql` à la suite de celui de WP14 (retouche annoncée).

### T091 — Messages en cinq langues
- `notifier/messages.ts` : `MessageLocale` = `fr | en | es | it | pt` ; textes des rappels, de l'escalade et de
  l'alerte d'enrôlement ; la langue est celle du destinataire, sinon celle du prestataire, sinon fr.

### T092 — Tableau de bord
- `operator-dashboard.service.ts` : trois types d'alertes ; requête dans `operator-console.sql.ts` (retouche annoncée).

### T093 — Enrôlement
- `enrollment.service.ts` : refus inchangé dans sa forme ; travail `enrollment-alerts.worker.ts` (patron
  `payout-overdue.worker.ts`, une ligne d'import dans `maintenance.module.ts`, retouche annoncée) ; réglages ajoutés au
  catalogue (`configuration/settings-catalog.ts`, fichier de WP08 : retouche annoncée).

### T094 — Tests existants alignés
- `tests_14m_reminders.sql`, `closing-reminders.spec.ts`, `tests_enrollment_limits.sql`, `enrollment-limits.spec.ts` :
  alignés sur la SPEC en citant ADR-411 (cadence et escalade changent ; seuil fixe de 10 → réglage).

### T095 — Mutations et fin
- Retirer : l'arrêt à `CLOSED`, la borne 10, la condition d'escalade ; tests rouges ; rétablir, `cmp`. `tsc`, eslint,
  prettier ; pgTAP et Jest ciblés verts sur `cashless_wp17`.

## Definition of Done
- Rappels conformes à la SPEC, cinq langues, trois alertes servies, enrôlement réglable sans élargissement.

## Risques
- Ne pas envoyer en double les rappels déjà émis par l'ancienne cadence sur une base existante : la migration ne
  renvoie rien pour le passé (premier passage après migration = seulement les échéances futures).

## Pour le relecteur
- Tenter un réglage à 11 par l'API et en SQL direct ; un rappel après `CLOSED` ; une escalade au 3e rappel.
