# D07 — Constats

Domaine : expérience utilisateur, accessibilité, internationalisation. Niveau : allégé. Code non lu. Date : 19/12/2026. Sources lues : `docs/SPECIFICATION.md` (§2.2, §4, §8.1, §10.1, §12.3, §14.2, §15, §16), `packages/contracts/openapi.yaml` (paramètre `AcceptLanguage`, catalogue, recherche de `locale`), `docs/sync_protocol.md` (§5.2, §9.6), `docs/DECISIONS_ADR.md` (ADR-249, 273, 274, 275, 276), `docs/DOSSIER-DESIGN-BACKOFFICE.md`, `PRD.md` (extraits), `docs/POINTS_OUVERTS.md` (OP-N315). Non lus, à demander : `docs/i18n/glossaire.md`, `docs/audit-ui-ux/`, `docs/comportement-utilisateurs.md` (voir Q-D07-08).

Points sains : les montants sont toujours des entiers en unités mineures avec la devise ISO 4217 ; les dates sont en UTC dans le contrat avec un fuseau IANA par événement ; les codes d'erreur sont stables et traduits côté serveur ; l'ordre de la langue du terminal (choix à l'enrôlement, préférence gardée sur le terminal) est décidé (ADR-276).

### C-D07-001
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §10.1, §15 (« Langues ») ; packages/contracts/openapi.yaml paramètre `AcceptLanguage` ; docs/DECISIONS_ADR.md ADR-249, ADR-273, ADR-276 ; docs/DOSSIER-DESIGN-BACKOFFICE.md « Internationalisation » ; PRD.md (mission 14k)
- critère_violé: Cohérente
- description: Quatre sources donnent quatre listes de langues. SPEC §15 et contrat : français et anglais pour toutes les interfaces (`AcceptLanguage` : `fr` ou `en`). ADR-249 et ADR-276 (« Acceptée ») : cinq langues (fr, en, es, it, pt) pour l'app festivalier et l'app terminal, avec `Accept-Language` qui accepte `es`, `it`, `pt` et un champ `locale` (`CustomerProfile`, `updateMe`) ; elles disent que le back-office reste en français et en anglais. Dossier de design et PRD (mission 14k) : le back-office est en cinq langues. Aucune trace de `locale` dans le contrat (recherche textuelle), et aucun ADR n'enregistre le passage du back-office à cinq langues. ADR-273 (six langues, arabe) est remplacée par ADR-276.
- impact: Une IA qui suit la SPEC et le contrat code deux langues ; celle qui suit les ADR en code cinq pour deux applications et deux pour le back-office. Le serveur refuse ou ignore `es`, `it`, `pt` selon la source suivie.
- recommandation: Une table unique « interface, langues, langue par défaut, mode de choix » dans la SPEC §15 ; un ADR qui constate les cinq langues du back-office ; contrat aligné (liste des langues, champ `locale`) dans la mission de la revue v3 (D-030).
- question_liée: Q-D07-01
- statut: EN_ATTENTE_RÉPONSE

### C-D07-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §8.1, §14.2 (S18) ; packages/contracts/openapi.yaml (création de catégorie et d'article : `label_fr`, `label_en` obligatoires ; `CatalogItem.name`) ; docs/DECISIONS_ADR.md ADR-274 ; docs/DOSSIER-DESIGN-BACKOFFICE.md « Internationalisation »
- critère_violé: Cohérente
- description: Trois règles pour les libellés du catalogue. SPEC et contrat : deux libellés obligatoires, français et anglais. ADR-274 (modifiée par ADR-276) : français obligatoire, traductions en, es, it, pt facultatives, repli sur le français. Dossier de design : le back-office montre le libellé anglais aux trois nouvelles langues. Côté terminal, `CatalogItem.name` est un seul texte, sans langue indiquée.
- impact: Un organisateur qui ne traduit pas en anglais est refusé par le contrat mais accepté par l'ADR. Deux apps affichent un repli différent (français ou anglais) pour le même article.
- recommandation: Fixer la règle (obligatoires, facultatifs, repli) ; décrire comment le terminal reçoit le libellé dans sa langue ; changer le contrat en conséquence dans la mission de la revue v3.
- question_liée: Q-D07-02
- statut: EN_ATTENTE_RÉPONSE

### C-D07-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/sync_protocol.md §5.2 (colonne « Refus affiché »), §9.6 (`pending_offline_notice`), diagramme d'états (« paiement impossible », « opération non effectuée ») ; docs/SPECIFICATION.md §5.7, §9.3 ; docs/DECISIONS_ADR.md ADR-276
- critère_violé: Complète
- description: Les 11 refus affichés hors ligne sont des textes français libres (« snapshot périmé », « bracelet suspect », « plafond terminal atteint »…), sans code. Les erreurs en ligne ont des codes stables (`ProblemCode`) et des messages traduits par le serveur, mais hors ligne il n'y a pas de serveur : le terminal doit porter lui-même ses messages, dans cinq langues (ADR-276). Aucun document ne dit où ils sont écrits, qui les tient, ni quel code les relie aux refus de la SPEC §9.3.
- impact: Chaque app réinvente ses libellés ; les refus ne se retrouvent pas dans les journaux ni dans les tests ; une traduction change le sens d'un refus (« bracelet bloqué » ou « bracelet suspect »).
- recommandation: Un code stable par refus hors ligne dans `sync_protocol.md` §5.2 et une table de messages dans les cinq langues, tenue avec le code des apps, testée par une vérification que chaque code a ses cinq messages. Code des apps non lu : l'état actuel est INDÉTERMINÉ.
- question_liée: Q-D07-03
- statut: EN_ATTENTE_RÉPONSE

### C-D07-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/DECISIONS_ADR.md ADR-249 ; docs/POINTS_OUVERTS.md OP-N315 ; PRD.md (mission 14m, `notifier`) ; docs/SPECIFICATION.md §3.3 (code d'activation par SMS ou e-mail)
- critère_violé: Complète
- description: ADR-249 demande SMS et messages WhatsApp en cinq langues (au moins 35 modèles WhatsApp à faire valider). L'état réel du `notifier` : langue `fr` seule, aucune préférence en base (OP-N315, « mission à proposer »). Aucune règle ne dit quelle langue choisir pour un message sortant (langue du destinataire, de l'événement, du prestataire), ni le repli, ni où se trouve la préférence d'un caissier ou d'un festivalier sans compte.
- impact: Un festivalier étranger reçoit un code ou un lien en français ; une IA ajoute la langue à chaque message à sa façon.
- recommandation: Règle de choix et de repli écrite dans la SPEC §15 ; préférence de langue par personne dans le modèle de données (OP-N315).
- question_liée: Q-D07-04
- statut: EN_ATTENTE_RÉPONSE

### C-D07-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §15, §16 ; docs/DECISIONS_ADR.md ADR-249 (« WCAG 2.1 AA de base ») ; docs/DOSSIER-DESIGN-BACKOFFICE.md « Accessibilité » (WCAG 2.2 AA sans lecteur d'écran)
- critère_violé: Complète
- description: L'accessibilité n'a aucune exigence ni critère d'acceptation dans la SPEC. Elle existe ailleurs sous deux versions : WCAG 2.1 AA « de base » pour l'app festivalier (ADR-249), WCAG 2.2 AA sans lecteur d'écran pour le back-office (le dossier admet qu'on ne pourra pas se déclarer conforme AA). Rien pour les terminaux, la borne et le TPE, qui sont l'usage le plus contraint : plein air, soleil, bruit, file d'attente. Recherche textuelle sans résultat sur vibration, retour sonore et taille de police dans la SPEC, `sync_protocol.md`, le dossier de design et le PRD.
- impact: Succès et échec d'un paiement signalés par l'écran seul, mal vus en plein soleil ; une IA n'a aucun critère à tester ; exposition juridique à voir en D10.
- recommandation: Trois niveaux écrits dans la SPEC : back-office, app festivalier, terminaux. Pour les terminaux : règles minimales (retour visuel et sonore ou vibration à chaque succès et échec, taille de texte, contraste, rien porté par la couleur seule).
- question_liée: Q-D07-05
- statut: EN_ATTENTE_RÉPONSE

### C-D07-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: INFÉRENCE
- localisation: docs/SPECIFICATION.md §2.2 règle 7, §4.1, §4.2 (`card_topup_daily_max_per_card`, « par carte et par jour »), §12.3 (relevés et exports) ; packages/contracts/openapi.yaml (dates RFC 3339 en UTC)
- critère_violé: Non ambiguë
- description: Les dates sont stockées en UTC et affichées dans `event.timezone` (§2.2 règle 7), mais rien ne dit ce qu'est « un jour » pour un plafond (jour calendaire dans le fuseau de l'événement, jour UTC, ou 24 heures glissantes), ni dans quel fuseau sortent les relevés et l'export comptable. Africa/Dakar est à UTC+0 : l'écart ne se voit pas dans le marché principal et apparaît avec un autre pays, dont le fuseau par défaut vient du profil de législation (§4.1).
- impact: Le plafond quotidien de recharge par carte se remet à zéro à des moments différents selon le serveur, l'app et le PSP ; un relevé d'un jour de festival ne tombe pas sur les mêmes lignes que l'export comptable.
- recommandation: Définir « jour » dans la SPEC §4.2 (à relier à `event.timezone`), imposer le fuseau nommé sur les relevés et les exports (§12.3), ajouter un test sur un événement hors UTC.
- question_liée: Q-D07-06
- statut: EN_ATTENTE_RÉPONSE

### C-D07-007
- type: NON_LISIBLE_PAR_IA
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/DOSSIER-DESIGN-BACKOFFICE.md (décisions « décidé le 17/11 » : langues, accessibilité, responsive, navigateurs de recette) ; docs/SPECIFICATION.md §0.3, §15, §16
- critère_violé: Traçable
- description: Les exigences d'interface du back-office (320 à 1 920 px, zoom 200 %, cibles tactiles de 24 px, Chrome, Firefox, Safari et Edge sur deux versions, confirmation des actions critiques, expiration de session annoncée) vivent dans un dossier de design absent de la règle de priorité §0.3 et absent des exigences non fonctionnelles (§15) comme des critères d'acceptation (§16). Elles ne se retrouvent dans aucun ADR : le dossier renvoie à une charte du projet, qui n'est pas dans la liste de lecture.
- impact: Une IA qui lit la SPEC ne voit aucune exigence d'interface ; le dossier n'a aucun rang en cas de conflit ; aucun critère de recette ne peut s'y appuyer.
- recommandation: Une section « Exigences d'interface » dans la SPEC (langues, accessibilité, appareils, navigateurs, confirmations), qui renvoie au dossier de design pour le détail et le rang du dossier fixé dans §0.3.
- question_liée: Q-D07-07
- statut: EN_ATTENTE_RÉPONSE

### C-D07-008
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/DOSSIER-DESIGN-BACKOFFICE.md ; docs/DECISIONS_ADR.md ADR-275 ; docs/POINTS_OUVERTS.md OP-N315 ; docs/SPECIFICATION.md §10.1
- critère_violé: Cohérente
- description: Groupés : (1) le dossier de design compte 96 puis 97 codes d'erreur traduits ; le contrat en compte 109 (C-D06-005). Les fichiers de messages sont dans le code, non lu : INDÉTERMINÉ pour les 12 à 13 codes en plus. (2) ADR-275 affiche les soldes et les paiements en UV (« 1 UV = 1 FCFA ») sur toutes les apps, mais le contrat porte une devise ISO 4217 et le dossier prescrit `Intl.NumberFormat`, qui ne connaît pas l'UV : aucun format d'affichage de l'UV (symbole, place, séparateur, rappel). (3) Le choix de la langue du personnel du back-office (navigateur ou réglage) « reste à décider » ; `StaffUser` n'a pas de champ langue. (4) Aucun inventaire d'écrans, ni états vide, chargement et erreur, pour les apps mobiles ; seul le back-office a son inventaire. (5) SPEC §10.1 dit que `Accept-Language` « est à ajouter » au contrat : il y est déjà.
- impact: Formats d'affichage différents d'une app à l'autre ; pas de critère de complétude pour les apps.
- recommandation: À la phase 3 : format d'affichage de l'UV écrit une fois ; phrase du §10.1 corrigée ; préférence de langue décidée avec Q-D07-04 ; inventaire d'écrans des apps à produire avec la carte du code.
- question_liée: aucune
- statut: OUVERT
