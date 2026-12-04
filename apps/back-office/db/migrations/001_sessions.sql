-- Base `cashless_bo` du back-office : sessions du personnel et connexions en cours.
-- Aucune mention de rôle ici : les droits sont dans db/grants.sql (rejoué après les migrations).

CREATE TABLE IF NOT EXISTS staff_session (
  id_hash      bytea       PRIMARY KEY,           -- SHA-256 de l'identifiant du cookie, jamais l'identifiant
  subject      text        NOT NULL,
  created_at   timestamptz NOT NULL,              -- durée absolue 12 h depuis cette date
  last_seen_at timestamptz NOT NULL,              -- inactivité
  auth_time    timestamptz NOT NULL,              -- dernière authentification au serveur d'identité
  tokens       bytea       NOT NULL,              -- iv | tag | chiffré (AES-256-GCM)
  key_id       text        NOT NULL               -- identifiant de la clé de chiffrement
);
CREATE INDEX IF NOT EXISTS staff_session_created_at_idx ON staff_session (created_at);

CREATE TABLE IF NOT EXISTS pending_login (
  state_hash   bytea       PRIMARY KEY,           -- SHA-256 du state OIDC
  client_ip    inet        NOT NULL,
  purpose      text        NOT NULL CHECK (purpose IN ('login', 'reauth')),
  session_hash bytea       NULL,                  -- session à mettre à jour (réauthentification seulement)
  payload      bytea       NOT NULL,              -- vérificateur PKCE, nonce, retour, chiffrés
  created_at   timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS pending_login_ip_created_idx ON pending_login (client_ip, created_at);
