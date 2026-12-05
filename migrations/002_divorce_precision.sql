-- Datum rozvodu může být jen rok (stejně jako ostatní data).
ALTER TABLE partnerships
  ADD COLUMN divorce_precision text NOT NULL DEFAULT 'exact' CHECK (divorce_precision IN ('exact', 'year', 'circa'));
