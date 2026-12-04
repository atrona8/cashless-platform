-- Droits de l'application sur la base des sessions, rejoués après les migrations (idempotent).
-- Le rôle cashless_bo_app n'a ni CREATE, ni droit sur une autre table ou une autre base.
-- À exécuter par le propriétaire, connecté à la base cashless_bo (ou à la base de test).
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO cashless_bo_app', current_database());
END
$$;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO cashless_bo_app;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM cashless_bo_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON staff_session, pending_login TO cashless_bo_app;
