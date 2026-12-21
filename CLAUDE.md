# Instructions projet — Cashless Platform (système cashless multi-tenant)

Ce projet suit une méthodologie de documentation continue décrite dans
`docs/00-README-onboarding.md`. Les réglages de comportement (quel outil de
diagramme utiliser, forme des docs de mission, logique des mises à jour) sont
dans `.docmeta/` — à consulter/éditer si le comportement doit être ajusté.

Ce projet dispose aussi d'un skill `spec-kitty-docs-maintain` (dans
`.claude/skills/`) qui doit se déclencher automatiquement dès qu'une mission
franchit un jalon clé (plan finalisé, review terminée, acceptée, mergée) pour
maintenir la documentation à jour.

**Important, quel que soit le skill ou la méthode que tu utilises pour piloter
une mission** : ce déclenchement automatique est fiable si tu utilises les
slash-commands (`/spec-kitty.plan`, `/spec-kitty.review`). Si tu pilotes la
mission autrement — boucle CLI bas niveau (`spec-kitty agent action
implement/review`, `spec-kitty accept`, `spec-kitty merge`) ou un autre skill
d'orchestration (ex: `spec-kitty-implement-review`) — **rien ne garantit que
`spec-kitty-docs-maintain` se déclenche tout seul**. Dans ce cas, invoque-le
toi-même explicitement juste après le jalon "plan finalisé" et juste après le
jalon "review terminée", avant `spec-kitty accept`/`spec-kitty merge`. C'est
une défaillance déjà observée sur ce type de projet : une mission menée en
boucle CLI, correctement implémentée et mergée, mais dont la documentation
n'a jamais été mise à jour parce que le déclencheur automatique n'a
littéralement jamais eu l'occasion de s'activer.

Si tu n'es pas certain que la doc d'une mission a déjà été traitée, vérifie la
section "Journal des mises à jour" de `docs/06-docs-status.md` plutôt que de
supposer — et si une mission apparaît acceptée ou mergée côté Spec Kitty sans
ligne "Résultat: Mis à jour" correspondante pour son jalon post-review,
traite-la comme en retard de documentation et rattrape l'addendum
immédiatement.

## Nouveau cas d'usage évoqué en conversation, avant même une mission

Tout ce qui précède couvre la chaîne une fois une mission déjà lancée
(specify→plan→tasks→implement→review→accept→merge). **Il existe une étape
encore plus en amont, non couverte par les déclencheurs habituels** : quand
l'utilisateur propose, au fil de la conversation, un nouveau besoin
fonctionnel susceptible de devenir une mission — avant tout `/spec-kitty.specify`,
donc avant qu'aucune commande Spec Kitty n'ait encore été exécutée pour ce
besoin.

**Dès qu'un tel besoin est identifié comme suffisamment concret pour devenir
une mission**, avant ou au moment du `/spec-kitty.specify` correspondant, fais
les deux mises à jour suivantes **dans le même geste**, pas après coup :
1. Ajoute une nouvelle entrée à `PROMPTS-A-ENVOYER.md` (section "Mission N"
   dupliquée depuis le modèle en fin de fichier), avec les commandes réelles
   déjà rédigées comme pour les missions du découpage initial.
2. Enrichis la section correspondante de `PRD.md` (périmètre fonctionnel,
   flux critiques, etc.) avec ce nouveau besoin, pour que `PRD.md` reste la
   source de vérité du besoin plutôt qu'un instantané figé du jour de
   l'initialisation.

Ne compte pas sur un audit ultérieur pour rattraper ça : un besoin décidé en
conversation et jamais reporté dans `PROMPTS-A-ENVOYER.md`/`PRD.md` reste
invisible à toute vérification de cohérence basée sur ces fichiers, y compris
l'audit périodique de `spec-kitty-docs-maintain`, qui compare l'état réel des
missions à la documentation mais ne peut pas détecter une mission qui n'a
jamais été consignée nulle part avant son lancement.

## Écarts qui affaiblissent la sécurité (règle du porteur, 13/10/2026)

Vaut pour toutes les missions, quel que soit le degré d'autonomie accordé par ailleurs :

1. **Jamais en silence.** Tout écart au plan ou à la spécification qui affaiblit la sécurité (droit plus large, contrôle
   retiré ou reporté, secret plus exposé, faux ou bouchon gardé plus longtemps que prévu) est soumis au porteur **avant
   d'être codé**, avec le risque et les options. S'arrêter sur ce point et attendre sa réponse ; continuer le reste.
   Un écart qui renforce la sécurité se fait, puis se consigne.
2. **Aucun faux en production.** Un faux (serveur d'identité, KMS, terminal, festivalier…) fait refuser le démarrage en
   configuration de production, et un test le prouve.
3. **Dette nommée.** Chaque écart accepté a une entrée dans `docs/POINTS_OUVERTS.md` et un ADR dans
   `docs/DECISIONS_ADR.md` (risque, raison, mission qui le lève, condition de levée), un test qui échoue si la limite
   s'élargit, et un report dans `PROMPTS-A-ENVOYER.md` et `PRD.md` pour la mission qui en hérite.
4. **Revue.** La revue post-fusion liste les écarts de sécurité ouverts ; un écart non consigné est un constat bloquant.
   Signaler au porteur les fichiers à faire relire par une personne (clés, droits de la base, cryptographie) : l'agent
   qui a écrit le code ne vaut pas relecture indépendante.

## Sources normatives du projet

Avant toute mission, lire `README.md` (kit de départ, à la racine) puis `docs/SPECIFICATION.md`. En cas de
contradiction, appliquer la règle de priorité de `SPECIFICATION.md` §0.3 (**SPECIFICATION > tests exécutables > schéma
réel, c'est-à-dire le résultat des migrations (ADR-400), `openapi.yaml`, `sync_protocol.md` > `PRD.md`**, ADR-411 du
21/12/2026) et signaler la contradiction, sans choisir en silence. Un test, une migration ou un contrat qui contredit la
SPEC est en défaut : l'aligner sur elle en citant l'ADR de la règle et ADR-411 ; une règle « à coder » reste un écart connu
jusqu'à la mission qui la porte ; un alignement qui affaiblit la sécurité reste soumis au porteur avant d'être codé. Un
ADR « Acceptée » postérieur au schéma prime sur lui : le schéma en retard est un défaut, corrigé par une migration qui
cite l'ADR (ADR-394). Un ADR « Proposée » n'a aucun rang ; les ADR-243 à 306 (SPEC 2.0) sont triés par l'ADR-408 (en
vigueur, portés par une mission ou abandonnés). Une règle marquée « à coder » dans la SPEC est décidée mais pas encore
dans le code. Ne jamais modifier les fichiers `.sql` générés de
`packages/ledger-sql/` : modifier les générateurs (`gen_tests.py`, `gen_golden.py`) ou `scenario_reference.json`.

## Erreurs répétées des agents et ce qui les empêche (skill `/correct`)

Tenu à jour à chaque correction du porteur : corriger l'erreur au plus haut niveau possible (architecture, typage,
lint ou CI, test), et n'écrire ici une consigne seule que pour un jugement. Retirer une ligne quand l'erreur devient
impossible.

| Règle | Ce qui la fait respecter |
|---|---|
| Les tests de l'API visent la base du lot, jamais `cashless_test` en silence | `apps/api/test/support/db.ts` déduit toutes les URL de `PGDATABASE` (comme `reset-db.sh`) et refuse au chargement une `DATABASE_URL_*` vers une autre base ; test `apps/api/test/unit/test-database.spec.ts` |
| Tout code de `ProblemCode` ajouté au contrat a un message fr et en | `satisfies` dans `apps/api/src/http/language.ts` : le typecheck de l'API échoue |
| Les balayages d'isolement ne cassent pas quand le contrat gagne des opérations | **Consigne seule** (listes d'exclusion à la main : `MISSION_11B_OPERATIONS`, `OPERATOR_CONSOLE_OPERATIONS`) ; à remplacer par une source unique après la 14f |
| Lire le code de sortie du typecheck, jamais à travers `\| tail` | **Consigne seule** (fiches de passation) |
| `align-lane.sh <lettre>` avant `move-task`, sans `--force` | **Consigne seule** (fiches de passation), outil `docs/passation-bo14f/scripts/align-lane.sh` |
| Tout texte nouveau du back-office arrive en fr, en, es, it et pt | `test/ui/i18n-translations.test.ts` et `npm run i18n:status -w @cashless/back-office` échouent sur toute clé manquante en en, es, it ou pt, sans dette tolérée (cliquet et `i18n-dette.json` supprimés à la consolidation de la 14k, 09/12/2026) ; `test/ui/i18n-complete.test.ts` complète |
| Un échec du Jest parallèle de la CI locale n'est pas pris pour une régression, ni relancé à la main | `tools/ci/local.mjs` rejoue lui-même chaque suite rouge, seule, en série, sur une base recréée et avec l'environnement du workflow (`suitesEnEchec`, `jestEnParallele`) ; test `tools/ci/local.test.mjs`. À la main, `apps/api/test/support/db.ts` vise la base de dev (5433) |
| Une commande Bash avec `"`, `$(` ou accent grave n'est pas cassée par le chien de garde | Hook local `.claude/hooks/garde-duree.py` : résumé réduit à des caractères inertes ; test `.claude/hooks/test_garde_duree.py` (commandes réelles du 10/12/2026) |
| Aucune commande d'agent ne reste bloquée des heures sans qu'on le sache | Hook local `.claude/hooks/garde-duree.py` (non versionné, `.claude/settings.json`) : arrêt du groupe de processus après 45 min ; pour attendre un résultat, Monitor et non une boucle `until … sleep` |
