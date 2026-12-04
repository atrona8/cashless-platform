# Implementation Plan: Conversion en UV sur un compte de la plateforme (mission J de la refonte SPEC 2.0)

**Branch**: `feat/conversion-uv` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/conversion-uv-01M8VE70/spec.md`

## Summary

Pour tout grand livre d'événement ouvert après la migration, la **plateforme** devient l'émetteur des UV et la
titulaire des comptes d'argent (`A-BANQUE`, `A-PSP-*`) ; les comptes de caisse `A-CAISSE-<série>` et `A-TRANSIT` sont
au nom du **détenteur du guichet** et leur solde est sa **dette** envers la plateforme (dans la caisse pendant la
session, arrêtée dans `A-TRANSIT` à la fermeture). Chaque achat d'UV (`TOPUP`,
`TOPUP_CASH`) passe par un compte de passage `C-CONVERSION` : l'argent entre, puis il est converti en UV (1 UV = 1 FCFA),
dans la même transaction, et une garde refuse toute transaction qui laisse ce compte non soldé. Le dépôt d'espèces
(`CASH_DEPOSIT`, `A-TRANSIT` → `A-BANQUE`) vaut versement du détenteur à la plateforme ; le passage en règlement est refusé tant qu'une caisse
n'est pas soldée ; après 15 jours, deux personnes de la plateforme passent la dette en créance sur le prestataire. Les
droits des commerçants, de l'organisateur et du prestataire deviennent **un seul versement au prestataire** par
événement, justifié ligne par ligne ; la redevance de la plateforme reste à part. Les grands livres déjà ouverts ne
changent pas.

### Décisions du porteur

| # | Décision | Decision Moment |
|---|---|---|
| S1 | « Nous » = la plateforme, un compte pour tous les prestataires | `01M8VE7SJ812B95DM00RBAKBB1` (specify) |
| S2 | Guichet encaisseur pour la plateforme, dette du détenteur du guichet | `01M8VEEAQA2A1JX8ABNM757KDT` (specify) |
| S3 | La plateforme paie le prestataire, un versement par événement | `01M8VEJSA8NZ72TY0566EGPCWD` (specify) |
| P1 | Comptes `A-*` de chaque grand livre d'événement au nom de la plateforme, vue consolidée par devise ; `A-CAISSE` au nom du détenteur du guichet = sa dette | `01M8Y68BPW4BGRX05X3095YY5E` |
| P2 | Une transaction, deux paires de lignes par `C-CONVERSION`, solde nul gardé | `01M8Y6A83WR2D9DNQMC8CXDGZG` |
| P3 | Dette non versée : après 15 jours (provisoire), à deux personnes de la plateforme, créance sur le prestataire retenue sur son versement | `01M8Y6E76C8JV0E72J3ZP47DM4` |
| P4 | Concentration des fonds : séparation par grand livre, contrôle de couverture par événement et devise avec alerte ; écart consigné jusqu'à l'avis du juriste ; compte cantonné ajouté aux questions du juriste | `01M8Y6FK81X1X9KW61Z515TVR9` |
| P5 | Droit unique du prestataire par événement, redevance à part, détail gardé en justificatif ; F garde calendrier, validation, blocage | `01M8Y6JT1MXT774VAXRM4TE159` |
| P6 | Nouveau modèle pour les grands livres ouverts après la migration, sans remise à zéro | `01M8Y6NV839JYTJ8BNDJM424BG` |

Synthèse technique confirmée par le porteur le 03/12/2026, avec deux choix de l'agent : (a) à la création d'un
événement, `funds_holder` désigne désormais le détenteur du guichet et `issuer` est retiré du contrat (retrait permis
par ADR-307, équipes prévenues) ; (b) un événement créé après la migration est ajouté aux données de démo.

### Écart à la synthèse, qui ne touche pas la sécurité

La synthèse annonçait un nouveau SQLSTATE pour le refus du règlement. Les conditions de passage existantes refusent
déjà avec `CL019` et un motif nommé (`event_transition_conditions`, migration `0084`) : la dette ouverte devient une
condition nommée `DESK_DEBT_OPEN` sous `CL019`. Aucun SQLSTATE nouveau, donc OP-N219 sans objet ici.

### Précisions du plan (03/12/2026, après l'addendum documentaire)

Points relevés à la relecture du plan ; aucun n'affaiblit la sécurité.

1. **Moyen « Autre » au guichet : mission C.** `main` ne connaît pas `TOPUP_OTHER` (ADR-298, non codé). J couvre les
   espèces (`TOPUP_CASH`) ; la dette « Autre » et sa ventilation par moyen viennent avec C, sur le même modèle (comptes
   « Autre » au nom du détenteur du guichet). La spec est amendée en conséquence (US2 scénario 2, FR-004, C-005).
2. **Casse : règle actuelle inchangée.** Sa destination reste celle du profil et du contrat (`ORG_CASSE`, `OPE_CASSE`
   ou `L-LEGAL-CASSE`, `closing/calculators/breakage.ts`). La part de l'organisateur et du prestataire entre dans le
   versement unique ; la plateforme ne garde que sa redevance. Le mot « chez nous » du directeur (B, D4) est lu comme
   « dans le système », non comme « à la plateforme » : à confirmer par le porteur s'il voulait la casse à la
   plateforme (ce serait un changement de contrat, hors J).
3. **Versement unique = somme des droits nets existants.** Après les étapes de règlement actuelles (casse, frais du
   prestataire, redevance de la plateforme, frais PSP déjà imputés par `fee_rule`), le versement au prestataire est la
   somme des droits nets des commerçants, de l'organisateur et du prestataire ; la redevance de la plateforme reste un
   droit séparé. Aucun calcul de frais nouveau.
4. **Retenue d'une dette passée en créance.** `DESK_DEBT_TO_OPERATOR` débite `L-OPE-PERTES` : le droit net du
   prestataire baisse d'autant, donc son versement. S'il devient négatif, c'est la créance restante : la condition
   existante « droits nets soldés » garde le passage à `CLOSED` refusé jusqu'à son règlement, enregistré par
   l'`ADJUSTMENT` à deux existant.
5. **Annulation au guichet.** La contre-passation (`REVERSAL`) inverse toutes les lignes d'origine
   (`ledger/builders/festival/reversal.ts`) : conversion et dette s'annulent ensemble, sans code nouveau ; un test le
   prouve.
6. **Tests de borne de P3** (règle 3, même sans point ouvert) : passage en créance refusé avant le délai, refusé avec
   une seule personne ou une personne hors plateforme, et jamais d'UV émise par une réception de dépôt.
7. **Données de démo** : un événement `PLATFORM` ajouté aux données de démonstration (IC-08).

## Technical Context

**Language/Version**: TypeScript 5.x sur Node.js 22 (API NestJS) ; PostgreSQL 17 (migrations SQL, pgTAP) ; Python 3 (générateurs `gen_tests.py`, `gen_golden.py`, moteur de référence)
**Primary Dependencies**: existantes seulement (NestJS, `pg`, pgTAP, openapi-typescript) ; aucune dépendance ajoutée ni retirée
**Storage**: PostgreSQL 17 : une migration `0106_platform_conversion.sql` (premier numéro libre) ; le kit `schema_grand_livre_cashless.sql` n'est pas modifié
**Testing**: pgTAP (`packages/ledger-sql/tests`), générateurs puis `scripts/check-generated.sh`, Jest de l'API (`apps/api/test`), garde de stabilité du contrat, génération des types du contrat ; mode accéléré : chaque règle entre par un test qui échoue, batterie complète à la fin
**Target Platform**: serveurs Linux (API, maintenance)
**Project Type**: monorepo (base, API, contrat, back-office en lecture)
**Performance Goals**: NFR-002 : paiement inchangé (serveur seul p95 ≤ 200 ms) ; l'achat d'UV gagne deux lignes par transaction
**Constraints**: production fermée (C-002, OP-B3) ; taux fixe sans paramètre (C-003) ; réseau limité intact (C-001) ; anciens grands livres intouchés (P6) ; `.sql` générés intouchés (C-006)
**Scale/Scope**: 1 migration ; 2 types de transaction nouveaux ; 3 constructeurs modifiés ; ~4 opérations du contrat ajoutées ou modifiées ; ~15 fichiers de tests ; 5 documents normatifs

### Supply chain (DIRECTIVE_051)

Aucune dépendance ajoutée, retirée ni mise à jour : contrôle sans objet. Aucune passe adversariale requise.

## Charter Check

Charter absent (`.kittify/charter/charter.yaml`) : section sautée. Règles de `CLAUDE.md` appliquées :
- règle 1 : les deux faiblesses nouvelles (P3 dette non versée, P4 concentration des fonds) ont été soumises au porteur
  avant tout code et tranchées ;
- règle 2 : aucun faux introduit ; la production reste fermée par OP-B3 ;
- règle 3 : P4 est un écart accepté : point ouvert **OP-N236**, **ADR-313**, test qui échoue si une transaction touche
  deux grands livres ou si la couverture d'un événement s'écarte ; report dans `PROMPTS-A-ENVOYER.md` et `PRD.md` (C, F,
  H). P3 ne laisse pas de dette perdue (retenue sur le versement) : consigné dans ADR-313 sans point ouvert ;
- règle 4 : fichiers à faire relire listés en fin de plan ;
- sources normatives : SPEC 2.0 cible (ADR-294, deux détenteurs et compensation) contredite par S1 à S3 : signalé, ADR-313
  remplace ADR-294 et modifie ADR-70 et ADR-298 (point 3, compensation, et point 4, position par détenteur).

## Project Structure

### Documentation (this mission)

```
kitty-specs/conversion-uv-01M8VE70/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database-changes.md
│   └── api-changes.md
└── tasks.md            (par /spec-kitty.tasks)
```

### Source Code (repository root)

```
packages/ledger-sql/
├── migrations/0106_platform_conversion.sql     # modèle, garde, types, conditions, vues
├── tests/                                      # pgTAP nouveaux
├── gen_tests.py, gen_golden.py, scenario_reference.json, moteur_ecritures_reference.py
apps/api/src/
├── ledger/builders/festival/topup.ts           # TOPUP, TOPUP_CASH par C-CONVERSION
├── ledger/builders/closing/                    # DESK_DEBT_TO_OPERATOR, versement au prestataire
├── payouts/                                    # droit unique du prestataire, justificatif
├── events/                                     # création : funds_holder = détenteur du guichet, issuer retiré
├── closing/                                    # condition DESK_DEBT_OPEN, délai de 15 jours
├── approval/                                   # action DESK_DEBT_WRITEOFF (à deux)
└── statements/                                 # relevés : réception puis conversion
apps/api/test/                                  # Jest unitaires et intégration
packages/contracts/openapi.yaml, contract-baseline.json
docs/DECISIONS_ADR.md (ADR-313), docs/POINTS_OUVERTS.md (OP-N236), docs/SPECIFICATION.md,
docs/SPECIFICATION-2.0-CIBLE.md, docs/passation-J/note-equipes.md
```

**Structure Decision**: monorepo existant ; tout changement de schéma passe par la migration 0106 ; la logique
d'écriture reste dans les constructeurs, seuls appelants de `post_transaction`.

## Implementation Concern Map

> Les préoccupations ne sont pas des lots ; `/spec-kitty.tasks` les découpe.

| IC | Préoccupation | Exigences | Points d'attention |
|---|---|---|---|
| IC-01 | **Modèle du grand livre** : `ledger.funds_model` (`LEGACY` / `PLATFORM`), `open_event_ledger` qui, après la migration, pose la plateforme en émetteur et titulaire de `A-BANQUE` et `A-PSP-*`, crée `C-CONVERSION` ; `A-CAISSE-<série>` et `A-TRANSIT` au nom du détenteur du guichet (`event.funds_holder`) | FR-001, FR-010, P1, P6 | anciens grands livres en `LEGACY` sans aucune ligne touchée ; RLS et rôles inchangés |
| IC-02 | **Écriture de conversion et garde** : `TOPUP`, `TOPUP_CASH` en deux paires de lignes ; garde de fin de transaction : `C-CONVERSION` soldé, et en `PLATFORM` tout crédit `L-WAL-P` d'un achat porte sa conversion | FR-002, FR-003, FR-008, NFR-003, P2 | idempotence et annulation au guichet inchangées ; lots hors ligne (`TOPUP_CASH` en `OFFLINE_SYNC`) ; frais PSP ; moteur de référence Python et 19 cas normatifs à étendre |
| IC-03 | **Dette du guichet** : solde des `A-CAISSE-*` (session ouverte) puis de `A-TRANSIT` (arrêtée par `CASH_CLOSE`) ; `CASH_DEPOSIT` = réception ; condition `DESK_DEBT_OPEN` (`CL019`) vers `SETTLING` ; dépôt supérieur à la dette refusé par la règle existante du solde non négatif de `A-TRANSIT` | FR-004, FR-005, FR-006 | écart de caisse (`CASH_DIFF`) suit le compté ; événement sans guichet : condition vide |
| IC-04 | **Passage en créance** : type `DESK_DEBT_TO_OPERATOR` (débit `L-OPE-PERTES`, crédit `A-TRANSIT`), demande à deux (`DESK_DEBT_WRITEOFF`), personnes de la plateforme, ouvert 15 jours après `ends_at` (réglage de la plateforme, défaut provisoire) | P3 | jamais avant le délai ; même personne interdite deux fois ; audit |
| IC-05 | **Versement unique au prestataire** : en `PLATFORM`, droits des commerçants et de l'organisateur rattachés au prestataire ; un versement par événement dont les lignes soldent chaque droit ; justificatif par bénéficiaire ; redevance de la plateforme à part | FR-007, P5 | conditions de clôture « droit net non nul » restent vraies ; calendrier et validation restent ceux d'aujourd'hui jusqu'à F |
| IC-06 | **Couverture et consolidation** : vue `platform_cash_position` (par devise, `A-*` de titulaire plateforme de tous les grands livres `PLATFORM`), vue `issuance_coverage` (par événement et devise : UV en circulation = converti − dépensé − casse), anomalie si écart ≠ 0 ; test « une transaction = un grand livre » | FR-008, FR-009, NFR-001, P4 | lecture plateforme seulement ; scénario de référence en `PLATFORM` |
| IC-07 | **Contrat et API** : création d'événement (`funds_holder` = détenteur du guichet, `issuer` retiré), lecture de la position de la plateforme, de la dette d'un guichet, du justificatif de versement, demande de passage en créance ; baseline de stabilité citant ADR-307 | FR-011, choix (a) | équipes clientes prévenues avant la fusion |
| IC-08 | **Documents et démo** : ADR-313, OP-N236, `SPECIFICATION.md`, SPEC 2.0 cible, `PRD.md`, `PROMPTS-A-ENVOYER.md` (C, F, H héritent), note aux équipes, données de démo avec un événement `PLATFORM` | FR-010, FR-011, choix (b) | questions au juriste complétées (compte cantonné, rôle du prestataire) |

```mermaid
flowchart LR
  F[Festivalier] -- Wave / carte --> PSP["A-PSP-* (plateforme)"]
  F -- espèces --> CAISSE["A-CAISSE-série (détenteur du guichet) = dette"]
  CAISSE -- CASH_CLOSE --> TR["A-TRANSIT (détenteur du guichet) = dette arrêtée"]
  PSP --> CONV[C-CONVERSION]
  CAISSE --> CONV
  CONV --> WAL["L-WAL-P (UV du festivalier)"]
  TR -- CASH_DEPOSIT --> BANQUE["A-BANQUE (plateforme)"]
  TR -. après 15 j, à deux .-> OPE["L-OPE-PERTES (prestataire)"]
  BANQUE -- un versement par événement --> P[Prestataire]
  P -. hors système .-> M[Organisateur et commerçants]
```

## Complexity Tracking

Aucune violation.

## Fichiers à faire relire par une personne (règle 4)

- `packages/ledger-sql/migrations/0106_platform_conversion.sql` (titulaires des comptes, garde de conversion, droits de la base sur les nouvelles vues et fonctions) ;
- `apps/api/src/ledger/builders/festival/topup.ts` et le constructeur `DESK_DEBT_TO_OPERATOR` (argent réel) ;
- le versement unique au prestataire (`apps/api/src/payouts/`).
