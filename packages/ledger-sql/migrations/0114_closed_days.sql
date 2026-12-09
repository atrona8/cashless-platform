-- Migration 0114 : jours fermés par pays (mission 14i, lot WP02 ; data-model « closed_day » ; research R-09 ;
-- ADR-328). Table de la PLATEFORME, sans tenant ; le prestataire n'y accède pas dans la 14i (aucun droit à
-- cashless_app, post-roles.sql § 20). Aucun effet sur les versements. RLS ENABLE + FORCE : seules les politiques
-- nominatives du rôle de la plateforme ouvrent l'accès (post-roles.sql). Aucun .sql généré touché.
-- A FAIRE RELIRE PAR UNE PERSONNE (table sans tenant, politiques du rôle de la plateforme).

CREATE TABLE closed_day (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  kind         text NOT NULL CHECK (kind IN ('WEEKLY', 'FIXED', 'DATED')),
  weekday      int CHECK (weekday BETWEEN 1 AND 7),
  month_day    text CHECK (month_day ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  on_date      date,
  label        text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  created_by   uuid NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT closed_day_kind_shape CHECK (
       (kind = 'WEEKLY' AND weekday IS NOT NULL AND month_day IS NULL AND on_date IS NULL)
    OR (kind = 'FIXED'  AND month_day IS NOT NULL AND weekday IS NULL AND on_date IS NULL)
    OR (kind = 'DATED'  AND on_date IS NOT NULL AND weekday IS NULL AND month_day IS NULL))
);
CREATE UNIQUE INDEX closed_day_weekly ON closed_day (country_code, weekday) WHERE kind = 'WEEKLY';
CREATE UNIQUE INDEX closed_day_fixed  ON closed_day (country_code, month_day) WHERE kind = 'FIXED';
CREATE UNIQUE INDEX closed_day_dated  ON closed_day (country_code, on_date) WHERE kind = 'DATED';

ALTER TABLE closed_day ENABLE ROW LEVEL SECURITY;
ALTER TABLE closed_day FORCE ROW LEVEL SECURITY;
REVOKE ALL ON closed_day FROM PUBLIC;
