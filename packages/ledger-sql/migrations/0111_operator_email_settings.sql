-- Migration 0111 : compte d'envoi des e-mails du prestataire (mission 14f, lot WP04 ; FR-015, NFR-002 ; data-model §1).
-- Une ligne par prestataire. Le mot de passe SMTP n'existe que scellé (`enc:v1:<kid>:...`, AES-256-GCM, anneau
-- applicatif SMTP_KEYRING : écart de sécurité accepté par le porteur, au lieu du KMS) ; aucune vue ni requête de
-- lecture ne le sélectionne. RLS ENABLE + FORCE, politique `tenant_isolation` comme les tables voisines.
-- Droits : post-roles.sql §19 (SELECT, INSERT, UPDATE ; jamais DELETE). Aucun .sql généré touché.
-- Fichier à faire relire par une personne (secret scellé, RLS forcée).

CREATE TABLE operator_email_settings (
  operator_id     uuid PRIMARY KEY REFERENCES party(id),
  from_address    text NOT NULL CHECK (char_length(from_address) BETWEEN 3 AND 254
                                       AND from_address !~ '[\r\n[:space:]]'
                                       AND from_address ~ '^[^@]+@[^@]+$'),
  display_name    text NOT NULL CHECK (char_length(display_name) <= 100 AND display_name !~ '[\r\n]'),
  smtp_host       text NOT NULL CHECK (char_length(smtp_host) BETWEEN 1 AND 253),
  smtp_port       int  NOT NULL CHECK (smtp_port IN (25, 465, 587, 2525)),
  smtp_username   text NOT NULL CHECK (char_length(smtp_username) BETWEEN 1 AND 254),
  password_sealed text CHECK (password_sealed LIKE 'enc:v1:%'),
  password_set_at timestamptz,
  last_test_at    timestamptz,
  last_test_ok    boolean,
  last_test_failure_code text CHECK (last_test_failure_code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
  updated_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_by      uuid,
  CHECK ((password_sealed IS NULL) = (password_set_at IS NULL)),
  CHECK ((last_test_at IS NULL) = (last_test_ok IS NULL)),
  CHECK (last_test_failure_code IS NULL OR last_test_ok IS NOT TRUE)
);

ALTER TABLE operator_email_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE operator_email_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON operator_email_settings
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON operator_email_settings FROM PUBLIC;
