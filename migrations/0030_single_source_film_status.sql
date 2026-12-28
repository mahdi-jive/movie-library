-- user_watchlist is the single source of truth for personal film status.
-- Remove the legacy recommendation-state mirrors to prevent duplicate active states.
DELETE FROM user_film_recommendation_states;
