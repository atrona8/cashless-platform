# État de reprise — mission 12b-2 (01/12/2026)

- **8 lots sur 8 approuvés** (WP08 au cycle 2, `b7d7cab8`). Addendum post-review fait (`c3348736`), nécessité et
  complétude confirmées par le porteur. Rien n'est poussé sur cette branche.
- **En attente (décision du porteur)** : PR #32 (`fix/dates-releve-psp-tests`, tests seulement) dans `main`, puis fusion
  de `main` dans la branche de la mission, avant l'acceptation.
- **Batterie du 01/12 sur la lane h** : Jest API 383 suites vertes, 13 rouges (relevés, clôture, scénario : CL019, date
  du relevé de test) ; pgTAP : `scenario_reference_test.sql` rouge (même cause) ; passerelle 72 suites vertes ; lint,
  types, format, contrat, fichiers générés verts. Rejouer les suites rouges après la fusion.
- **Reste avant `accept`** : ajout à OP-N216 (fin de `fiche-implementation.md`) ; matrice d'acceptation (14 critères
  `pending`, worktree de coordination) ; puis `accept`, `consolidate`, revue post-fusion. Ni push ni PR sans accord.
- **Relecture par une personne** : liste du §17 de `docs/POINTS_OUVERTS.md` (clés, cryptographie, bornes).
- **Base de test** : `colima start` puis `docker start cashless-platform-pg17` si elle est éteinte.
