---
affected_files: []
cycle_number: 1
mission_slug: annulation-recharge-especes-01MB1AQJ
reproduction_command:
reviewed_at: '2026-12-29T22:03:36Z'
reviewer_agent: claude
wp_id: WP06
---

# WP06 : à corriger (deux défauts)

## D1. Un retrait de jeton concurrent fait échouer la correction d'argent (FR-014, FR-015)

`packages/ledger-sql/migrations/0167_customer_notification.sql`, `enqueue_cash_correction_message`,
`INSERT INTO customer_push_delivery ... SELECT ... FROM customer_push_token k` (sans verrou de ligne).

Scénario : pendant la correction, une autre transaction retire le jeton du compte et n'est pas encore validée
(déconnexion `DELETE /me/push-tokens`, même jeton enregistré sur un autre compte, éviction du 6e téléphone, jeton périmé
retiré par le `notifier`, fermeture du compte). Le SELECT voit encore la ligne, la clé étrangère attend le retrait puis
échoue : la transaction entière de la correction est annulée (contre-passation, bonne recharge, caisse).

Preuve (deux sessions réelles, base `cashless_rerv06`) : session A `delete_customer_push_token` puis `pg_sleep(3)` avant
COMMIT ; session B `enqueue_cash_correction_message` sous `cashless_app` :
`ERROR: insert or update on table "customer_push_delivery" violates foreign key constraint
"customer_push_delivery_customer_id_installation_id_fkey"`, et aucune ligne écrite.

Correctif vérifié dans la base de relecture : ajouter `FOR KEY SHARE OF k` à la fin de ce SELECT (B attend, saute la
ligne retirée, valide). Test d'abord (deux connexions, à côté de `notifications.spec.ts`), puis régénérer
`schema_consolide.sql` et rejouer `tests_re_customer_message.sql`.

## D2. Jest du back-office rouge : carte des rôles non régénérée

`apps/back-office/src/generated/operation-roles.ts` : les cinq opérations `/me` ajoutées au contrat (bbd60b725) manquent.
`apps/back-office/test/server/socle/operation-roles.test.ts` échoue (`--check`) : 1 échec sur 3 978, 244 suites sur 245
vertes (paquets liés dans la lane, puis retirés). Le typecheck du back-office, lui, passe (tsc 0) : son échec signalé
venait seulement des paquets absents de la lane. Correctif : `npm run gen:roles -w @cashless/back-office`, commit, rejouer
ce test.

## Remarques (non bloquantes, à consigner par WP08 ou à corriger au passage)

- Bail de 2 minutes pour un lot traité en série (20 messages, 50 alertes) : avec un fournisseur lent et deux instances,
  les derniers du lot sont repris par l'autre (double envoi). `ops_finish_customer_message` ne vérifie ni `claimed_by`
  ni le canal : une fin tardive d'un essai WhatsApp s'applique à la ligne passée au SMS (libère la réservation ; un
  `SKIPPED` tardif clôt le message sans SMS, vu en SQL). Même modèle que `0119` pour la partie sans canal.
- La fermeture du compte n'est déclenchée que par `DELETE` sur `customer_identity` ; rien ne supprime cette ligne
  aujourd'hui. La mission d'anonymisation (D-028) devra passer par un DELETE, ou étendre le déclencheur.
- `corrects_id` : correction d'une correction et annulation totale non testées (justes par construction :
  `corrected_tx_id` unique et nul pour une annulation).
