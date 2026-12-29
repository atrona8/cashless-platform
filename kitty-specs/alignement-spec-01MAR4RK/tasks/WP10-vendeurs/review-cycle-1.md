---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T18:46:17Z'
reviewer_agent: claude
wp_id: WP10
---

# WP10 : relecture 1, à corriger

## Bloquant : un QR commerçant créé avant le retrait reste payable

`lock_payment_request_for_pay` (`0034_payment_requests.sql:238`, contrôles en fin de corps) n'appelle pas
`vendor_allowed_at_pos`, et 0155 ne la reprend pas. `set_vendor_pos_access` ne ferme pas les sessions :
rien n'arrête le paiement (`payment-request.service.ts`, `pay`).

Établi par essai sur les routes réelles (QR créé, puis changement, puis paiement par le festivalier) :
- retrait de l'habilitation : nouveau QR `403 VENDOR_NOT_ALLOWED`, ancien QR payé en `200`, vente écrite ;
- terminal déplacé chez un autre commerçant (écriture directe en base) : `200`, vente chez l'autre
  commerçant attribuée au vendeur du premier.

Contraire à T046 (« un retrait ferme l'accès à la requête suivante ») et à ADR-277, point 6.

Attendu :
1. Dans 0155 (non fusionnée), reprendre `lock_payment_request_for_pay` depuis `pg_get_functiondef` et
   ajouter `OR NOT vendor_allowed_at_pos(v.id, d.pos_id, 'infinity')` aux refus `CL037` (même message,
   rien n'est révélé au festivalier). Le vendeur y est déjà tenu `FOR SHARE`.
2. Tests d'abord : QR créé, retrait, paiement refusé `409 PAYMENT_REQUEST_NOT_PENDING`, aucune vente ;
   même cas pour le terminal déplacé ; repasse en `ALL`, paiement admis. Cas pgTAP et mutation.
3. Régénérer `schema_consolide.sql`.

## Mineur, à faire au passage

`0155_vendor_pos_access.sql`, dans `assert_vendor_session_at` : le commentaire « point de vente actuel ...
un retrait validé est vu par la requête suivante » est recopié de la fonction en ligne ; ici
l'habilitation est jugée à `s.opened_at`.

## Le reste est conforme

pgTAP (seuls les 3 échecs connus), Jest touché (4329 passés, 6 ignorés), typecheck, ESLint, Prettier,
contrat, mutations, droits en liste exacte, fonctions de session.
