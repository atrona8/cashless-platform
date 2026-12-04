---
work_package_id: WP13
title: Consignation de la sécurité (ADR-317, levées d'ADR-310 et ADR-312, points ouverts, pile)
dependencies: [WP01, WP02, WP03, WP04]
requirement_refs:
- C-004
- SC-005
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
subtasks: [T048, T049, T050]
phase: Phase 3 - Démonstration et consignation
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/
create_intent: []
execution_mode: planning_artifact
model: sonnet
owned_files:
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- docs/08-pile-logicielle.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP13 — Consignation de la sécurité

`<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-ecritures-01M90MS5`, `<R>` = racine du dépôt.

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §6 (ligne WP13) ; `<M>/plan.md` (tableau « Charter Check », règle 3) ; `<M>/research.md` R-01 à
  R-06 ; `<M>/spec.md` : C-004, SC-005 ;
- `docs/DECISIONS_ADR.md` : ADR-310 et ADR-312 (chercher `## ADR-310`, `## ADR-312`) et la **dernière** ADR du fichier
  (pour le format et pour confirmer que 317 est libre) ; `docs/POINTS_OUVERTS.md` : OP-N230 et OP-N232 ;
  `docs/08-pile-logicielle.md` : §2 ;
- **le code réel et les tests livrés par WP01 à WP04**, tels que fusionnés dans la lane : `<A>/src/server/session/**`,
  `<A>/src/server/auth/{client-ip,pending-login,reauth}.ts`, `<A>/src/app/auth/{callback,reauth}/**`,
  `<A>/src/middleware.ts`, `<A>/src/server/security/csp.ts`, `<A>/src/server/bff/**`, `<A>/src/lib/api/use-write.ts`,
  `<A>/src/server/config.ts` et leurs fichiers de test, ainsi que les notes de ces quatre lots.

## Objective

Consigner, après leur approbation, ce que WP01 à WP04 ont réellement livré : une ADR nouvelle (ADR-317), la levée
ou le resserrement des écarts nommés (ADR-310, ADR-312, OP-N230, OP-N232) avec les tests qui les épinglent, et la
mise à jour du document de pile. **Ce lot n'écrit que des documents** (`planning_artifact`) et s'écrit **après**
l'approbation de WP01 à WP04, en lisant leur code et leurs tests : rien n'est consigné qui n'est pas dans le code
fusionné. Il n'y a pas de code applicatif, pas de commande de test à lancer.

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP01,
  WP02, WP03 et WP04 : ne démarrer qu'une fois les quatre approuvés ; fusionner leurs branches dans la lane (script de
  la fiche commune) pour lire le code réel.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP13 --agent claude --mission back-office-ecritures-01M90MS5`.
- Ne modifier **que** les trois fichiers de `owned_files`. `PROMPTS-A-ENVOYER.md` et `PRD.md` ne sont pas dans ce
  lot : si la règle 3 demande un report pour une mission héritière, le signaler à l'orchestrateur dans la note.

## Subtask T048 — ADR-317, levée d'ADR-310 et d'ADR-312 [P]

- **But** : `docs/DECISIONS_ADR.md`.
- **ADR-317** (même gabarit que ADR-312 : statut, contexte, décision, risque, raison, mission, fichiers à relire) :
  « Back-office : sessions en base chiffrées, authentification récente, plafond par adresse, CSP à nonce ». Elle
  décrit, **d'après le code lu** : sessions dans `cashless_bo` (rôle `cashless_bo_app`, droits limités à deux
  tables), jetons chiffrés AES-256-GCM avec l'identifiant haché en données associées, clés `BO_SESSION_KEYS` avec
  rotation ; durée absolue 12 h et inactivité 30 min ; authentification récente 5 min (`auth_time` obligatoire,
  même `sub`, `prompt=login`, `max_age=300`) avec garde du relais et reprise par la même clé d'idempotence ;
  plafond de 20 connexions en cours par adresse sans éviction (`BO_TRUSTED_PROXY_HOPS`, défaut 0) ; CSP à nonce par
  requête sans `unsafe-eval` en production. Pour chaque élément : **le risque restant** et **le test qui l'épingle**,
  avec chemin et titre exacts du test relevés dans le dépôt (ne rien citer de mémoire).
- **Risques à nommer honnêtement** (vérifier dans le code, retirer ceux qui ne s'appliquent plus, en ajouter
  d'autres trouvés) : clé de chiffrement dans la configuration du processus (compromission du serveur = jetons
  lisibles, pas la base seule) ; `unsafe-eval` hors production seulement ; adresse de confiance dépendant du bon
  réglage du proxy ; fenêtre de réauthentification dépendant de `window.open` ; jetons chiffrés mais rafraîchis par le
  serveur à chaque appel ; `id_token_hint` de la déconnexion (reste ADR-312 point 3). Si un risque se révèle être un
  **écart qui affaiblit la sécurité** par rapport au plan, **ne pas le consigner en silence** : le signaler au
  porteur dans la note (règle 1) et attendre sa réponse sur ce point.
- **ADR-310** : ajouter une ligne de statut « Levée par ADR-317 (second lot du back-office, mission 14b) » avec la date
  de fusion si connue (sinon « à la fusion ») ; ne pas effacer le texte d'origine (historique). Citer les tests qui
  prouvent la levée (sessions relues par un second magasin, jetons absents en clair en base).
- **ADR-312** : points 1 (durée absolue) et 2 (plafond par adresse) marqués **levés** (par ADR-317, avec le test
  qui remplace l'ancien : durée absolue et plafond de 20 sans éviction, chemins réels) ; les points **3**
  (`id_token_hint`), **4** et **5** restent nommés, inchangés, avec leur condition de levée ; l'en-tête de l'ADR
  passe à « partiellement levée ». Mettre à jour la ligne « Mission qui le lève » en conséquence.
- **Numérotation** : relever le dernier numéro réellement présent ; 317 doit être libre, sinon le signaler sans
  choisir un autre numéro en silence.
- **Validation** : relecture : chaque test cité existe (`grep` du titre) ; aucun numéro dupliqué.

## Subtask T049 — Points ouverts (OP-N230, OP-N232) [P]

- **But** : `docs/POINTS_OUVERTS.md`.
- **OP-N230** (sessions en mémoire d'une seule instance) : marquer **levé** par ADR-317 et la mission 14b, avec la
  condition de levée constatée (sessions en base, partagées, durables), la date et les tests.
- **OP-N232** (limites de connexion et de session) : **resserrer** : retirer les points levés (durée absolue,
  plafond par adresse), garder explicitement ouverts le point 3 (`id_token_hint`, à revoir avec le serveur d'identité
  de production, ADR-311) et les points 4 et 5, avec leur condition de levée et la mission qui les lève. Ne pas
  reformuler ce qui reste ouvert au-delà du nécessaire.
- **Autres entrées** : si le code lu révèle un nouveau point ouvert de sécurité (par exemple une limite des notes de
  WP01 à WP04), l'ajouter avec le gabarit de la règle 3 (risque, raison, mission qui le lève, condition de levée) —
  seulement s'il est réel et déjà accepté par le porteur ; sinon le remonter dans la note.
- **Validation** : l'index ou le sommaire du fichier (s'il existe) est à jour ; aucun lien cassé.

## Subtask T050 — Pile logicielle : `pg` au back-office [P]

- **But** : `docs/08-pile-logicielle.md` §2 : `pg` 8.23.1 (et `@types/pg` 8.23.1) listés pour `apps/back-office`,
  avec la raison (sessions en base, décision du porteur `01M90QNNDJ1AVH3Q8KJVSPC990`), la mention « version déjà
  résolue par `apps/api` », le chiffrement par `node:crypto` sans dépendance, et le renvoi à ADR-317. Vérifier dans
  `<A>/package.json` livré par WP01 que les versions sont bien exactes et identiques.
- **Points précis** : ne pas toucher à ce que la pile dit de Redis (écarté) ; si la section mentionnait « sessions en
  mémoire », la corriger ; changer le moins de lignes possible.
- **Validation** : les numéros de version du document égalent ceux de `package.json` et de `package-lock.json`.

## Points de sécurité

- **Règle 1** : ce lot ne code rien, mais il **ne peut pas masquer** un écart : si la lecture du code de WP01 à WP04
  révèle une limite qui affaiblit la sécurité par rapport au plan, à `interfaces.md` ou à un ADR levé, la **soumettre au
  porteur** avant de la consigner comme acceptée ou de marquer un écart « levé » ; ne pas marquer « levé » ce qui n'est
  pas épinglé par un test existant. Continuer les autres sous-tâches pendant l'attente.
- **Règle 2** : consigner pour chaque élément le test qui prouve le refus de démarrage en production (magasin
  mémoire, clés absentes ou `k0`) ; s'il manque, c'est un constat bloquant à signaler, pas à écrire.
- **Règle 3** : chaque écart encore ouvert a son entrée (`POINTS_OUVERTS.md`) et son ADR (`DECISIONS_ADR.md`) avec
  risque, raison, mission qui le lève, condition de levée, test qui échoue si la limite s'élargit. Signaler à
  l'orchestrateur le report à faire dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (hors de ce lot).
- **Règle 4 — à faire relire par une personne** : cet ADR décrit des clés, des droits de base et de la
  cryptographie : écrire dans la note la liste des fichiers que le porteur doit faire relire (au minimum
  `src/server/session/crypto.ts`, `pg-store.ts`, `db/**`, `src/server/auth/**`, `src/middleware.ts`,
  `src/app/api/bff/**`) ; l'agent qui rédige ne vaut pas relecture indépendante.

## Tests ciblés

Aucun test à lancer : lot documentaire. Vérifications à faire à la main et à consigner dans la note :

```
grep -n "## ADR-317" docs/DECISIONS_ADR.md          # une seule occurrence
grep -c "^## ADR-317" docs/DECISIONS_ADR.md
# pour chaque test cité : grep -rn "<titre du test>" apps/back-office/test
git diff --stat   # seuls les trois fichiers possédés sont modifiés
```

## Definition of Done

- [ ] WP01 à WP04 approuvés avant le début ; code et tests lus dans la lane (pas de citation de mémoire).
- [ ] ADR-317 écrite : décision, risques restants, test qui épingle chaque élément (chemin et titre vérifiés).
- [ ] ADR-310 marquée levée ; ADR-312 points 1 et 2 levés, points 3, 4 et 5 restent nommés ; OP-N230 levé, OP-N232
  resserré.
- [ ] `docs/08-pile-logicielle.md` §2 : `pg` 8.23.1 au back-office, versions égales à `package.json`.
- [ ] Seuls les trois fichiers possédés sont modifiés ; aucun numéro d'ADR dupliqué.
- [ ] Note : fichiers à faire relire par une personne, reports à faire dans `PROMPTS-A-ENVOYER.md` et `PRD.md`, aucun
  écart non soumis au porteur.

## Ce que le relecteur doit casser

- Ouvrir chaque test cité par ADR-317 : existe-t-il, et échoue-t-il si on élargit la limite (relever la mutation) ?
  Un test cité qui n'existe pas ou qui ne couvre pas la limite est un constat bloquant.
- Chercher un écart marqué « levé » sans test (par exemple : durée absolue de 12 h, plafond de 20, `auth_time`
  obligatoire, `unsafe-eval` absent en production) ; chercher un risque réel (clé en configuration du processus,
  proxy mal déclaré) absent de l'ADR.
- Vérifier que ADR-312 point 3 (`id_token_hint`), 4 et 5 sont toujours là, intacts, avec condition de levée.
- Comparer les numéros de version de `08-pile-logicielle.md` avec `package.json` et `package-lock.json`.
- Vérifier que `git diff` ne touche que les trois fichiers, qu'aucune ADR n'a été renumérotée ou effacée, que le
  texte d'origine d'ADR-310 et d'ADR-312 reste lisible, et que la note liste les fichiers à relire par une personne.
