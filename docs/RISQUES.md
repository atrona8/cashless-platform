# Registre des risques

> Créé le 21/12/2026 (ADR-417, D-055). Tenu à jour à chaque phase. Les actions viennent de `POINTS_OUVERTS.md` §7 ; les lignes ci-dessous sont les risques ouverts qu'elles couvrent.

| # | Risque | Effet | Mesure | Responsable | Suivi |
|---|---|---|---|---|---|
| R1 | La puce du bracelet ne se comporte pas comme prévu (reprise après NAK, compteur, protection) | Paiement hors ligne non sûr | Validation sur de vrais bracelets (action 1) | Porteur du projet | `POINTS_OUVERTS.md` §7 |
| R2 | Des téléphones lisent mal le NFC | Files d'attente aux stands | Campagne de mesure ; versions minimales à fixer (action 2) | Porteur du projet | §15 compatibilité |
| R3 | Latence depuis Dakar trop forte | Paiements lents | Mesure sur trois opérateurs (action 3, critère 20) ; région confirmée ensuite (OP-N11) | Porteur du projet | §16 critère 20 |
| R4 | Surcoût d'un QR différent par bracelet | Coût du matériel | Demande au fournisseur (action 4, ADR-36) | Porteur du projet | |
| R5 | La charge du plus grand événement dépasse la cible | Indisponibilité | Taille à préciser (action 5), test de charge en recette | Porteur du projet | §15, §16 critère 5 |
| R6 | Faille non vue à la conception | Fuite ou fraude | Revue de conception externe (action 6), registre de menaces, test d'intrusion (action 7) | Porteur du projet, auditeur | §13.6 |
| R7 | Durées de conservation ou rôle juridique contestés | Blocage de la production | Liste de questions au juriste (D-038), durées provisoires à valider (D-053) | Porteur du projet | `audit-spec/11_D10_vie-privee-legal/questions_juriste.md` |
| R8 | Panne d'un prestataire de paiement | Recharges impossibles | Espèces seulement au guichet, consigne écrite par fournisseur | Exploitation | §15 |
| R9 | Fermeture du compte refusée par un magasin d'applications | App non publiée | Opérations de l'API et écrans (ADR-415) | Mission v3 | OP-N375 |
