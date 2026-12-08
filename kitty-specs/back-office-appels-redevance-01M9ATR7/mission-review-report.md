# Revue post-fusion, mission 14i `back-office-appels-redevance-01M9ATR7`

Squash `6aa5e3692` sur `feat/back-office-appels-redevance`. Revue faite le 08/12/2026 : lecture de code et de `git` seulement, aucune suite API, aucun pgTAP, aucun Jest lancé. Les suites n'ont donc pas été rejouées par cette revue : la matrice d'acceptation (`acceptance-matrix.json`, verdict global `pass`, vérifié par l'orchestrateur) sert de preuve d'exécution.

## Verdict : PASS WITH NOTES

Aucun constat BLOQUANT au sens de la règle 4 : les quatre écarts de l'ADR-328 sont consignés (POINTS_OUVERTS, ADR, report). Un test cité par l'ADR n'existe pas (constat M1) : il faut le créer ou corriger l'ADR. Les actions de sécurité vérifiées en lecture sont conformes.

## Constats par gravité

### Majeur

- **M1. Test de borne cité mais absent.** L'ADR-328 (« Test de borne ») cite « le bloc 14i de `apps/api/test/integration/invariants-cloture/consignation.spec.ts` (à tenir par les lots suivants) ». Ce fichier ne contient aucune occurrence de `14i`, `royalty` ni `stand_call`, et le squash ne le touche pas. L'écart n° 4 (redevance sans écriture) a pourtant un autre test réel (voir tableau), donc ce n'est pas bloquant, mais la référence de l'ADR est fausse. Action : soit ajouter le bloc, soit corriger l'ADR (`docs/DECISIONS_ADR.md`, ligne « Test de borne » d'ADR-328, vers la l. 6095) pour citer `royalty.spec.ts:348`.

### Mineur

- **m1. Défense en profondeur de la première écriture du SUPERVISOR.** `stand_call_take` et `stand_call_close` (`packages/ledger-sql/migrations/0112_stand_calls.sql:104-153`) sont `SECURITY DEFINER`, exécutables par `cashless_app` (`post-roles.sql:1359-1360`), et ne vérifient que le prestataire (`assert_tenant`) et l'événement non `CLOSED`. Le rattachement `SUPERVISOR`/`EVENT` et l'identité de la personne (`p_user`) ne sont contrôlés que par l'API (`apps/api/src/stand-calls/stand-calls.service.ts:46-49, 196-247`). Une faille de l'API ou une requête SQL arrivant avec le rôle applicatif permet donc de prendre ou clore un appel d'un autre événement du même prestataire, ou au nom d'une autre personne (`p_user` libre). C'est le risque (1) d'ADR-328, accepté, mais la base ne le borne pas au-delà du prestataire. À soumettre au porteur : option de passer l'événement autorisé en paramètre ou de relire `role_assignment` dans la fonction. Aucun test pgTAP ne prouve que la base refuse ce cas, et il n'y a pas de test qui échoue si la portée de la base s'élargit.
- **m2. Dépendance au rôle `SUPERVISOR` à la fin de rôle.** La garde « événement `CLOSED` » est le seul arrêt (la fin du rôle n'est que `revoked_at`, ADR-328). Testé (`stand-calls.spec.ts:430-455`).
- **m3. Rejeu d'une ligne `CONTESTED` échue.** `royalty_line_transition` (`0113_royalty_lines.sql:154-157`) remet `TO_VALIDATE` avant l'action ; l'API calcule la même chose à la lecture (`royalty.service.ts:29-38`). Cohérent, mais deux implémentations de la même règle : à garder alignées (test existant dans `tests_14i_royalty.sql` et `royalty.spec.ts`).
- **m4. Écart connu A-2/OP-N293.** Une ligne naît aussi pour un prestataire `INVOICED` (`0113_royalty_lines.sql:101-124`). Consigné (OP-N293), non corrigé ici, conforme à la spec amendée.
- **m5. `p_actor` non lié au contexte dans la base.** `royalty_line_transition` accepte n'importe quel `p_actor` non nul (`0113:138-141`) ; l'API le tire du jeton (`royalty.controller.ts:87, 113, 137, 163, 189`). Même nature que m1, limitée à `paid_by` (traçabilité).

### Information

- Fidélité spec vers code : FR-001 à FR-019, NFR-001 à NFR-003, C-001 à C-006 et SC-001 à SC-004 ont une preuve dans la matrice (tous `pass`) ; réauthentification (`@RequireRecentAuth`) présente sur les cinq actions de redevance et sur `setRoyaltyContestDelay` (`royalty.controller.ts:77, 103, 129, 155, 181, 222`). Rôles : plateforme `PLATFORM_ADMIN` seul pour valider/bloquer/débloquer/délai, `OPERATOR_ADMIN` pour confirmer/contester ; la base refuse l'inverse (`0113:144-149`).
- Aucune écriture au grand livre (NFR-002) : testé par comptage de `posting` et `journal_transaction` avant/après (`royalty.spec.ts:49, 212, 348`).
- C-006, aucun faux en production : garde du semis de démonstration `tools/demo-data/seed-14i-guard.ts`, test `apps/api/test/unit/tools/seed-14i-guard.spec.ts` (refus `NODE_ENV=production`, base hors dev/test, URL d'une autre base).
- Droits de la base : `cashless_app` n'a que `SELECT` sur les nouvelles tables (`post-roles.sql:1357-1358`), `closed_day` sans droit ; `cashless_platform` a des droits ciblés (`post-roles.sql:116-120`, colonne `days, updated_by, updated_at` seulement).
- Contrat : 19 opérations ajoutées, figées par `apps/api/test/unit/contracts/mission-14i-strip.ts` et `tools/contract-stability/contract-baseline.json`.

## Écarts de sécurité ouverts (règle 4)

| Écart (ADR-328) | Entrée POINTS_OUVERTS | ADR (risque, raison, mission qui le lève, condition) | Test qui échoue si la limite s'élargit | Report PROMPTS-A-ENVOYER / PRD |
|---|---|---|---|---|
| 1. Première écriture du `SUPERVISOR` (`takeStandCall`, `closeStandCall`), garde `CLOSED` qui renforce | OP-N290 | Oui : risque (1), raison, « aucune » mission, écart accepté | `apps/api/test/integration/backoffice-isolation-cases/stand-calls.cases.ts` (autre événement : 404), `stand-calls.spec.ts:418-455` (rôles, `CLOSED` : 403), matrice `x-roles` (`x-roles-cases/mission-14i.cases.ts`), `mission-14i-strip.ts`, `contract-baseline.json`. Manque : test de la base seule (voir m1) | Aucun report requis (aucune mission ne le lève) ; porté par OP-N290/N295. Pas de ligne dans `PROMPTS-A-ENVOYER.md` ni `PRD.md` : la règle 3 demande un report « pour la mission qui en hérite », or aucune ne l'hérite. Voir note 1 |
| 2. Nom du superviseur lu par le terminal (`taken_by_name`) | OP-N290 (même ligne) | Oui : risque (2), même ADR | `stand-calls.spec.ts:209-231` (champs exacts de la vue terminal, `taken_by_name` nul avant prise) et `:363, :408` (nom d'affichage seul) | Idem écart 1 |
| 3. Droit de la plateforme sur `royalty_contest_delay` (`setRoyaltyContestDelay`) | OP-N291 | Oui : risque (3), raison, aucune mission | Matrice `x-roles` (`PLATFORM_ADMIN` seul), `mission-14i-strip.ts`, `tests_14i_royalty.sql` (pgTAP, colonnes accordées), isolement `royalty.cases.ts` | Idem écart 1 |
| 4. Redevance sans écriture au grand livre, rapprochement reporté | OP-N292 (et OP-N293, OP-N294) | Oui : risque (4) double paiement, raison, mission F, condition « un test qui refuse deux paiements » | `apps/api/test/integration/royalty/royalty.spec.ts:49, 212, 348` (posting et journal_transaction inchangés, NFR-002). Test d'ADR cité `consignation.spec.ts` absent (M1) | Oui : `PROMPTS-A-ENVOYER.md` (encadré « Hérité de la 14i », mission F) et `PRD.md` (puce F) |

Note 1. Les écarts 1 à 3 n'ont aucune mission qui les lève : le report vers une mission n'a pas d'objet. La revue ne le tient pas pour bloquant, mais le porteur peut vouloir exiger une ligne dans `PRD.md` (périmètre des rôles) ; à trancher.

Constat transversal : OP-N294 (délai de 15 jours provisoire) est une valeur à confirmer, pas un écart de sécurité.

## Fichiers à faire relire par une personne

- `packages/ledger-sql/migrations/0112_stand_calls.sql` (fonctions DEFINER, première écriture du superviseur)
- `packages/ledger-sql/migrations/0113_royalty_lines.sql` (déclencheur sur `event`, fonction DEFINER à deux rôles, montants figés)
- `packages/ledger-sql/migrations/0114_closed_days.sql`
- `packages/ledger-sql/post-roles.sql` (l. 116-145 et § 20, l. 1350-1364 : droits de la base)
- `tools/contract-stability/contract-baseline.json`, `tools/contract-stability/x-roles/roles.json`
- `apps/api/src/stand-calls/stand-calls.service.ts` (périmètre du superviseur, `writeScope`)
- `apps/api/src/royalty/royalty.service.ts` et `royalty.controller.ts` (transitions, délai, rôle de base)
- `apps/api/src/platform/closed-days/` (droit de la plateforme, ISO 3166)
- Aucune cryptographie ni nouvelle authentification dans la mission (A-6).

## Hash du commit

Voir `git log -1` du commit `docs(14i): revue post-fusion` (reporté dans le message de retour).
