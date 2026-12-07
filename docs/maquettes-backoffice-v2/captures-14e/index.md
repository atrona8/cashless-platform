# Captures des écrans de l'organisateur (mission 14e)

**État : captures non encore produites.** Le lot WP09 a écrit le parcours mais ne l'a pas lancé : l'orchestrateur le
produit sur l'API partagée et le Keycloak permanent, puis met cet état à jour (date, commit, écarts visibles ;
OP-N263). **À relire par une personne** après production.

- Compte : `orga.demo` (`ORGANIZER_ADMIN`). Mot de passe lu dans `BO_E2E_PASSWORD_ORGA_DEMO`, jamais écrit dans le dépôt.
- Écrans visés : ORG-01 (mes événements), ORG-03 (vue d'ensemble), ORG-04 (réglages), ORG-20 (onglet « App festivalier »
  des réglages), ORG-05 (politique hors ligne), ORG-17 (clôture), tous sur l'événement de démonstration `eventA`.
- Commande, depuis `apps/back-office` :
  `BO_E2E_PASSWORD_ORGA_DEMO=… npx playwright test e2e/demo/captures.spec.ts` ; la sortie des écrans de la 14e est ce
  dossier ; `BO_CAPTURES_DIR` change la sortie.
- Parcours **en lecture seule** : il navigue et photographie. Aucune création d'événement, aucun enregistrement de
  réglage ou de politique, aucune exécution ni aperçu d'étape de clôture, aucune transition d'état. ORG-02 (assistant de
  création) n'est pas capturé : il n'a de sens que rempli, ce qui écrirait.
- **Écrans vides faute de données de démonstration** : à signaler ici après le parcours. Sont probables : conditions de
  clôture, risque hors ligne, soldes et anomalies de la vue d'ensemble, politique hors ligne non fixée (niveau
  « hérité »), liste des terminaux de l'événement.
- ORG-02 en 2 étapes et ORG-03 sans graphique ni carte « À traiter » : plus simples que les PNG de référence (OP-N269).
- Les données de démonstration diffèrent de celles des maquettes : comparer la structure et les composants, pas le pixel.
