-- Migration 0113 : lignes de redevance de la plateforme et délai de contestation (mission 14i, lot WP02 ;
-- data-model « royalty_line », « royalty_contest_delay » ; research R-02, R-04 ; interfaces-lots §2 ; ADR-328).
-- 1. royalty_line : une ligne par événement, née au passage CLOSED de l'événement (déclencheur AFTER UPDATE OF status),
--    montants FIGÉS (somme des écritures PLT_REDEV + PLT_TAX du grand livre de l'événement ; convention du kit, débit
--    positif : ces comptes sont des créances, leurs écritures sont négatives, on prend l'opposé). Copies des noms
--    (la plateforme ne lit ni `event` ni `party` du prestataire). Aucune ligne si la somme n'est pas > 0.
-- 2. royalty_line_transition : seule voie d'écriture (le rôle applicatif et le rôle de la plateforme n'ont que
--    SELECT sur la table). Les actions de la PLATEFORME (VALIDATE, BLOCK, UNBLOCK) exigent une session du rôle de la
--    plateforme (platform_session()) ; les actions du PRESTATAIRE (CONTEST, CONFIRM_PAYMENT) exigent son tenant ET
--    REFUSENT une session de la plateforme (sans cela, le rôle de la plateforme, qui pose lui-même app.operator_id,
--    agirait au nom du prestataire). Refus de rôle : no_data_found (neutre).
--    Échéance de contestation calculée à la lecture : une ligne CONTESTED dont contest_deadline est passée est
--    d'abord remise TO_VALIDATE (sous verrou) avant toute action. L'API rend `contest_expired = true` quand la ligne
--    est CONTESTED échue, ou TO_VALIDATE avec contested_at non nul et contest_deadline passée.
--    Une action refusée annule aussi cette remise à l'état (même transaction) : le calcul reste cohérent à la lecture.
--    Actions : VALIDATE (TO_VALIDATE|CONTESTED -> TO_PAY ; note obligatoire si CONTESTED), BLOCK (hors PAID/BLOCKED,
--    motif), UNBLOCK (BLOCKED -> état d'avant), CONTEST (TO_VALIDATE|TO_PAY, motif), CONFIRM_PAYMENT (TO_PAY -> PAID).
--    Motifs et notes : 10 à 500 caractères. Erreurs : CL001 (validation), CL029 (état en conflit).
-- 3. royalty_contest_delay : délai par prestataire (1 à 90 jours), écrit par la plateforme (ADR-328) ; absent : 15
--    jours (provisoire, à confirmer par le porteur du projet).
-- AUCUNE écriture au grand livre (ni posting ni journal_transaction) : la créance reste ouverte, rapprochement en
-- mission F (ADR-328). Aucun .sql généré touché.
-- A FAIRE RELIRE PAR UNE PERSONNE (déclencheur sur event, fonction DEFINER à deux rôles, montants figés).

CREATE TABLE royalty_line (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id     uuid NOT NULL REFERENCES party(id),
  event_id        uuid NOT NULL UNIQUE REFERENCES event(id),
  event_name      text NOT NULL,
  operator_name   text NOT NULL,
  currency        char(3) NOT NULL,
  amount_ttc      bigint NOT NULL CHECK (amount_ttc > 0),
  amount_ht       bigint NOT NULL,
  amount_tax      bigint NOT NULL,
  status          text NOT NULL DEFAULT 'TO_VALIDATE'
                  CHECK (status IN ('TO_VALIDATE', 'TO_PAY', 'PAID', 'BLOCKED', 'CONTESTED')),
  status_before_block text CHECK (status_before_block IN ('TO_VALIDATE', 'TO_PAY', 'CONTESTED')),
  block_reason    text CHECK (block_reason IS NULL OR char_length(block_reason) BETWEEN 10 AND 500),
  contest_reason  text CHECK (contest_reason IS NULL OR char_length(contest_reason) BETWEEN 10 AND 500),
  validation_note text CHECK (validation_note IS NULL OR char_length(validation_note) BETWEEN 10 AND 500),
  contested_at    timestamptz,
  contest_deadline timestamptz,
  paid_on         date,
  payment_reference text CHECK (payment_reference IS NULL OR char_length(payment_reference) BETWEEN 1 AND 64),
  paid_by         uuid,
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT royalty_line_amounts CHECK (amount_ttc = amount_ht + amount_tax),
  CONSTRAINT royalty_line_contest_shape CHECK ((contested_at IS NULL) = (contest_deadline IS NULL)
                                               AND (contest_reason IS NULL) = (contested_at IS NULL)),
  CONSTRAINT royalty_line_contested CHECK (status <> 'CONTESTED' OR contested_at IS NOT NULL),
  CONSTRAINT royalty_line_blocked CHECK ((status = 'BLOCKED') = (status_before_block IS NOT NULL)
                                         AND (status <> 'BLOCKED' OR block_reason IS NOT NULL)),
  CONSTRAINT royalty_line_paid CHECK ((status = 'PAID') = (paid_on IS NOT NULL)
                                      AND (status = 'PAID') = (payment_reference IS NOT NULL)
                                      AND (status = 'PAID') = (paid_by IS NOT NULL))
);
CREATE INDEX royalty_line_operator ON royalty_line (operator_id, status, created_at);

ALTER TABLE royalty_line ENABLE ROW LEVEL SECURITY;
ALTER TABLE royalty_line FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON royalty_line
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON royalty_line FROM PUBLIC;

-- Montants, identité et copies jamais modifiés ; ligne jamais supprimée.
CREATE FUNCTION royalty_line_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Ligne de redevance : suppression interdite' USING ERRCODE = 'CL001';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.operator_id IS DISTINCT FROM OLD.operator_id
     OR NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.event_name IS DISTINCT FROM OLD.event_name
     OR NEW.operator_name IS DISTINCT FROM OLD.operator_name OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.amount_ttc IS DISTINCT FROM OLD.amount_ttc OR NEW.amount_ht IS DISTINCT FROM OLD.amount_ht
     OR NEW.amount_tax IS DISTINCT FROM OLD.amount_tax OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Ligne de redevance : montants, noms et rattachement figés' USING ERRCODE = 'CL001';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION royalty_line_guard() FROM PUBLIC;
CREATE TRIGGER royalty_line_guard BEFORE UPDATE OR DELETE ON royalty_line
  FOR EACH ROW EXECUTE FUNCTION royalty_line_guard();

CREATE TABLE royalty_contest_delay (
  operator_id uuid PRIMARY KEY REFERENCES party(id),
  days        int NOT NULL CHECK (days BETWEEN 1 AND 90),
  updated_by  uuid NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE royalty_contest_delay ENABLE ROW LEVEL SECURITY;
ALTER TABLE royalty_contest_delay FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON royalty_contest_delay
  USING (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid)
  WITH CHECK (operator_id = nullif(current_setting('app.operator_id', true), '')::uuid);
REVOKE ALL ON royalty_contest_delay FROM PUBLIC;

-- Naissance de la ligne au passage CLOSED (toute voie de passage). ON CONFLICT : une seule fois par événement.
CREATE FUNCTION event_closed_royalty_line() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ht bigint; v_tax bigint;
BEGIN
  SELECT coalesce(-sum(p.amount) FILTER (WHERE a.purpose = 'PLT_REDEV'), 0)::bigint,
         coalesce(-sum(p.amount) FILTER (WHERE a.purpose = 'PLT_TAX'), 0)::bigint
    INTO v_ht, v_tax
    FROM ledger l
    JOIN posting p ON p.ledger_id = l.id
    JOIN account a ON a.id = p.account_id AND a.purpose IN ('PLT_REDEV', 'PLT_TAX')
   WHERE l.scope_type = 'EVENT' AND l.scope_id = NEW.id;
  IF v_ht + v_tax > 0 THEN
    INSERT INTO royalty_line (operator_id, event_id, event_name, operator_name, currency, amount_ttc, amount_ht,
                              amount_tax)
    VALUES (NEW.operator_id, NEW.id, NEW.name,
            (SELECT legal_name FROM party WHERE id = NEW.operator_id), NEW.currency, v_ht + v_tax, v_ht, v_tax)
    ON CONFLICT (event_id) DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION event_closed_royalty_line() FROM PUBLIC;
CREATE TRIGGER event_closed_royalty_line AFTER UPDATE OF status ON event
  FOR EACH ROW WHEN (NEW.status = 'CLOSED' AND OLD.status <> 'CLOSED')
  EXECUTE FUNCTION event_closed_royalty_line();

-- Transitions (voir l'en-tête). Retourne la ligne après l'action.
CREATE FUNCTION royalty_line_transition(p_line uuid, p_action text, p_actor uuid, p_text text, p_paid_on date,
                                        p_ref text)
RETURNS royalty_line
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r royalty_line%ROWTYPE;
  v_text text := nullif(btrim(p_text), '');
  v_ref text := nullif(btrim(p_ref), '');
  v_days int;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('VALIDATE', 'BLOCK', 'UNBLOCK', 'CONTEST', 'CONFIRM_PAYMENT')
     OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Ligne de redevance : action ou auteur invalide' USING ERRCODE = 'CL001';
  END IF;
  SELECT * INTO r FROM royalty_line WHERE id = p_line FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  IF p_action IN ('VALIDATE', 'BLOCK', 'UNBLOCK') THEN
    IF NOT platform_session() THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
  ELSE
    IF platform_session() THEN RAISE EXCEPTION 'Objet introuvable' USING ERRCODE = 'no_data_found'; END IF;
    PERFORM assert_tenant(r.operator_id);
  END IF;
  IF v_text IS NOT NULL AND char_length(v_text) NOT BETWEEN 10 AND 500 THEN
    RAISE EXCEPTION 'Ligne de redevance : texte de 10 à 500 caractères' USING ERRCODE = 'CL001';
  END IF;

  -- Échéance passée : la contestation est levée avant toute action.
  IF r.status = 'CONTESTED' AND r.contest_deadline <= v_now THEN
    UPDATE royalty_line SET status = 'TO_VALIDATE', updated_at = v_now WHERE id = r.id RETURNING * INTO r;
  END IF;

  IF p_action = 'VALIDATE' THEN
    IF r.status NOT IN ('TO_VALIDATE', 'CONTESTED') THEN
      RAISE EXCEPTION 'Ligne de redevance : validation impossible depuis %', r.status USING ERRCODE = 'CL029';
    END IF;
    IF r.status = 'CONTESTED' AND v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : note obligatoire pour valider une ligne contestée' USING ERRCODE = 'CL001';
    END IF;
    UPDATE royalty_line SET status = 'TO_PAY', validation_note = v_text, updated_at = v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'BLOCK' THEN
    IF r.status IN ('PAID', 'BLOCKED') THEN
      RAISE EXCEPTION 'Ligne de redevance : blocage impossible depuis %', r.status USING ERRCODE = 'CL029';
    END IF;
    IF v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : motif obligatoire' USING ERRCODE = 'CL001';
    END IF;
    UPDATE royalty_line SET status = 'BLOCKED', status_before_block = r.status, block_reason = v_text,
           updated_at = v_now WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'UNBLOCK' THEN
    IF r.status <> 'BLOCKED' THEN
      RAISE EXCEPTION 'Ligne de redevance : déblocage impossible depuis %', r.status USING ERRCODE = 'CL029';
    END IF;
    UPDATE royalty_line SET status = status_before_block, status_before_block = NULL, updated_at = v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSIF p_action = 'CONTEST' THEN
    IF r.status NOT IN ('TO_VALIDATE', 'TO_PAY') THEN
      RAISE EXCEPTION 'Ligne de redevance : contestation impossible depuis %', r.status USING ERRCODE = 'CL029';
    END IF;
    IF v_text IS NULL THEN
      RAISE EXCEPTION 'Ligne de redevance : motif obligatoire' USING ERRCODE = 'CL001';
    END IF;
    SELECT coalesce((SELECT days FROM royalty_contest_delay WHERE operator_id = r.operator_id), 15) INTO v_days;
    UPDATE royalty_line SET status = 'CONTESTED', contest_reason = v_text, contested_at = v_now,
           contest_deadline = v_now + make_interval(days => v_days), updated_at = v_now
     WHERE id = r.id RETURNING * INTO r;
  ELSE  -- CONFIRM_PAYMENT
    IF r.status <> 'TO_PAY' THEN
      RAISE EXCEPTION 'Ligne de redevance : paiement impossible à confirmer depuis %', r.status USING ERRCODE = 'CL029';
    END IF;
    IF p_paid_on IS NULL OR v_ref IS NULL OR char_length(v_ref) > 64 THEN
      RAISE EXCEPTION 'Ligne de redevance : date ou référence de paiement invalide' USING ERRCODE = 'CL001';
    END IF;
    UPDATE royalty_line SET status = 'PAID', paid_on = p_paid_on, payment_reference = v_ref, paid_by = p_actor,
           updated_at = v_now WHERE id = r.id RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION royalty_line_transition(uuid, text, uuid, text, date, text) FROM PUBLIC;
