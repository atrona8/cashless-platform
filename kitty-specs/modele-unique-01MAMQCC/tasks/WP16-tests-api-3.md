---
work_package_id: WP16
title: "Tests de l'API : reste des suites et batterie complète"
dependencies:
- WP05
requirement_refs:
- FR-007
- NFR-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
subtasks:
- T080
- T081
- T082
phase: Phase 2 - Tests au vert
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé après /spec-kitty.analyze (constat E1)
agent_profile: implementer-ivan
authoritative_surface: apps/api/test/integration/
create_intent:
- docs/passation-MU/protection/WP16.md
execution_mode: code_change
model: sonnet
owned_files:
- "apps/api/test/integration/anomalies/**"
- "apps/api/test/integration/approval/**"
- "apps/api/test/integration/attestation/**"
- "apps/api/test/integration/audit/**"
- "apps/api/test/integration/catalog/**"
- "apps/api/test/integration/chargebacks/**"
- "apps/api/test/integration/cli/**"
- "apps/api/test/integration/closed-days/**"
- "apps/api/test/integration/customer-auth/**"
- "apps/api/test/integration/docs/**"
- "apps/api/test/integration/identity/**"
- "apps/api/test/integration/invariants-cloture/**"
- "apps/api/test/integration/maintenance/**"
- "apps/api/test/integration/merchant-admins/**"
- "apps/api/test/integration/merchants-14m/**"
- "apps/api/test/integration/notifier/**"
- "apps/api/test/integration/operator-settings/**"
- "apps/api/test/integration/organization/**"
- "apps/api/test/integration/payment-requests/**"
- "apps/api/test/integration/platform/**"
- "apps/api/test/integration/platform-overview/**"
- "apps/api/test/integration/profile/**"
- "apps/api/test/integration/sale-reversal-requests/**"
- "apps/api/test/integration/sealing/**"
- "apps/api/test/integration/snapshot-keys/**"
- "apps/api/test/integration/stand-calls/**"
- "apps/api/test/integration/statements/**"
- "apps/api/test/integration/vendor-pin/**"
- "apps/api/test/integration/vendors/**"
- "apps/api/test/integration/webhooks/**"
- "apps/api/test/integration/whatsapp/**"
- apps/api/test/integration/end-to-end/cash-concurrency.spec.ts
- apps/api/test/integration/end-to-end/configuration-isolation.spec.ts
- apps/api/test/integration/end-to-end/configuration-journey.spec.ts
- apps/api/test/integration/end-to-end/configuration-latency.spec.ts
- apps/api/test/integration/end-to-end/device-journey.spec.ts
- apps/api/test/integration/end-to-end/device-latency.spec.ts
- apps/api/test/integration/end-to-end/device-secrets.spec.ts
- apps/api/test/integration/end-to-end/identity-journey.spec.ts
- apps/api/test/integration/end-to-end/isolation-sweep.spec.ts
- apps/api/test/integration/end-to-end/media-latency.spec.ts
- apps/api/test/integration/end-to-end/media-port-swap.spec.ts
- apps/api/test/integration/end-to-end/occurrence-map-c.spec.ts
- apps/api/test/integration/end-to-end/offline-concurrency.spec.ts
- apps/api/test/integration/end-to-end/offline-journey.spec.ts
- apps/api/test/integration/end-to-end/offline-latency.spec.ts
- apps/api/test/integration/end-to-end/offline-minimal.spec.ts
- apps/api/test/integration/end-to-end/offline-production.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation.spec.ts
- apps/api/test/integration/end-to-end/payment-latency.spec.ts
- apps/api/test/integration/end-to-end/psp-concurrency.spec.ts
- apps/api/test/integration/end-to-end/psp-production.spec.ts
- apps/api/test/integration/end-to-end/snapshot-latency.spec.ts
- apps/api/test/integration/end-to-end/staff-demo-cleanup.spec.ts
- apps/api/test/integration/end-to-end/staff-login-journey.spec.ts
- apps/api/test/integration/end-to-end/staff-reauth.spec.ts
- apps/api/test/integration/end-to-end/staff-rights-matrix.spec.ts
- apps/api/test/integration/end-to-end/staff-rights-world.ts
- apps/api/test/integration/end-to-end/staff-secrets.spec.ts
- apps/api/test/integration/end-to-end/topup-isolation.spec.ts
- apps/api/test/integration/end-to-end/topup-journey.spec.ts
- apps/api/test/integration/end-to-end/topup-latency.spec.ts
- apps/api/test/integration/end-to-end/topup-secrets.spec.ts
- apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts
- docs/passation-MU/protection/WP16.md
role: implementer
---
# WP16 : Tests de l'API : reste des suites et batterie complète

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `apps/api/test/support/conforming-ledger.ts` et les montages repris par WP04 et WP05
- `docs/passation-MU/protection/WP04.md` et `WP05.md` : causes déjà rencontrées

`<M>` = `kitty-specs/modele-unique-01MAMQCC`.

## Objectif

Toutes les suites de l'API sont vertes dans le modèle unique, y compris celles que la mesure du 24/12/2026 n'avait pas rejouées. WP07 et WP09 partent ainsi d'un état sain, où un rouge nouveau vient d'eux.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP05 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP16 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T080 : Mesure

- Joue toutes les suites de `apps/api/test`, en parts parallèles, chacune sur sa propre base (`cashless_wp16a`, `b`, `c`). Suites de concurrence et de latence : seules, en série.
- Classe chaque rouge : montage à la main, montage commun, échec connu de la fiche, sans lien avec MU. Un doute se lève en rejouant la suite sur le point de départ de la mission.

## Sous-tâche T081 : Remise au vert

- Reprends les montages restants avec l'aide commune. Une attente ne change que si elle décrivait l'ancien modèle.
- Si la cause est dans un fichier de WP04 ou WP05, corrige-la là (retouche hors carte, à noter), pas dans chaque suite.
- Un rouge qui révèle un défaut du code se signale ; il ne se contourne pas.

## Sous-tâche T082 : Table et preuve

- `WP16.md` : une ligne par montage ou attente changés. Rejoue la batterie entière ; joins le compte des suites et des tests, comparé au point de départ. Lance aussi `npm test -w @cashless/gateway`.

## Definition of Done

- Batterie complète de l'API verte, hors échecs connus de la fiche ; nombre de tests expliqué
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- Les suites d'isolement et de rôles sont ici : une attente `403` ou `404` ne change jamais sans l'accord de l'orchestrateur.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une suite passée en `skip`, un test disparu du compte, un délai allongé pour cacher un défaut
- Une suite dite « sans lien avec MU » qui passe pourtant sur le point de départ
