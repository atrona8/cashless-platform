---
affected_files: []
cycle_number: 1
mission_slug: modele-unique-01MAMQCC
reproduction_command:
reviewed_at: '2026-12-25T20:11:32Z'
reviewer_agent: claude
wp_id: WP12
---

# Relecture WP12 : à reprendre (deux défauts, petits)

Le coeur du lot est bon : génération depuis zéro verte (code 0, 612 s, 11 contrôles), 18 virements PSP
`EXECUTED` à deux `PLATFORM_ADMIN` distincts, contrôles rouges sur 9 mutations et sur un schéma vide.

1. **Moyenne. Avertissement de tête incomplet et commandes inexactes**
   (`tools/demo-data/README-plateforme.md:3-13`).
   - La base locale de `tools/demo-back-office/demarrer.sh` (`cashless_demo`, port 5433) n'est pas citée.
     Elle contient aujourd'hui 4 grands livres `LEGACY` : la migration y sera refusée. Ajouter
     `REINIT_DB=1 bash tools/demo-back-office/demarrer.sh`.
   - `REINIT_DB=1 bash demarrer-local.sh` : préciser le dossier (`exports/cashless-api-main`) et arrêter
     d'abord l'API (`bash arreter-local.sh`). Si une API répond, le script sort en 0 sans rien effacer
     (« rien n'est relancé »).
   - Base d'activité : donner la commande complète avec le port réel
     (`ACTIVITE_CONTENEUR=cashless-activite-pg ACTIVITE_PORT=5435`) et la commande d'arrêt
     (`bash tools/demo-back-office/arreter-ngrok.sh`).

2. **Faible à moyenne. Semis dépendant non repris** (`tools/demo-data/seed-backoffice-demo.ts:458-497`).
   Le bloc fait demander par un `ORGANIZER_ADMIN` un versement à un commerçant : droit et bénéficiaire
   retirés par la mission. Constaté : `403 FORBIDDEN`, avalé en « versement NON créé (hors enchaînement
   simple) ». Retirer le bloc (et ce qu'il annonce dans l'en-tête), ou le remplacer par ce que le modèle
   unique permet.

## À consigner, sans correction exigée (antérieur à MU, accord du porteur requis)

3. `seed-14i-demo.ts:88-103` (lancé par `demarrer.sh`) écrit sous `session_replication_role = replica`
   une écriture `PLATFORM_FEE` sans débit : le grand livre « Sons du Fleuve 2025 » est déséquilibré de
   295 000 (`controles.sql` rougit sur la base de la démonstration courte). `seed-14m-demo.ts:240-290`
   insère trois versements à un commerçant, déclencheurs suspendus. T061 demande un « grand livre
   conforme » : corriger ici ou consigner (POINTS_OUVERTS), au choix du porteur.

## Facultatif (durcissement)

4. `generer.sh:18-30` : `ACTIVITE_PORT=5434` (ou 5435) seul publie le conteneur d'essai sur le port d'une
   base du porteur si elle est arrêtée. Rien n'est effacé, mais sa base ne redémarre plus. Refuser ces
   ports quand `ACTIVITE_CONTENEUR` n'est pas donné.
5. `generer.ts:5-10` : l'en-tête ne dit pas que `idp.staffToken` écrit `staff_session` en base, et
   présente vendeurs, catalogue et lots comme sans route alors que les routes existent.
