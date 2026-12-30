# Rapport de revue : `annulation-recharge-especes-01MB1AQJ`

**Mission** : RE, corriger ou annuler une recharge en espèces, 8 lots terminés
**Date** : 2026-12-30
**Base** : `aa710b749` ; **consolidation** : `f319cb91e`, locale ; **pas encore dans `main`**
**Relecteur** : l'agent qui a orchestré la mission. Ce n'est ni une relecture indépendante, ni la relecture par une personne, qui
reste à faire (`docs/passation-RE/relecture-humaine.md`).
**Verdict** : **PASS WITH NOTES**. Production toujours bloquée par d'autres points (OP-N421, seconde moitié d'OP-N430).

## Déroulé

Lus ligne à ligne : `0165`, les droits ajoutés à `post-roles.sql`, `desk-correction.service.ts`. Le reste s'appuie sur les relectures
de lots (un autre agent par lot) et sur les outils.

WP01, WP02, WP03, WP06, WP07 et WP08 ont été renvoyés une fois, puis corrigés. Aucune approbation finale de WP08 n'a été forcée.

## Vérifications

| Contrôle | Résultat |
|---|---|
| Code consolidé comparé à la version testée `d53b1a648` | Identique, hors `docs` et `kitty-specs` |
| Lint, types, contrat (709 différences admises, 0 refusée), schéma consolidé | Verts |
| Jest de l'API en quatre parts, suites seules, passerelle, back-office | Verts, reprises comprises (détail ci-dessous) |
| pgTAP, 143 suites | 140 vertes ; 3 rouges à cause du rôle `cashless_bo_app` en trop sur le serveur local |
| Migrations jusqu'à `0164`, scénario de référence | Aucune modification |
| Batterie rejouée après la consolidation | Non : code identique |

**Échecs vus en batterie et leur cause**
- Matrice d'authentification des terminaux : la nouvelle route n'avait pas de cas. Ajouté.
- Contrôle de l'ancien nom `createCashTopup` : dossier `topups/cash-…` renommé `topups/corrections-list`.
- Suites de messages : leur travailleur prend la file de tous les partenaires. Lancées seules en CI.
- Test du PIN : la fraction de seconde d'une date valait le PIN d'essai. Comparaison faite sans les fractions.
- Délais dépassés et rôles modifiés en même temps par une autre commande : verts rejoués seuls.
- `anomaly-resolution-closing` : un versement nul, une fois, sous charge. Vert seul puis en batterie. **Cause probable, non prouvée** : le
  travail des versements traite tous les événements dans une transaction, une suite voisine peut la faire échouer. Hors de RE.

## Trace des exigences

| Exigence | Lots | Preuves | Portée |
|---|---|---|---|
| FR-001 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-002 | WP02, WP04 | `tests_re_cash_correction.sql` ; `desk-correction.spec.ts` | SUFFISANTE |
| FR-003 | WP02, WP04 | `desk-correction.spec.ts` | SUFFISANTE |
| FR-004 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-005 | WP02, WP04 | `desk-correction.spec.ts` ; `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| FR-006 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-007 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` ; `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| FR-008 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-009 | WP02, WP04 | `desk-correction.spec.ts` ; `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| FR-010 | WP02, WP04 | `desk-correction.spec.ts` ; `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| FR-011 | WP02, WP04 | `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-012 | WP02, WP05 | `tests_re_wallet_limits.sql` ; `corrected-topup-reports.spec.ts` ; `cash-correction-journey.spec.ts` | SUFFISANTE |
| FR-013 | WP04, WP08 | `cash-correction-journey.spec.ts` ; `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| FR-014 | WP06 | `customer-message.spec.ts` ; `tests_re_customer_message.sql` ; `cash-correction-journey.spec.ts` | SUFFISANTE, faux fournisseur |
| FR-015 | WP06, WP08 | `customer-message.spec.ts` ; `customer-messages.spec.ts` | SUFFISANTE |
| FR-016 | WP05, WP06 | `cash-correction-journey.spec.ts` ; `corrected-topup-reports.spec.ts` ; `notifications.spec.ts` | SUFFISANTE |
| FR-017 | WP02, WP04 | `desk-correction.spec.ts` | SUFFISANTE |
| FR-018 | WP07 | `corrections-list.spec.ts` ; `cash-topup-corrections.test.tsx` ; `cash-correction-journey.spec.ts` | SUFFISANTE |
| FR-019 | WP02, WP04 | `desk-correction.spec.ts` ; `tests_re_cash_correction.sql` | SUFFISANTE |
| FR-020 | WP06 | `notifications.spec.ts` ; `cash-correction-journey.spec.ts` | SUFFISANTE |
| FR-021 | WP06 | `customer-push.spec.ts` ; `notifications.spec.ts` ; `tests_re_customer_message.sql` | SUFFISANTE, faux fournisseur |
| NFR-001 | WP04 | `desk-correction-concurrency.spec.ts` | **NON PROUVÉE en local** (p95 de 2,1 s à 10 en vol, poste chargé) ; la CI tranche |
| NFR-002 | WP02 | `mesure-nfr002.py` | SUFFISANTE, mesure ponctuelle |
| NFR-003 | WP04 | `desk-correction-concurrency.spec.ts` | SUFFISANTE |
| NFR-004 | WP06 | `customer-message.spec.ts` | PARTIELLE : sans vrai fournisseur |
| NFR-005 | WP06, WP07, WP08 | `customer-messages.spec.ts` ; `i18n-translations.test.ts` | SUFFISANTE |

## Écarts de sécurité ouverts

| Point | Risque | Consigné | Test de borne |
|---|---|---|---|
| OP-N456 | Une API entièrement compromise fabrique la validation du superviseur. Accepté par le porteur le 29/12/2026 | ADR-475 | `tests_re_cash_correction.sql` |
| ADR-447 modifié | La liste fermée des annulations s'ouvre à `TOPUP_CASH`, sous preuve seulement. Décidé par le porteur | ADR-475 | `tests_re_cash_correction.sql` |
| OP-N463 | Un `409` révèle qu'une recharge d'un autre événement existe | POINTS_OUVERTS §23 | non : sans écriture |
| OP-N466 | L'alerte générale suit le dernier compte connecté au téléphone | POINTS_OUVERTS §23 | `customer-push.spec.ts` |

Aucun écart non consigné trouvé. Aucun faux en production : `notifier-production.spec.ts`.

## Notes
- Aucun envoi réel (WhatsApp, SMS, Firebase), aucun terminal réel, aucun essai de l'écran au navigateur pendant cette revue.
- OP-N467 (antérieur) retarde la clôture d'un événement : à traiter avant le pilote.
