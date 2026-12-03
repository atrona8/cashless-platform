# Séquences : mission conversion-uv-01M8VE70

> État : **plan finalisé, rien n'est codé**. Diagramme `/illustre`, police sans empattement, généré le 03/12/2026 par `diagrams/generate.py` avec le bandeau « Plan, non implémenté », relu en image (deux ajustements après la première relecture : sens de la dernière flèche, libellé du dépôt raccourci). Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Achat d'UV au guichet : conversion, dette, règlement refusé puis accepté

![Achat au guichet et dette](diagrams/sequence-achat-guichet-dette.png)

Sources : [`sequence-achat-guichet-dette.excalidraw`](diagrams/sequence-achat-guichet-dette.excalidraw), [`sequence-achat-guichet-dette.svg`](diagrams/sequence-achat-guichet-dette.svg).

Le caissier enregistre un achat en espèces. En une transaction, l'API écrit `A-CAISSE-<série>` vers `C-CONVERSION`, puis `C-CONVERSION` vers `L-WAL-P` ; la garde de fin de transaction refuse un `C-CONVERSION` non soldé. Le solde de la caisse, au nom du détenteur du guichet, est sa dette envers la plateforme. La fermeture de caisse (`CASH_CLOSE`) l'arrête dans `A-TRANSIT`. Tant qu'elle est ouverte, le passage en `SETTLING` est refusé (`CL019`, condition `DESK_DEBT_OPEN`, motif avec le montant dû). Le dépôt (`CASH_DEPOSIT`, `A-TRANSIT` vers `A-BANQUE`, plateforme) la solde ; le règlement passe ensuite.

Restent en texte :
- **Achat par PSP** : à la confirmation du paiement, une transaction écrit `A-PSP-*` (plateforme) vers `C-CONVERSION`, puis `C-CONVERSION` vers `L-WAL-P` ; les frais PSP sont inchangés ; clé d'idempotence `<psp>:<id>` : un webhook rejoué ne convertit pas deux fois ; paiement non confirmé : aucune UV.
- **Dette non versée** : 15 jours après `ends_at` (réglage provisoire), deux personnes distinctes de la plateforme approuvent `DESK_DEBT_WRITEOFF` ; `DESK_DEBT_TO_OPERATOR` (débit `L-OPE-PERTES`, crédit `A-TRANSIT`) ; la créance est retenue sur le versement du prestataire, un reste éventuel demeure ouvert.
- **Versement unique** : à la fin du règlement, un seul versement au prestataire, les lignes soldent chaque droit (`L-ORG-*`, commerçants, `L-OPE-*`) vers `L-VERS-ENCOURS` ; justificatif par bénéficiaire ; redevance de la plateforme à part.
- **Couverture** : `issuance_coverage` compare, par événement et devise, les UV en circulation à converti moins dépensé moins casse ; écart non nul : anomalie.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Clôture d'un événement (§12.1) » (condition `DESK_DEBT_OPEN` avant `SETTLING`, versement unique) ; les flux de recharge par PSP et au guichet gagnent l'écriture de conversion. Vues globales non redessinées tant que rien n'est codé.

## Nécessaire pour cette mission ? Oui : l'achat d'UV change l'ordre et la nature des écritures, et le règlement dépend désormais de la dette du guichet (proposition de l'Agent, en attente de confirmation du porteur).
## Complet ? Oui pour le plan (03/12/2026) : achat au guichet, dette, refus et dépôt dessinés (1 diagramme `/illustre` relu), achat PSP, dette non versée, versement unique et couverture en texte ; à recaler sur le code à la review (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent, en attente de confirmation du porteur.
