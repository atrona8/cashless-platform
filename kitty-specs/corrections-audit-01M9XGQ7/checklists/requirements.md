# Liste de contrôle de la spécification : Corrections issues de l'audit UI/UX du back-office

**But** : valider la complétude et la qualité de la spécification avant `/spec-kitty.plan`
**Créée** : 15/12/2026
**Mission** : [spec.md](../spec.md)

## Qualité du contenu

- [x] Pas de détail d'implémentation (langages, frameworks, API). Les noms d'opérations du contrat sont cités comme
  références de périmètre, selon l'usage des spécifications de ce dépôt.
- [x] Centrée sur la valeur pour les utilisateurs et le besoin métier
- [x] Lisible par le porteur
- [x] Toutes les sections obligatoires sont remplies

## Complétude des exigences

- [x] Aucun marqueur [NEEDS CLARIFICATION] : les six questions ont été tranchées par le porteur le 15/12/2026
- [x] Exigences testables et sans ambiguïté
- [x] Types d'exigences séparés (fonctionnelles, non fonctionnelles, contraintes)
- [x] Identifiants uniques (FR-001 à FR-028, NFR-001 à NFR-007, C-001 à C-007, SC-001 à SC-006)
- [x] Chaque ligne d'exigence a un statut
- [x] Exigences non fonctionnelles chiffrées (2 clics, 0 violation, 0 clé manquante, 100 %, 2 passes, 15 s)
- [x] Chaque FR et chaque critère de succès porte une étiquette de livraison et une marque « passable sans rien faire »
- [x] Critères de succès mesurables
- [x] Critères de succès indépendants de la technique
- [x] Scénarios d'acceptation définis (récits 1 à 7)
- [x] Cas limites identifiés
- [x] Périmètre borné (« Hors du périmètre », C-007)
- [x] Dépendances et hypothèses identifiées (mission E dans `main`, mission H pour FR-010, SMTP de Keycloak)

## Prête pour le plan

- [x] Chaque exigence fonctionnelle a des critères d'acceptation
- [x] Les scénarios utilisateur couvrent les flux principaux
- [x] Les critères de succès sont atteignables par les exigences
- [x] Pas de fuite d'implémentation dans la spécification

## Notes

- FR-013 est marqué [folded] : le catalogue est livré par la reprise de la PR #68 (FR-001) et vérifié par CU-20.
- FR-010 dépend du serveur de la mission H : sans lui, l'écran reste en lecture seule avec un message.
