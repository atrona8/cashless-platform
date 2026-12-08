# Captures des écrans de mise en place, d'argent et du prestataire (mission 14f)

**État : captures écrites, pas encore produites.** Le parcours `apps/back-office/e2e/demo/captures.spec.ts` est
étendu, mais il ne se lance que **sur accord du porteur** : il se branche sur l'API partagée (ngrok) et sur le
Keycloak permanent, que les lots ne touchent pas. Aucun PNG n'est donc présent dans ce dossier. **À relire par une
personne** à côté des PNG de référence, une fois produites.

- Comptes : `orga.demo` (`ORGANIZER_ADMIN`), `presta.demo` (`OPERATOR_ADMIN`), `superviseur.demo` (`SUPERVISOR`).
  Mot de passe lu dans `BO_E2E_PASSWORD_<IDENTIFIANT>` (ex. `BO_E2E_PASSWORD_PRESTA_DEMO`), jamais écrit dans le dépôt.
  Il n'existe aucun compte commerçant (`MERCHANT_ADMIN`) dans les données de démonstration : MCH-04 n'est pas capturé.
- Écrans visés par route : ORG-06, ORG-08, ORG-09, ORG-10, ORG-11, ORG-13, ORG-16, COM-04, COM-05, OPE-01, OPE-06,
  OPE-09, OPE-11, OPE-12. Écrans visés par onglet ou page partagée : ORG-18 (onglet Versements), ORG-19 (onglet
  Relevé), SUP-09 (onglet Caisse), OPE-07 (réglages de l'événement vus du prestataire), tous sur l'événement de
  démonstration `eventA`.
- Commande, depuis `apps/back-office` :
  `BO_E2E_PASSWORD_ORGA_DEMO=… BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_PASSWORD_SUPERVISEUR_DEMO=… npx playwright test e2e/demo/captures.spec.ts` ;
  la sortie des écrans de la 14f est ce dossier ; `BO_CAPTURES_DIR` change la sortie.
- Parcours **en lecture seule** : il navigue et photographie, il ne clique sur aucune action ni confirmation. Les
  fenêtres d'écriture (ORG-07 ajout d'un commerçant, ORG-12 nouveau membre, MCH-05 nouveau vendeur, code d'enrôlement,
  PIN d'un vendeur, saisie du compte d'envoi) ne sont jamais ouvertes : elles ne se photographient pas sans écrire.
- **Écrans probablement vides ou partiels faute de données de démonstration** : à signaler ici après le parcours
  (lots de bracelets, codes d'enrôlement, versements, grand livre de l'app, compte d'envoi non réglé, ORG-16 sans anomalie).
- Écarts connus à comparer aux PNG (consignés dans `docs/POINTS_OUVERTS.md`) : ORG-06 sans décompte des points de vente
  ni commission ; ORG-12 sans code d'activation ; ORG-18 sans Valider ni Bloquer ni onglets À valider, À payer, Payés ;
  OPE-12 sans liaisons ni remboursements ; OPE-11 limité à l'onglet E-mails ; COM-04 sans colonne Montant ; COM-05 sans les
  blocs « conditions » et « ce qui se passera ». Les données de démonstration diffèrent de celles des maquettes :
  comparer la structure et les composants, pas le pixel.
