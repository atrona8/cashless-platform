// Sécurité : une configuration invalide (ex. faux en production) arrête le serveur au démarrage.
// Sans `process.exit`, Next 15 laisse le serveur répondre 500 au lieu de s'arrêter (constaté à la main).
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { loadBoConfig } = await import('./server/config');
    try {
      loadBoConfig();
    } catch (err) {
      console.error(`[back-office] Démarrage refusé : ${(err as Error).message}`);
      process.exit(1);
    }
  }
}
