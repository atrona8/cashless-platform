# Cas d'usage : mission back-office-appels-redevance-01M9ATR7

> État : **implémentée, revue terminée (9 lots approuvés le 08/12/2026), acceptée non encore, non mergée**, mission 14i (plan `10e363074`, artefacts `787040a24`), empilée sur la 14h (PR #48 non fusionnée). Code réuni dans la lane i (pas encore sur la branche feat). Neuf décisions du porteur (DM) : 5 au specify, 4 au plan. **Écarts de sécurité acceptés par le porteur le 08/12/2026, avant le code** : première écriture du `SUPERVISOR`, nom du superviseur lu par le terminal, droit nouveau de la plateforme sur une table par prestataire, second chemin de « paiement » de la redevance sans écriture. ADR-328 et OP-N290 à OP-N295 : écrits dans la lane i, arrivent par la consolidation, cités sans être copiés. Aucun écart de sécurité nouveau n'a été trouvé à la revue.

## Cas d'usage propres à cette mission

![Cas d'usage des appels des stands, de la redevance et des jours fermés](diagrams/usecase-back-office-appels-redevance.png)

Sources : [`usecase-back-office-appels-redevance.excalidraw`](diagrams/usecase-back-office-appels-redevance.excalidraw), [`.svg`](diagrams/usecase-back-office-appels-redevance.svg), générés par [`diagrams/generate.py`](diagrams/generate.py).

| Cas d'usage | Acteurs | Règle prévue | Opérations |
|---|---|---|---|
| Appeler le superviseur et lire l'état (US1) | terminal d'un stand | motif d'une liste fermée, texte de 140 caractères au plus ; un seul appel ouvert par terminal ; terminal sans point de vente ou événement non `LIVE` : refusé ; le terminal lit l'état et le nom du superviseur, et annule tant que l'appel n'est pas clos (ouvert ou pris en charge) | `createStandCall`, `getCurrentStandCall`, `cancelStandCall` |
| Prendre en charge et clore un appel (US1, SUP-01, SUP-02) | superviseur (lecture : organisateur, prestataire) | appels de son événement, en attente en tête ; prise déjà faite : 409 avec nom et heure ; seul celui qui a pris clôt ; événement `CLOSED` : refusé ; hors rattachement : 404 | `listEventStandCalls`, `getStandCall`, `takeStandCall`, `closeStandCall` |
| Valider, bloquer ou débloquer la redevance (US2, PLT-07) | administrateur de la plateforme | une ligne par événement clôturé, montant figé tiré des écritures ; motif de blocage obligatoire visible du prestataire ; réauthentification et audit ; aucune écriture comptable | `listRoyaltyLines`, `getRoyaltyLine`, `validateRoyaltyLine`, `blockRoyaltyLine`, `unblockRoyaltyLine` |
| Confirmer le paiement ou contester (US3) | administrateur du prestataire | confirme un virement fait hors système (ligne « à payer ») ; conteste avec un motif tant que la ligne n'est pas payée ni bloquée ; la plateforme valide avec une note ou bloque ; échéance calculée à la lecture, 15 jours par défaut (provisoire) | `confirmRoyaltyPayment`, `contestRoyaltyLine`, `getRoyaltyContestDelay`, `setRoyaltyContestDelay` |
| Tenir les jours fermés par pays (US4, PLT-08) | administrateur de la plateforme | week-ends, fériés fixes, fêtes variables datées ; doublon refusé ; bandeau si l'année n'a pas de fête variable ; aucun effet sur les versements avant la mission F | `listClosedDays`, `addClosedDay`, `removeClosedDay` |

## Réalisé : écrans servis
SUP-01 (liste des appels ajoutée), SUP-02 (`/supervision/calls/[callId]`, sans entrée de menu), PLT-07 (`/platform/royalty`, avec le délai de contestation), PLT-08 (`/platform/closed-days`) et **BO-15 « Redevance de la plateforme (vue du prestataire) »** (`/royalty`, entrée de menu OPE n° 26, hors maquette : confirmer le paiement ou contester). Carte des écrans : 61 servis, 13 partiels, 15 manquants. Textes dans les cinq langues. Données de démonstration : `tools/demo-data/seed-14i-demo.ts`, gardées par `seed-14i-guard.ts` (refus en production).

## Lien avec la synthèse globale
Contribue à : `docs/02-use-case-diagram.md`, domaines « Administration et exploitation » et « Argent et clôture » (complément de détail, aucun cas d'usage nouveau au niveau global).

## Nécessaire pour cette mission ? Oui : la mission introduit quatre profils d'action nouveaux (terminal, superviseur, plateforme, prestataire) sur des écrans aujourd'hui « manquants ».
## Complet ? Oui, recalé sur l'implémentation (08/12/2026, après la revue) : cinq cas d'usage livrés, 19 opérations, cinq écrans servis dont BO-15 non prévu au plan. Proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : agent (proposition), à confirmer par le porteur
