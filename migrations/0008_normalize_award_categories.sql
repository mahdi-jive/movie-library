-- Normalize award categories per award event and reference them from film awards.
CREATE TABLE award_categories (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 award_id INTEGER NOT NULL REFERENCES awards(id),
 name TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_award_categories_name_normalized ON award_categories(award_id,lower(trim(name)));
INSERT OR IGNORE INTO award_categories(award_id,name)
 SELECT DISTINCT award_id,trim(category) FROM film_awards;

CREATE TABLE film_awards_new (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 award_category_id INTEGER NOT NULL REFERENCES award_categories(id),
 award_year INTEGER NOT NULL CHECK(award_year BETWEEN 1800 AND 2100),
 PRIMARY KEY(film_id,award_category_id,award_year)
);
INSERT OR IGNORE INTO film_awards_new(film_id,award_category_id,award_year)
 SELECT fa.film_id,ac.id,fa.award_year
 FROM film_awards fa
 JOIN award_categories ac ON ac.award_id=fa.award_id AND lower(trim(ac.name))=lower(trim(fa.category));
DROP TABLE film_awards;
ALTER TABLE film_awards_new RENAME TO film_awards;
CREATE INDEX ix_film_awards_film_id ON film_awards(film_id,award_year DESC,award_category_id);
