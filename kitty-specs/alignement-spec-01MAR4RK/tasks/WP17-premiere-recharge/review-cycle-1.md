---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-26T19:53:52Z'
reviewer_agent: claude
wp_id: WP17
---

# WP17 : rejet, deux bloquants reproduits (commit f948b6656)

## B1. Interblocage : première recharge contre toute recharge partageant un compte (500)

- Reproduit : en parallèle, terminal A = recharge « Autre » (WAVE) d'un bracelet neuf, terminal B = recharge « Autre » (WAVE)
  d'un bracelet actif. 20 tours : 20 réponses `201`, 20 réponses `500 INTERNAL_ERROR` (PostgreSQL `40P01`).
  Témoin, deux bracelets actifs : 40 `201`.
- Cause, confirmée par mutation (audit `MEDIA_ACTIVATED` neutralisé : 40 `201`, puis rétabli) : `activate` écrit l'audit au
  milieu de la transaction. `audit_log_chain` prend un verrou consultatif par prestataire, tenu jusqu'au commit ; la recharge
  verrouille ensuite les soldes (`A-AUTRE-*`, partagé entre terminaux). Partout ailleurs : soldes d'abord, audit à la fin.
- Attendu : sur ce parcours, l'audit d'activation est écrit après les écritures comptables (avec celui de la recharge, ou
  rendu par `activate` et écrit par l'appelant), toujours dans la même transaction. Vérifier aussi qu'aucune écriture d'audit
  de `deposits.take` ne précède l'écriture de la recharge. Test : le scénario ci-dessus, sur plusieurs tours.

## B2. Copie détectée au compteur : ni liste noire ni anomalie (SPEC §7.6, frontières de transaction, point 3)

- Reproduit : bracelet `ISSUED` avec un passage antérieur au compteur N (cas `POOL` remis en service ; simulé par une ligne
  `media_tap`), mode `FIRST_TOPUP`, recharge avec le compteur N. Réponse `422 MEDIA_CLONE_SUSPECTED`, bracelet `ISSUED`,
  0 anomalie. Même lecture sur le même bracelet activé d'abord : bracelet `BLACKLISTED`, anomalie.
- Cause : l'activation est annulée avec la transaction ; `settleRefusal` rejoue `register_tap` sur un bracelet redevenu
  `ISSUED`, qui rend `NOT_ACTIVATED` sans rien écrire.
- La SPEC dit : « la mise en liste noire et l'anomalie DOIVENT être validées dans une transaction séparée ». Aucune trace
  d'avant le lot n'est perdue (une recharge d'un bracelet neuf n'écrivait rien), mais le parcours neuf n'applique pas la règle.
- Attendu : après annulation, anomalie `COUNTER_DUPLICATE` et liste noire durables, argent et activation toujours annulés ;
  test. Si la correction demande de modifier `register_tap` ou ses droits, le soumettre avant de coder ; tout report de la
  règle est un écart de sécurité à soumettre au porteur.

## Défaut antérieur, à consigner (hors rejet)

- Deux recharges simultanées, depuis deux terminaux, d'un même bracelet DÉJÀ actif avec caution `DUE` : un `500` `40P01` sur
  20 tours (`takeDueDeposit` prend les soldes puis le bracelet, la recharge l'inverse). Vu aussi une fois dans la suite
  (`desk-topup-first`, lot `fromBalance`, `[201, 500]`) : ce test est instable tant que ce défaut existe.

## Tests à ajouter (comportement vérifié correct à la relecture)

`DEBIT_AUTHORITY_EDGE` à la première recharge (rien d'écrit, même clé rejouée), montant inférieur à la caution, bracelet d'un
lot d'un autre événement.

## Latences (seules, base remise a zero, machine chargee, charge 12 a 13)

media-latency et topup-latency passent.
