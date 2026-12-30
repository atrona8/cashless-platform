---
work_package_id: WP06
title: Message au festivalier
dependencies:
- WP02
- WP04
requirement_refs:
- FR-014
- FR-015
- FR-016
- FR-020
- FR-021
- NFR-004
- NFR-005
- C-005
planning_base_branch: feat/annulation-recharge-especes
merge_target_branch: feat/annulation-recharge-especes
branch_strategy: Planning artifacts for this mission were generated on feat/annulation-recharge-especes. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/annulation-recharge-especes unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-annulation-recharge-especes-01MB1AQJ
base_commit: 7a0904dbf846f0949bdcd90ebe05547d135a9483
created_at: '2026-12-29T20:59:09.422693+00:00'
subtasks:
- T021
- T022
- T023
- T024
- T025
history:
- at: '2026-12-29T12:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/notifier/
create_intent:
- packages/ledger-sql/migrations/0166_customer_message.sql
- packages/ledger-sql/tests/tests_re_customer_message.sql
- apps/api/test/integration/notifier/customer-message.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0166_customer_message.sql
- packages/ledger-sql/tests/tests_re_customer_message.sql
- apps/api/src/notifier/**
- apps/api/src/whatsapp/whatsapp-notification-sender.ts
- apps/api/test/integration/notifier/customer-message.spec.ts
- docs/SERVICES-EXTERNES.md
role: implementer
tags: []
tracker_refs: []
---
# WP06 : Message au festivalier

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-RE/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/data-model.md` (`customer_message`), `<M>/interfaces.md` §5 ; migrations `0080`, `0118`, `0119`, `0122` ; `apps/api/src/customer-auth/otp-chain.ts`

`<M>` = `kitty-specs/annulation-recharge-especes-01MB1AQJ`.

## Objectif

Le festivalier qui a un compte reçoit un seul message ; un échec d'envoi ne touche jamais l'argent.

## Branch Strategy

Planification et fusion finale : `feat/annulation-recharge-especes`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02, WP04 : `bash <R>/docs/passation-RE/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission annulation-recharge-especes-01MB1AQJ
```

## Sous-tâche T021 : Tests qui échouent d'abord

- Un message par correction ; aucun pour un bracelet anonyme ou un téléphone non vérifié ; aucun si la transaction est annulée.
- Panne du fournisseur : la correction reste valable. Contenu : événement, ancien montant, nouveau ou « annulée » ; ni solde, ni nom, ni
  lien, ni numéro dans un journal.

## Sous-tâche T022 : File en base

- Table et `enqueue_cash_correction_message` ; fonctions de prise et de fin d'envoi pour `cashless_notifier`, sur le modèle de `0119` et
  `0122`. Ce rôle n'a aucun droit de table ; le téléphone sort seulement de la fonction de prise. Droits : `post-roles.sql` section 42.
- Fermeture du compte : messages en attente annulés. Purge à 30 jours.
- Ajoute l'appel dans le service de WP04 (retouche hors carte prévue).

## Sous-tâche T023 : Envoi

- WhatsApp si configuré, sinon SMS ; SMS aussi après un échec définitif de WhatsApp, sans double envoi possible : dis ce qui se passe si la
  réponse du fournisseur se perd. 5 essais au plus. SMS : compte du partenaire, sinon celui de la plateforme, comme aujourd'hui.

## Sous-tâche T024 : Textes

- Cinq langues ; français utilisé tant que la langue est inconnue (OP-N455). Montants écrits avec la devise, sans virgule flottante.

## Sous-tâche T025 : Suivi et production

- L'exploitant voit un échec par le suivi déjà en place pour les envois au personnel ; sinon signale-le. Envois simulés refusés au démarrage
  de production : étends le test. `SERVICES-EXTERNES.md` : modèle Meta à faire accepter, texte proposé. **Aucun envoi réel.**

## Ajout du 29/12/2026 : liste et alerte dans l'application (ADR-476, FR-020, FR-021)

- **Contrat** : `contract-delta.md` §4, rien d'autre. Types, stabilité, `mission-re-strip`, `roles.json`, référence d'API, cas d'isolement et de
  rôles comme en WP03. `corrects_id` lu dans `cash_topup_correction` par `me.service.ts`.
- **Liste** : écrite dans la transaction de la correction, pour tout portefeuille rattaché à un compte. Données structurées, texte composé à
  la lecture dans les cinq langues (`Accept-Language`). Aucune ligne d'un autre compte ; purge à 12 mois.
- **Jeton d'un téléphone** : un seul compte à la fois, retiré à la demande, à la fermeture du compte, et si le fournisseur le dit périmé.
  Jamais rendu, journalisé ni mis dans l'audit. Nombre de téléphones par compte borné.
- **Alerte** : port et adaptateur Firebase (HTTP v1, sans dépendance nouvelle), clés en variables d'environnement. Sans clés : éteinte.
  Envoi simulé refusé au démarrage de production, avec test. Texte général, sans montant, événement ni nom. Aucun envoi réel.
- **Envoi incertain** : renvoi, 5 essais au plus, doublon accepté. Échec définitif : ligne d'alerte dans les journaux, sans numéro ni jeton.
- **Fichiers** : `0167_customer_notification.sql`, `packages/contracts/**`, `tools/contract-stability/**`, `apps/api/src/customer-app/**`
  (retouches hors carte prévues). `consignation.spec.ts` : OP-N457.

## Definition of Done

- Suites `notifier/`, `whatsapp/`, `customer-auth/` vertes ; suites pgTAP de droits vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : migration et droits. Données personnelles.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Deux travailleurs en même temps ; arrêt entre l'envoi et son enregistrement
- Lire le téléphone d'un festivalier d'un autre partenaire
