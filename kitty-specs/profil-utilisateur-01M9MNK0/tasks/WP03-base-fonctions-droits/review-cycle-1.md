---
affected_files: []
cycle_number: 1
mission_slug: profil-utilisateur-01M9MNK0
reproduction_command:
reviewed_at: '2026-12-12T10:04:46Z'
reviewer_agent: claude
wp_id: WP03
---

# WP03 — retour de l'orchestrateur (cycle 1)

Renforcement de sécurité décidé par l'orchestrateur à partir de ton propre signalement (`interfaces.md` §0, **E9**,
commit `de917f28e` sur `feat/profil-utilisateur`) : aucun oracle des numéros.

1. `staff_phone_challenge_create` **ne lève plus CL084** et ne regarde pas si le numéro est pris : elle invalide les
   défis vivants, applique la limite (3 par 15 min → NULL) et insère. Ainsi la demande répond pareil, numéro libre ou
   pris, et la limite freine tout sondage.
2. `staff_phone_challenge_check` garde la revérification CL084 au bon code (déjà présente : « course ») : c'est
   désormais le **seul** endroit où CL084 est levé, donc seulement à qui a reçu le code sur ce numéro.
3. Tests : remplace les cas « création → CL084 » par « création d'un numéro pris → défi créé (uuid) » et « bon code
   sur numéro pris → CL084, `app_user.phone` inchangé » ; garde la mutation correspondante.
4. E10 : déjà fait pour `staff_photo_put` (bien vu) ; rien à changer.

Le reste du lot est conservé tel quel ; la relecture indépendante suivra. Signale toujours en note : la purge traverse
la RLS parce que le propriétaire de la fonction l'ignore (comme les `ops_*`, post-roles § 12c).
