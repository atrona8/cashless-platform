---
affected_files: []
cycle_number: 1
mission_slug: back-office-finition-01M9DCFY
reproduction_command:
reviewed_at: '2026-12-09T14:47:33Z'
reviewer_agent: claude
wp_id: WP11
---

# Retour de relecture WP11 (cycle 1)

Tout le reste est conforme (voir rapport). Un constat bloquant :

1. Le générateur `gen-audit-codes.mjs` ne voit pas les actions passées en littéral à la fonction SQL `edge_admin_audit(p_operator, p_action, ...)` (0058, 0066, ...) : `EDGE_GATEWAY_REGISTERED`, `EDGE_GATEWAY_REVOKED`, `EDGE_GATEWAY_ROLE_CHANGED`, `EDGE_GATEWAY_ISOLATED`, `EDGE_GATEWAY_LINK_RESTORED`, `EDGE_CERT_ROTATED`, `EDGE_REPLAY_CEILING`, `EDGE_SNAPSHOT_KEY_REGISTERED` sont absentes de `AUDIT_ACTIONS`. Ce sont des codes réels et actuels, pas des lignes anciennes : ils s'afficheront « code inconnu » et ne seront pas filtrables par liste (FR-017). Corriger : extraire aussi les appels à `edge_admin_audit(` (2e argument littéral), ou à défaut une liste d'appels déclarée, régénérer, ajouter les libellés fr/en, et un test qui échoue si un appel de cette fonction a un code absent du fichier généré.
