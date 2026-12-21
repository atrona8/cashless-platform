# D13 — Questions

### Q-D13-01
- question: Comment réécrire le critère d'acceptation 7 ? (C-D13-001)
- options: A. Séparer : tests 1, 2, 3, 6 et 7 de `sync_protocol.md` §13 pour la V1 ; tests 4 et 5 (bascules) pour la V2 | B. Garder les sept, la passerelle étant testée même désactivée | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D13-001
- statut: EN_ATTENTE

### Q-D13-02
- question: Que fait-on des critères sans exécuteur de CI ? (C-D13-002)
- options: A. Chaque critère de §16 est lié à une étape de CI nommée, avec le statut bloquant ou non ; les étapes manquantes deviennent une mission de CI | B. La CI locale reste la référence, documentée comme telle dans la SPEC | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D13-002
- statut: EN_ATTENTE

### Q-D13-03
- question: Quelles suites de test sont normatives ? (C-D13-003)
- options: A. Une liste fermée dans §0.2 (je la propose depuis les documents) ; hors liste, un test peut être modifié avec une justification écrite | B. Tous les tests sont normatifs | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D13-003
- statut: EN_ATTENTE

### Q-D13-04
- question: Quels critères pour les apps mobiles ? (C-D13-004)
- options: A. Scénarios sur appareil réel (encaissement en ligne et hors ligne), test de coupure de courant sur le journal, mesure NFC par modèle, QR sur iOS, écrans d'erreur | B. Seulement les vecteurs du format de bracelet, comme aujourd'hui | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D13-004
- statut: EN_ATTENTE

### Q-D13-05
- question: Puis-je lire `.github/workflows/ledger-tests.yml` et `tools/ci/` (configuration de la CI, en lecture seule) pour établir quelles étapes existent ?
- options: A. Oui, ces deux emplacements en lecture | B. Seulement `.github/workflows/ledger-tests.yml` | C. Non | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D13-002
- statut: EN_ATTENTE
