// Horloge simulée du générateur d'activité (mission AS). Une seule heure pour tout le système pendant la génération :
//   - la base dédiée (conteneur `cashless-activite-pg`, libfaketime) lit son décalage dans /horloge/decalage ;
//   - ce processus Node (API embarquée, terminaux et festivaliers de test) voit `Date` décalée d'autant.
// L'heure ne fait qu'AVANCER : reculer casserait l'ordre du grand livre et les contrôles d'heure du serveur (§9.6).
// Développement seulement : refusé si NODE_ENV=production.
import { execFileSync } from 'node:child_process';

export const CONTENEUR = process.env.ACTIVITE_CONTENEUR ?? 'cashless-activite-pg';

/** `Date` réelle, gardée avant le remplacement (heure du poste, pour TLS). */
export const RealDate = Date;
let decalageMs = 0;

class DateSimulee extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(RealDate.now() + decalageMs);
    else super(...(args as [string | number | Date]));
  }
  static override now(): number {
    return RealDate.now() + decalageMs;
  }
  // Une date créée avant le remplacement, ou par du code natif, reste une `Date` (`x instanceof Date`).
  static [Symbol.hasInstance](valeur: unknown): boolean {
    return valeur instanceof RealDate;
  }
}

let installee = false;

/** Remplace `Date` dans tout le processus. À appeler AVANT de charger l'API (fichier `--require`). */
export function installerHorloge(): void {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Horloge simulée refusée en production.');
  if (installee) return;
  globalThis.Date = DateSimulee as DateConstructor;
  installee = true;
}

/** Décalage lu dans la base dédiée (secondes) : la base est la référence au démarrage d'un lancement. */
function lireDecalageBase(): number {
  const brut = execFileSync('docker', ['exec', CONTENEUR, 'cat', '/horloge/decalage'], {
    encoding: 'utf8',
  }).trim();
  const secondes = Number(brut);
  if (!Number.isInteger(secondes))
    throw new Error(`Décalage illisible dans ${CONTENEUR} : « ${brut} »`);
  return secondes;
}

function ecrireDecalageBase(secondes: number): void {
  // Format libfaketime : un décalage positif exige son signe (« +0 », « +120 »), sinon il est illisible.
  const texte = secondes >= 0 ? `+${secondes}` : String(secondes);
  // Écriture atomique (fichier voisin puis renommage) : « echo > fichier » le vide un instant, et libfaketime,
  // qui relit le fichier à chaque lecture de l'heure, fait alors arrêter PostgreSQL (« failed to parse FAKETIME »).
  execFileSync('docker', [
    'exec',
    CONTENEUR,
    'sh',
    '-c',
    `echo ${texte} > /horloge/decalage.tmp && mv /horloge/decalage.tmp /horloge/decalage`,
  ]);
}

/** Aligne ce processus sur l'heure de la base dédiée (au démarrage). */
export function synchroniserSurLaBase(): Date {
  installerHorloge();
  decalageMs = lireDecalageBase() * 1000;
  return new Date();
}

/** Heure simulée courante. */
export function maintenant(): Date {
  return new Date();
}

/**
 * Avance l'horloge (base et processus) jusqu'à `cible`. Refuse de reculer. Décalage à la seconde : la base et le
 * processus ont exactement la même heure (à la milliseconde près de l'arrondi).
 */
export function avancerA(cible: Date): void {
  installerHorloge();
  const ciblMs = cible.getTime();
  if (ciblMs < Date.now() - 1000) {
    throw new Error(
      `L'horloge simulée ne recule pas : ${new Date().toISOString()} → ${cible.toISOString()}`,
    );
  }
  const secondes = Math.round((ciblMs - RealDate.now()) / 1000);
  ecrireDecalageBase(secondes);
  decalageMs = secondes * 1000;
}

/** Avance de `ms` millisecondes à partir de l'heure simulée courante. */
export function avancerDe(ms: number): void {
  avancerA(new Date(Date.now() + ms));
}
