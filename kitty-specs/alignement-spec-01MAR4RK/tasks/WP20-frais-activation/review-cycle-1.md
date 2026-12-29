---
affected_files: []
cycle_number: 1
mission_slug: alignement-spec-01MAR4RK
reproduction_command:
reviewed_at: '2026-12-27T00:51:13Z'
reviewer_agent: claude
wp_id: WP20
---

# WP20 : renvoi en « planned » (relecture du 27/12/2026)

## Bloquant : interblocage introduit par le lot entre deux premiers crédits (40P01)

`packages/ledger-sql/migrations/0160_activation_fee.sql`, `activation_pending` (p_lock) : verrou consultatif du portefeuille PUIS
`media ... FOR UPDATE`. Or le guichet tient déjà le bracelet présenté (`register_tap`, `lockCounterMedia`) quand il appelle
`fees.open` (`apps/api/src/topups/desk/desk-topup.service.ts`) ; idem activation (`activation.service.ts`) et self-rattachement
(`claims.service.ts`). Le chemin PSP (`psp-payment-processor.ts`, `credit`) prend le consultatif puis attend le bracelet : cycle.

Reproduit sur deux connexions (guichet contre PSP) :
- UN SEUL bracelet jamais crédité : PSP victime (recharge reste PENDING, rejeu CREDITED) ou, si le cycle se ferme plus d'1 s après,
  guichet victime : `500 INTERNAL_ERROR` sur `POST /topups/desk` ;
- deux bracelets : PSP victime, rejeu CREDITED.
Aucune perte d'argent : un 40P01 n'est pas classé comme refus (`psp-refusals.ts`), l'événement passe `RETRY` (repris par
`psp-event-retry`, 5 essais), et le frais est pris une seule fois. Sans retenue artificielle : 0 sur 40 tours (fenêtre étroite).
Avant ce lot, le chemin PSP ne verrouillait aucun bracelet.

Correction simple, essayée dans la base de relecture : dans `activation_pending`, prendre les verrous `media` AVANT le verrou
consultatif. Les deux cas à un bracelet disparaissent. Le cas à plusieurs bracelets demeure (guichet : il tient le bracelet
présenté puis prend les autres par identifiant) : le traiter (par exemple verrouiller tous les bracelets du portefeuille par
identifiant avant `register_tap`/`lockCounterMedia`) ou le consigner comme point ouvert, avec l'accord de l'orchestrateur.
Régénérer `schema_consolide.sql`.

Test attendu (le test actuel « guichet contre PSP », 5 tours libres, ne le voit pas) : retenir le guichet entre la lecture du
bracelet et `ActivationFeeService.open`, lancer le paiement PSP, attendre qu'il soit bloqué (`pg_stat_activity`), relâcher ;
exiger 201 et CREDITED. Même chose avec plus d'1 s de retenue.

## À compléter dans le même passage (tests manquants, code jugé correct par les sondes de relecture)

1. Réponse 3 du porteur sans test : aucune suite ne vérifie la fermeture des anciennes règles `EVENT` ni la reprise de la marque par
   `0160` (demandé par la fiche du lot). Vérifié à la main : 60/60 rattachements repris, 7 règles fermées, propriétaire sous RLS.
2. `claims.service.ts` : aucun test des frais au self-rattachement (solde suffisant, insuffisant). Sonde : correct.
3. `GET /me/wallets` `minimum_first_credit` : aucun test. Sonde : correct.
4. `minimumToPay` (`apps/api/src/activation-fee/pending.ts`) : la mutation `return due;` survit aux 32 tests du lot. Ajouter un test
   du minimum exact avec frais du moyen à la charge du festivalier (minimum - 1 refusé, minimum crédité).
5. Rattachement en `CLOSING` : aucun test. Sonde : rien pris, marque laissée.
