-- Keep one canonical personal status per user and film.
-- A watched record always wins over planned/never conflicts.
UPDATE user_watchlist
SET status='watched', updated_at=CURRENT_TIMESTAMP
WHERE EXISTS (
  SELECT 1 FROM user_film_recommendation_states s
  WHERE s.user_id=user_watchlist.user_id
    AND s.film_id=user_watchlist.film_id
    AND s.state='seen'
);

-- If there is no watchlist row, restore the explicit recommendation status.
INSERT OR IGNORE INTO user_watchlist(user_id,film_id,status)
SELECT user_id,film_id,
       CASE state WHEN 'seen' THEN 'watched' WHEN 'never' THEN 'never' END
FROM user_film_recommendation_states
WHERE state IN ('seen','never');

-- When there is no watched state, preserve the most recently updated explicit status.
UPDATE user_watchlist
SET status='never', updated_at=CURRENT_TIMESTAMP
WHERE status='planned'
  AND EXISTS (
    SELECT 1 FROM user_film_recommendation_states s
    WHERE s.user_id=user_watchlist.user_id
      AND s.film_id=user_watchlist.film_id
      AND s.state='never'
      AND s.updated_at >= user_watchlist.updated_at
  );

-- The recommendation-state table is now only a compatibility mirror:
-- watched -> seen, never -> never; planned and skipped have no separate state.
DELETE FROM user_film_recommendation_states;
INSERT INTO user_film_recommendation_states(user_id,film_id,state,created_at,updated_at)
SELECT user_id,film_id,
       CASE status WHEN 'watched' THEN 'seen' WHEN 'never' THEN 'never' END,
       created_at,updated_at
FROM user_watchlist
WHERE status IN ('watched','never');
