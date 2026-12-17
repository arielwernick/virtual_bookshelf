-- Remove the stock item type (issue #352).
--
-- Stocks muddied what a shelf is for. Existing stock items become links: they
-- keep their title (company name), creator (ticker), URL (Yahoo Finance quote)
-- and notes. The app drew a stock's logo from its ticker at display time, so
-- that logo is written into image_url here, where a link reads its artwork.
-- The ticker identity (source = 'ticker') goes, because a link's identity
-- comes from its URL and a Yahoo quote URL carries none.
--
-- Run this before deploying the code that drops 'stock', which cannot
-- display a stock item. Idempotent: a second run finds no stock rows.

UPDATE items
SET
  type = 'link',
  image_url = CASE
    WHEN creator ~ '^[A-Za-z0-9.\-]{1,15}$'
      THEN 'https://financialmodelingprep.com/image-stock/' || upper(creator) || '.png'
    ELSE image_url
  END,
  source = NULL,
  source_id = NULL
WHERE type = 'stock';

ALTER TABLE items DROP CONSTRAINT IF EXISTS items_type_check;
ALTER TABLE items ADD CONSTRAINT items_type_check
  CHECK (type IN ('book', 'podcast', 'music', 'podcast_episode', 'video', 'link'));
