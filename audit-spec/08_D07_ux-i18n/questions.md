# D07 — Questions

### Q-D07-01
- question: Quelle est la liste des langues de chaque interface ? (C-D07-001)
- options: A. Cinq langues (fr, en, es, it, pt) pour l'app festivalier, l'app terminal et le back-office ; français par défaut et en repli ; la SPEC §15, le contrat (`Accept-Language`, champ `locale`) et un nouvel ADR sont alignés | B. Revenir à deux langues (fr, en) partout | C. Autre combinaison (à préciser) | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-001
- statut: EN_ATTENTE

### Q-D07-02
- question: Quelle règle pour les libellés du catalogue ? (C-D07-002)
- options: A. ADR-274 : français obligatoire, traductions facultatives, repli sur le français ; le contrat n'impose plus `label_en` | B. Français et anglais obligatoires (état actuel du contrat) ; les autres langues facultatives, repli sur l'anglais | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-002
- statut: EN_ATTENTE

### Q-D07-03
- question: Comment spécifier les messages de refus d'un terminal hors ligne ? (C-D07-003)
- options: A. Un code stable par refus dans `sync_protocol.md` §5.2 ; les messages des cinq langues sont dans les apps, et un test vérifie que chaque code a ses cinq messages | B. Textes français libres, comme aujourd'hui | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-003
- statut: EN_ATTENTE

### Q-D07-04
- question: Dans quelle langue partent les SMS, messages WhatsApp et e-mails ? (C-D07-004)
- options: A. Langue enregistrée du destinataire (festivalier : `locale` ; personnel : préférence de la personne), sinon français ; préférence ajoutée au modèle de données | B. Français seul en V1, risque assumé et noté | C. Langue de l'événement pour tous | D. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-004
- statut: EN_ATTENTE

### Q-D07-05
- question: Quel niveau d'accessibilité écrire dans la SPEC ? (C-D07-005)
- options: A. Trois niveaux : back-office WCAG 2.2 AA sans lecteur d'écran (dossier de design) ; app festivalier WCAG 2.1 AA de base (ADR-249) ; terminaux : règles minimales (retour visuel et sonore ou vibration à chaque succès et échec, taille de texte, contraste en plein soleil, rien porté par la couleur seule) | B. Back-office et app festivalier seulement | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-005
- statut: EN_ATTENTE

### Q-D07-06
- question: Qu'est-ce qu'« un jour » pour le plafond de recharge par carte, et dans quel fuseau sortent les relevés ? (C-D07-006)
- options: A. Jour calendaire dans le fuseau de l'événement (00:00 à 24:00, `event.timezone`) ; relevés et exports dans ce fuseau, nommé | B. 24 heures glissantes ; relevés et exports dans le fuseau de l'événement | C. Jour UTC | D. Je ne sais pas
- recommandation: B
- constat_lié: C-D07-006
- statut: EN_ATTENTE

### Q-D07-07
- question: Où écrire les exigences d'interface du back-office ? (C-D07-007)
- options: A. Une section « Exigences d'interface » dans la SPEC ; le dossier de design reste un document de conception, de rang inférieur à la SPEC | B. Le dossier de design devient normatif et entre dans §0.3 | C. Je ne sais pas
- recommandation: A
- constat_lié: C-D07-007
- statut: EN_ATTENTE

### Q-D07-08
- question: Puis-je lire `docs/i18n/glossaire.md`, `docs/audit-ui-ux/` et `docs/comportement-utilisateurs.md` pour compléter D07 et D02 ?
- options: A. Oui, ces trois fichiers en lecture | B. Seulement `docs/i18n/glossaire.md` | C. Non | D. Je ne sais pas
- recommandation: A
- constat_lié: aucun
- statut: EN_ATTENTE
