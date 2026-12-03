// Garde des scripts de données de démonstration (règle 2 : aucun faux en production). Fonction PURE : elle ne lit ni
// l'environnement ni la base ; l'appelant lui donne ce que le processus utilisera réellement.
//
// Refus : NODE_ENV=production ; une URL de base illisible ; un nom de base hors de la liste des bases de dev/test
// connues ; une URL (rôle applicatif, plateforme, processus…) qui ne vise pas le MÊME hôte:port que l'URL
// propriétaire (l'API lancée par le script lit aussi ces URL, qui retombent en silence sur 127.0.0.1:5433/cashless_test).

/** Bases admises : développement ou test connu, jamais une base de production. */
export const KNOWN_DATABASE = /^cashless_(dev|test|demo|wp[0-9a-z_]*)$/;

export interface SeedTarget {
  /** Hôte:port et base de l'URL propriétaire. */
  endpoint: string;
  database: string;
  /** Toutes les URL vérifiées, sans mot de passe. */
  urls: string[];
}

interface Parsed {
  name: string;
  endpoint: string;
  database: string;
  shown: string;
}

function parse(name: string, raw: string): Parsed {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} : URL de base illisible.`);
  }
  const endpoint = `${url.hostname}:${url.port || '5432'}`;
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const user = url.username ? `${decodeURIComponent(url.username)}@` : '';
  return { name, endpoint, database, shown: `${name}=${user}${endpoint}/${database}` };
}

/**
 * @param nodeEnv  valeur de NODE_ENV
 * @param owner    URL propriétaire (écritures du script)
 * @param others   toutes les autres URL de base que le processus utilisera (nom → URL), vides ignorées
 */
export function checkSeedTarget(
  nodeEnv: string | undefined,
  owner: string,
  others: Record<string, string | undefined>,
): SeedTarget {
  if (nodeEnv === 'production') throw new Error('Données de démo refusées : NODE_ENV=production.');
  const base = parse('DATABASE_URL_OWNER', owner);
  const all = [
    base,
    ...Object.entries(others)
      .filter(([, value]) => value)
      .map(([name, value]) => parse(name, value as string)),
  ];
  const listing = all.map((p) => p.shown).join(', ');
  const bad = all.filter((p) => !KNOWN_DATABASE.test(p.database));
  if (bad.length > 0)
    throw new Error(
      `Base refusée (${bad.map((p) => p.shown).join(', ')}) : seules les bases ${String(KNOWN_DATABASE)} ` +
        `sont admises. URL examinées : ${listing}.`,
    );
  const apart = all.filter((p) => p.endpoint !== base.endpoint || p.database !== base.database);
  if (apart.length > 0)
    throw new Error(
      `Les URL de base ne visent pas toutes la même base que l'URL propriétaire (${base.shown}) : ` +
        `${apart.map((p) => p.shown).join(', ')}. URL examinées : ${listing}.`,
    );
  return { endpoint: base.endpoint, database: base.database, urls: all.map((p) => p.shown) };
}
