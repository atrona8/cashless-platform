# Research: Back-office, écrans du prestataire et de la plateforme (mission 14d)

## R-01 Relais : 22 opérations, liste fermée
- **Décision** : ajouter à `BFF_OPERATIONS` les 22 opérations de `contracts/bff-operations.md` (`listOrganizers` y est
  déjà), écritures déclarées par l'assistant `post()` existant (clé d'idempotence, garde de réauthentification) ; corps
  `none` pour `requestDekRotation` et `requestTagKeyRetirement` (aucun corps au contrat). Bornes des tests relevées de 51
  à 73 ; test qui compare la liste à la liste attendue écrite en dur.
- **Raison** : le relais est la seule porte du navigateur vers l'API ; il reste fermé et l'API juge des droits.
- **Alternative écartée** : relais générique par motif de chemin (ouvre tout le contrat).

## R-02 Paramètre de chemin entier (`key_index`)
- **Décision** : `BffOperation` gagne `intParams?: Record<string, { min: number; max: number }>` ; `validate.ts` accepte
  pour ces noms seulement `^(0|[1-9][0-9]{0,4})$` puis vérifie les bornes (0 à 65535, `TagKeyIndex`). Tous les autres
  paramètres restent des UUID ou des valeurs énumérées.
- **Raison** : le contrat type `key_index` en entier ; refuser signe, espaces, zéros de tête, notation exponentielle.

## R-03 Réponse à deux (`202`)
- **Décision** : reprendre le modèle de `features/psp/change-request-dialog.tsx` : une réponse `202` donne `{ kind:
  'created', approvalRequestId }`, l'écran affiche « Demande créée, en attente d'une seconde personne » et un lien vers
  `/[locale]/approvals/<id>`, sans mise à jour locale. `createJurisdictionProfileVersion` peut rendre `201` (version
  créée) ou `202` (demande) : les deux sont traités.

## R-04 Formulaires à plusieurs champs
- **Décision** : comme l'identification et le brouillon PSP de la 14b, `useWrite` et `ReauthPrompt` directs (hors
  `WriteDialog`, qui n'a qu'un champ) ; clé d'idempotence créée à l'ouverture et gardée pour les nouveaux essais.
- **Champs énumérés** : valeurs lues dans les types générés du contrat (`@cashless/contracts`), jamais saisies en texte.
- **Montants** : seuils et plafonds des profils en unités mineures, affichés et saisis avec la devise du pays.

## R-05 Contrats partagés
- **Décision** : `features/contracts` porte la liste des versions (schéma `Contract`), la création du premier contrat
  (`PlatformContractCreate` ou `OrganizerContractCreate`) et le formulaire de nouvelle version (`ContractVersionCreate`,
  prérempli depuis la dernière version) ; les fonctionnalités `operators` et `organizers` les montent avec leur opération.

## R-06 Clés des bracelets
- **Décision** : affichage des seules propriétés du schéma `TagKey` et `TagKeyJob` ; `kms_key_ref_suffix` est un suffixe
  de référence (non secret) affiché tel quel ; aucune donnée de clé n'est demandée à l'utilisateur. Retrait : fenêtre
  destructrice avec l'avertissement avant la confirmation.

## R-07 Navigation
- **Décision** : `screen-map.json` reçoit les routes et opérations des 11 écrans (PLT-04, PLT-06 et OPE-05 restent `nav:
  null`, ce sont des fenêtres des fiches) ; la règle de la 14c active les entrées selon `can(op)` ; `carte-ecrans.md` est
  régénérée.

## Dépendances (DIRECTIVE_051)
Aucune dépendance ajoutée ou modifiée : sans objet.
