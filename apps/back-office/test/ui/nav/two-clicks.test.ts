import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OperationId } from '@/generated/operation-roles';
import frCommon from '@/i18n/common.fr.json';
import { SCREEN_MAP, buildNav, type Profile } from '@/lib/nav';
import { canCall } from '@/lib/roles';

/**
 * NFR-001, SC-003 : une tâche fréquente s'atteint en deux clics au plus depuis l'accueil du rôle.
 * Modèle : l'accueil est à 0 ; la barre latérale est sur chaque page, donc toute entrée visible (lien actif)
 * est à un clic ; un lien déclaré par la fiche (`mene_a`) est à un clic de son écran. Une entrée qui demande
 * un événement n'est visible que sur une page d'événement. Un détail ou une fenêtre ouvert depuis une liste
 * compte un clic de plus : la tâche est alors la liste (l'écran qui porte l'action).
 */
const ROOT = resolve(__dirname, '../../../../..');
const EV = '16f8c5d4-0000-4000-8000-000000000001';
const t = (k: string) => (frCommon as Record<string, string>)[k] ?? k;

interface Fiche {
  id: string;
  mene_a: string[];
}
const MENE_A = new Map(
  (
    JSON.parse(
      readFileSync(resolve(ROOT, 'docs/maquettes-backoffice-v2/screens.json'), 'utf8'),
    ) as Fiche[]
  ).map((f) => [f.id, f.mene_a.flatMap((l) => l.match(/\b[A-Z]{3}-\d{2}b?\b/g) ?? [])]),
);

const ROLE: Record<Profile, string> = {
  PLT: 'PLATFORM_ADMIN',
  OPE: 'OPERATOR_ADMIN',
  ORG: 'ORGANIZER_ADMIN',
  SUP: 'SUPERVISOR',
  MCH: 'MERCHANT_ADMIN',
  STAFF: 'CASHIER',
};
/** Accueil de chaque rôle (`HOME_ROUTE` de role-home.tsx) : PLT-01, OPE-01, ORG-01, SUP-01, `/merchant`. */
const HOME: Record<Profile, string> = {
  PLT: 'PLT-01',
  OPE: 'OPE-01',
  ORG: 'ORG-01',
  SUP: 'SUP-01',
  MCH: 'BO-14',
  STAFF: 'BO-01',
};
const byId = new Map(SCREEN_MAP.map((e) => [e.id, e]));

/** Adresse d'exemple d'un écran, pour calculer la barre qu'on y voit. */
function pathOf(route: string): string {
  return route
    .replace('/[locale]', '/fr')
    .replace('[eventId]', EV)
    .replace(/\[[^\]]+\]/g, 'x1');
}

/** Nombre de clics depuis l'accueil du profil jusqu'à chaque écran (parcours en largeur). */
export function clicksFrom(profile: Profile): Map<string, number> {
  const role = new Set([ROLE[profile]]);
  const can = (op: OperationId) => canCall(role, op);
  const dist = new Map<string, number>([[HOME[profile], 0]]);
  const queue = [HOME[profile]];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const here = byId.get(id);
    if (!here || here.route === null) continue; // une fenêtre n'ouvre rien d'autre
    const next = new Set<string>(MENE_A.get(id) ?? []);
    for (const i of buildNav(profile, can, pathOf(here.route), 'fr', t)) {
      if (i.href !== null && (i.state === 'active' || i.state === 'current')) next.add(i.id);
    }
    for (const n of next) {
      if (!dist.has(n) && byId.has(n)) {
        dist.set(n, dist.get(id)! + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Tâche fréquente (SCENARIOS_TEST.md) : scénario, profil, ce que fait la personne, écran qui l'héberge. */
const TASKS: ReadonlyArray<readonly [string, Profile, string, string]> = [
  ['CU-01', 'PLT', 'créer un prestataire (liste, bouton Créer)', 'PLT-02'],
  ['CU-02', 'PLT', 'inviter l’administrateur depuis la fiche du prestataire', 'PLT-03'],
  ['CU-04', 'OPE', 'créer un organisateur et inviter deux administrateurs', 'OPE-02'],
  ['CU-04', 'OPE', 'ouvrir la fiche de l’organisateur', 'OPE-04'],
  ['CU-05', 'ORG', 'créer l’événement (Nouvel événement)', 'ORG-02'],
  ['CU-06', 'ORG', 'régler l’événement', 'ORG-04'],
  ['CU-06', 'ORG', 'régler la politique hors ligne', 'ORG-05'],
  ['CU-07', 'ORG', 'ajouter un commerçant et son premier administrateur', 'ORG-06'],
  ['CU-08', 'ORG', 'créer un superviseur et un caissier', 'ORG-11'],
  ['CU-09', 'MCH', 'ajouter un vendeur', 'MCH-04'],
  ['CU-09', 'MCH', 'inviter un second administrateur', 'MCH-08'],
  ['CU-10', 'ORG', 'créer un code d’enrôlement de terminal', 'ORG-09'],
  ['CU-11', 'ORG', 'demander le passage En cours (Clôture)', 'ORG-17'],
  ['CU-12', 'ORG', 'passer à Fin des ventes', 'ORG-17'],
  ['CU-15', 'ORG', 'consulter Mes demandes', 'COM-04'],
  ['CU-15', 'OPE', 'consulter Mes demandes', 'COM-04'],
  ['CU-15', 'PLT', 'consulter Mes demandes', 'COM-04'],
  ['CU-16', 'ORG', 'valider un lot de versements', 'ORG-18'],
  ['CU-16', 'MCH', 'ouvrir Relevés et versements', 'MCH-07'],
  ['CU-16', 'OPE', 'confirmer un versement', 'OPE-09'],
  ['CU-16', 'PLT', 'valider une redevance', 'PLT-07'],
  ['CU-17', 'SUP', 'ouvrir les terminaux', 'SUP-03'],
  ['CU-17', 'SUP', 'voir le personnel bloqué', 'SUP-07'],
  ['CU-18', 'SUP', 'demander l’annulation d’une vente', 'SUP-08'],
  ['CU-19', 'SUP', 'chercher un bracelet en liste noire', 'BO-02'],
  ['CU-20', 'MCH', 'créer ou modifier un article du catalogue', 'MCH-06'],
  ['CU-20', 'MCH', 'consulter les ventes', 'MCH-02'],
  ['CU-21', 'OPE', 'régler le mode et les moyens de paiement de l’app', 'OPE-06'],
  ['CU-21', 'OPE', 'régler les frais', 'OPE-17'],
  ['CU-22', 'OPE', 'retirer un rôle', 'OPE-13'],
  ['CU-24', 'OPE', 'ouvrir les notifications', 'COM-08'],
  ['CU-24', 'ORG', 'ouvrir les notifications', 'COM-08'],
  ['CU-26', 'ORG', 'demander la révocation d’une identification', 'ORG-21'],
  ['CU-26', 'OPE', 'valider la révocation', 'OPE-15'],
  ['CU-27', 'OPE', 'demander le déblocage d’un portefeuille', 'OPE-14'],
  ['CU-28', 'ORG', 'résoudre une anomalie', 'ORG-15'],
  ['CU-29', 'PLT', 'publier une version de législation', 'PLT-05'],
  ['CU-30', 'OPE', 'demander une clé de bracelets', 'OPE-08'],
  ['CU-31', 'ORG', 'créer un lot de bracelets', 'ORG-13'],
  ['CU-31', 'ORG', 'commander les codes et importer la correspondance', 'ORG-13b'],
  // Écrans de la mission AU
  ['AU', 'PLT', 'publier une règle de redevance', 'PLT-12'],
  ['AU', 'OPE', 'régler le prestataire (niveau OPERATOR, plafond hors ligne)', 'OPE-07'],
  ['AU', 'OPE', 'consulter les correspondances comptables', 'OPE-19'],
  ['AU', 'ORG', 'lire les vendeurs de l’organisateur', 'ORG-24'],
];

describe('T031 : tâches fréquentes à deux clics au plus (NFR-001, SC-003)', () => {
  const dist = {
    PLT: clicksFrom('PLT'),
    OPE: clicksFrom('OPE'),
    ORG: clicksFrom('ORG'),
    SUP: clicksFrom('SUP'),
    MCH: clicksFrom('MCH'),
    STAFF: clicksFrom('STAFF'),
  } satisfies Record<Profile, Map<string, number>>;

  it.each(TASKS.map((r) => [...r] as const))('%s, %s : %s → %s', (_cu, profile, _task, screen) => {
    expect({ screen, profile, clicks: dist[profile].get(screen) }).toEqual({
      screen,
      profile,
      clicks: expect.any(Number),
    });
    expect(dist[profile].get(screen)!).toBeLessThanOrEqual(2);
  });

  it('la table couvre les scénarios qui nomment une tâche', () => {
    const cus = new Set(TASKS.map((r) => r[0]));
    for (const cu of [
      'CU-01',
      'CU-02',
      'CU-04',
      'CU-05',
      'CU-06',
      'CU-07',
      'CU-08',
      'CU-09',
      'CU-10',
      'CU-11',
      'CU-12',
      'CU-15',
      'CU-16',
      'CU-17',
      'CU-18',
      'CU-19',
      'CU-20',
      'CU-21',
      'CU-22',
      'CU-24',
      'CU-26',
      'CU-27',
      'CU-28',
      'CU-29',
      'CU-30',
      'CU-31',
    ]) {
      expect({ cu, present: cus.has(cu) }).toEqual({ cu, present: true });
    }
  });

  it('contrôle positif : le modèle compte bien trois clics pour un écran de deuxième niveau', () => {
    // ORG-06 par l'événement (2), fiche d'un commerçant ORG-08 depuis la liste (3)
    expect(dist.ORG.get('ORG-08')).toBe(3);
    expect(dist.ORG.get('ORG-01')).toBe(0);
    expect(dist.ORG.get('ORG-11')).toBe(1);
    expect(dist.ORG.get('ORG-04')).toBe(2);
  });

  it('écart connu, à lever : les sessions de caisse du superviseur (SUP-09, CU-19) sont à trois clics', () => {
    // La barre n'offre SUP-09 que sur une page d'événement : SUP-01 n'en est pas une, SUP-08 en est une
    // (2 clics). Lever l'écart demande que SUP-01 ou la barre connaisse l'événement de l'espace : hors du
    // lot (la coque). Ce test échoue dès que l'écart disparaît ou s'élargit : le retirer alors.
    expect(dist.SUP.get('SUP-09')).toBe(3);
  });
});
