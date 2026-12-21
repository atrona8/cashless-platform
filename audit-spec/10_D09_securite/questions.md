# D09 — Questions

### Q-D09-01
- question: Impose-t-on un second facteur aux comptes d'administration ? (C-D09-001)
- options: A. Oui pour `PLATFORM_ADMIN`, `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` (application d'authentification ou clé de sécurité), redemandé pour les actions sensibles ; pas pour les caissiers et vendeurs, qui ont leur PIN | B. Oui pour tous les comptes du back-office | C. Non, la double validation suffit | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-001
- statut: EN_ATTENTE

### Q-D09-02
- question: Comment fixer les durées de session et la révocation ? (C-D09-002)
- options: A. Je relève les valeurs réelles dans la configuration du serveur d'identité (dossier `tools/keycloak/`, lecture seule) et je vous les soumets | B. Vous donnez les durées (accès, rafraîchissement, inactivité, maximum) | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-002
- statut: EN_ATTENTE

### Q-D09-03
- question: Que fait-on de la sécurité des terminaux iOS ? (C-D09-003)
- options: A. Écrire les exigences iOS (clé dans le Keychain ou le Secure Enclave, attestation de l'app, base chiffrée) à côté de celles d'Android, avec le mécanisme d'attestation de chaque plateforme | B. Pas de terminal d'encaissement iOS en V1 (seulement l'app festivalier) | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-003
- statut: EN_ATTENTE

### Q-D09-04
- question: Quels contrôles de sécurité deviennent obligatoires ? (C-D09-004)
- options: A. En CI, bloquants : audit des dépendances, analyse statique, détection de secrets ; le test d'intrusion devient un critère d'acceptation avant tout argent réel | B. Garder ADR-44 tel quel (pas d'outil imposé) ; seulement ajouter le test d'intrusion aux critères | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-004
- statut: EN_ATTENTE

### Q-D09-05
- question: Comment protéger le journal d'audit ? (C-D09-005)
- options: A. Le sceller par le même mécanisme que le grand livre, avec copie hors de la base | B. Restreindre les droits seulement, sans scellement | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-005
- statut: EN_ATTENTE

### Q-D09-06
- question: Quelles données sont interdites dans les journaux ? (C-D09-006)
- options: A. Liste fermée : téléphone, PIN, codes à usage unique et de rattachement, jetons, `PWD` et `PACK`, IBAN, identité ; masquage et test automatique ; conservation des journaux fixée en D10 | B. Seulement les secrets (PIN, jetons, codes, `PWD`), pas les données personnelles | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-006
- statut: EN_ATTENTE

### Q-D09-07
- question: Écrit-on un registre de menaces ? (C-D09-007)
- options: A. Oui, par composant, en annexe de la SPEC, avant la revue de conception externe | B. Laisser l'auditeur le produire | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D09-007
- statut: EN_ATTENTE

### Q-D09-08
- question: La revue de conception externe prévue par ADR-44 a-t-elle eu lieu ? (C-D09-004)
- options: A. Oui, rapport disponible (indiquez où) | B. Non, pas encore | C. Je ne sais pas
- recommandation: B ou A selon l'état réel
- constat_lié: C-D09-004
- statut: EN_ATTENTE
