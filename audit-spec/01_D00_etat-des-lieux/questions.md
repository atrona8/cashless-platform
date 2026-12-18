# D00 — Questions

Réponses attendues par lots de 4.

### Q-D00-01
- question: Quelle règle de priorité entre sources ? (C-D00-001)
- options: A. Garder §0.3 et ajouter : un ADR « Acceptée » postérieur au schéma prime sur lui (le schéma est alors en défaut et se corrige par migration) | B. Garder §0.3 telle quelle : les ADR expliquent seulement, le schéma en retard prime jusqu'à migration | C. Appliquer tout de suite la règle ADR-305 R1 (SPEC au premier rang) | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-001
- statut: RÉPONDU

### Q-D00-02
- question: Quel statut donner aux ADR-383 à ADR-393 (revue v3, « Proposée ») ? (C-D00-008)
- options: A. Passer ADR-383 à 391 et 393 en « Acceptée, décision du porteur du 17/12/2026 », garder ADR-392 « Proposée » (valeurs à confirmer) | B. Tous « Acceptée » | C. Tous restent « Proposée » jusqu'à la fusion dans main | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-008
- statut: RÉPONDU

### Q-D00-03
- question: Que devient la SPEC 2.0 cible (SPECIFICATION-2.0-CIBLE.md, CHANGEMENTS_2.0.md, CHANGEMENTS-PRODUIT-SPEC-2.0.md) ? (C-D00-005)
- options: A. Entièrement incorporée dans SPECIFICATION.md : archiver ces trois fichiers avec un bandeau « obsolète » | B. Encore en partie à incorporer : les garder et les resynchroniser avec la revue v3 | C. Abandonnée : les archiver | D. Je ne sais pas
- recommandation: D (à investiguer) ; sinon A si les missions A à I sont terminées
- constat_lié: C-D00-005
- statut: RÉPONDU

### Q-D00-04
- question: Que faire de docs/copie-2026-10-23 (copie figée au 23/10/2026) ? (C-D00-004)
- options: A. La déplacer vers docs/archive/ avec un bandeau « obsolète, ne pas lire » et l'exclure des lectures | B. La laisser | C. La supprimer (jamais sans ton accord) | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-004
- statut: RÉPONDU

### Q-D00-05
- question: La revue v3 doit-elle être traitée comme une mission (PROMPTS-A-ENVOYER.md, mise à jour de docs/01 à 09) ? (C-D00-006, C-D00-010)
- options: A. Oui : une ou plusieurs missions (schéma SQL et migration, API, documents), reportées dans PROMPTS-A-ENVOYER.md à la phase 3 | B. Non : mise à jour des documents seulement, sans mission | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-006 ; C-D00-010
- statut: À_INVESTIGUER

### Q-D00-06
- question: Comment identifier les exigences de la SPEC ? (C-D00-007)
- options: A. Registre séparé (matrice de traçabilité) avec identifiants stables par règle, SPEC inchangée | B. Identifiants dans le corps de la SPEC | C. Pas d'identifiants, on s'appuie sur ADR, OP et CL | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-007
- statut: À_INVESTIGUER

### Q-D00-07
- question: Que faire des comptages écrits en dur (assertions, transactions, cas, opérations) ? (C-D00-003)
- options: A. Les retirer et renvoyer à la sortie de la CI | B. Les tenir à jour à la main | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-003
- statut: RÉPONDU

### Q-D00-08
- question: Puis-je lire PROMPTS-A-ENVOYER.md et les spec.md de kitty-specs/ (identifiants FR, critères d'acceptation) ? (C-D00-007)
- options: A. Oui, les deux | B. Seulement PROMPTS-A-ENVOYER.md | C. Non | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D00-007
- statut: À_INVESTIGUER

