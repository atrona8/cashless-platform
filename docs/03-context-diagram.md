# Diagramme de contexte statique

> Statut de complétude : voir `06-docs-status.md`. Notation C4 "Contexte" (niveau 1),
> supportée nativement par Mermaid (`C4Context`). Rendu en repli Mermaid (`excalidraw-diagram-skill` non installé).
> Dernière mise à jour : initialisation du 07/10/2026 (`SPECIFICATION.md` §1.2, §3, §11, §13 ; `PRD.md` §4).
> Complément du 27/10/2026, confirmé à la review du 29/10/2026 : PSP et coffre des secrets, intégrations toujours en faux après la mission 6 (code relu : faux refusés au démarrage en production, processus public et `psp-poller` ; OP-N81, ADR-131).
> Complément du 30/10/2026, confirmé à la review du 05/11/2026 (mission 7 mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026) : AWS KMS signe les snapshots hors ligne ; faux seulement, refusé au démarrage en production (test de preuve), jusqu'à la mission 12b (OP-N89).
> Complément du 12/11/2026 (review de la mission 8, 25 lots approuvés ; mission dans `main` par la PR #12 le 13/11/2026) : confirmé par le code, aucun système externe nouveau ; clés de la passerelle (stockage matériel, autorité des passerelles, clé TLS client en fichier durci) en faux ou en fichier jusqu'à la 12b, refusés en production (OP-N100, OP-N113). Complément du 05/11/2026 (plan de la mission 8, planifiée) : aucun système externe nouveau ; le stockage matériel de clés de la passerelle (module à choisir) reste un faux refusé en production jusqu'à la mission 12b (OP-N100) ; la passerelle tient une copie des clés publiques du serveur d'identité OIDC pour vérifier les jetons de personne hors réseau.
> Complément du 17/11/2026 (mission 9b, review terminée le 17/11/2026 (14 lots approuvés), puis mergée sur feat, dans main par la PR #18 le 18/11/2026) : aucun système externe nouveau, confirmé par le code (faux de copie externe `sealing/fake-seal-copy.ts`, OP-N131 et N132, ADR-197 et 198) ; la copie des scellements vers S3 Object Lock est **simulée** par un faux jusqu'à la 12b, refusé au démarrage en production (C-006, dette à consigner : OP, ADR, test) ; les alertes à l'exploitation n'ont pas d'envoi réel avant la 12b (C-010). Vue inchangée.
> Complément du 21/10/2026 : liste de révocation des attestations Android et racine Apple App Attest (mission
> « Identité et enrôlement des terminaux », mergée le 21/10/2026).
> Complément du 27/11/2026 (mission 12b-1, review du 27/11/2026, 13 lots approuvés, recalé sur le code, non fusionnée) : aucun système externe nouveau ; Wave, PayDunya, Stripe, AWS Secrets Manager, AWS KMS et S3 Object Lock passent de « faux » à « adaptateur conforme à sa documentation, jamais essayé en réel » ; **`PRODUCTION_ENABLED_SERVICES` est vide** : en production, PSP et coffre sont indisponibles (démarrage permis), KMS et copie des scellements refusent de démarrer, tant qu'aucun essai réel n'a levé la garde, service par service. Vue non redessinée. Orange Money reste « documentation non publique, portail Sonatel par compte » (hors périmètre).

> Complément du 29/12/2026 (mission AL, dans `main` par la PR #89 le 29/12/2026 (`10684d361`)) : aucun système externe nouveau. L'envoi
> des SMS peut passer par le compte d'un partenaire, si la plateforme l'autorise (aucun adaptateur SMS réel à ce jour) ;
> AWS KMS sert aussi à programmer la destruction des clés de bracelets. Jamais essayé sur un vrai service.

> Complément du 29/12/2026 (mission RE, ✅ consolidée le 30/12/2026 (`f319cb91e`), 8 lots, dans `main` par la PR #93 le 30/12/2026 (`04edb15a9`)) : un système externe nouveau, **Firebase Cloud
> Messaging** (alerte sur le téléphone, vers Android et iOS), éteint tant qu'aucune clé n'est posée (OP-N457). Texte général,
> sans montant, événement ni nom. WhatsApp et SMS préviennent aussi le festivalier d'une correction. Aucun envoi réel fait.

## Vue d'ensemble

```mermaid
C4Context
    title Contexte système — Cashless Platform

    Person(fest, "Festivalier", "Achète des UV, paie, consulte son solde")
    Person(staff, "Staff terrain", "Vendeurs, caissiers, superviseurs")
    Person(admins, "Administrateurs", "Plateforme, partenaire, organisateur, commerçant")

    System(cashless, "Cashless Platform", "Paiement fermé, grand livre, hors ligne")

    System_Ext(psp, "PSP", "Wave, Orange Money, PayDunya, Stripe")
    System_Ext(otp, "Envoi des codes", "WhatsApp, deux fournisseurs SMS")
    System_Ext(kms, "AWS KMS", "Clés des bracelets, signatures")
    System_Ext(s3, "Stockage scellements", "S3 Object Lock")
    System_Ext(idp, "Serveur d'identité", "OIDC, jetons d'approbation")
    System_Ext(bank, "Banque", "Virements, relevés")
    System_Ext(print, "Imprimeur bracelets", "Codes imprimés, correspondance UID")
    System_Ext(goog, "Révocations Google", "Attestations Android")
    System_Ext(smtp, "Serveur SMTP du partenaire", "E-mails d'essai (implémenté, mission 14f, non mergée)")

    Rel(fest, cashless, "App, bracelet, QR")
    Rel(staff, cashless, "Terminaux Android et iOS")
    Rel(admins, cashless, "Back-office web")
    Rel(cashless, psp, "Paiements, webhooks, relevés")
    Rel(cashless, otp, "Codes à usage unique")
    Rel(cashless, kms, "Dérivation, chiffrement, signature")
    Rel(cashless, s3, "Copie des scellements")
    Rel(cashless, idp, "Authentification")
    Rel(cashless, bank, "Relevés importés")
    Rel(cashless, print, "Fichiers de commande")
    Rel(cashless, goog, "Liste en cache", "HTTPS")
    Rel(cashless, smtp, "E-mail d'essai, TLS exigé (prévu)")
```

## Acteurs et systèmes externes (tableau de référence)

| Acteur / système | Type | Rôle vis-à-vis du système |
|---|---|---|
| Festivalier | Personne | Charge un portefeuille, paie par bracelet NFC (Android) ou QR ; anonyme ou avec compte |
| Staff terrain (`VENDOR`, `CASHIER`, `SUPERVISOR`) | Personne | Encaisse, recharge, gère cautions et bracelets, valide en seconde personne |
| Administrateurs (`PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `MERCHANT_ADMIN`) | Personne | Configurent, supervisent, clôturent, versent, consultent les relevés |
| PSP (Wave Business, Orange Money, PayDunya, Stripe) | Système externe | Encaissent les recharges ; webhooks signés ; relevés à rapprocher. **Mission 6 (relue le 29/10/2026) : interface commune et un faux par fournisseur seulement, refusés au démarrage en production ; adaptateurs réels dans une mission dédiée dès les accès de test (OP-N81, ADR-131)** ; **mission 12b-1 (review du 27/11/2026, code livré) : adaptateurs conformes pour Wave, PayDunya et Stripe, jamais essayés en réel, refusés en production tant que la liste est vide ; Orange Money hors périmètre (documentation non publique, portail Sonatel par compte)** |
| Envoi des codes (WhatsApp, SMS principal, SMS de repli) | Système externe | Livrent les codes à usage unique (fournisseurs à choisir, ADR-66) |
| AWS KMS | Système externe | Dérivation des mots de passe des bracelets, chiffrement enveloppe, signature des snapshots ; autorité des terminaux et signature des jetons d'appareil : adaptateurs réels écrits par la mission 12b-2 (relue le 01/12/2026, 8 lots approuvés, non fusionnée), refusés en production jusqu'à l'essai réel (OP-N73). **Mission 12b-1 (review du 27/11/2026, code livré) : adaptateur conforme pour les cinq ports de clés, jamais essayé en réel ; démarrage refusé en production tant que `kms` n'est pas dans la liste** **Plan de la mission 7 (30/10/2026, prévu) : signature des snapshots hors ligne (port `Sign`) et clé de contenu des snapshots (ports `Decrypt` et `DataKey`), deux processus aux droits séparés ; faux seulement, refusé au démarrage en production, donc aucun snapshot servi en production avant l'adaptateur réel de la mission 12b (OP-N41, OP-N73 restent ouverts)** |
| AWS Secrets Manager | Système externe | Identifiants PSP et secrets de webhooks, rattachés au titulaire du compte marchand (la plateforme, SPEC §11.1). **Mission 6 (relue) : port `PspSecretStore` avec faux seulement, refusé en production ; adaptateur AWS reporté avec les adaptateurs PSP réels (OP-N81)** ; **mission 12b-1 (review du 27/11/2026, code livré) : adaptateur conforme, jamais essayé en réel ; coffre indisponible en production tant que `psp.secrets` n'est pas dans la liste** |
| S3 Object Lock (compte AWS distinct) | Système externe | Copie en écriture unique des scellements du journal. **Mission 12b-1 (review du 27/11/2026, code livré) : adaptateur conforme, rétention 10 ans en mode conformité, jamais essayé en réel ; démarrage refusé en production tant que `seal-copy` n'est pas dans la liste** |
| Serveur d'identité OIDC | Système externe | Jetons des personnes et jetons d'approbation sur place |
| Banque | Système externe | Compte de la plateforme : reçoit les virements des PSP, enregistrés à deux personnes (mission MU, ADR-429), et les dépôts d'espèces ; paie les versements (hors système en V1) ; relevés importés |
| Imprimeur de bracelets | Système externe | Reçoit les codes de rattachement ; renvoie la correspondance code ↔ UID s'il encode les puces |
| Liste de révocation des attestations Android (Google, `android.googleapis.com/attestation/status`) | Système externe | Lue et mise en cache par l'API publique pour refuser à l'enrôlement une chaîne Key Attestation révoquée (intégré par la mission « Identité et enrôlement des terminaux ») |
| Racines d'attestation Google et Apple App Attest | Réglage de déploiement | Racines de confiance des chaînes d'attestation, vérifiées localement à l'enrôlement ; aucun appel à Apple |
| Serveur SMTP du partenaire (service `mail.smtp`) | Système externe, **implémenté, revue terminée, non mergé** (mission 14f, 07/12/2026) ; jamais essayé contre un vrai serveur (OP-N279, bloque la production) | Reçoit l'e-mail d'essai envoyé par l'API publique avec le compte d'envoi réglé par le partenaire (adresse, serveur, port 25, 465, 587 ou 2525, identifiant, mot de passe scellé) ; hôte vérifié par une garde anti-SSRF, TLS exigé, destinataire imposé ; faux client refusé au démarrage en production, adaptateur réel hors `PRODUCTION_ENABLED_SERVICES` (liste vide : refus en production) ; réglages `SMTP_KEYRING`, `SMTP_ACTIVE_KID`, `MAIL_SMTP_REAL` ; garde anti-SSRF incomplète (OP-N278) |

La passerelle locale (mini-PC sur site) fait partie du système : elle figure dans `04-architecture-diagram.md`. Mission 8 (relue le 12/11/2026) : elle ne parle qu'au central (TLS mutuel) et aux terminaux du site, et ne dépend d'aucun service AWS ; ses clés passent par un port de stockage matériel (faux jusqu'à 12b).

## Questions de nécessité/complétude posées lors de la dernière révision
- Nécessaire pour ce projet ? Voir `06-docs-status.md`.
- Complet au vu des systèmes externes réellement intégrés à ce jour ? Voir `06-docs-status.md`.
- Validé par : en attente.
