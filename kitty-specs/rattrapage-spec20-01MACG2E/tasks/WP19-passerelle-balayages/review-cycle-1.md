---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T18:28:43Z'
reviewer_agent: claude
wp_id: WP19
---

# Relecture de WP19, cycle 1 : changements demandés

## Bloquant

1. **Un test du lot est rouge.** `apps/api/test/integration/end-to-end/occurrence-map-c.spec.ts:78` (« aucune occurrence hors
   des exceptions ») échoue sur l'arbre livré : `apps/api/test/support/mission-rs-operations.ts:4` (ajouté par `b70afb0a8`)
   cite `createCashTopup` dans un commentaire. Reformuler le commentaire (ne pas élargir les exceptions).

2. **ADR-421 : session de caisse impossible à fermer si le terminal est révoqué** (`0137`, `count_cash_session` /
   `begin_cash_close` ; `cash-sessions.service.ts` `count` et `close`). Sondé : comptage, puis vente en espèces, puis
   terminal `REVOKED`. Recomptage : `403 DEVICE_REVOKED` (le comptage n'existe que sur le terminal de la session).
   Fermeture au back-office : `409 CONFLICT_STATE` « recomptez ». La session reste `OPEN` pour toujours, la dette du guichet
   ne naît pas, la perte « Autre » est refusée (session non fermée), et `closing_new_conditions` (`0107:319`) bloque
   l'événement. Avant `7f91882c0`, le chemin back-office fermait ce cas (il existe exprès pour un terminal révoqué).
   L'ADR-421 ne prévoit pas ce cas : **le soumettre au porteur** (par exemple fermeture back-office avec anomalie quand le
   terminal de la session est révoqué), puis le coder avec un test. Ne pas affaiblir la règle sans sa décision.

3. **`TOPUP_OTHER` oublié par deux fonctions du plafond mensuel** (base de la lane, vérifié par `pg_get_functiondef`) :
   - `wallet_topup_headroom` : `t.type IN ('TOPUP','TOPUP_CASH')`. Sondé : après un achat « Autre » de 700 et un plafond
     mensuel de 5 000, la marge rendue est 5 000 au lieu de 4 300. Une recharge PSP est alors acceptée à l'initiation
     (`psp-topups.service.ts`), payée, puis refusée `CL009` à la notification par `check_wallet_limits`, qui compte
     `TOPUP_OTHER` (`0136`).
   - `edge_replication_page`, `topup_month_paid` : même liste. La passerelle (`desk-topup.service.ts`, plafonds
     réglementaires) accepte des espèces au-delà du plafond mensuel après un achat « Autre ». Contrôle affaibli, non signalé.
   Le défaut vient de la mission (`0136` a mis à jour `check_wallet_limits` seulement) ; le balayage de WP19 devait le voir.
   Corriger par migration (`CREATE OR REPLACE`), test pgTAP rouge d'abord pour les deux. **Signaler au porteur** la
   contradiction de la SPEC : la ligne 747 (§6.3) dit « le plafond mensuel ne compte que `TOPUP` et `TOPUP_CASH` », contre
   `check_wallet_limits` et §5.3 (« plafonds de §6.3 comme `TOPUP_CASH` »).

## Mineur (à corriger ou à consigner)

4. Passerelle, jeton non expiré : aucune vérification que la session de caisse appartient à la personne
   (`staff-token.guard.ts` `authorize` sort avant la condition 2 ; `requireUsableSession`, `counter-common.ts:317`, ne
   regarde que le terminal). Antérieur à RS ; WP09 et WP19 ne ferment que le central (SPEC §3.3). Consigner (WP20).
5. `stale-count.spec.ts` « vente simultanée à la fermeture » reste verte quand le contrôle CL102 est retiré : l'ordre
   « vente d'abord » ne se produit jamais. La concurrence n'est pas prouvée ; forcer l'ordre (transaction tenue en base).
6. `backoffice-isolation-cases/mission-rs.cases.ts` : les refus des cinq actes de versement viennent du rôle (seul
   `PLATFORM_ADMIN` les a), pas de l'isolement ; `getOtherPaymentReceipt` vise un achat sans photo (404 même pour A).
   Corriger l'en-tête, ou amorcer la photo et un témoin du personnel de A.
