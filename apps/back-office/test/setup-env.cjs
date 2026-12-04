// Jest : le magasin de sessions est en mémoire (aucun test ne démarre une base sauf pg-store.test.ts).
process.env.BO_SESSION_STORE = 'memory';
