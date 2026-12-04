# Vérifier la mission J

1. Base : `pg_prove` sur les nouvelles suites (conversion, garde, dette, passage en créance, couverture, borne « un grand livre »).
2. API : `npm test -w @cashless/api -- conversion` puis la batterie complète.
3. Parcours de démo, sur un **événement créé après la migration** :
   - achat Wave dans l'app de 10 000 FCFA → relevé : réception sur `A-PSP-WAVE` (plateforme), conversion, 10 000 UV ;
   - achat en espèces au guichet de 5 000 FCFA → dette du guichet 5 000 ;
   - passage en règlement refusé (`DESK_DEBT_OPEN`) ; dépôt de 5 000 → accepté ;
   - versement au prestataire : un seul, justificatif par bénéficiaire ;
   - position de la plateforme en XOF et couverture : écart 0.
4. Un ancien événement (`LEGACY`) se lit et se clôture comme avant.
