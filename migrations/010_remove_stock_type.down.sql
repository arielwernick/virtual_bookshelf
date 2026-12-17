-- Undo 010: allow 'stock' again. Converted items stay links; there is no
-- record of which links were stocks.

ALTER TABLE items DROP CONSTRAINT IF EXISTS items_type_check;
ALTER TABLE items ADD CONSTRAINT items_type_check
  CHECK (type IN ('book', 'podcast', 'music', 'podcast_episode', 'video', 'link', 'stock'));
