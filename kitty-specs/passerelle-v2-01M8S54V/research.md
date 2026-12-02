# Research — Passerelle locale reportée en V2

## R-01 — État de la recharge en espèces hors ligne

- **Decision**: rien à coder pour le refus ; documenter et marquer le réglage obsolète.
- **Rationale**: déjà refusée depuis la mission 7 (décision du porteur du 30/10/2026, R-02 de la mission 7) :
  contrainte `offline_policy_cash_topup_off` (`cash_topup_offline IS NOT TRUE`, CL047, migration 0043) et rejet
  `OFFLINE_NOT_ALLOWED` / `NON_COMPLIANT_OPERATION` dans `offline-operation.processor.ts:148`. La contradiction avec
  `sync_protocol.md` §5.4 et §7.5, signalée à l'époque, est levée par cette mission.
- **Exception V2** : `online-ref-resolver.ts:78` traite le `TOPUP_CASH` d'un terminal d'une passerelle perdue ; chemin
  de la passerelle, gardé (C-001), inatteignable sans passerelle inscrite.
- **Alternatives**: retirer le champ du contrat (rejeté : champ obligatoire des réponses, absent de la liste « À
  retirer » d'ADR-307 ; décision D5).

## R-02 — Chemins qui donnent l'autorité à une passerelle

- **Decision**: garder `register_edge_gateway` (0058) et `edge_grant_authority` (0059) ; inventorier au lot les autres
  fonctions d'écriture de l'autorité vers `EDGE` (`edge_event_handover_open`, rôles de secours `STANDBY`, 0065) et y
  poser la même garde si elles peuvent créer une passerelle ou lui donner l'autorité.
- **Rationale**: une seule garde sur l'inscription suffirait en théorie (pas de passerelle, pas de bascule), mais une
  passerelle déjà inscrite dans une base de test ou de démonstration pourrait encore recevoir l'autorité : défense en
  profondeur sur les deux chemins.
- **Alternatives**: supprimer les fonctions (rejeté, C-001) ; déclencheur sur la table de l'autorité (possible, choix
  du lot si plus simple et prouvé équivalent).

## R-03 — Interrupteur de test (D1)

- **Decision**: table `gateway_v2_switch` à une ligne, propriété du propriétaire de la base, sans GRANT ; lecture par
  `gateway_v2_enabled()` SECURITY DEFINER ; fermée par défaut (aucune ligne = fermé).
- **Rationale**: un paramètre de session (GUC) serait réglable par n'importe quel rôle connecté ; une table sans droit
  ne l'est que par le propriétaire. Le processus `edge` refuse en plus de démarrer en production, quelle que soit la
  valeur de l'interrupteur.
- **Amendement du 02/12/2026 (/spec-kitty.tasks)** : interrupteur **par prestataire** (`operator_id` en clé). Raison :
  les suites Jest partagent une base et tournent en parallèle ; une ligne globale ouverte par une suite de la
  passerelle rendrait instables les tests du refus. Renforcement (ouverture plus étroite), consigné dans ADR-308.
  Les fonctions brutes du kit ne sont pas gardées : la suite de référence générée les appelle en propriétaire, et
  aucun rôle applicatif ne peut les exécuter (`post-roles.sql` §9c).
- **Risque accepté (porteur, 01/12/2026)**: une personne qui détient le compte propriétaire de la base de production
  peut ouvrir la garde en base ; le refus de démarrer en production reste. Consigné par OP-N218 et ADR-308.

## R-04 — Code d'erreur

- **Decision**: SQLSTATE **CL070** → `422 GATEWAY_V2_ONLY`.
- **Rationale**: CL065 à CL069 sont pris sur `main` (0097, 0101). La SPEC 2.0 cible réserve CL066, CL067 et CL068 à
  d'autres refus (ADR-298, 302, 305) : collision à régler par les missions B à H (OP-N219).
- **Alternatives**: réutiliser `SERVICE_UNAVAILABLE` (rejeté : réessayable, trompeur) ou `DEVICE_MODE_NOT_ALLOWED`
  (sens différent).

## R-05 — CI

- **Decision**: retirer le job `gateway-e2e` ; les gardes de la passerelle qui tournent dans le job `ledger` (unitaires
  de `apps/gateway` s'il y en a) sont gardées si elles ne demandent pas d'inscription.
- **Rationale**: décision S3 ; le job portait aussi les mesures de latence instables de la passerelle.
