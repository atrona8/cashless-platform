# Fusion par le sens de la SPEC 2.0 cible dans SPECIFICATION.md : plan et registre

Date : 21/12/2026. Aucun fichier de `docs/` n'a été modifié. Cette note remplace la comparaison mot à mot de `contenu_non_integre.md`, gardée seulement comme mesure indicative.

## Ce que dit la structure de la 2.0

`docs/CHANGEMENTS_2.0.md` liste, section par section, ce que la 2.0 change et classe chaque changement : **Dépôt** (déjà dans le code, la SPEC doit le rattraper) ou **À servir** (décidé, pas encore codé). La fusion suit donc le sens, pas le texte, en trois classes :

1. **Dépôt.** Faits que le code, le schéma ou le contrat appliquent déjà (par exemple `PERSONALIZER`, travaux de clé à deux, codes `CL025` à `CL065`, processus à droits séparés). Ils entrent dans `SPECIFICATION.md` comme règles normatives, sans réserve.
2. **Missions livrées** (A passerelle V2, B remboursements, E personnel et droits, J conversion en UV, K profil). Leurs sections doivent déjà être dans la SPEC ; sinon c'est un oubli de report à corriger.
3. **À servir** (missions C, D, F, G, H, I, P non livrées ou non terminées). Décidées par le porteur (ADR 243 à 306) mais pas dans le code. Elles entrent dans la SPEC en bloc marqué « Cible 2.0, mission X, non implémenté », à côté de la règle en vigueur, jusqu'à la livraison de la mission.

## État des missions de la refonte (relevé dans `PROMPTS-A-ENVOYER.md`)

| Mission | Sujet | État relevé |
|---|---|---|
| A | Passerelle locale reportée en V2 | Faite, reportée dans la SPEC |
| B | Retrait des remboursements | Faite, reportée dans la SPEC |
| E | Personnel et droits | Faite, reportée dans la SPEC (§3.2 à §3.4) |
| J | Conversion en UV sur un compte de la plateforme | Spécifiée, planifiée, découpée en lots ; report non visible dans le journal de la SPEC |
| K | Profil de l'utilisateur | Idem |
| C | Guichet et deux détenteurs | Spécifiée et planifiée ; `createDeskTopup` absent du contrat et de la SPEC |
| D, F, G, H, I, P | Bracelet et caution, versements, clôture à deux, grand livre de l'app, app festivalier, accès plateforme | Non lancées |

Des identifiants de la 2.0 comme `deposit_policy`, `customer_app_mode`, `app_psp_selection`, `upward_dispute_mode`, `link_id` et `SELF_TOPUP_KIOSK` n'existent ni dans le schéma, ni dans le contrat, ni dans la SPEC : ils ne sont que dans la cible.

## Registre (`registre_fusion.csv`)

96 changements de `CHANGEMENTS_2.0.md` (hors questions posées au porteur) classés par la méthode ci-dessus.

| Verdict | Nombre |
|---|---|
| INTÉGRER_COMME_CIBLE | 53 |
| SCINDER_DÉPÔT_ET_CIBLE | 18 |
| VÉRIFIER_PRÉSENCE | 8 |
| DÉJÀ_PRÉSENT_PROBABLE | 7 |
| À_RELIRE | 5 |
| À_INTÉGRER_MAINTENANT | 3 |
| ANOMALIE_MISSION_FAITE_NON_REPORTÉE | 1 |
| REPORTER_EN_POINT_OUVERT | 1 |

Le verdict est une première classification automatique, fondée sur l'état indiqué par le projet lui-même et sur la présence des identifiants cités dans la SPEC. Les colonnes `mission_probable` et `verdict` sont des propositions à relire : une mission peut être mal devinée, et un identifiant présent ne prouve pas que la règle l'est.

## À corriger avant de supprimer la cible

1. Les prompts des missions C, D, F, G, H, I et P (`PROMPTS-A-ENVOYER.md`) disent « partir des seules sections 2.0 de la mission dans `docs/SPECIFICATION-2.0-CIBLE.md` ». Ils doivent pointer vers les blocs marqués de `SPECIFICATION.md`.
2. Environ quinze fichiers citent la cible (`PRD.md`, `CHANGEMENTS-PRODUIT-SPEC-2.0.md`, `ANALYSE-IMPACT-REGLEMENTAIRE.md`, dossiers `kitty-specs/`).
3. `CHANGEMENTS_2.0.md` et `CHANGEMENTS-PRODUIT-SPEC-2.0.md` servent de table de passage ; les garder ou les archiver.
4. ADR-307 est à remplacer par un ADR qui dit que la 2.0 vit dans `SPECIFICATION.md`.

## Cas à examiner d'abord

- §6.1 (À_INTÉGRER_MAINTENANT) : Causes de blocage : `other_block`, déblocage après contestation à deux, refusé si autre cause
- §9.4 (À_INTÉGRER_MAINTENANT) : Production en deux processus (`snapshot-content`, `snapshot-signer`), version calculée par la base, `FULL` au-delà de 5 pas, version de maintien ; faux KMS jusqu'à la 12b ; rotation de clé sans approb
- §8.1 (À_INTÉGRER_MAINTENANT) : Le mode `SELF_TOPUP_KIOSK` n'a jamais été au schéma du dépôt : rien à retirer, à ne pas ajouter
- §3.1 (ANOMALIE_MISSION_FAITE_NON_REPORTÉE) : Commerçant rattaché à l'**organisateur** par `party.parent_id` (obligatoire pour tout `MERCHANT`) ; participation limitée aux événements de son organisateur ; interne et externe. Code public du presta
