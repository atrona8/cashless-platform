---
affected_files: []
cycle_number: 1
mission_slug: corrections-audit-01M9XGQ7
reproduction_command:
reviewed_at: '2026-12-15T21:59:38Z'
reviewer_agent: claude
wp_id: WP01
---

# WP01 : rejet, un point bloquant

1. `docs/maquettes-backoffice-v2/carte-ecrans.md` a été édité à la main (131 ajouts, 111 retraits). C'est un fichier généré par `node apps/back-office/scripts/gen-screen-map-md.mjs` depuis `screen-map.json` (propriété de WP07) ; l'en-tête mis à la main « Mise à jour à la main le 15/12/2026 » le dit lui-même. Le test `apps/back-office/test/ui/nav/screen-map.test.ts` exige la sortie exacte du générateur et est rouge.
   Correction : remettre `carte-ecrans.md` à la sortie du générateur (`git checkout 78346a9a9^ -- docs/maquettes-backoffice-v2/carte-ecrans.md` ou `node ... --stdout > ...`). Placer les thèmes du menu et la liste des fusions dans un autre document de WP01 (section de `LISEZ_MOI.md` ou `carte-ecrans-au.md`). WP07 étendra le générateur.
   Régénérer ensuite `Carte_ecrans_back-office_v2.pdf` depuis le document retenu, et corriger la phrase de LISEZ_MOI qui dit que le PDF est rendu depuis `carte-ecrans.md`.
2. À signaler (non reproché) : le test de nombre de fiches de `screens.json` (rouge) appartient à WP07 ; le mentionner dans le compte rendu de WP01.
