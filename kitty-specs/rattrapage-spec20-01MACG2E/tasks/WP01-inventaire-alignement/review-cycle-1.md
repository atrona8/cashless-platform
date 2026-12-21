---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-21T15:39:12Z'
reviewer_agent: claude
wp_id: WP01
---

# Relecture WP01 : 4 corrections (le reste est vérifié et juste)

Vérifiés vrais (SPEC figée 1.4 + code + base cashless_wp01) : AL-011 (guard par terminal, `counter-access.ts:82-85` ; le déclencheur `posting_cash_desk_guard` et le chemin hors ligne ne testent pas non plus `opened_by`), AL-053, AL-022, AL-042, AL-064, AL-008, AL-009, AL-051, AL-044, AL-097 (`transaction_timeout=60s` posé sur les 14 rôles `cashless_*` ; seul `cashless_bo_app`, base `cashless_bo`, hors grand livre, n'en a pas).

1. **AL-089 (effet sur la sécurité mal dit).** La correction « écrire l'exception dans la SPEC » abaisse une règle de sécurité écrite (§13.1 « Les vues sont en `security_invoker = true` ») : `vendor_public` (`reloptions = {security_barrier=true}`) et `edge_device_seq_acked` (aucune option) tournent avec les droits du propriétaire. Marquer `affaiblit (SPEC amendée sans ADR) ; renforce (code passé en security_invoker)`, l'ajouter au tableau « Corrections qui affaiblissent la sécurité » avec la proposition « ADR + test qui échoue si une troisième vue sans option apparaît », et au compte (affaiblit 7).
2. **AL-046 (affirmation fausse).** « Aucun ADR ni OP ne le consigne » est faux : OP-N185 (`docs/POINTS_OUVERTS.md:179`, « bloque la production », confirmé le 25/11) et ADR-236 portent l'absence d'écriture des résolutions d'anomalie ; mission 11c (`PROMPTS-A-ENVOYER.md:~790`) « refondue dans B et C » (ADR-307), mais ni B ni C ne reprennent les résolutions d'anomalie : écart connu **sans porteur**. Reformuler : « écart connu OP-N185/ADR-236, mission 11c abandonnée par ADR-307 sans reprise dans B, C ni RS ». Préciser aussi que la vente hors ligne annulée par `REVERSAL` réduit `S-ATTENTE` (`0061_edge_post_transaction.sql:744`), donc seul le solde restant ne peut pas être ramené à 0.
3. **AL-048 (mission porteuse fausse).** « mission H » : H est suspendue (PROMPTS l.1384, D-045) et la contestation tardive en est sortie vers la mission **CT** (PROMPTS l.2675). Corriger en « mission CT (OP-N222) ».
4. **AL-092 (citation).** `PROMPTS-A-ENVOYER.md:2683` est une ligne de revue de CT ; la mission AF commence à la ligne 2687.

Seconde réserve, non bloquante : AL-058 (amender la SPEC pour garder `ScheduleKeyDeletion` humain) abaisse aussi un « DOIT » sur les clés ; le dire dans la colonne Sécurité plutôt que « neutre ».
