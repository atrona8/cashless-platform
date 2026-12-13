# Spécification de mission : Profil de l'utilisateur (festivaliers et personnel, mission K)

**Branche de la mission** : `feat/profil-utilisateur`
**Créée** : 12/12/2026
**Statut** : Planifiée (plan du 12/12/2026)
**Entrée** : besoin du porteur du 02/12/2026 (`PROMPTS-A-ENVOYER.md`, mission K) : « les utilisateurs doivent pouvoir
avoir un profil, date de naissance, sexe, numéro de téléphone, photo (non obligatoire)… », adresse ajoutée le même jour ;
9 décisions du specify (12/12/2026, `decisions/`).

## Contexte et objectif

Un festivalier qui a un compte dans l'app et un membre du personnel ont un **profil** : date de naissance, sexe,
téléphone vérifié, ville et quartier, photo. Le profil sert à trois choses : l'information de l'utilisateur, les
statistiques anonymisées des organisateurs et, dans une mission suivante, le contrôle d'âge à la vente (par exemple
d'alcool). La SPEC 2.0 §13.5 pose la minimisation (« un compte a un numéro de téléphone vérifié », et rien d'autre) :
la mission l'élargit. Cet élargissement est porté par un ADR qui amende §13.5, et un avis écrit du juriste est requis
avant la production. Un festivalier anonyme (bracelet sans compte) reste sans aucune donnée personnelle.

```mermaid
flowchart LR
  U[Festivalier ou membre du personnel] -- consulte, modifie --> P[(Profil)]
  OA[Administrateur du prestataire] -- lit, journalisé --> P
  PA[Administrateur de la plateforme<br/>avec un prestataire explicite] -- lit, journalisé --> P
  P -- agrégats, cases de moins de 5 masquées --> O[Organisateur : statistiques par événement]
```

## Langage du domaine

| Terme canonique | Sens | À éviter |
|---|---|---|
| Profil | Date de naissance, sexe, téléphone vérifié, ville, quartier, photo d'un utilisateur identifié | « fiche client », « KYC » (le niveau d'identification `kyc_level` est une autre chose) |
| Utilisateur | Festivalier avec un compte de l'app, ou membre du personnel | « client » quand le personnel est visé |
| Profil complet | Les trois champs obligatoires sont renseignés | « profil validé » |
| Statistiques anonymisées | Comptages par tranche d'âge et par sexe pour un événement, sans aucune donnée nominative | « export des profils » |

## Scénarios utilisateur et tests *(obligatoire)*

### Récit 1 — Le festivalier complète et modifie son profil (Priorité : P1)

Après connexion à l'app, une festivalière dont le profil est incomplet voit une invitation à le compléter. Elle
saisit sa date de naissance et son sexe, et peut ajouter sa ville, son quartier et une photo. Elle peut ignorer
l'invitation et continuer à utiliser l'app. Plus tard, elle corrige son quartier et retire sa photo.

**Pourquoi cette priorité** : c'est le socle de tout le reste. Sans profil, il n'y a ni statistiques ni contrôle d'âge.

**Test indépendant** : un compte de festivalier sans profil se connecte, reçoit l'indication « profil incomplet »,
enregistre le profil, le relit, le modifie, supprime la photo, et l'app reste utilisable à chaque étape.

**Scénarios d'acceptation** :

1. **Étant donné** un compte de festivalier sans profil, **quand** il se connecte, **alors** l'app indique que le
   profil est incomplet, et il peut continuer sans le remplir.
2. **Étant donné** ce même compte, **quand** il enregistre une date de naissance et un sexe valides, **alors** le
   profil est complet et la relecture rend exactement les valeurs saisies.
3. **Étant donné** un profil avec photo, **quand** l'utilisateur supprime la photo, **alors** elle n'est plus
   lisible par personne et le profil reste complet.
4. **Étant donné** une date de naissance dans le futur, ou un sexe hors des trois valeurs, **quand** l'utilisateur
   enregistre, **alors** l'enregistrement est refusé avec un message clair, et le profil précédent est inchangé.

---

### Récit 2 — Le membre du personnel a le même profil (Priorité : P1)

Un caissier se connecte avec son compte du personnel. Comme le festivalier, il est invité à compléter son profil.
Il vérifie son téléphone par un code à usage unique, puis saisit sa date de naissance et son sexe.

**Pourquoi cette priorité** : le porteur a décidé que le profil vaut pour les festivaliers et le personnel.

**Test indépendant** : un membre du personnel sans téléphone vérifié reçoit un code, le saisit, puis enregistre et
relit son profil ; un code faux ou expiré est refusé.

**Scénarios d'acceptation** :

1. **Étant donné** un membre du personnel sans téléphone vérifié, **quand** il demande un code puis saisit le bon
   code dans le délai, **alors** son téléphone est enregistré comme vérifié.
2. **Étant donné** un code faux ou expiré, **quand** il le saisit, **alors** le téléphone n'est pas changé.
3. **Étant donné** un membre du personnel, **quand** il enregistre son profil, **alors** il le relit à l'identique,
   et aucun autre membre du personnel ne peut le lire.

---

### Récit 3 — Changer de numéro de téléphone (Priorité : P2)

Un utilisateur change de numéro. Le nouveau numéro n'est retenu qu'après la saisie du code reçu sur ce numéro.

**Test indépendant** : demande de changement, code reçu sur le nouveau numéro, confirmation ; l'ancien numéro reste
en place tant que le code n'est pas confirmé.

**Scénarios d'acceptation** :

1. **Étant donné** un profil avec un numéro vérifié, **quand** l'utilisateur demande un nouveau numéro sans saisir le
   code, **alors** l'ancien numéro reste le numéro vérifié.
2. **Étant donné** un numéro déjà vérifié par un autre compte du même type, **quand** l'utilisateur le demande,
   **alors** la demande est refusée sans révéler à qui appartient le numéro.

---

### Récit 4 — Le support lit un profil nominatif (Priorité : P2)

Pour traiter une réclamation, l'administrateur d'un prestataire ouvre le profil d'un de ses festivaliers ou d'un
membre de son personnel. Un administrateur de la plateforme peut le faire aussi, en désignant le prestataire concerné.
Chaque lecture est journalisée : qui, quand, quel profil.

**Test indépendant** : lecture par un administrateur du prestataire A d'un profil de A (accordée, journalisée),
d'un profil de B (refusée) ; lecture par un administrateur de la plateforme avec le prestataire A (accordée,
journalisée), sans prestataire désigné (refusée) ; lecture par tout autre rôle (refusée).

**Scénarios d'acceptation** :

1. **Étant donné** un administrateur du prestataire A, **quand** il lit le profil d'un festivalier de A, **alors** il
   l'obtient, et une entrée de journal nomme le lecteur, le profil et l'instant.
2. **Étant donné** ce même administrateur, **quand** il lit un profil du prestataire B, **alors** la lecture est
   refusée, sans révéler si le profil existe.
3. **Étant donné** un administrateur de la plateforme, **quand** il lit un profil en désignant explicitement le
   prestataire, **alors** il l'obtient et la lecture est journalisée avec ce prestataire ; sans prestataire désigné,
   la lecture est refusée.
4. **Étant donné** un organisateur, un caissier ou un superviseur, **quand** il tente de lire un profil nominatif
   d'un autre utilisateur, **alors** la lecture est refusée.

---

### Récit 5 — L'organisateur consulte les statistiques de son événement (Priorité : P3)

Au back-office, un organisateur voit pour son événement la répartition des utilisateurs identifiés par tranche d'âge
et par sexe. Une case qui compte moins de 5 personnes est masquée.

**Test indépendant** : un événement avec des profils connus ; les comptages par case sont exacts ; une case de
1 à 4 personnes est masquée ; aucune donnée nominative n'apparaît.

**Scénarios d'acceptation** :

1. **Étant donné** un événement avec 12 femmes de 18 à 24 ans et 3 hommes de 25 à 34 ans, **quand** l'organisateur
   consulte les statistiques, **alors** il voit 12 dans la première case et la seconde est masquée.
2. **Étant donné** un organisateur d'un autre événement, **quand** il demande ces statistiques, **alors** la lecture
   est refusée.

---

### Cas limites

- Un compte créé avant la mission n'a aucun profil : il est invité à chaque connexion, jamais bloqué.
- Une personne mineure peut créer un compte et un profil : aucune condition d'âge dans cette version (juriste
  consulté avant la production).
- « Ne souhaite pas répondre » est une réponse valide pour le sexe : le profil est complet.
- Une photo trop lourde ou d'un format non accepté est refusée sans changer la photo en place.
- À l'échéance de conservation (`rules.retention_days`), le profil est anonymisé ; les écritures comptables restent,
  sans lien nominatif.
- Un festivalier anonyme (bracelet sans compte) n'a jamais de profil.
- Les statistiques ne permettent pas de retrouver une personne par différence : une case masquée ne peut pas se
  déduire d'un total affiché et des autres cases.

## Exigences *(obligatoire)*

### Exigences fonctionnelles

| ID | Titre | Récit utilisateur | Priorité | Statut | Livraison | Passable sans rien faire ? |
|----|-------|-------------------|----------|--------|-----------|----------------------------|
| FR-001 | Profil du festivalier | En tant que festivalier avec un compte, je consulte et je modifie mon profil (date de naissance, sexe, ville, quartier, photo) pour qu'il soit exact. | Haute | Ouvert | [build] | no — la relecture d'un profil enregistré doit rendre les valeurs saisies, absentes avant la mission |
| FR-002 | Profil du personnel | En tant que membre du personnel, je consulte et je modifie mon profil avec les mêmes champs, pour que le profil vaille aussi pour le personnel. | Haute | Ouvert | [build] | no — même contrôle sur un compte du personnel |
| FR-003 | Champs obligatoires et valeurs | En tant qu'utilisateur, je sais que la date de naissance, le sexe (Femme, Homme, Ne souhaite pas répondre) et le téléphone vérifié sont obligatoires pour un profil complet ; ville, quartier et photo sont facultatifs. | Haute | Ouvert | [build] | no — une date future ou un sexe hors liste est refusé, une valeur valide est acceptée sur le même compte |
| FR-004 | Invitation non bloquante | En tant qu'utilisateur au profil incomplet, je suis invité à le compléter à chaque connexion, sans être bloqué dans l'usage de l'app ou du back-office. | Haute | Ouvert | [build] | no — l'indication « profil incomplet » doit apparaître pour un compte sans profil et disparaître une fois complet |
| FR-005 | Téléphone vérifié par code | En tant qu'utilisateur (festivalier ou personnel), je vérifie ou je change mon numéro par un code à usage unique envoyé sur ce numéro ; le numéro ne change qu'après confirmation. | Haute | Ouvert | [build] | no — un code faux laisse l'ancien numéro, le bon code le remplace, sur le même compte |
| FR-006 | Suppression de la photo | En tant qu'utilisateur, je supprime ma photo à tout moment ; elle n'est plus lisible par personne ensuite. | Moyenne | Ouvert | [build] | no — la photo lue avant la suppression ne l'est plus après |
| FR-007 | Lecture par l'administrateur du prestataire | En tant qu'administrateur d'un prestataire, je lis le profil nominatif d'un festivalier ou d'un membre du personnel de mon prestataire, jamais d'un autre. | Moyenne | Ouvert | [build] | no — accès accordé sur le prestataire A et refusé sur B pour le même lecteur |
| FR-008 | Lecture par l'administrateur de la plateforme | En tant qu'administrateur de la plateforme, je lis un profil nominatif seulement en désignant explicitement le prestataire concerné. | Moyenne | Ouvert | [build] | no — accordé avec prestataire désigné, refusé sans |
| FR-009 | Journal des lectures nominatives | En tant que responsable de la protection des données, je retrouve chaque lecture d'un profil par un tiers : lecteur, profil, prestataire, instant. | Haute | Ouvert | [build] | no — une lecture par un tiers ajoute exactement une entrée, la lecture par l'utilisateur lui-même n'en exige pas |
| FR-010 | Aucun autre lecteur nominatif | En tant qu'utilisateur, je sais que personne d'autre que moi, l'administrateur de mon prestataire et l'administrateur de la plateforme ne lit mon profil nominatif (organisateur, caissier, superviseur, autre utilisateur refusés). | Haute | Ouvert | [build] | no — chaque rôle exclu reçoit un refus sur un profil existant, le rôle autorisé l'obtient sur le même profil |
| FR-011 | Statistiques anonymisées par événement | En tant qu'organisateur, je consulte au back-office, pour mon événement, la répartition des utilisateurs identifiés par tranche d'âge et par sexe, sans donnée nominative. | Moyenne | Ouvert | [build] | no — les comptages attendus d'un jeu connu doivent apparaître |
| FR-012 | Masquage des petites cases | En tant qu'utilisateur, je ne suis pas reconnaissable dans les statistiques : toute case de moins de 5 personnes est masquée, et aucune case masquée ne se déduit des autres chiffres affichés. | Haute | Ouvert | [build] | no — sur le même jeu, une case de 4 est masquée et une case de 5 est affichée |
| FR-013 | Anonymisation à l'échéance | En tant qu'utilisateur, je sais que mon profil est anonymisé à l'échéance de conservation (`rules.retention_days`), photo comprise, les écritures comptables étant conservées sans lien nominatif. | Moyenne | Ouvert | [build] | no — un profil échu ne rend plus de donnée personnelle, un profil non échu sur le même jeu la rend |
| FR-014 | Bracelet anonyme sans profil | En tant que festivalier anonyme, je n'ai aucune donnée personnelle : aucun profil ne se rattache à un bracelet sans compte. | Haute | Ouvert | [ratchet] | yes — épingle l'existant ; contrôle positif : un compte identifié a un profil sur le même jeu |
| FR-015 | Back-office : profil du personnel et lecture du support | En tant que membre du personnel ou administrateur, je consulte et modifie mon profil, et je lis un profil nominatif quand mon rôle le permet, depuis le back-office, en cinq langues. | Moyenne | Ouvert | [build] | no — les écrans doivent exister et passer le test des traductions |

### Exigences non fonctionnelles

| ID | Titre | Exigence | Catégorie | Priorité | Statut |
|----|-------|----------|-----------|----------|--------|
| NFR-001 | Données sensibles hors des journaux | 0 occurrence de date de naissance, de sexe, d'adresse ou de photo dans les journaux techniques et les traces d'erreur, vérifiée par un test qui enregistre un profil et inspecte les journaux produits. | Sécurité | Haute | Ouvert |
| NFR-002 | Photo protégée | La photo est stockée chiffrée ; taille au plus 2 Mo ; formats JPEG et PNG seulement ; 100 % des refus de taille ou de format laissent la photo précédente intacte. | Sécurité | Haute | Ouvert |
| NFR-003 | Cloisonnement | 100 % des opérations nouvelles figurent dans le test de cloisonnement entre prestataires et dans la matrice des rôles ; 0 lecture croisée accordée. | Sécurité | Haute | Ouvert |
| NFR-004 | Code à usage unique borné | Code valable au plus 10 minutes, au plus 5 essais par code, au plus 5 demandes de code par heure et par compte. | Sécurité | Haute | Ouvert |
| NFR-005 | Rapidité | Enregistrement et relecture du profil (hors envoi de photo) en moins de 1 s au 95e centile sur la base de démo ; statistiques d'un événement de 50 000 utilisateurs en moins de 3 s. | Performance | Moyenne | Ouvert |
| NFR-006 | Langues | 100 % des textes nouveaux du back-office et de l'app en français, anglais, espagnol, italien et portugais ; 100 % des codes d'erreur nouveaux avec un message en français et en anglais. | Utilisabilité | Moyenne | Ouvert |

### Contraintes

| ID | Titre | Contrainte | Catégorie | Priorité | Statut |
|----|-------|------------|-----------|----------|--------|
| C-001 | Amendement de la minimisation | Un ADR amende la SPEC 2.0 §13.5 avant tout code : finalité écrite de chaque champ (information, statistiques, contrôle d'âge futur) ; un champ sans finalité ne se collecte pas. | Réglementaire | Haute | Ouvert |
| C-002 | Avis du juriste avant la production | Avis écrit du juriste (loi sénégalaise 2008-12, CDP ; sexe, photo, mineurs) exigé avant la production ; consigné en point ouvert bloquant la production. | Réglementaire | Haute | Ouvert |
| C-003 | Contrat : ajouts seulement | Seules des opérations nouvelles s'ajoutent au contrat d'API, rétrocompatibles, soumises au porteur avant d'être codées ; `getMe` et `/staff/me` existants ne changent pas de sens. | Technique | Haute | Ouvert |
| C-004 | Droit nouveau soumis au porteur | La lecture nominative par OPERATOR_ADMIN et par PLATFORM_ADMIN est un droit nouveau sur des données sensibles : ADR, test de borne qui échoue si le droit s'élargit, fichiers de droits et de chiffrement à faire relire par une personne. Le mécanisme de prestataire désigné de PLATFORM_ADMIN suit celui retenu pour la mission P (OP-N237) ou est soumis au porteur au plan. | Sécurité | Haute | Ouvert |
| C-005 | Aucun faux en production | Aucun faux (envoi de code, stockage de photo, clé) n'est accepté en configuration de production ; un test le prouve. | Sécurité | Haute | Ouvert |
| C-006 | Contrôle d'âge hors de la mission | Le contrôle d'âge à la vente (âge minimal des produits, refus au terminal, hors ligne, bracelet anonyme) n'est pas dans K ; il est consigné comme mission suivante dans `PROMPTS-A-ENVOYER.md` et `PRD.md`. | Métier | Haute | Ouvert |
| C-007 | Méthode commune | Chaque règle entre par un test qui échoue ; migrations au premier numéro libre, sans reprise de données ; fichiers `.sql` générés jamais modifiés ; tout code d'erreur nouveau prend un numéro libre (OP-N219). | Technique | Haute | Ouvert |

### Entités clés

- **Profil** : rattaché à un compte de festivalier ou à un compte du personnel ; date de naissance, sexe, ville,
  quartier, photo (facultative) ; état complet ou incomplet ; échéance de conservation.
- **Téléphone vérifié** : numéro rattaché au compte après confirmation d'un code ; existe déjà pour le festivalier,
  nouveau pour le personnel.
- **Demande de code** : numéro visé, instant, essais restants, expiration.
- **Lecture nominative journalisée** : lecteur, rôle, prestataire, profil lu, instant.
- **Statistiques d'événement** : comptages par tranche d'âge et par sexe, sans identifiant de personne.

## Critères de succès *(obligatoire)*

### Résultats mesurables

- **SC-001** : un festivalier complète son profil (sans photo) en moins d'une minute depuis l'invitation. — [build] · no-op passable: no
- **SC-002** : 100 % des comptes existants peuvent encore utiliser l'app et le back-office sans remplir leur profil. — [ratchet] · no-op passable: yes (contrôle positif : l'invitation apparaît sur ces mêmes comptes)
- **SC-003** : 100 % des lectures d'un profil par un tiers laissent une entrée de journal, et 0 lecture par un rôle non autorisé ou d'un autre prestataire n'aboutit. — [build] · no-op passable: no
- **SC-004** : 0 case de moins de 5 personnes n'est visible dans les statistiques d'un organisateur. — [build] · no-op passable: no
- **SC-005** : 0 donnée sensible du profil (date de naissance, sexe, adresse, photo) dans les journaux techniques. — [build] · no-op passable: no

## Hypothèses et dépendances

- Tranches d'âge proposées : moins de 18, 18-24, 25-34, 35-44, 45-54, 55 et plus ; un utilisateur compte dans un
  événement s'il y a une transaction ou un bracelet rattaché à son compte. À confirmer au plan.
- Le « personnel » désigne tout compte du personnel qui se connecte au back-office ou au terminal (`/staff/me`).
- L'envoi du code réutilise les canaux déjà en place pour les festivaliers (missions 10a, 10c, W).
- La lecture par PLATFORM_ADMIN avec un prestataire désigné dépend du mécanisme de la mission P (OP-N237) ; si P
  n'est pas faite à temps, le plan soumet au porteur un mécanisme limité à cette seule lecture.
- La conservation suit `rules.retention_days` (OP-N12, valeur à confirmer par le juriste).

## Hors du périmètre

- Contrôle d'âge à la vente (mission suivante, C-006).
- Âge minimal pour créer un compte (juriste).
- Lecture nominative par l'organisateur.
- Tout export de profils nominatifs.
