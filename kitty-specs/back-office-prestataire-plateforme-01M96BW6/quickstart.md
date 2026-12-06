# Quickstart : vérifier la mission 14d

```bash
npm --workspace @cashless/back-office run typecheck
npm --workspace @cashless/back-office test        # relais (73 opérations), écrans, clés fr et en
```

Démonstration (API partagée et Keycloak démarrés) : back-office sur http://localhost:3100 (Chrome).
1. `plateforme.demo` : Vue d'ensemble (trésorerie) ; Prestataires ; créer un prestataire ; sa fiche ; « Créer le
   contrat » ; « Nouvelle version » → « en attente d'une seconde personne » ; Profils de législation ; nouvelle version.
2. `presta.demo` : Organisateurs ; créer un organisateur ; sa fiche et son contrat ; Clés des bracelets ; demander une
   rotation → demande en attente ; travaux.
3. Décider les demandes dans Approbations avec une seconde personne.
