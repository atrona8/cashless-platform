---
affected_files: []
cycle_number: 2
mission_slug: autorite-terminaux-kms-01M8NZVS
reproduction_command:
reviewed_at: '2026-12-01T11:02:38Z'
reviewer_agent: claude
wp_id: WP08
---

# WP08, cycle 2 : retours de relecture et décisions du porteur du 01/12/2026

Aucun défaut de code. Corrections demandées (docs et `consignation.spec.ts` seulement) :

1. **Classements décidés par le porteur le 01/12/2026** (remplacer « proposition, en attente du porteur », partout : POINTS_OUVERTS tableau et §17, ADR-241, ADR-242, PRD, PROMPTS-A-ENVOYER, SERVICES-EXTERNES, preuves, note-equipes) :
   - OP-N213 : ne bloque pas la production ; réexamen à l'audit de sécurité de la mission 13.
   - OP-N214 : ne bloque pas ; mission 13. OP-N216 : ne bloque pas ; mission 13.
   - OP-N215 : ne bloque pas ; mission 13. Le point (2), `AccessDenied` et limitation de débit qui dégradent, est accepté, avec un test à écrire en mission 13.
   - OP-N215 (6), clé retirée sans borne codée, en sort : **OP-N217, bloque la production : Oui**, risque : une clé retirée parce que compromise reste acceptée tant qu'elle est dans le faisceau ou le JWKS ; mission 13 ; condition de levée : borne codée, OU procédure de retrait (`quickstart.md`, « Clé compromise ») testée en recette. Rattaché à ADR-242, reporté dans PROMPTS-A-ENVOYER.md et PRD.md (mission 13). Garder les numéros des autres points de la liste d'OP-N215 (laisser (6) avec un renvoi vers OP-N217).
2. **ADR-242** : statut « Acceptée » désormais vrai ; citer la décision du porteur du 01/12/2026 et OP-N214 à OP-N217 (titre compris).
3. **`consignation.spec.ts`** : garder chaque classement (bloque ou non, mission) d'OP-N213 à OP-N217 ; l'ancienne mutation M4 (OP-N214 réécrit) survivait. Mutation obligatoire pour OP-N217 repassé à « Non », OP-N214 reclassé, OP-N215 reclassé. Test de présence d'OP-N217 dans PRD et PROMPTS.
4. **Test de borne d'OP-N217** (règle 3 de CLAUDE.md) : un test qui échoue si la limite s'élargit. Chercher d'abord un test existant (par exemple au plus quatre autorités ou clés, `public-keys.spec.ts` ; hors faisceau refusé, `rotation.spec.ts`) et le citer ; n'en écrire un que si rien ne borne. Ne pas modifier `src/`.
5. **Numérotation** : décidée le 01/12/2026. ADR-241 et ADR-242 gardés ; les ADR de la SPEC 2.0 se décalent ensuite. Actualiser ADR-241 (puce Numérotation), POINTS_OUVERTS §17, preuves.md, note-equipes.md et l'assertion `PR #31`.
6. **preuves.md (point 7)** : le constat sur `quickstart.md` (`--out`) et `contracts/configuration.md` (`DEVICE_CA_VALIDITY_DAYS`) est périmé, ces fichiers sont justes ; le quickstart dit maintenant aussi « une seule personne à la fois ». Corriger aussi OP-N215 (8) qui dit que le quickstart ne le dit pas, et note-equipes si besoin.
7. Ne pas toucher : `kitty-specs/`, `src/`, contrat, `.sql`. Ne dire accepté que ce que le porteur a décidé.
