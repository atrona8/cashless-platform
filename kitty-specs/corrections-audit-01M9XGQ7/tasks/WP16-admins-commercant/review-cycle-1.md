---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T11:32:30Z'
reviewer_agent: claude
wp_id: WP16
---

# Relecture WP16, cycle 1 : rejet (un changement obligatoire)

## Changement obligatoire (décision du porteur, 16/12/2026)
ADR-284 : un commerçant INTERNE n'a « pas d'administrateur propre ». Ni la base (0128, `user_scope_check`) ni WP16 ne
vérifient le type du commerçant. Les trois opérations MCH-08 et la liste (`listMerchantAdmins`) doivent rendre, pour un
commerçant de type INTERNAL, le même 404 qu'un commerçant inconnu (même corps, aucun oracle). Test écrit d'abord (rouge
avant le code), mutation vérifiée (retrait du contrôle : test rouge, restauration, cmp, git status propre). Consigné
comme renforcement. Le chemin `grantRole` antérieur reste hors WP16 (point ouvert à créer par l'orchestrateur).

## Reste du lot : aucun constat bloquant
Portée (404 identique), garde du dernier administrateur, réauth, idempotence, ordre grant puis lien, liste blanche du
DTO, x-roles, cinq langues : conformes. Tests et mutations (x-roles élargi, verrou retiré, réauth retirée, portée
retirée) rouges comme attendu.
