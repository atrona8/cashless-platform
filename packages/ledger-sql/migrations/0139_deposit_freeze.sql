-- 0139 : caution d'un lot figée après la sortie de DRAFT de son événement (mission RS, WP12,
-- FR-202, ADR-411, ADR-412 ; SPEC §7.9). Refus en base (CL097 DEPOSIT_FROZEN), pour toute
-- écriture, API ou non.
--
-- LIMITE CONNUE : la SPEC fige la caution à la PUBLICATION de l'événement (event.published_at,
-- §4.3, ADR-383). Cette colonne n'existe pas encore (à coder par la mission RV, qui DOIT étendre
-- cette garde à published_at). Tant qu'elle manque, la garde se déclenche dès que l'événement
-- quitte DRAFT, seul repère disponible. Cette migration ne crée pas la colonne.
--
-- Portée : UPDATE seulement (la caution est posée à l'insertion). Un changement de deposit_amount
-- ou de deposit_mode est refusé si l'événement actuel OU l'événement visé n'est plus DRAFT, de
-- sorte qu'un rattachement, un déplacement ou un retrait d'événement ne le contourne pas dans le
-- même UPDATE. Un lot sans événement n'est pas figé. Aucun rôle nommé ; aucun droit modifié.
CREATE FUNCTION media_batch_deposit_freeze_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.deposit_amount IS DISTINCT FROM OLD.deposit_amount
     OR NEW.deposit_mode IS DISTINCT FROM OLD.deposit_mode THEN
    IF (OLD.event_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM event e WHERE e.id = OLD.event_id AND e.status = 'DRAFT'))
       OR (NEW.event_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM event e WHERE e.id = NEW.event_id AND e.status = 'DRAFT'))
    THEN
      RAISE EXCEPTION 'DEPOSIT_FROZEN' USING ERRCODE = 'CL097';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER media_batch_deposit_freeze
  BEFORE UPDATE OF deposit_amount, deposit_mode ON media_batch
  FOR EACH ROW EXECUTE FUNCTION media_batch_deposit_freeze_guard();
