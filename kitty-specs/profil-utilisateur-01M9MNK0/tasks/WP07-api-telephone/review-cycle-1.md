---
affected_files: []
cycle_number: 1
mission_slug: profil-utilisateur-01M9MNK0
reproduction_command:
reviewed_at: '2026-12-12T13:33:24Z'
reviewer_agent: claude
wp_id: WP07
---

# Relecture WP07 : rejet (1 constat bloquant)

**Bloquant : la confirmation du changement de numéro du festivalier échoue toujours avec les droits réels.**
Base neuve `cashless_krv07` (reset-db), rôle `cashless_app` : `POST /me/phone-change/confirm` avec le bon code rend
403 (journal : sqlstate 42501, « permission denied for table customer_identity ») au lieu de 204. 5 tests rouges sur 15
dans `test/integration/profile/phone/customer-phone-change.spec.ts` (bon code, E11, code faux puis bon, code d'un autre
compte puis bon, numéro pris à la confirmation : 403 au lieu de 409). Cause : `post-roles.sql:1062`
`REVOKE UPDATE ... ON customer_identity FROM cashless_app` ; WP03 n'a posé aucun droit de mise à jour de `phone` ni de
`verified_at`. `CustomerPhoneService.apply` fait un `UPDATE` direct.

À corriger sans élargir en silence : élargir le droit de la table (GRANT UPDATE (phone, verified_at)) est un écart qui
affaiblit la sécurité (règle 1) : le soumettre au porteur. Option conforme au modèle de la mission : une fonction
SECURITY DEFINER (WP03, `0127`/`post-roles.sql`, lecture par personne) qui applique le numéro et lève CL084 sur
conflit, appelée depuis la transaction de l'appelant ; WP07 la consomme. Un test pgTAP/Jest doit tourner avec le rôle
`cashless_app` et échouer si le droit direct est rétabli.

Vérifié conforme : E9 (demande identique libre ou pris, 409 seulement après bon code), code lié au compte
(`subject_id`) et à l'usage avant tout essai, essais comptés dans une transaction propre, E11 (204, registre HMAC sans
numéro), contrat limité aux deux confirmations, gardes sqlstate-map, architecture, contract-stability (check + tests).
