# Compensation d'une vente tardive ou d'une indemnisation réglée après le versement (ADR-444, WP08, migration 0162)

- **Écriture** : un second `ADJUSTMENT` (`BACKOFFICE`, mêmes auteur et valideur que la résolution), écrit par la base dans la
  transaction de la résolution : miroir exact des lignes de droits de la résolution (commerçant, commission, taxe, compte de
  pertes), jamais d'une ligne saisie. Aucun type, aucune route, aucun droit d'écriture nouveaux. Table
  `anomaly_resolution_compensation` (en ajout seul, une ligne par résolution), lecture seule pour `cashless_app`.
- **Déclenchement**, au moment de la résolution `LATE_SALE` ou `INDEMNITY`, si un versement au prestataire est `INITIATED` ou `CONFIRMED`
  (ses écritures ont soldé les droits) ET si le droit à verser reste nul ou négatif :
  - `PREPARED`, `BLOCKED`, aucun versement : rien. La résolution est comprise dans le versement à valider.
  - `INITIATED` : compensation. Si le virement échoue (`FAILED`), le versement refait porte le montant recrédité (ADR-431),
    sans la résolution ; le justificatif de compensation reste dû. Les totaux sont inchangés (somme nulle).
  - `CONFIRMED` : compensation.
  - `FAILED` non encore refait : droit à verser positif, rien ; le versement refait comprend la résolution.
  - Compenser à la confirmation seulement obligerait `settle_payout` à écrire au grand livre, avec un interblocage possible.
- **Droits nés de la résolution** : commerçant (net), commission et taxe de l'organisateur, porteur de la perte (organisateur
  ou prestataire) reviennent à zéro. La redevance de la plateforme n'est pas touchée : la résolution n'en crée pas.
- **Somme non nulle** (le portefeuille gardait un solde : la part prélevée reste due) : pas de compensation. Le droit à verser
  devient positif et le versement complémentaire, déjà prévu par le code, solde tous les droits de la résolution.
- **Verrou** : à l'exécution, `anomaly_resolution_plan` prend `payout-prepare:<grand livre>` (celui de `validate_payout` et de
  la préparation), après l'autorité de débit et avant les soldes. Une validation concurrente passe avant ou après, jamais à moitié.
- **Signe du net commerçant** : la compensation s'écrit toujours. Commission égale à la vente : « rien à payer » ; supérieure :
  le relevé porte que le commerçant doit le net, hors du système (`merchant_amount` négatif).
- **Justificatif** : relevé existant du commerçant (`getPartyStatement`), ligne « à payer hors système » ; les autres parties
  gardent leur catégorie avec « compensation, sans ordre de paiement ». Table : montant net, commerçant, versement. Aucun ajout au contrat. Un affichage sur l'anomalie (WP09) demanderait un champ : au porteur.
- **Indemnisation** (précision du porteur) : même chemin et mêmes bornes ; au commerçant sans défaut du logiciel, aucune
  écriture donc aucune compensation.
- **Annulation après compensation** : hors ligne synchronisée après coup, refusée (rien n'est écrit, une anomalie reste
  ouverte sans résolution possible) ; au back-office, ni l'écriture de la résolution ni la compensation ne se contre-passent
  (`404` par la route, `CL001` en base). L'événement se clôt.
- **Sans rien à verser** (OP-N418) : aucun versement, donc aucune compensation, `CLOSED` reste refusé.
