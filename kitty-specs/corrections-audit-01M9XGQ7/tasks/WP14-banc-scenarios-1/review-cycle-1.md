---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-16T13:53:12Z'
reviewer_agent: claude
wp_id: WP14
---

# Relecture WP14 : rejet (cycle 1)

Rejoué : CU-01 à CU-12, CU-15, MCH-08 (externe et interne) verts ; tsc, eslint, prettier verts. Rejet pour :

1. [Majeur] Assertions creuses. Mutation : retrait de `decideRequest(...)` dans cu-13 (la seconde personne ne valide
   plus) : le test reste VERT. Causes : `getByText(/Règlement/)` (cu-13), `/Clos/` puis `/aucun état suivant|clos/i`
   (cu-14), `/En cours/` (cu-11, fin). À remplacer par l'état exact de l'événement (ligne « État de l'événement : X »
   comme cu-12) et, pour cu-14, une vraie preuve de lecture seule (boutons d'écriture absents). cu-14 : la boucle des
   étapes de clôture sort sans échec si aucun bouton « Ouvrir » ; assert le nombre d'étapes exécutées.
2. [Majeur] Refus croisés non joués (prompt WP14 : « les refus attendus (autre prestataire, autre organisateur : 404)
   sont joués ») : le prestataire B et l'organisateur B sont semés mais jamais utilisés par un scénario.
3. [Moyen] CU-02 : l'état « invité » n'est ni vérifié ni consigné dans `constats.jsonl` (la ligne affiche « Actif »
   pour une personne jamais activée). Ajouter l'assertion (ou le `finding`).
4. [Moyen] Garde de base de `run-scenarios.sh` : liste de refus exacte (cashless_test, cashless_demo, …). `AUDIT_DB`
   = `cashless_au_*` (orchestrateur) ou la base d'un autre lot passe la garde, et `reset-db.sh` la détruit.
   Exiger un motif d'autorisation (`cashless_audit*` ou `cashless_aurv*`) plutôt qu'une liste de refus. Idem
   `expirePendingRequests` : ne vérifie que l'hôte, pas le nom de base, et vieillit tous les PENDING de la base.
5. [Faible] mch-08 après cu-14 dans la même passe (`--only 'cu-1[1-5]|mch-08'`) échoue : `ensureMerchants` ajoute
   une participation à un événement CLOTURÉ (409). Semer commerçants avant les transitions ou documenter l'ordre.
6. [Faible] Trace Playwright `retain-on-failure` : un échec après affichage d'un PIN/code (CU-08, CU-09, CU-10) laisse
   le secret dans la trace ; passer à `off` ou masquer (A11).
Partiels : CU-10 (attestation matérielle) et CU-13 (ISSUANCE_COVERAGE_GAP, CU-28) justifiés. CU-14 « versements
confirmés » : l'événement se clôt sans versement, donc condition non exigée ; consigner (scénario périmé ou écart).
CU-13 : le bloc « Terminaux à remonter » (critère du plan) n'est pas vérifié.
