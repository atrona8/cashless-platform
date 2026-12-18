# D05 — Constats

Domaine : données. Niveau : appliquer. Code non lu ; migrations comptées, non lues. Date : 18/12/2026. Sources comparées : SPEC §4, §5, §13 à §17, schéma de référence, ADR, points ouverts, décisions D-014 à D-025.

### C-D05-001
- type: RISQUE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §0.2, §14.1 à §14.3 ; packages/ledger-sql/schema_grand_livre_cashless.sql ; C-D02-008 ; D-001
- critère_violé: Cohérente
- description: Le schéma réel est la somme du schéma de référence et de 124 migrations. Aucun document ne montre le résultat : le §14.1 renvoie au schéma d'origine, le §14.2 présente comme « à implémenter » des tables déjà livrées, le §14.3 décrit des retraits déjà faits.
- impact: Une IA ou un relecteur lit des tables et des listes de valeurs périmées ; chaque mission refait l'enquête.
- recommandation: Un fichier produit depuis les migrations, jamais modifié à la main, vérifié par la CI.
- question_liée: Q-D05-01
- statut: EN_ATTENTE_APPLICATION

### C-D05-002
- type: INCOHÉRENCE
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §4.3, §5.1 (G4) ; ADR-387 ; D-020 ; packages/ledger-sql/schema_grand_livre_cashless.sql (`posting.fee_rule_id`)
- critère_violé: Cohérente
- description: Le retrait ou le refus d'un événement supprime son contrat, ses versions et ses règles de frais. Or D-020 garde un grand livre avec des écritures annulées, et les écritures peuvent pointer une règle de frais. Un contrat jamais accepté disparaît sans archive, motif de refus compris.
- impact: Suppression bloquée par la base, ou historique de négociation perdu en cas de litige.
- recommandation: Marquer le contrat « retiré » au lieu de le supprimer ; la table d'archive devient inutile.
- question_liée: Q-D05-02
- statut: EN_ATTENTE_APPLICATION

### C-D05-003
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5 ; OP-N12 ; OP-N328
- critère_violé: Complète
- description: L'anonymisation du compte festivalier (numéro et historique) est exigée mais n'est portée par aucune mission ; seuls les champs du profil sont effacés. Le point bloque la production.
- impact: Données personnelles gardées sans fin.
- recommandation: Une mission dédiée, avant le premier événement réel.
- question_liée: Q-D05-03
- statut: EN_ATTENTE_APPLICATION

### C-D05-004
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5, §17.2 ; OP-N12 ; OP-N319 ; ADR-352, ADR-353
- critère_violé: Complète
- description: Une seule durée (`rules.retention_days`) couvre les festivaliers. Les autres données n'ont pas de durée écrite au même endroit : personnel, journal d'audit, identifications (KYC), codes à usage unique, journaux des terminaux. D'autres durées sont dispersées : 30 jours (WhatsApp), 90 jours (photos de reçu), 10 ans (copies de scellement).
- impact: Impossible de répondre à une demande d'accès ou à un contrôle de la CDP.
- recommandation: Un tableau par catégorie : donnée, finalité, durée, effacement ou anonymisation. Valeurs à relayer au juriste (D10).
- question_liée: aucune
- statut: OUVERT

### C-D05-005
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §5.3, §12.1, §14.3 ; D-022
- critère_violé: Complète
- description: D-022 prévoit de rembourser les UV d'un événement annulé, mais aucun type d'écriture ne le permet : `WALLET_REFUND` est refusé par la base et `BREAKAGE` enregistrerait une perte.
- impact: Le remboursement serait passé en correction manuelle, portefeuille par portefeuille.
- recommandation: Un type d'écriture propre à l'annulation, accepté seulement dans ce statut : migration, schéma d'écriture et tests. Ne pas rouvrir `WALLET_REFUND`.
- question_liée: aucune
- statut: OUVERT

### C-D05-006
- type: ANGLE_MORT
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §2 (point 6), §15 (Sauvegardes) ; ADR-65
- critère_violé: Vérifiable
- description: Les sauvegardes sont exigées, chiffrées et « testées », mais sans perte maximale admise, délai de reprise ni fréquence d'essai. La seconde région n'est pas choisie.
- impact: Exigence invérifiable ; perte possible de ventes déjà payées.
- recommandation: Chiffrer la perte et le délai en D08 et D12. Une restauration doit aussi rejouer les anonymisations faites après la sauvegarde.
- question_liée: aucune
- statut: OUVERT

### C-D05-007
- type: AMBIGUÏTÉ
- sévérité: MAJEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §5.1 (G6), §6.3, §4.1 ; ADR-389 ; OP-N360
- critère_violé: Non ambiguë
- description: Les montants sont des entiers en unités mineures : 1 pour le franc CFA, 1 centime pour l'euro. Les plafonds sont en UV, et 1 UV n'est défini que pour 1 FCFA. Hors XOF, rien ne dit si 1 UV vaut 1 euro ou 1 centime.
- impact: Erreur d'un facteur 100 sur les plafonds d'un pays hors zone CFA.
- recommandation: Refuser tout profil hors XOF et XAF tant qu'OP-N360 n'est pas tranché. La garde peut être codée avec la mission v3.
- question_liée: aucune
- statut: OUVERT

### C-D05-008
- type: ANGLE_MORT
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.7 (ligne canonique), §13.5
- critère_violé: Complète
- description: Le scellement couvre `memo`, `metadata` et l'auteur de chaque écriture. Rien n'interdit d'y écrire un nom ou un numéro : l'effacer ensuite romprait la chaîne.
- impact: Anonymisation impossible sans fausse alerte critique.
- recommandation: Écrire la règle : aucune donnée personnelle dans `memo` ni `metadata`, avec un test.
- question_liée: aucune
- statut: OUVERT

### C-D05-009
- type: DÉFAUT_RÉDACTIONNEL
- sévérité: MINEUR
- confiance: FAIT
- localisation: docs/SPECIFICATION.md §13.5, §13.7, §14.2, §14.3 ; migration 0135
- critère_violé: Cohérente
- description: Groupés : (1) §13.5 dit encore qu'un compte n'a qu'un numéro, puis le corrige. (2) §13.7 dit qu'un grand livre `LOCKED` peut recevoir des écritures, le §5.7 les refuse toutes. (3) Le §14.2 garde S14, S20 ou S21 comme restant à faire. (4) La migration 0135 renomme des personnes de test dans la série de production : sans effet réel, mais à ne pas reproduire ; les données de démo ont leurs propres scripts.
- impact: Lecture confuse.
- recommandation: Corriger à la phase 3.
- question_liée: aucune
- statut: OUVERT
