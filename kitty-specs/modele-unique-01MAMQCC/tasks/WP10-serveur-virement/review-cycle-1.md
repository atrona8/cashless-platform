---
affected_files: []
cycle_number: 1
mission_slug: modele-unique-01MAMQCC
reproduction_command:
reviewed_at: '2026-12-25T18:40:18Z'
reviewer_agent: claude
wp_id: WP10
---

# Relecture WP10 : 3 corrections de tests et de configuration, aucun défaut du code de production

L'accès P10, l'écriture et les refus sont conformes. À corriger (aucun fichier de src/ à toucher) :

1. MOYEN. `psp-settlement-concurrency` (NFR-004 compris) n'est pas classée avec les suites sérielles :
   absente de `testPathIgnorePatterns` (apps/api/jest.config.cjs:43-74) et de l'étape sérielle de
   `.github/workflows/ledger-tests.yml:386-397`. Elle tourne donc dans la passe parallèle. Ajouter
   `psp-settlements/psp-settlement-concurrency` aux deux (retouche hors carte), la jouer seule.
2. MOYEN. Aucun test ne borne la liste au grand livre visé : retirer `r.target_id = $2`
   (psp-settlement-list.service.ts, requête) laisse 15/15 verts. Ajouter un virement demandé sur un
   second grand livre d'événement du même prestataire, absent de la liste du premier.
3. FAIBLE. Aucun test d'une personne de la plateforme SANS `PLATFORM_ADMIN` : retirer
   approval-target.ts:63 (`if (!hasRole(...)) return true`) laisse 15/15 verts, et une telle personne
   à connexion ancienne recevrait 401 au lieu de 403, ce qui révélerait la demande. Ajouter : sans
   rôle, connexion récente et ancienne, get/approve/reject, réponse identique sur une demande
   PSP_SETTLEMENT et sur un identifiant inconnu (403 aujourd'hui), et la mutation rougit.

Non bloquant, conseillé (renforcement, à signaler) : `Réf` en NFC et en NFD passent toutes deux
EXECUTED. `reference.normalize('NFC')` dans `validateSettlementInput`, avec son test.
