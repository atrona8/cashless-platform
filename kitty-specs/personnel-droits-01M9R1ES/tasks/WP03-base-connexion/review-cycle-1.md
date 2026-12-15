---
affected_files: []
cycle_number: 1
mission_slug: personnel-droits-01M9R1ES
reproduction_command:
reviewed_at: '2026-12-14T10:02:36Z'
reviewer_agent: claude
wp_id: WP03
---

# WP03 : relecture 1 (rejet, un constat bloquant)

Vert : pgTAP staff_login (205), staff_rights, vendors, approvals, identity, 14m_rights, execute_grants,
definer_search_path, default_acl, definer_trigger_writers, 11a_bounds, 11a_rights, offline_rights, payment_rights.
Mutations de la relecture detectees : 15 min -> 10 min ; retrait du controle d'auteur de staff_unlock ;
retrait de la comparaison act_hash ; retrait de `attempts BETWEEN 1 AND 5` (code non essaye consommable).

## Constat bloquant : un SUPERVISOR ne peut debloquer ni caissier ni vendeur
interfaces.md 1.1 (`unlockCashier`, `unlockVendor`) : droits = ORGANIZER_ADMIN, **SUPERVISOR de l'evenement**
(back-office ou terminal + jeton), jamais la personne bloquee. Or :
- `staff_unlock` exige `user_scope_check(p_actor, p_user) = 'MANAGES'` ; un SUPERVISOR ne gere personne (WP02 : L / debloquer
  seulement), donc refus CL001. Sonde : `staff_unlock(cas2, sup)` (sup = SUPERVISOR de l'evenement de cas2) -> CL001.
- `vendor_unlock` passe par `vendor_admin_allowed` (MERCHANT_ADMIN / ORGANIZER_ADMIN seulement) : meme refus.
Aucun test ne couvre le SUPERVISOR. WP08/WP09 ne pourront pas implementer la voie terminal (valideur = SUPERVISOR).
A faire : `staff_unlock` accepte aussi un SUPERVISOR actif (portee EVENT) de l'evenement d'un role CASHIER actif de la
cible (actor <> user, meme prestataire, revérifie en base) ; `vendor_unlock` accepte un SUPERVISOR actif d'un evenement
auquel le commercant du vendeur participe (a defaut de regle plus precise dans la mission, la nommer dans la note et
la soumettre au porteur : c'est un droit nouveau, mais prevu par interfaces.md). Tests pgTAP : supervisor OK,
supervisor d'un autre evenement / prestataire refuse, supervisor = personne bloquee refuse ; ajouter la mutation.

## A signaler dans la note (non bloquant)
- `staff_mirror_mark_synced` : hors liste fermee E12 ; EXECUTE a cashless_maint seul (comme reconcile), ne pose que
  synced_enabled/synced_at, sans controle de prestataire. A soumettre au porteur (droit ajoute) ; retrait possible si refuse.
- `identify_staff_mirror` : le commentaire dit « seulement si son miroir est voulu actif » mais le code ne filtre pas
  sur `desired_enabled` : corriger le commentaire ou le filtre (l'API verifie `status`).
- `approval_token_grant_check` ne recoit pas le terminal appelant : WP10/WP08 doivent verifier `device_id` du jeton.
