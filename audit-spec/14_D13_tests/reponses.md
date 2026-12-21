# D13 — Réponses

Réponses du porteur du 21/12/2026 : A pour les cinq questions (D-069 à D-072).

Lecture de la CI faite : le workflow `ledger-tests.yml` a quatre jobs (`changes`, `leger`, `jest-api`, `ledger`), déclenchés sur pull request, push et à la main. Je n'y ai trouvé aucun outil de sécurité (audit de dépendances, détection de secrets, analyse statique) ; un scan Trivy est mentionné pour la passerelle. `tools/ci/` contient `classer.mjs` (classement des changements) et `local.mjs` (CI locale sous Docker). Ces constats alimentent la mission de CI (D-070) et Q-D09-04.
