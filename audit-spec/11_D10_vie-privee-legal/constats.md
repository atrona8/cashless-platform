# D10 — Constats

Domaine : vie privée et légal. Niveau : appliquer. Code non lu. Date : 18/12/2026. Ce domaine ne donne aucun avis juridique : il liste ce qui doit être demandé. Sources comparées : SPEC §6.5 et §13.5, ADR-38, 48, 302, 313, 353, OP-B3, OP-N3, N11, N12, N236, N327, N328, analyse d'impact réglementaire.

### C-D10-001
- type: RISQUE
- sévérité: BLOQUANT
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md OP-B3, §3 (questions au juriste), §7 (action 8) ; ADR-48 ; OP-N236
- critère_violé: Vérifiable
- description: Tout le modèle repose sur une exemption « réseau limité » dont l'existence dans l'instruction BCEAO n° 001-01-2024 n'est pas établie (ADR-48). L'avis écrit est attendu depuis le 30/09/2026 ; aucun document ne dit qu'un juriste est choisi ou saisi. Depuis, la plateforme est devenue seule détentrice des fonds de tous les prestataires.
- impact: Production impossible ; risque de refaire le modèle d'argent après le code.
- recommandation: Saisir le juriste maintenant, avec la liste à jour (`questions_juriste.md`).
- question_liée: Q-D10-01
- statut: EN_ATTENTE_APPLICATION

### C-D10-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/POINTS_OUVERTS.md §3 (questions 2, 5, 6, 9 ; questions comptables 1, 5)
- critère_violé: Cohérente
- description: Les questions prêtes pour le juriste et l'expert-comptable datent d'avant l'ADR-302 et l'ADR-313 : elles décrivent un remboursement du solde, un organisateur émetteur et un délai de réclamation. Rien sur la perte des UV, la concentration des fonds, l'annulation d'un événement, le profil ou les mineurs.
- impact: Un avis rendu sur un modèle qui n'existe plus.
- recommandation: Remplacer par la liste à jour.
- question_liée: aucune
- statut: OUVERT

### C-D10-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 ; packages/contracts/openapi.yaml (aucune opération)
- critère_violé: Complète
- description: Les droits des personnes ne sont pas décrits : accès à ses données, rectification, effacement, opposition. Le festivalier peut modifier son profil, mais ni fermer son compte ni obtenir une copie de ses données.
- impact: Demande légale traitée à la main, ou pas du tout. Les magasins d'applications exigent aussi une suppression de compte depuis l'app.
- recommandation: Fermeture du compte et copie des données depuis l'app ; écritures gardées sans lien nominatif.
- question_liée: Q-D10-02
- statut: EN_ATTENTE_APPLICATION

### C-D10-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 ; OP-N12 ; OP-N327
- critère_violé: Complète
- description: Aucun texte ne dit qui est responsable des données (plateforme, prestataire ou organisateur), ni quelles déclarations faire à la CDP. Le registre des traitements n'existe pas. Le compte n'a pas de condition d'âge alors que la date de naissance, le sexe et la photo sont recueillis.
- impact: Déclaration oubliée avant l'ouverture ; données de mineurs sans cadre.
- recommandation: Questions 11 à 15 de la liste ; registre des traitements tiré du tableau de conservation (C-D05-004).
- question_liée: aucune
- statut: OUVERT

### C-D10-005
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §6.5, §12.1 ; D-016 ; D-031
- critère_violé: Cohérente
- description: Les UV non dépensées sont perdues, au 31 janvier au plus tard, au profit de l'organisateur ou du prestataire. Le festivalier n'est prévenu que par des conditions générales, qu'un acheteur anonyme au guichet n'accepte jamais.
- impact: Clause contestable en droit de la consommation.
- recommandation: Questions 5 à 7 de la liste ; ne pas rendre l'affichage impossible à ajouter.
- question_liée: aucune
- statut: OUVERT
