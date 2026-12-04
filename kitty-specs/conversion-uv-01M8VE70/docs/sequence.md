# Séquences : mission conversion-uv-01M8VE70

> État : **implémentée, review terminée le 04/12/2026, acceptée (`0c8408c6`) et fusionnée sur `feat/conversion-uv` (`ad10ed58`) le 04/12/2026, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026.** Diagramme `/illustre`, police sans empattement, régénéré le 04/12/2026 par `diagrams/generate.py` (bandeau « Implémenté, approuvé, fusionné sur `feat/conversion-uv` »), relu en image : le flux du plan était exact ; changés : le bandeau, la note de pied (trois lignes, plus de débordement), le code de la garde (`CL007`) et le message de refus (409). Sources dans [`diagrams/`](diagrams/).

## Flux internes propres à cette mission

### Achat d'UV au guichet : conversion, dette, règlement refusé puis accepté

![Achat au guichet et dette](diagrams/sequence-achat-guichet-dette.png)

Sources : [`sequence-achat-guichet-dette.excalidraw`](diagrams/sequence-achat-guichet-dette.excalidraw), [`sequence-achat-guichet-dette.svg`](diagrams/sequence-achat-guichet-dette.svg).

Le caissier enregistre un achat en espèces. En une transaction, l'API écrit `A-CAISSE-<série>` vers `C-CONVERSION`, puis `C-CONVERSION` vers `L-WAL-P` ; la garde de fin de transaction refuse un `C-CONVERSION` non soldé (`CL007`, contrôle de solde non négatif ; une quatrième garde exige un débit d'`ASSET` dans la même transaction). Le solde de la caisse, au nom du détenteur du guichet, est sa dette envers la plateforme. La fermeture de caisse (`CASH_CLOSE`) l'arrête dans `A-TRANSIT`. Tant qu'elle est ouverte, le passage en `SETTLING` est refusé (`CL019`, condition `DESK_DEBT_OPEN`, réponse 409 `CLOSING_CONDITION_NOT_MET`, motif avec le montant dû). Le dépôt (`CASH_DEPOSIT`, `A-TRANSIT` vers `A-BANQUE`, plateforme) la solde ; le règlement passe ensuite.

Restent en texte :
- **Achat par PSP** : à la confirmation du paiement, une transaction écrit `A-PSP-*` (plateforme) vers `C-CONVERSION`, puis `C-CONVERSION` vers `L-WAL-P` ; les frais PSP sont inchangés ; clé d'idempotence `<psp>:<id>` ; aucune configuration PSP plateforme n'est créable par l'API (la démo la pose hors API) : un webhook rejoué ne convertit pas deux fois ; paiement non confirmé : aucune UV.
- **Dette non versée** : 15 jours après `ends_at` (réglage provisoire), deux personnes distinctes de la plateforme approuvent `DESK_DEBT_WRITEOFF` ; `DESK_DEBT_TO_OPERATOR` (débit `L-OPE-PERTES`, crédit `A-TRANSIT`) ; la créance est retenue sur le versement du prestataire, un reste éventuel demeure ouvert. **Limite réalisée** : par HTTP, un `PLATFORM_ADMIN` reçoit 403 (ADR-315) ; le flux n'est prouvé que par les services.
- **Versement unique** : à la fin du règlement, un seul versement au prestataire, somme signée des droits nets (retenue comprise), les lignes soldent chaque droit (`L-ORG-*`, commerçants, `L-OPE-*`) vers `L-VERS-ENCOURS` ; justificatif par bénéficiaire ; redevance de la plateforme à part.
- **Couverture** : `issuance_coverage` compare, par événement et devise, les UV en circulation à converti moins dépensé moins casse ; écart non nul : anomalie `ISSUANCE_COVERAGE_GAP`, passage en règlement refusé sans annuler l'anomalie ; `/platform/cash-position` renvoie 409 s'il y a plusieurs devises.

## Flux transverses auxquels cette mission participe (référence, pas dupliqué)

Voir `docs/05-sequence-diagrams.md`, flux : « Clôture d'un événement (§12.1) » (condition `DESK_DEBT_OPEN` avant `SETTLING`, versement unique) ; les flux de recharge par PSP et au guichet gagnent l'écriture de conversion. Vues globales de 05 : ligne d'index recalée, flux non redessinés (règle E3 : le flux reste local).

## Nécessaire pour cette mission ? Oui : l'achat d'UV change l'ordre et la nature des écritures, et le règlement dépend désormais de la dette du guichet (proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur).
## Complet ? Oui, recalé à la review (04/12/2026) : achat au guichet, dette, refus et dépôt dessinés (1 diagramme `/illustre` régénéré et relu), achat PSP, dette non versée, versement unique et couverture en texte recalés sur le code (proposition de l'Agent, en attente de confirmation du porteur).
## Validé par : proposition de l'Agent le 04/12/2026, en attente de confirmation du porteur.
