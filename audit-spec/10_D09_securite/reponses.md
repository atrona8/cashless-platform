# D09 — Réponses

Réponses du porteur du 21/12/2026.

- Q-D09-01 : A. Second facteur pour les trois rôles d'administration (RÉPONDU, D-031)
- Q-D09-02 : A. Lecture de `tools/keycloak/` autorisée ; valeurs relevées (RÉPONDU, D-032). Relevé : back-office : accès 300 s, inactivité 1 800 s, maximum 28 800 s ; terminaux : accès 300 s, inactivité et maximum 43 200 s, blocage après 10 échecs, attente maximale 900 s. Aucun OTP configuré. Rafraîchissement et révocation : non trouvés dans les fichiers du domaine, à décider.
- Q-D09-03 : A. Exigences iOS écrites (RÉPONDU, D-033)
- Q-D09-04 : « Je ne sais pas » (NON_TRANCHÉ). Recommandation conservée : A (CI bloquante et test d'intrusion). Reste ouverte ; le test d'intrusion avant tout événement réel est déjà acquis par D-037.
- Q-D09-05 : A. Journal d'audit scellé (RÉPONDU, D-034)
- Q-D09-06 : A. Liste fermée de données interdites (RÉPONDU, D-035)
- Q-D09-07 : A. Registre de menaces (RÉPONDU, D-036)
- Q-D09-08 : B. Revue de conception externe non faite (RÉPONDU, D-037)

**Mise à jour du 21/12/2026** : Q-D09-04 : B. ADR-44 tel quel (D-079), écart de sécurité choisi par le porteur contre la recommandation ; un ADR doit le consigner.
