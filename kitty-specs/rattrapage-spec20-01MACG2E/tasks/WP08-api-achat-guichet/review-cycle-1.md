---
affected_files: []
cycle_number: 1
mission_slug: rattrapage-spec20-01MACG2E
reproduction_command:
reviewed_at: '2026-12-22T12:52:07Z'
reviewer_agent: claude
wp_id: WP08
---

# WP08 : relecture du 22/12/2026 (commit ebce03c27), à reprendre

## 1. BLOQUANT : un achat s'écrit dans la session de caisse d'une autre personne
SPEC §3.3 « Relève au guichet » (les opérations ne désignent qu'une session du caissier connecté, `409 CONFLICT_STATE`),
§5.3 (`TOPUP_OTHER` « rattachée à la session de caisse ouverte de l'auteur »), §8.5, FR-102, fiche (« sans session ouverte
de l'auteur »). Ni `requireCashSession`, ni `CounterAccess`, ni `other_payment_guard` (0136) ne comparent
`cash_session.opened_by` à la personne authentifiée.
Preuve (essai réel) : session ouverte par `cashierA`, achat `OTHER` 500 envoyé par le caissier B : `201`, ligne avec
`created_by` = B et session `opened_by` = A. Espèces : `201` aussi.

## 2. BLOQUANT (même cause) : le caissier de la session valide son propre dépassement du seuil
Preuve : session ouverte par le superviseur S sur un terminal ; B envoie un achat de 60 000 ; S l'approuve par jeton : `201`.
Le « caissier » qui compte et porte la session est le valideur : FR-108 « d'une autre personne que le caissier » contourné.

Correction attendue (1 et 2) : refuser `409 CONFLICT_STATE` quand la session n'est pas celle de la personne authentifiée,
avant toute écriture et tout envoi de photo ; garde en base dans `other_payment_guard` (`s.opened_by = NEW.created_by`,
0136 non fusionnée) ; tests (autre caissier ; session du superviseur + jeton de ce superviseur). Fichiers hors carte
(`media/lifecycle/counter-access.ts`, 0136) : le signaler. Espèces : écart ANTÉRIEUR à WP08 (même `requireCashSession`) ;
le corriger (renforcement) ou le consigner avec accord du porteur (OP + ADR), pas en silence. À vérifier aussi pour la caution.

## 3. Mineur : le corps de 3 Mio est lu avant que la session du personnel soit jugée
`desk-body.ts` `deskGate` : signature du jeton et personne `ACTIVE` seulement, ni liaison au terminal ni session ouverte.
Preuve : jeton de session révoquée, corps `{` : `400` (corps lu) ; corps valide : `401`. Idem jeton d'un autre terminal.
Attendu : lecture seulement si la session du jeton est ouverte sur ce terminal (rien d'écrit dans les deux cas aujourd'hui).

## 4. Mineur : le moyen `CASH` n'est pas strictement inchangé
La garde facultative du jeton vaut aussi pour `CASH` : `X-Approval-Token: abc` rend `403 APPROVAL_INVALID` (avant : ignoré),
un jeton valide est consommé. Attendu : le limiter à `OTHER`, ou l'assumer (test et note).

## 5. Mineur : test unitaire cassé par ce lot
`test/unit/idempotency/device-key-offline.spec.ts` lit `topups/cash/cash-topup.service.ts` (ENOENT). Fichier attribué à WP19
(E4.12) : à reporter explicitement à WP19, avec ceci : une fois `withoutMission14f` réparé, `device-keys-503.spec.ts`
(« aucune autre opération n'a gagné de 503 ») devra compter les deux 503 ajoutés ici.

## Sans constat (essais réels)
Seuils à l'égalité et +1, usage unique sous concurrence, jeton non consommé après 503 ou plafond, essai à blanc sans effet
hors `api_idempotency` et `receipt_upload`, état recontrôlé après l'envoi, 413, gzip 20 Mio, chemins, rejeu.
