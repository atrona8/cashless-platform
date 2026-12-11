-- Mission AS : délais de garde des rôles SUSPENDUS PENDANT LA GÉNÉRATION SEULEMENT, base dédiée `cashless_demo`.
-- Raison : l'horloge simulée saute de plusieurs heures ; PostgreSQL compare ses délais (transaction_timeout,
-- statement_timeout, idle_in_transaction_session_timeout, lock_timeout) à l'heure simulée et coupe alors une
-- connexion d'un travail de fond de l'API ouverte au moment du saut. Aucune règle métier n'est touchée.
-- Rétablis à la fin de la génération par le rejeu de `packages/ledger-sql/post-roles.sql` (`npm run migrate`),
-- avant toute bascule de l'API sur cette base. Jamais sur une autre base (garde dans `generer.sh`).
DO $$
DECLARE r text;
BEGIN
  IF current_database() <> 'cashless_demo' THEN
    RAISE EXCEPTION 'delais.sql : base cashless_demo attendue, reçu %', current_database();
  END IF;
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname LIKE 'cashless\_%' LOOP
    EXECUTE format('ALTER ROLE %I RESET transaction_timeout', r);
    EXECUTE format('ALTER ROLE %I RESET statement_timeout', r);
    EXECUTE format('ALTER ROLE %I RESET idle_in_transaction_session_timeout', r);
    EXECUTE format('ALTER ROLE %I RESET lock_timeout', r);
  END LOOP;
END $$;
