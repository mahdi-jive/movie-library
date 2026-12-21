-- Editorial selection criteria must not prevent legitimate catalog entries.
-- Keep intrinsic data validation (four-digit cinema release year, IMDb score 1..10),
-- but do not enforce "not in the future" or a single decimal precision.
DROP TRIGGER IF EXISTS validate_film_rating_insert;
DROP TRIGGER IF EXISTS validate_film_rating_update;
DROP TRIGGER IF EXISTS validate_film_year_insert;
DROP TRIGGER IF EXISTS validate_film_year_update;
