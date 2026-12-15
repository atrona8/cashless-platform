---
schema_version: 1
artifact_type: spec-kitty.analysis-report
command: /spec-kitty.analyze
mission_slug: corrections-audit-01M9XGQ7
mission_id: 01M9XGQ769CPA2A63N2AJ7PH4M
generated_at: '2026-12-15T21:28:16.388931+00:00'
analyzer_agent: unknown
input_artifacts:
  spec.md:
    path: kitty-specs/corrections-audit-01M9XGQ7/spec.md
    sha256: 02e5fa3edfe2f0b4d7fe9602ea417506a2653620dcf671cef6c67e41327a78df
  plan.md:
    path: kitty-specs/corrections-audit-01M9XGQ7/plan.md
    sha256: 36e590638d7df4533d3c2cdef4089159ec089822c95db7b6b1413c781a047946
  tasks.md:
    path: kitty-specs/corrections-audit-01M9XGQ7/tasks.md
    sha256: c260a7563133a92c557e64c26abae8b709a04986204ad4ee401d7ca8d495096e
  charter:
    path:
    sha256:
verdict: blocked
issue_counts:
  critical: 0
  high: 2
  low: 3
  medium: 3
  info: 0
findings:
- id: I1
  severity: high
  category: inconsistency
  summary: "interfaces §2.1 : app_user_mark_kc_sync refuse une personne d'un prestataire hors session de ce prestataire, alors que le travailleur (cashless_maint, sans prestataire) et la réactivation par un PLATFORM_ADMIN (session sans prestataire, cible OPERATOR_ADMIN) doivent l'appeler : FR-024 inatteignable."
- id: U1
  severity: high
  category: underspecification
  summary: 'WP03 T012 (a) liste les personnes qui ont un accès de caissier ou de superviseur sans compte miroir, mais aucune fonction SQL ne les rend (staff_mirror_reconcile ne lit que staff_mirror_account) et WP03 ne possède aucune migration : FR-023 inatteignable sans une fonction dans 0134 (WP02).'
- id: U2
  severity: medium
  category: underspecification
  summary: "WP13 T060 : lien vers le détail d'une recharge PSP depuis les anomalies (profils OPE et ORG), mais getPspTopup n'est lisible que par l'ORGANIZER_ADMIN de l'événement : l'OPERATOR_ADMIN suivrait un lien vers un 404."
- id: I2
  severity: medium
  category: inconsistency
  summary: research.md R-04 dit la marque « à synchroniser » visible dans la fiche de la personne ; interfaces A8 ne l'expose pas (C-002). Question au porteur notée, rien de codé.
- id: I3
  severity: medium
  category: inconsistency
  summary: "spec.md récit 7 : « la suite de scénarios et la suite d'accessibilité passent en CI » ; décision du plan (DM-01M9XJWH…) : Playwright en local, sans job de CI. La décision du porteur prime ; formulation du récit à aligner."
- id: I4
  severity: low
  category: inconsistency
  summary: plan.md IC-03 et FR-008 « à construire » alors que le bloc DeviceSync est déjà livré par la reprise (interfaces A1) ; WP09 T040 le vérifie seulement.
- id: I5
  severity: low
  category: inconsistency
  summary: 'quickstart.md : reprise par rebase puis merge --no-ff ; faite par fusion de feat dans la branche du collaborateur puis avance rapide (historique gardé, même contenu).'
- id: I6
  severity: low
  category: inconsistency
  summary: 'FR-010 prévoit des actions à deux si le serveur de H existe ; aucune opération de H au contrat : WP12 livre la lecture seule annoncée (A9), conforme aux Hypothèses de la spec.'
---

## Specification Analysis Report

Mission `corrections-audit-01M9XGQ7`, 15/12/2026. Pas de charte Spec Kitty (`.kittify/charter/` absent) : contrôle de
charte sans objet ; règles de `CLAUDE.md` vérifiées à la place (règles 1 à 4 portées par la fiche commune et WP15).

| ID | Category | Severity | Location(s) | Summary | Recommendation |
|----|----------|----------|-------------|---------|----------------|
| I1 | Inconsistency | HIGH | interfaces.md §2.1, §2.2 ; WP02 T006 ; WP03 T012, T013 | La borne de `app_user_mark_kc_sync` (prestataire de la session, ou personne de la plateforme sans prestataire) refuse les deux appelants prévus : le travailleur de maintenance (aucune session de prestataire) et la réactivation d'un `OPERATOR_ADMIN` par un `PLATFORM_ADMIN` | Borne par appelant : `cashless_app` doit avoir la session du prestataire de la personne, ou être un acteur de la plateforme pour une personne dont tous les rôles sont `OPERATOR_ADMIN` (même borne que `user_reactivate`) ; `cashless_maint` : `p_pending = false` seulement. Corriger `interfaces.md` §2.1 (pas spec, plan ni tasks) |
| U1 | Underspecification | HIGH | interfaces.md §2.2 (a) ; WP03 T012 ; WP02 | Aucune fonction ne liste les personnes qui ont un accès du personnel sans miroir ; WP03 n'a pas de migration | Ajouter à `0134` (WP02) `staff_mirror_missing(p_limit int) RETURNS TABLE(user_id uuid, operator_id uuid)`, DEFINER, EXECUTE à `cashless_maint` seul, test pgTAP ; l'inscrire dans `interfaces.md` §2.1 et dans le prompt de WP02 |
| U2 | Underspecification | MEDIUM | WP13 T060 ; interfaces §3 | Lien depuis les anomalies (OPE, ORG) vers une lecture réservée à l'`ORGANIZER_ADMIN` | Afficher le lien seulement quand `operation-roles.ts` donne `getPspTopup` au rôle actif ; un test le prouve |
| I2 | Inconsistency | MEDIUM | research.md R-04 ; interfaces A8 | Visibilité de la marque dans la fiche | Garder A8 (C-002) ; question au porteur, réponse consignée par WP15 |
| I3 | Inconsistency | MEDIUM | spec.md récit 7 ; plan.md (DM du plan) | « en CI » contre « en local » | Lire « en CI » comme « par le banc local » (décision du porteur) ; aucun job ajouté |
| I4 | Inconsistency | LOW | plan.md IC-03 ; interfaces A1 | FR-008 déjà livré en partie | WP09 vérifie et comble l'écart |
| I5 | Inconsistency | LOW | quickstart.md | Méthode de reprise différente | Sans effet ; note dans `PROMPTS-A-ENVOYER.md` |
| I6 | Inconsistency | LOW | spec.md FR-010 ; interfaces A9 | Actions de H absentes du contrat | Conforme aux Hypothèses |

**Coverage Summary Table**

| Requirement Key | Has Task? | Task IDs | Notes |
|-----------------|-----------|----------|-------|
| FR-001 reprise PR #68 | Oui | IC-00 fait ; T062-T065 (vérification) | `85ea7eacc` |
| FR-002, FR-003 inviter, renvoyer, retirer | Oui | IC-00 ; T047 (MCH-08) | |
| FR-004 menu 7 thèmes | Oui | T028-T031 | |
| FR-005 un accueil, un endroit | Oui | T032-T034, T037 | |
| FR-006 connexion perdue | Oui | IC-00 ; WP14 | |
| FR-007 hors ligne | Oui | T038, T039, T041 | |
| FR-008 terminaux à remonter | Oui | T040 | I4 |
| FR-009 justificatif | Oui | T054, T049 (masqué) | |
| FR-010 grand livre de l'app | Oui | T055 | I6 |
| FR-011 `APP_USE_NOT_ALLOWED` | Oui | T036 | |
| FR-012 fiches modifiables | Oui | T042-T046 | |
| FR-013 catalogue | Oui | IC-00 ; WP14 | |
| FR-014 redevance | Oui | T048, T049 | |
| FR-015 correspondances | Oui | T052 | |
| FR-016 lots de bracelets | Oui | T057, T058 | |
| FR-017 modèles de téléphone | Oui | T050 | |
| FR-018 travaux de clé | Oui | T053 | |
| FR-019 import de journal | Oui | T059 | |
| FR-020 lectures de détail | Oui | T021, T045, T046, T060 | U2 |
| FR-021 vendeurs pour l'organisateur | Oui | T018-T022 | |
| FR-022 borne d'ADR-371 | Oui | T005, T008 | |
| FR-023 miroir orphelin | Oui | T009, T011, T012, T014 | U1 |
| FR-024 réactivation rattrapée | Oui | T006, T012, T013, T014 | I1 |
| FR-025 PIN idempotent | Oui | T015-T017 | |
| FR-026 Q-C, Q-E, Q-G | Oui | T035, T069 | |
| FR-027 carte, branche v2 | Oui | T001-T004 | |
| FR-028 revérification | Oui | T062-T068 | I3 |
| NFR-001 à NFR-007 | Oui | T031 ; T067 ; tous les lots d'écran ; T027, T020 ; T012, T014 ; T010 | |
| C-001 à C-007, SC-001 à SC-006 | Oui | fiche commune, WP05, WP15, WP01, WP08 | |

**Unmapped Tasks** : aucune.

**Metrics** : 28 FR, 7 NFR, 7 C, 6 SC ; 70 sous-tâches dans 15 lots ; couverture des FR 100 % ; ambiguïtés 0 ;
duplications 0 ; problèmes critiques 0 ; élevés 2 (I1, U1, tous deux dans `interfaces.md`, corrigibles sans toucher à
la spec, au plan ni aux tâches).

## Next Actions

- I1 et U1 : corriger `interfaces.md` §2.1 et §2.2 et le prompt de WP02 (fonction `staff_mirror_missing`, borne de
  `app_user_mark_kc_sync` par appelant), puis relancer `/spec-kitty.analyze`.
- U2 : ajouter la condition du lien au prompt de WP13 (T060).
- I2, I3 : aucune modification ; décision du porteur appliquée (A8, Playwright local).
