# Captures des écrans de l'organisateur (mission 14e)

**État : captures produites le 7 décembre 2026** (orchestrateur, branche `feat/back-office-evenement`, API partagée et Keycloak permanent, compte `orga.demo`, parcours en lecture seule, serveur local en session mémoire ; OP-N263). **À relire par une personne** à côté des PNG de référence. Écarts visibles : sur ORG-03, codes bruts (`TRANSITION_ALLOWED`, `CASH_DIFF`, clés de configuration) et terminaux désignés par leur numéro de série (le contrat ne donne aucun nom de terminal) ; sur ORG-17, l'étape `OPERATOR_FEE_REGULARIZATION` sans libellé : l'API partagée (version `e47fd7d8`) la renvoie encore alors qu'elle est retirée du contrat (`ClosingStep`, SPECIFICATION, OP-N228) ; elle disparaîtra quand l'API partagée sera mise à jour.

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
