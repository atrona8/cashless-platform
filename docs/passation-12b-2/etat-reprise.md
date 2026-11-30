# État de reprise — mission 12b-2 (pause demandée le 30/11/2026)

- **Approuvés** : WP01 (lane a, `1d4db1ca`, `9ef0e7f7`), WP05 (lane e, `9f8a5071`).
- **WP02 (`in_progress`, lane b)** : implémenteur arrêté en cours. Travail partiel dans le commit
  `269ddd71` : `kms.module.ts`, quatre fichiers de `device-keys/`, `ecdsa-der.spec.ts`. **Ni testé ni relu.**
  Aucune sous-tâche consignée. Manquent au moins : `device-signing-keys.spec.ts`, `key-check.spec.ts` et la réécriture
  d'`architecture.spec.ts` (consigne U1 de la fiche).
- **WP03, WP04, WP06, WP07, WP08** : `planned`.
- **Reprendre** : relancer un implémenteur (sonnet) sur WP02 dans la lane b, sans refaire `action implement` (déjà pris),
  en partant du commit partiel ; puis relecture par un agent distinct, puis WP03 et WP04 en parallèle.
- **Base de test** : `colima start` puis `docker start cashless-platform-pg17` si elle est éteinte.
- **Rouge attendu** : `trial.spec.ts` (8 services au lieu de 6) jusqu'à WP06.
- **À confirmer par le porteur** : OP-N213 (C-006 ne bloque pas la production, réexamen à l'audit de la mission 13) ;
  nécessité et complétude des documents de l'addendum post-plan.
- Rien n'est poussé : `feat/autorite-terminaux-kms`, `docs/refonte-reglementaire`, `feat/resolutions-anomalies-argent`.
