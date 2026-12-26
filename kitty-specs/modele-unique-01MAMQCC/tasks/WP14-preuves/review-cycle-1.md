---
affected_files: []
cycle_number: 1
mission_slug: modele-unique-01MAMQCC
reproduction_command:
reviewed_at: '2026-12-25T23:24:10Z'
reviewer_agent: claude
wp_id: WP14
---

# WP14 : relecture, cycle 1 (à reprendre)

Parcours rejoué et mutation rouge : le parcours lui-même est bon. Le défaut bloquant est dans la preuve T071.

## Bloquant

1. `docs/passation-MU/preuves.md`, table « Refus » : la colonne « En base, `cashless_app` » cite des assertions qui ne
   tournent pas sous ce rôle. `tests_psp_settlement` 30 à 35 et 38 (autre rôle, une seule personne, au-delà du solde)
   sont jouées par le superutilisateur : le seul `SET LOCAL SESSION AUTHORIZATION t148_app` est à la ligne 355 et ne
   couvre que l'enregistrement nominal, la lecture et les assertions 85 à 87. SC-004 et T071 ne sont donc pas prouvés
   en base sous `cashless_app` pour ces trois refus.
2. Même table, ligne « Changer le titulaire ensuite » : `tests_single_funds_model` 57 et 58 sont deux INSERT (compte
   banque au nom de l'organisateur, fausse partie plateforme). Aucune n'essaie de changer un titulaire sous
   `cashless_app`.

Correction attendue : ajouter les assertions sous `cashless_app` (retouche hors carte justifiée en une ligne, avec
mutation ou rouge constaté), ou écrire « non joué sous ce rôle » avec la raison ; la première voie répond à T071.

## À corriger dans le même passage (non bloquant)

3. `psp-settlement-journey.spec.ts`, test « virement PSP » : `toBeGreaterThanOrEqual(403)` accepte 404, 409 ou 500.
   Attendre le statut et le code exacts.
4. `psp-settlement-access.spec.ts` (0743fe0ee) : « aucune demande modifiée » ne porte plus que sur le prestataire A au
   lieu de toute la table. Attente réduite sans ligne : créer `protection/WP14.md` et le reporter dans la table.
5. `preuves.md`, SC-003 : « les neuf tests du parcours » puis « 10 sur 10 » ; « joué deux fois » : un seul journal
   (`journey.log`). `statement-latency` n'est ni mesurée ni listée dans « Non vérifié ».
6. `table-protection.md` (WP03) : « single_funds_model (contrainte et défaut PLATFORM) » désigne une contrainte et un
   défaut supprimés par WP13. Renvoyer à la section WP13.

## Vérifié sans défaut

Aucune écriture d'argent hors HTTP dans le parcours ; 10/10 sur base neuve ; mutation du montant du virement : 5
rouges ; recomptage des intitulés Jest entre `ab731e4b0` et la lane : 66 disparus, aucun absent de la table ; valeurs de
latence, batterie (6 908 / 28 / 4), 125 suites pgTAP et écrans (90 sur 96) conformes aux journaux.
