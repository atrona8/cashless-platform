# D00 — Constats

Domaine : état des lieux documentaire et hiérarchie des sources. Niveau : allégé. Code non lu (décision du 17/12/2026). Date : 17/12/2026.

### C-D00-001
- type: INCOHÉRENCE
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.3 ; docs/DECISIONS_ADR.md ADR-305 point 1 (R1) et ADR-307 ; CLAUDE.md « Sources normatives »
- critère_violé: Cohérente
- description: Trois règles de priorité coexistent. §0.3 : tests, puis schéma SQL, `openapi.yaml`, `sync_protocol.md`, puis SPEC (CLAUDE.md ajoute le PRD en dernier). ADR-305 R1 : la SPEC passe au premier rang, mais ADR-307 suspend cette règle jusqu'à l'incorporation de la SPEC 2.0. Les ADR n'ont aucun rang.
- impact: Le schéma SQL est en retard sur les ADR (SPEC §14.2). Par §0.3 il l'emporte donc sur la SPEC et les ADR : une IA suivrait `event.jurisdiction_id NOT NULL` contre la SPEC v3.
- recommandation: Fixer une règle unique qui range les ADR « Acceptée » et dit ce qui se passe quand le schéma est en retard.
- question_liée: Q-D00-01
- statut: EN_ATTENTE_APPLICATION

### C-D00-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: README.md (liste « Lire dans cet ordre », point 2) ; docs/POINTS_OUVERTS.md §20 (OP-N354, N355, N357, N359, N362, N363, N364, N366 : bloque le code = Oui)
- critère_violé: Cohérente
- description: Le kit de départ affirme qu'aucun point ne bloque plus le code et que la revue n° 2 est close. Des points ouverts bloquent maintenant le code. L'ordre de lecture omet `PRD.md`, `CLAUDE.md` et `docs/00-README-onboarding.md`.
- impact: Une IA qui suit le README code sans attendre des décisions bloquantes.
- recommandation: Mettre à jour le README (état des points ouverts, ordre de lecture) à la phase 3.
- question_liée: aucune
- statut: OUVERT

### C-D00-003
- type: ÉCART_DOC_CODE
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2 (400 assertions, 64 assertions, 48 transactions, 19 cas) ; README.md (464 assertions) ; docs/REVUE_COHERENCE.md (262 et 245 assertions, 61 opérations)
- critère_violé: Vérifiable
- description: Des comptages sont écrits en dur dans plusieurs documents et ont déjà changé d'une revue à l'autre. Leur exactitude actuelle est INDÉTERMINÉE (code non lu).
- impact: Contrôle de cohérence faux ou impossible ; l'IA croit à un état que la CI ne confirme pas.
- recommandation: Remplacer les nombres par une référence à la sortie de la CI.
- question_liée: Q-D00-07
- statut: EN_ATTENTE_APPLICATION

### C-D00-004
- type: DUPLIQUÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/copie-2026-10-23/INDEX.md ; docs/copie-2026-10-23/docs ; docs/copie-2026-10-23/racine
- critère_violé: Cohérente
- description: Copie figée de tous les documents au 23/10/2026 (« ne pas éditer »). Elle contient des états périmés, par exemple la mission 5b « en implémentation ».
- impact: Une IA qui lit la copie applique des règles retirées depuis.
- recommandation: Marquer le dossier obsolète et l'exclure des lectures.
- question_liée: Q-D00-04
- statut: EN_ATTENTE_APPLICATION

### C-D00-005
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION-2.0-CIBLE.md (en-tête) ; docs/CHANGEMENTS_2.0.md ; docs/CHANGEMENTS-PRODUIT-SPEC-2.0.md ; docs/SPECIFICATION-2.0-CIBLE.md, `createOrganizerContractVersion`, `setOrganizerOfflinePolicy`, `OPERATOR_CEILING`
- critère_violé: Cohérente
- description: La SPEC 2.0 (291 Ko) est une cible sans valeur normative (ADR-307). Elle diffère de la SPEC en vigueur et contredit la revue v3 : contrats par organisateur, politique hors ligne de l'organisateur, plafond par prestataire. Son état d'incorporation (missions A à I) n'est écrit nulle part dans les documents lus.
- impact: Deux « cibles » du produit coexistent ; une IA peut incorporer une section périmée.
- recommandation: Dire si elle est incorporée, à archiver, ou à resynchroniser.
- question_liée: Q-D00-03
- statut: EN_ATTENTE_APPLICATION

### C-D00-006
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/07-api-reference.md (`getOrganizerOfflinePolicy`, `setOrganizerOfflinePolicy`, `offline-ceiling`) ; docs/06-docs-status.md ; docs/docs-state.json (`derniere_verification_globale` 2026-12-16T21:38:59Z)
- critère_violé: Cohérente
- description: La documentation continue (docs/01 à 09) est vérifiée avant la revue v3 et cite des routes retirées ou déplacées par ADR-393. Le skill `spec-kitty-docs-maintain` se déclenche sur les jalons de mission, pas sur une revue de spécification.
- impact: Les documents de synthèse décrivent une API qui n'existe plus.
- recommandation: Traiter la revue v3 comme un jalon documentaire, avec mise à jour de docs/01 à 09.
- question_liée: Q-D00-05
- statut: OUVERT

### C-D00-007
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md (0 occurrence de `FR-`) ; docs/DECISIONS_ADR.md (102 occurrences) ; PRD.md (7)
- critère_violé: Traçable
- description: La SPEC n'a aucun identifiant d'exigence. Les `FR-xxx` vivent dans les `spec.md` de `kitty-specs/` (non lus) et dans les ADR. Autres préfixes en usage : SUP-, MCH-, UX-, COM-, ORG-, OPE-, CU-, NFR-, SC-, CL, OP-B/N, Q, R, WP.
- impact: Aucune traçabilité exigence, test et décision depuis la SPEC ; une IA ne peut pas citer l'exigence qu'elle modifie.
- recommandation: Créer un registre d'exigences avec identifiants stables (matrice de traçabilité).
- question_liée: Q-D00-06 ; Q-D00-08
- statut: OUVERT

### C-D00-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/DECISIONS_ADR.md, index (ADR-154, 182 à 188 sans statut ; ADR-383 à 393 « Proposée » ; statuts composites « Acceptée ; ouvert »)
- critère_violé: Non ambiguë
- description: 8 ADR n'ont pas de statut écrit, 11 sont « Proposée » (toute la revue v3) et des statuts composites mêlent décision, date et réserve. La numérotation a aussi été décalée de 10 (`docs/adr_renumbering.yaml`, patchs 233 à 296 devenus 243 à 306), et des documents citent les deux numérotations.
- impact: On ne sait pas quelles décisions sont en vigueur ; confusion de numéros.
- recommandation: Normaliser le statut (Acceptée, Proposée, Remplacée) et la date dans un champ à part.
- question_liée: Q-D00-02
- statut: EN_ATTENTE_APPLICATION

### C-D00-009
- type: DUPLIQUÉ
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/DOSSIER-DESIGN-BACKOFFICE.md (en-tête), `createOrganizerContract`, `setOrganizerOfflinePolicy`
- critère_violé: Cohérente
- description: Copie de dépôt d'un document en ligne qui « reste la version de travail » : deux sources pour le même contenu, et la copie cite des routes retirées.
- impact: La copie dérive de la version en ligne.
- recommandation: Dire quelle version fait foi.
- question_liée: aucune
- statut: OUVERT

### C-D00-010
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: CLAUDE.md « Nouveau cas d'usage évoqué en conversation » ; PRD.md §2.2 (enrichi) ; PROMPTS-A-ENVOYER.md (non modifié, 55 missions listées)
- critère_violé: Traçable
- description: La règle du projet demande, pour tout nouveau besoin, une entrée dans `PROMPTS-A-ENVOYER.md` et `PRD.md`. La revue v3 a enrichi le PRD mais aucune mission n'est écrite pour le schéma, la migration, l'API et les documents.
- impact: Le besoin reste invisible aux contrôles de cohérence du projet.
- recommandation: Rédiger la ou les missions et les reporter dans PROMPTS-A-ENVOYER.md.
- question_liée: Q-D00-05
- statut: OUVERT

### C-D00-011
- type: NON_LISIBLE_PAR_IA
- sévérité: INFO
- confiance: FAIT
- localisation: docs/DECISIONS_ADR.md (860 Ko), docs/POINTS_OUVERTS.md (579 Ko, 5 178 lignes), packages/contracts/openapi.yaml (1,06 Mo), docs/06-docs-status.md (254 Ko), docs/SPECIFICATION.md (210 Ko), docs/spec-index.json (213 Ko)
- critère_violé: Atomique
- description: Plusieurs documents dépassent ce qu'une IA lit en une fois. `POINTS_OUVERTS.md` mêle un tableau d'ensemble, des sections par mission et des consignations. Détail en D16.
- impact: Lectures partielles, règles manquées.
- recommandation: Découper ou indexer (D16).
- question_liée: aucune
- statut: OUVERT

### C-D00-012
- type: ANGLE_MORT
- sévérité: INFO
- confiance: FAIT
- localisation: docs/*.docx (12 fichiers : Mission-01 à 08, Changements-produit-SPEC-2.0, Delegation-applications-clientes, Ressources-externes-a-fournir) ; docs/i18n/glossaire.md ; docs/passation-* (31 dossiers) ; docs/essais
- critère_violé: Complète
- description: 12 fichiers Word ne sont pas lisibles comme du texte et n'ont pas été ouverts : leur contenu est un angle mort. `docs/i18n/glossaire.md` est un second glossaire, limité aux traductions du back-office, distinct de l'annexe A de la SPEC.
- impact: Faits possibles dans des fichiers jamais comparés aux sources.
- recommandation: Les inventorier ; décider en D02 du glossaire de référence.
- question_liée: aucune
- statut: OUVERT

