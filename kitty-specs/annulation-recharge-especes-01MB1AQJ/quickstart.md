# Vérifier la mission RE

1. Base : `source tools/dev-db/env.sh`, puis les suites pgTAP de la mission.
2. API : recharger 100 000 sur un bracelet neuf (frais 500, caution 1 000), corriger à 10 000 avec un superviseur : solde payé 8 500, caisse 10 000.
3. Refus à essayer : sans jeton, jeton du caissier, jeton réutilisé, autre bracelet, session fermée, solde trop petit, seconde correction.
4. Écriture directe avec le rôle `cashless_app` : la base refuse l'annulation.
5. Compter la caisse, corriger, fermer : un nouveau comptage est demandé.
6. Messages : en développement, l'envoi simulé montre un seul message ; aucun envoi réel.
