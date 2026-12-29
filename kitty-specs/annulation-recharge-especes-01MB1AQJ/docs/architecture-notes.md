# Notes d'architecture — mission annulation-recharge-especes-01MB1AQJ

## Ce que la mission ajoute
- **Base** : migrations `0165` (preuve `cash_topup_correction`, `begin_` et `finish_cash_topup_correction`), `0166` (file
  `customer_message`), `0167` (`customer_notification`, `customer_push_token`, `customer_push_delivery`). La base refuse
  toute annulation de `TOPUP_CASH` sans preuve complète.
- **API** : `topups/correction` (guichet), `topups/corrections-list` (liste), `customer-app` (notifications, jetons du téléphone).
- **Travailleur** `customer-message-dispatch`, rôle `cashless_notifier`, sans droit de table.
- **Tiers** : Firebase Cloud Messaging, éteint sans clés (OP-N457). Aucun envoi réel n'a été fait.

## Écarts entre le plan et le code
- La notification dans l'application et l'alerte sont venues après le plan (ADR-476, décision du porteur du 29/12/2026).
- Le retrait d'un téléphone pendant une correction faisait échouer celle-ci : corrigé avant la fusion.
- La console du partenaire comptait deux fois les recharges en espèces, avant cette mission : corrigé (WP05).
- Écart de sécurité accepté par le porteur : OP-N456. Autres points ouverts : OP-N457 à OP-N467.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, « Détail par mission »

## Nécessaire pour cette mission ? Oui : cinq tables, un travailleur et un tiers nouveaux.
## Complet ? Oui. Preuves : `docs/passation-RE/preuves.md`.
## Validé par : en attente du porteur
