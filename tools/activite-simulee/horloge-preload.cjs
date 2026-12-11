// Préchargement (`node --require`) : pose l'horloge simulée AVANT tout autre module, alignée sur la base dédiée.
// Mission AS, développement seulement (refusé si NODE_ENV=production, par `installerHorloge`).
require('../demo-data/swc-register.cjs');
const { synchroniserSurLaBase } = require('./horloge.ts');

const heure = synchroniserSurLaBase();
console.log(`[horloge] heure simulée : ${heure.toISOString()}`);

// TLS : Node vérifie les certificats à l'heure RÉELLE (OpenSSL), l'API et ses faux les fabriquent à l'heure SIMULÉE.
// Pour qu'un certificat de test (serveur HTTPS de l'API embarquée, autorités de test, certificats des terminaux émis
// par le faux de l'autorité) soit valable aux deux heures, sa fin de validité est reportée à au moins 60 jours après
// l'heure réelle. Le début reste celui demandé (à l'heure simulée, donc passé à l'heure réelle). Point commun à tous
// les certificats : la classe ASN.1 `Validity` (le générateur de @peculiar/x509 et l'autorité des terminaux de l'API
// l'utilisent). Ce report ne vaut que dans ce processus de génération : ni l'API ni ses tests ne sont modifiés.
require('reflect-metadata');
const { RealDate } = require('./horloge.ts');
// Bibliothèque chargée EN ENTIER d'abord : ses schémas (TBSCertificate…) gardent la vraie classe ; seuls les
// `new Validity(...)` faits ensuite passent par l'enveloppe.
require('@peculiar/asn1-x509');
require('@peculiar/x509');
const validityModule = require('@peculiar/asn1-x509/build/cjs/validity.js');
const OriginalValidity = validityModule.Validity;
validityModule.Validity = new Proxy(OriginalValidity, {
  construct(cible, args) {
    const params = args[0];
    if (!params) return new cible();
    const min = RealDate.now() + 60 * 86_400_000;
    const fin = new Date(params.notAfter).getTime();
    return new cible({ ...params, notAfter: fin < min ? new Date(min) : params.notAfter });
  },
});
