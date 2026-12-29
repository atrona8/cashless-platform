# Rapport de revue : `alignement-spec-01MAR4RK`

**Mission** : AL, alignement du code sur la SPEC, 23 lots terminés
**Date** : 2026-12-29
**Base** : `9dc17e226` (`main`) ; **consolidation** : `c3ddc118e`, locale ; **tête relue** : `dfd3f55e3` ; **pas encore dans `main`**
**Relecteur** : l'agent qui a orchestré la mission. Ce n'est ni une relecture indépendante, ni la relecture par une personne, qui
reste à faire.
**Verdict** : **PASS WITH NOTES** pour la conformité du code à la spécification. **La mise en production reste bloquée** par les
points marqués plus bas.

## Déroulé

Lecture de la spécification, de l'historique des relectures et des changements depuis la base : migrations `0150` à `0164`,
droits (`post-roles.sql`), processus des clés, frais d'activation, notifications refusées, compte SMS, relevés. Le reste
(écrans du back-office, tests, une partie de l'API) a été contrôlé par recherches et par les outils, pas lu ligne à ligne.

Relectures des lots : WP08 a été rejeté deux fois, onze autres lots une fois ; aucun trois fois. Aucune approbation n'a été forcée :
les passages `--force` sont des renvois en correction ou des reprises de relecture.

## Vérifications

| Contrôle | Résultat |
|---|---|
| Code consolidé comparé à la version testée `3d3347508` | Identique, hors `docs`, `kitty-specs` et `PROMPTS-A-ENVOYER.md` |
| Types, lint, contrat, stabilité du contrat, décision de base | Code 0, rejoués après la consolidation (`c42007799`) |
| Registre des règles et consignation | 415 tests verts, rejoués après la consolidation |
| Suites avec base de données, back-office, latence | **Non rejouées après la consolidation** ; batterie du 29/12/2026 sur `3d3347508` (`docs/passation-AL/preuves.md`) |
| Migrations antérieures à `0150`, `scenario_reference.json` | Aucune modification |
| Tests | Aucun `.only` ni `.skip` ajouté |
| Contournements de types ou de lint | Deux `@ts-expect-error` voulus (ADR-440), aucun autre |
| Opérations ajoutées au contrat (5) | Toutes servies par l'API et citées par des tests ou le back-office |
| Code sans appelant | Aucun nouveau fichier de `src` sans importeur |

### Portes du modèle Spec Kitty

- **1 (contrat), 2 (architecture), 3 (bout en bout entre dépôts)** : ces suites sont celles du dépôt de Spec Kitty ; non applicables.
  Équivalents joués ici : contrôles du contrat, types et lint.
- **4 (matrice des tickets)** : sans objet. `spec.md` ne cite aucun ticket, seulement la PR #86 (vocabulaire).

## Trace des exigences

Les fichiers cités existent tous. « Suffisante » reprend la matrice d'acceptation (tests rejoués avant l'acceptation) ; les règles
vérifiées par mutation sont listées dans `preuves.md`. Cette revue n'a pas refait de mutation.

| Exigence | Résumé | Lots | Preuves | Portée |
|---|---|---|---|---|
| FR-001 | La SPEC est corrigée là où le code est juste (AL-032, 044, 045, 050, 062, 073, 079, 087, 098, 101) et AL-043 et AL-060 sont relues. | WP01, WP05, WP06, WP20, WP22, WP23 | `SPECIFICATION.md` ; `DECISIONS_ADR.md` ; `test_analyse_mesures.py` | PARTIELLE : exigence de texte, sans test du texte |
| FR-002 | Chaque alignement qui affaiblit la sécurité a son point ouvert, son ADR et son test de limite. | WP01, WP10, WP19 | `POINTS_OUVERTS.md` ; `DECISIONS_ADR.md` ; `consignation.spec.ts` ; `tests_al_anomaly_resolution.sql` ; `tests_al_sms_policy.sql` ; `tests_al_rejected_body.sql` ; `tests_al_terminate.sql` | PARTIELLE : « écrit avant le code » non vérifiable par un test |
| FR-003 | La résolution d'un écart en attente est demandée et validée par deux administrateurs du prestataire, pour que l'événement puisse se clore. | WP07, WP08 | `anomaly-resolution-api.spec.ts` ; `anomaly-resolution.spec.ts` ; `anomaly-resolution-closing.spec.ts` | SUFFISANTE |
| FR-004 | Un ajustement n'est admis que pour une vente arrivée trop tard ou une indemnisation du commerçant. | WP07, WP08, WP14 | `tests_al_anomaly_resolution.sql` ; `anomaly-resolution.spec.ts` ; `anomaly-resolution-api.spec.ts` | SUFFISANTE |
| FR-005 | La base refuse toute écriture manuelle qui crédite un portefeuille, le débite hors vente tardive ou au-delà du solde, dépasse l'écart ou répète une résolution. | WP07, WP19 | `tests_al_anomaly_resolution.sql` ; `tests_al_resolution_compensation.sql` ; `anomaly-resolution.spec.ts` | SUFFISANTE |
| FR-006 | Le back-office permet de demander, suivre et valider les écritures manuelles en cinq langues. | WP09 | `anomaly-resolution.test.tsx` ; `i18n-translations.test.ts` ; `i18n-complete.test.ts` | SUFFISANTE, sur composants, pas au navigateur |
| FR-007 | Toute règle de frais que le système n'applique pas est refusée. | WP05 | `fee-rules-applied.spec.ts` ; `fee-rules-concurrency.spec.ts` | SUFFISANTE |
| FR-008 | Chaque vente et recharge garde sa version de configuration, et chaque ligne de frais sa règle. | WP05 | `tests_al_config_version.sql` ; `config-version-snapshot.spec.ts` ; `config-version-backfill-rls.spec.ts` | SUFFISANTE |
| FR-009 | Une version de profil de législation ne prend jamais effet avant le jour de sa création. | WP06 | `tests_al_jurisdiction_psp.sql` | SUFFISANTE |
| FR-010 | Un compte de PSP qui passe du mauvais côté est signalé. | WP06 | `tests_al_jurisdiction_psp.sql` ; `controls-alerts.spec.ts` | SUFFISANTE |
| FR-011 | La casse est partagée selon le contrat, même quand le pays l'attribue au prestataire. | WP06 | `breakage.spec.ts` ; `calculators.spec.ts` | SUFFISANTE |
| FR-012 | Une restitution au guichet n'écrit plus de casse pendant le règlement. | WP06 | `status-matrix.spec.ts` ; `release-breakage.spec.ts` | SUFFISANTE |
| FR-013 | Un responsable habilite ou retire un vendeur point de vente par point de vente. | WP10 | `vendor-pos-access.spec.ts` ; `vendor-cap.spec.ts` ; `tests_al_vendor_pos_access.sql` | SUFFISANTE |
| FR-014 | Sessions, ventes, annulations, QR et opérations hors ligne vérifient l'habilitation. | WP10 | `vendor-pos-access.spec.ts` ; `tests_al_vendor_pos_access.sql` | SUFFISANTE |
| FR-015 | Les habilitations se règlent au back-office en cinq langues. | WP11 | `vendors-pos-access.test.tsx` ; `i18n-translations.test.ts` ; `i18n-complete.test.ts` | SUFFISANTE, sur composants, pas au navigateur |
| FR-016 | Un agent sans téléphone ne peut pas identifier, une révocation exige une demande approuvée et un plafond exige une date. | WP03 | `tests_al_identity_guards.sql` ; `create.spec.ts` ; `revoke.spec.ts` | SUFFISANTE |
| FR-017 | Toutes les vues appliquent les droits de celui qui lit, sans exposer de secret. | WP04 | `tests_al_security_invoker.sql` | SUFFISANTE |
| FR-018 | La base refuse un grand livre émis par un autre que la plateforme et l'ancien champ d'émetteur disparaît. | WP03 | `tests_al_identity_guards.sql` ; `tests_configuration.sql` | SUFFISANTE |
| FR-019 | La destruction d'une clé désactivée et sans bracelet en service est programmée à 30 jours. | WP12 | `keys.spec.ts` ; `key-destruction-boundary.spec.ts` ; `aws-kms.spec.ts` | PARTIELLE : KMS simulé, aucun appel AWS réel |
| FR-020 | La production refuse de démarrer sans région déclarée ou avec plus de 10 demandes de code par adresse et par heure. | WP12 | `config.spec.ts` ; `production-guard.spec.ts` ; `kms-module.spec.ts` | SUFFISANTE |
| FR-021 | La base connaît toutes les actions à deux personnes du contrat et refuse un parent du mauvais type. | WP03 | `tests_al_identity_guards.sql` ; `approval-actions-check.spec.ts` ; `party-parent-concurrency.spec.ts` | SUFFISANTE |
| FR-022 | Un QR de paiement dure toujours 60 s. | WP02 | `merchant-qr.spec.ts` ; `mission-al-contract.spec.ts` | SUFFISANTE |
| FR-023 | Le contrat ne prête plus à la passerelle, reportée en V2, des accès qu'elle n'a pas. | WP02 | `mission-al-contract.spec.ts` ; `openapi.yaml` | SUFFISANTE |
| FR-024 | Le prestataire utilise son propre compte SMS quand la plateforme le permet. | WP13 | `sms-operator.spec.ts` ; `sms-policy-dispatch.spec.ts` ; `tests_al_sms_policy.sql` ; `own-sms-account.test.tsx` ; `sms-withdrawn.test.tsx` ; `sms-policy.test.tsx` | PARTIELLE : aucun envoi SMS réel |
| FR-025 | Le contenu d'une notification refusée est gardé 30 jours, borné et masqué. | WP14 | `rejections.spec.ts` ; `rejected-body-mask.spec.ts` ; `tests_al_rejected_body.sql` | SUFFISANTE |
| FR-026 | La surveillance coupe les transactions applicatives ouvertes depuis plus de 60 s. | WP15 | `controls-terminate.spec.ts` ; `controls-terminate-schema-owner.spec.ts` ; `tests_al_terminate.sql` | PARTIELLE : droits non essayés sur une base managée |
| FR-027 | Le commerçant lit ses ventes par article et par taux de taxe. | WP16 | `merchant-article-statement.spec.ts` ; `merchant-article-access.spec.ts` ; `heavy-statement-limit.spec.ts` ; `reversal-commission.spec.ts` ; `chunked-csv.spec.ts` ; `merchant-article-statement.test.tsx` | SUFFISANTE |
| FR-028 | Le bracelet s'active à la première recharge quand l'événement le permet. | WP17 | `desk-topup-first.spec.ts` | SUFFISANTE |
| FR-029 | Un essai automatique coupe 10 terminaux pendant 30 minutes sans doublon ni écart inexpliqué. | WP18 | `outage.spec.ts` ; `reversal-lock-order.spec.ts` | PARTIELLE : terminaux et durée simulés |
| FR-030 | Un registre relie chaque règle alignée au test qui la protège. | WP19 | `registre-regles-tests.md` ; `rules-register.spec.ts` | PARTIELLE : le test vérifie l'existence des fichiers cités, pas leur portée |
| FR-031 | Une note prête à envoyer aux équipes clientes, que le porteur décide d'envoyer. | WP02 | `equipe-terminal-mission-AL.md` ; `equipe-festivalier-mission-AL.md` | PARTIELLE : texte relu, notes non envoyées |
| FR-032 | Les frais d'activation et la caution sur solde sont pris sur le premier crédit payé, et un crédit trop faible est refusé. | WP20 | `tests_al_activation_fee.sql` ; `desk.spec.ts` ; `psp.spec.ts` ; `rules.spec.ts` ; `concurrency.spec.ts` ; `cap-http.spec.ts` ; `cap-concurrency.spec.ts` ; `event-creation.spec.ts` ; `first-credit-over-cap.test.ts` | SUFFISANTE ; voir N1 |
| FR-033 | La base refuse une même clé de bracelets pour deux prestataires. | WP21 | `tests_al_key_single_operator.sql` ; `key-single-operator.spec.ts` | SUFFISANTE |
| FR-034 | La base refuse une annulation qui n'est pas l'inverse exact de l'écriture d'origine. | WP22 | `tests_al_reversal_mirror.sql` ; `tests_al_reversal_other_session.sql` ; `stale-count.spec.ts` ; `reversal-commission.spec.ts` | SUFFISANTE |
| FR-035 | La base refuse une écriture de versement sans l'ordre et les personnes correspondants. | WP23 | `tests_al_payout_entry.sql` ; `payout-entry-guard.spec.ts` | SUFFISANTE |

Exigences non fonctionnelles : tenues selon `preuves.md`. La latence (NFR-002) n'est mesurée que sur un poste local.
SC-007 (aucun secret exposé) n'est prouvé que sur les surfaces ajoutées, sans balayage global.
C-003 (test écrit avant le code) n'est pas vérifiable après consolidation.

## Constats

### N1, consigné par cette revue (faible)

La matrice d'acceptation (FR-032) demandait de consigner un manque ; il ne figurait pas dans `docs/POINTS_OUVERTS.md`. L'unicité de la
règle de frais d'activation d'un événement et la garde du plafond anonyme (`0160`) ne visent que les règles sans date de fin : une
règle insérée directement en base avec une date de fin leur échappe. Aucune route de l'API n'en insère. Ajouté à **OP-N422**, dont la
levée proposée (unicité tenue en base) le couvre.

**Aucun autre défaut non consigné, ni affaiblissement de sécurité non consigné, n'a été trouvé dans ce qui a été lu.**

### Échecs silencieux examinés

Quatre `catch` sans variable ajoutés à l'API, tous voulus : journal d'alerte en panne (le compte en base reste), segment d'URL
illisible (traité comme un compte inconnu), processus sans la route des notifications, panne de lecture d'un compte (contenu rangé
avec les inconnus). Aucun ne change une écriture d'argent ni une réponse à l'appelant.

## Écarts de sécurité ouverts (consignés)

| Point | Sujet | Production |
|---|---|---|
| OP-N407 | Écriture manuelle au grand livre par deux administrateurs du prestataire | Bloquée jusqu'à relecture par une personne |
| OP-N408 | Secret SMS saisi par le prestataire, scellé sans KMS | Bloquée jusqu'à relecture par une personne |
| OP-N409, OP-N429 | Contenu des notifications refusées gardé 64 Ko et 30 jours ; bornes incomplètes | Bloquée jusqu'à relecture et avis du juriste |
| OP-N410 | Droit de couper la session d'un autre rôle | Bloquée jusqu'à relecture par une personne |
| OP-N412 | Lecture `kms:DescribeKey` par le processus des clés | Bloquée jusqu'à relecture par une personne |
| OP-N414 | Le propriétaire des tables peut dater un profil du passé | Bloquée jusqu'à relecture par une personne |
| OP-N417 | Contre-passation, corrigée par `0163` | Bloquée jusqu'à relecture par une personne |
| OP-N420 | Versement sans ordre, corrigé par `0164` ; trois limites | Bloquée jusqu'à relecture par une personne |
| OP-N421 | Forme des autres écritures non contrôlée | Blocage proposé, à confirmer par le porteur |
| OP-N430 | Recharge en espèces erronée sans correction | Blocage proposé, à confirmer par le porteur |
| OP-N434 | Propriétaire de la base sans droits étendus | **Bloquée** jusqu'à un essai sur l'instance cible |

## Autres points ouverts

OP-N411, N415, N416, N418, N419, N422 à N428, N431 à N433 et N435 : voir `docs/POINTS_OUVERTS.md`. Leurs conditions de levée sont
proposées et restent à confirmer par le porteur.

## Ce que cette revue ne prouve pas

- Aucun essai dans un vrai navigateur ni à 390 px (OP-N433).
- Aucun essai avec un vrai KMS, PSP, fournisseur SMS ou RDS.
- La CI de GitHub n'a pas tourné sur cette version.
- Les notes aux équipes des applications sont écrites, non envoyées : accord du porteur attendu.

## À faire relire par une personne

Liste ordonnée : `docs/passation-AL/relecture-humaine.md`, priorité P1 d'abord (argent, droits de la base, clés).

## Rétrospective

`retrospective.yaml` existe dans le dossier de la mission. Restent `spec-kitty retrospect summary`, puis
`spec-kitty agent retrospect synthesize --mission alignement-spec-01MAR4RK` (à blanc par défaut) pour lire les propositions.
