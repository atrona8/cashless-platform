# Quickstart: Back-office, cycle de l'événement de l'organisateur

1. API partagée et Keycloak démarrés ; back-office : `cd apps/back-office && npx next build && BO_SESSION_STORE=memory npx next start -p 3100`.
2. Se connecter sur http://localhost:3100 avec `orga.demo` (mot de passe de démonstration).
3. « Mes événements » → « Nouvel événement » : remplir l'assistant, vérifier l'ouverture de la fiche.
4. Vue d'ensemble : conditions de clôture, soldes restants, risque hors ligne, anomalies, terminaux.
5. Réglages : modifier le nom (200) puis un réglage soumis à deux (202 → « en attente »).
6. Hors ligne : politique de l'événement, puis d'un terminal.
7. Clôture : ouvrir l'aperçu d'une étape, confirmer ; vérifier que sans aperçu l'exécution n'est pas proposée.
8. Libellés : partout « Nom · 8 caractères », identifiant complet au survol.
9. Tests : `npx jest --runInBand` dans `apps/back-office` ; `npm run lint` et `npm run typecheck` à la racine.
