-- Audit du back-office, UX-044 (ADR-361 ; décision Q11 du 07/12/2026) : le seuil porte sur la caution rendue en
-- espèces, plus sur un « remboursement » (retiré par ADR-307). Renommage seul : valeurs, défaut et contrôle inchangés.
ALTER TABLE event RENAME COLUMN cash_refund_single_max TO deposit_cash_return_single_max;
ALTER TABLE event RENAME CONSTRAINT event_cash_refund_single_max_check TO event_deposit_cash_return_single_max_check;
