# Notes d'architecture : mission back-office-appels-redevance-01M9ATR7

> État : **implémentée, revue terminée le 08/12/2026, acceptée non encore, non mergée**. ADR-328 et OP-N290 à OP-N295 (rapprochement en mission F, `INVOICED`, délai provisoire, relecture humaine) sont écrits dans la lane i et arrivent par la consolidation, cités sans être copiés.

## Composant(s) introduit(s) ou modifié(s) par cette mission
- Aucun conteneur nouveau. Trois modules de l'API : `stand-calls/` (terminal et superviseur), `royalty/`, `platform/closed-days/`.
- Quatre tables nouvelles en migrations additives `0112` à `0114` : `stand_call`, `royalty_line`, `royalty_contest_delay`, `closed_day` ; un déclencheur sur `event` ; fonctions `SECURITY DEFINER` ; droits en `post-roles.sql` section 20 et politiques nominatives de `cashless_platform`.
- Contrat : 19 opérations (7 appels, 9 redevance, 3 jours fermés), relais du back-office de 123 à 139 opérations (les trois du terminal n'y entrent pas) ; test de borne `MISSION_14I_OPERATIONS`.

## Décisions d'architecture prises dans cette mission

| Décision | Justification | Alternative envisagée |
|---|---|---|
| Table `royalty_line` séparée de `payout`, sans écriture, créance laissée ouverte (R-01) | `payout` est lié au grand livre ; le réutiliser relâcherait ses contraintes | payer par le versement existant (contraire à la décision du 08/12) |
| Ligne née au passage `CLOSED` par déclencheur SQL sur `event` (R-02) | toute voie de clôture est couverte ; montant définitif | à l'étape `PLATFORM_FEE` ; dans `status.service.apply` (contournable) |
| Une ligne naît aussi en mode `INVOICED` (R-03) | `platform_fee_mode` n'est lu par aucune étape de clôture ; la spec A-2 est amendée | corriger la clôture (hors périmètre) |
| Délai de contestation = durée maximale, table dédiée, échéance calculée à la lecture (R-04) | la plateforme ne peut pas écrire le niveau `OPERATOR` de la configuration ; pas d'ordonnanceur | réglage sur la fiche du prestataire ; mode par partenaire d'ADR-297 |
| Terminal : `@DeviceAuth`, appel courant cherché par le terminal du contexte (R-05) | aucun identifiant d'appel passé par le terminal | identifiant dans le chemin |
| Superviseur borné au rattachement `EVENT`, écritures refusées si l'événement est `CLOSED` (R-06) | même garde que la 14h ; renforce la fin de rôle | rôle sans borne de statut |

## Écarts de sécurité acceptés par le porteur le 08/12/2026, avant le code
1. **Première écriture du `SUPERVISOR`** (prendre et clore un appel de son événement, événement non `CLOSED`) et **nom du superviseur lu par le terminal** (DM `01M9AWA4NEG19K816FA7582SJ9`).
2. **Droit nouveau de la plateforme sur une table par prestataire** (`royalty_contest_delay`).
3. **Second chemin de « paiement » de la redevance sans écriture** (créance laissée ouverte, risque de double paiement jusqu'au rapprochement en mission F).
Renforcements prévus : écritures refusées sur événement `CLOSED` ; terminal sans point de vente refusé.
Contradictions signalées au plan : spec A-2 (fausse dans le code), spec A-5 (cascade de configuration), écart avec ADR-297 (la contestation suspend la validation), ADR-295 remplacé par un bandeau.

## Réalisé : écarts entre le plan et l'implémentation
| Écart | Plan | Implémentation | Effet sur la sécurité |
|---|---|---|---|
| `listRoyaltyLines` et `operator_id` | `interfaces-lots.md` : « ignoré » pour un `OPERATOR_ADMIN` | refusé en 422 (contrat `openapi.yaml`) ; `interfaces-lots.md` corrigé, le contrat prime (SPEC §0.3) | renforce |
| Spec, US1 scénario 6 | « ouvert » | l'annulation par le stand vaut aussi pour un appel pris en charge (data-model, FR-003, contrat) ; libellé de `spec.md` corrigé | neutre |
| Idempotence | `bo:` pour toutes les écritures de redevance et de jours fermés | `plt:` + `platform: true` pour la plateforme ; `bo:` pour `confirmRoyaltyPayment` et `contestRoyaltyLine` | neutre (`bo:` aurait fait refuser une écriture de plateforme) |
| Carte des écrans | SUP-01, SUP-02, PLT-07, PLT-08 | + entrée **BO-15** (vue du prestataire, `/royalty`) ; SUP-02 sans entrée de menu | neutre |
| Données de démonstration | non prévues | `tools/demo-data/seed-14i-demo.ts`, garde `seed-14i-guard.ts` (refus en production, base du lot) | renforce (règle 2) |

Constats mineurs de la revue, consignés et non corrigés : erreur de lecture de `listJurisdictionProfiles` non affichée sur PLT-08 ; pagination par décalage (et non par clé) des appels ; test C-006 léger ; dialogue de paiement maison (focus, touche Échap) ; minimum de 10 caractères jugé par l'API seule. WP07 rejeté une fois (« Contester » proposé sur une ligne `CONTESTED`, délai sans garde de droit), corrigé puis approuvé. Matrice `x-roles` et 9 balayages d'isolement verts sur la lane i. **Aucun écart de sécurité nouveau** hors ADR-328 (les trois écarts acceptés au plan).

## Sécurité et relecture humaine (règle 4)
À faire relire par une personne (l'agent qui écrit le code ne vaut pas relecture indépendante) : migrations `0112` à `0114`, `packages/ledger-sql/post-roles.sql` section 20 et politiques de `cashless_platform`, fonctions `SECURITY DEFINER`, déclencheur sur `event`, `apps/api/src/stand-calls/stand-calls.service.ts`, `apps/api/src/royalty/royalty.service.ts` et `royalty.controller.ts`, `apps/api/src/platform/closed-days/closed-days.controller.ts`, `tools/demo-data/seed-14i-demo.ts`, `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`.

## Lien avec la synthèse globale
Contribue à : `docs/04-architecture-diagram.md`, table « Décisions notables » (ligne de la mission 14i).

## Nécessaire pour cette mission ? Oui : trace les trois écarts de sécurité acceptés et les choix de modèle.
## Complet ? Oui, recalé sur l'implémentation (08/12/2026, après la revue) ; vue C4 non redessinée (aucun conteneur nouveau). Proposition de l'Agent, en attente de confirmation du porteur.
## Validé par : agent (proposition), à confirmer par le porteur
