// Scénario de l'activité simulée (mission AS) : calendrier des événements, commerçants et cartes, noms fictifs.
// Données inventées : aucun festival, commerce ni personne réels. Montants en XOF (unités mineures = francs).

/** Générateur pseudo-aléatoire à graine fixe (mulberry32) : un lancement est reproductible. */
export function aleatoire(graine: number) {
  let a = graine >>> 0;
  const suivant = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    suivant,
    entier: (n: number) => Math.floor(suivant() * n),
    entre: (min: number, max: number) => min + Math.floor(suivant() * (max - min + 1)),
    choisir: <T>(liste: readonly T[]): T => liste[Math.floor(suivant() * liste.length)]!,
    vrai: (p: number) => suivant() < p,
  };
}
export type Aleatoire = ReturnType<typeof aleatoire>;

/** Où l'événement s'arrête quand la génération se termine. */
export type Fin = 'CLOSED' | 'SETTLING' | 'RECONCILING' | 'LIVE' | 'DRAFT';

export interface Stand {
  nom: string;
  vendeur: string;
  articles: Array<[string, string, number]>;
}

export interface EvenementPrevu {
  cle: string;
  nom: string;
  /** `A` : organisateur de démo (Baobab Productions, compte orga.demo) ; sinon nom d'un organisateur créé. */
  organisateur: 'A' | string;
  /** Jours d'ouverture (UTC = heure de Dakar), ouverture 16 h, fermeture 1 h du matin. */
  debut: string;
  jours: number;
  fin: Fin;
  festivaliers: number;
  ventes: number;
  stands: Stand[];
}

const BOISSONS: Stand = {
  nom: 'Bar de la Plage',
  vendeur: 'Moussa Diallo',
  articles: [
    ['Bissap glacé', 'Iced bissap', 1000],
    ['Gingembre', 'Ginger juice', 1000],
    ['Eau minérale 1,5 L', 'Water 1.5 L', 500],
    ['Soda', 'Soft drink', 1000],
    ['Café Touba', 'Touba coffee', 500],
  ],
};
const GRILLADES: Stand = {
  nom: 'Dibiterie Chez Mbaye',
  vendeur: 'Ibrahima Mbaye',
  articles: [
    ['Dibi agneau (portion)', 'Lamb dibi (portion)', 3500],
    ['Brochettes de bœuf', 'Beef skewers', 2500],
    ['Pain garni', 'Filled bread', 1500],
    ['Alloco', 'Fried plantain', 1000],
  ],
};
const THIEB: Stand = {
  nom: 'Saveurs de Ndar',
  vendeur: 'Fatou Sow',
  articles: [
    ['Thiéboudienne', 'Thieboudienne', 3000],
    ['Yassa poulet', 'Chicken yassa', 3000],
    ['Mafé', 'Mafe', 2500],
    ['Pastels (x5)', 'Pastels (x5)', 1000],
  ],
};
const DOUCEURS: Stand = {
  nom: 'Douceurs de Sokhna',
  vendeur: 'Sokhna Ba',
  articles: [
    ['Thiakry', 'Thiakry', 1000],
    ['Beignets (x6)', 'Doughnuts (x6)', 500],
    ['Glace bouye', 'Baobab ice cream', 1500],
    ['Fataya (x3)', 'Fataya (x3)', 1000],
  ],
};
const ARTISANAT: Stand = {
  nom: 'Atelier Wax & Perles',
  vendeur: 'Aminata Kane',
  articles: [
    ['Bracelet perles', 'Bead bracelet', 2000],
    ['Foulard wax', 'Wax scarf', 5000],
    ['Porte-clés baobab', 'Baobab key ring', 1500],
    ['Sac en raphia', 'Raffia bag', 8000],
  ],
};
const TEE: Stand = {
  nom: 'Boutique du festival',
  vendeur: 'Cheikh Ndoye',
  articles: [
    ['T-shirt du festival', 'Festival T-shirt', 7500],
    ['Casquette', 'Cap', 5000],
    ['Éventail', 'Hand fan', 1000],
  ],
};
const POISSON: Stand = {
  nom: 'Grillades de la Langue de Barbarie',
  vendeur: 'Ousmane Faye',
  articles: [
    ['Poisson braisé', 'Grilled fish', 4000],
    ['Crevettes sautées', 'Sautéed shrimps', 5000],
    ['Salade niçoise', 'Salad', 2000],
  ],
};
const JUS: Stand = {
  nom: 'Jus de la Casamance',
  vendeur: 'Mariama Sané',
  articles: [
    ['Jus de mangue', 'Mango juice', 1000],
    ['Jus de bouye', 'Baobab juice', 1000],
    ['Ditakh', 'Ditakh juice', 1000],
    ['Cocktail de fruits', 'Fruit cocktail', 1500],
  ],
};

/**
 * Calendrier : le premier est l'événement de démo existant (« Festival Sons du Fleuve 2026 », amorcé par les scripts
 * de démo par `seed-demo.ts`) ; les autres sont créés par les routes. 250 festivaliers et 1 500 ventes au total.
 */
export const CALENDRIER: EvenementPrevu[] = [
  {
    cle: 'A',
    nom: 'Festival Sons du Fleuve 2026',
    organisateur: 'A',
    debut: '2026-06-01',
    jours: 3,
    fin: 'CLOSED',
    festivaliers: 15,
    ventes: 124,
    stands: [],
  },
  {
    cle: 'saly',
    nom: 'Nuit des Saveurs de Saly',
    organisateur: 'A',
    debut: '2026-06-26',
    jours: 2,
    fin: 'CLOSED',
    festivaliers: 30,
    ventes: 190,
    stands: [BOISSONS, GRILLADES, DOUCEURS],
  },
  {
    cle: 'ndar',
    nom: 'Festival des Lumières de Ndar',
    organisateur: 'Fleuve Culture',
    debut: '2026-07-24',
    jours: 3,
    fin: 'CLOSED',
    festivaliers: 40,
    ventes: 240,
    stands: [THIEB, POISSON, BOISSONS, ARTISANAT],
  },
  {
    cle: 'ngor',
    nom: 'Plage en Fête à Ngor',
    organisateur: 'A',
    debut: '2026-08-21',
    jours: 3,
    fin: 'CLOSED',
    festivaliers: 40,
    ventes: 240,
    stands: [BOISSONS, GRILLADES, DOUCEURS, TEE],
  },
  {
    cle: 'ziguinchor',
    nom: 'Foire artisanale de Ziguinchor',
    organisateur: 'Fleuve Culture',
    debut: '2026-10-23',
    jours: 3,
    fin: 'SETTLING',
    festivaliers: 40,
    ventes: 240,
    stands: [ARTISANAT, JUS, THIEB],
  },
  {
    cle: 'rufisque',
    nom: 'Kermesse de Rufisque',
    organisateur: 'A',
    debut: '2026-11-20',
    jours: 2,
    fin: 'RECONCILING',
    festivaliers: 40,
    ventes: 230,
    stands: [GRILLADES, BOISSONS, DOUCEURS],
  },
  {
    cle: 'dakar',
    nom: 'Dakar en Fête',
    organisateur: 'A',
    debut: '2026-12-09',
    jours: 4,
    fin: 'LIVE',
    festivaliers: 45,
    ventes: 236,
    stands: [THIEB, BOISSONS, TEE, JUS],
  },
  {
    cle: 'goree',
    nom: 'Réveillon de Gorée',
    organisateur: 'A',
    debut: '2026-12-31',
    jours: 1,
    fin: 'DRAFT',
    festivaliers: 0,
    ventes: 0,
    stands: [BOISSONS, DOUCEURS],
  },
];

export const PRENOMS = [
  'Aïssatou',
  'Mamadou',
  'Fatou',
  'Ousmane',
  'Khady',
  'Abdoulaye',
  'Ndèye',
  'Cheikh',
  'Awa',
  'Modou',
  'Mariama',
  'Ibrahima',
  'Coumba',
  'Babacar',
  'Astou',
  'Saliou',
  'Binta',
  'Pape',
  'Adama',
  'Seynabou',
];
export const NOMS = [
  'Diop',
  'Ndiaye',
  'Fall',
  'Sow',
  'Gueye',
  'Ba',
  'Sarr',
  'Faye',
  'Cissé',
  'Diallo',
  'Thiam',
  'Mbaye',
  'Sy',
  'Kane',
  'Ndour',
  'Seck',
  'Camara',
  'Diouf',
];

/** Affluence par heure d'ouverture (16 h à 0 h) : pic du soir. */
export const AFFLUENCE: Array<[heure: number, poids: number]> = [
  [16, 4],
  [17, 6],
  [18, 9],
  [19, 12],
  [20, 16],
  [21, 18],
  [22, 15],
  [23, 11],
  [0, 6],
];
