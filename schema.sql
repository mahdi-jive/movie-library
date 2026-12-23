CREATE TABLE directors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
CREATE UNIQUE INDEX ux_directors_name_normalized ON directors(lower(trim(name)));
CREATE TABLE films (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title_fa TEXT NOT NULL CHECK(length(trim(title_fa)) BETWEEN 1 AND 200),
 title_original TEXT NOT NULL CHECK(length(trim(title_original)) BETWEEN 1 AND 200),
 release_year INTEGER NOT NULL CHECK(release_year BETWEEN 1895 AND 2100),
 imdb_rating REAL NOT NULL CHECK(imdb_rating BETWEEN 1 AND 10),
 imdb_url TEXT CHECK(imdb_url IS NULL OR length(imdb_url)<=300),
 director_id INTEGER REFERENCES directors(id),
 country TEXT CHECK(country IS NULL OR length(country)<=100),
 runtime_minutes INTEGER CHECK(runtime_minutes IS NULL OR runtime_minutes BETWEEN 1 AND 600),
 dubbed_fa TEXT NOT NULL DEFAULT 'unknown' CHECK(dubbed_fa IN ('yes','no','unknown')),
 synopsis TEXT CHECK(synopsis IS NULL OR length(synopsis)<=5000),
 is_animation INTEGER NOT NULL DEFAULT 0 CHECK(is_animation=0),
 tmdb_id INTEGER,
 tmdb_vote_average REAL CHECK(tmdb_vote_average IS NULL OR tmdb_vote_average BETWEEN 0 AND 10),
 tmdb_vote_count INTEGER CHECK(tmdb_vote_count IS NULL OR tmdb_vote_count >= 0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(title_original,release_year)
);
CREATE INDEX ix_films_director_id ON films(director_id);
CREATE TABLE genres (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
CREATE TABLE film_genres (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 genre_id INTEGER NOT NULL REFERENCES genres(id),
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 PRIMARY KEY(film_id,genre_id)
);
CREATE UNIQUE INDEX ux_film_primary_genre ON film_genres(film_id) WHERE is_primary=1;
CREATE TABLE actors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
CREATE TABLE film_actors (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 actor_id INTEGER NOT NULL REFERENCES actors(id),
 position INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(film_id,actor_id)
);
CREATE INDEX ix_film_actors_order ON film_actors(film_id,position);
CREATE UNIQUE INDEX ux_actors_name_normalized ON actors(lower(trim(name)));
CREATE UNIQUE INDEX ux_genres_name_normalized ON genres(lower(trim(name)));
CREATE TABLE users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 auth_provider TEXT NOT NULL,
 provider_user_id TEXT NOT NULL,
 email TEXT,
 display_name TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(auth_provider,provider_user_id)
);
CREATE TABLE roles (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, description TEXT);
CREATE TABLE permissions (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, description TEXT);
CREATE TABLE role_permissions (
 role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
 permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
 PRIMARY KEY(role_id,permission_id)
);
CREATE TABLE user_roles (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
 assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,role_id)
);
CREATE TABLE sessions (
 id TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, film_id INTEGER, action TEXT NOT NULL, occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
INSERT INTO roles(name,description) VALUES('Admin','مدیریت کامل سامانه');
INSERT INTO permissions(name,description) VALUES
 ('films.create','ثبت فیلم'),
 ('films.update','ویرایش فیلم'),
 ('films.delete','حذف فیلم'),
 ('users.read','مشاهده کاربران'),
 ('users.roles.manage','مدیریت نقش کاربران'),
 ('audit.read','مشاهده سوابق فعالیت'),
 ('comments.manage','مدیریت نظرات کاربران');
INSERT INTO role_permissions(role_id,permission_id)
 SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.name='Admin';

-- Daily-rotating hashed client keys for login initiation throttling.
CREATE TABLE auth_rate_limits (
 key_hash TEXT PRIMARY KEY,
 window_started_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 blocked_until INTEGER NOT NULL DEFAULT 0,
 updated_at INTEGER NOT NULL
);
CREATE INDEX ix_auth_rate_limits_updated_at ON auth_rate_limits(updated_at);

CREATE TABLE film_links (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 quality TEXT NOT NULL,
 url TEXT NOT NULL,
 audio_type TEXT NOT NULL CHECK(audio_type IN ('original','dubbed')),
 sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_film_links_film_id ON film_links(film_id,sort_order,id);

CREATE TABLE film_images (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 object_key TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 8388608),
 alt_text TEXT,
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_film_images_film_id ON film_images(film_id,sort_order,id);
CREATE UNIQUE INDEX ux_film_primary_image ON film_images(film_id) WHERE is_primary=1;


CREATE TABLE awards (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_awards_name_normalized ON awards(lower(trim(name)));
CREATE TABLE award_categories (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 award_id INTEGER NOT NULL REFERENCES awards(id),
 name TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_award_categories_name_normalized ON award_categories(award_id,lower(trim(name)));
CREATE TABLE film_awards (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 award_category_id INTEGER NOT NULL REFERENCES award_categories(id),
 award_year INTEGER NOT NULL CHECK(award_year BETWEEN 1800 AND 2100),
 PRIMARY KEY(film_id,award_category_id,award_year)
);
CREATE INDEX ix_film_awards_film_id ON film_awards(film_id,award_year DESC,award_category_id);

CREATE TRIGGER validate_film_link_insert BEFORE INSERT ON film_links
WHEN length(trim(NEW.title)) NOT BETWEEN 1 AND 120 OR length(trim(NEW.quality)) NOT BETWEEN 1 AND 40 OR length(NEW.url)>2048 OR (substr(lower(NEW.url),1,7)<>'http://' AND substr(lower(NEW.url),1,8)<>'https://')
BEGIN SELECT RAISE(ABORT,'Invalid film link fields'); END;
CREATE TRIGGER validate_film_link_update BEFORE UPDATE OF title,quality,url,audio_type ON film_links
WHEN length(trim(NEW.title)) NOT BETWEEN 1 AND 120 OR length(trim(NEW.quality)) NOT BETWEEN 1 AND 40 OR length(NEW.url)>2048 OR (substr(lower(NEW.url),1,7)<>'http://' AND substr(lower(NEW.url),1,8)<>'https://') OR NEW.audio_type NOT IN ('original','dubbed')
BEGIN SELECT RAISE(ABORT,'Invalid film link fields'); END;
CREATE TRIGGER validate_film_award_year_insert BEFORE INSERT ON film_awards
WHEN NEW.award_year<1800 OR NEW.award_year>CAST(strftime('%Y','now') AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Award year cannot be in the future'); END;
CREATE TRIGGER validate_film_award_year_update BEFORE UPDATE OF award_year ON film_awards
WHEN NEW.award_year<1800 OR NEW.award_year>CAST(strftime('%Y','now') AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Award year cannot be in the future'); END;

CREATE TABLE film_ratings (id INTEGER PRIMARY KEY AUTOINCREMENT,film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(film_id,user_id));
CREATE INDEX ix_film_ratings_film_id ON film_ratings(film_id);
CREATE TABLE film_comments (id INTEGER PRIMARY KEY AUTOINCREMENT,film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 3 AND 2000),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),moderated_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX ix_film_comments_film_status ON film_comments(film_id,status,created_at DESC);
CREATE INDEX ix_film_comments_user_created ON film_comments(user_id,created_at DESC);


-- Local password credentials; passwords are stored as PBKDF2 hashes with per-user salts.
CREATE TABLE user_credentials (
 user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 password_hash TEXT NOT NULL,
 password_salt TEXT NOT NULL,
 iterations INTEGER NOT NULL CHECK(iterations>=100000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_settings (
 setting_key TEXT PRIMARY KEY,
 encrypted_value TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('cloudflare','database')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- User-owned movie collections.
CREATE TABLE IF NOT EXISTS user_collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 100),
  description TEXT CHECK(description IS NULL OR length(description)<=1000),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_user_collections_owner_updated
ON user_collections(user_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS ix_user_collections_public_updated
ON user_collections(is_public,updated_at DESC);
CREATE TABLE IF NOT EXISTS user_collection_films (
  collection_id INTEGER NOT NULL REFERENCES user_collections(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order>=0),
  added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(collection_id,film_id)
);
CREATE INDEX IF NOT EXISTS ix_user_collection_films_order
ON user_collection_films(collection_id,sort_order,added_at);


-- Canonical reference data introduced by migration 0023.
CREATE TABLE entity_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('actors','directors')),
  entity_id INTEGER NOT NULL,
  alias TEXT NOT NULL CHECK(length(trim(alias)) BETWEEN 1 AND 160),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(entity_type,entity_id,alias)
);
CREATE UNIQUE INDEX ux_entity_alias_lookup ON entity_aliases(entity_type,lower(trim(alias)));
CREATE INDEX ix_entity_alias_entity ON entity_aliases(entity_type,entity_id);

CREATE TABLE countries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);
CREATE UNIQUE INDEX ux_countries_name_normalized ON countries(lower(trim(name)));
CREATE TABLE country_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  country_id INTEGER NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  alias TEXT NOT NULL UNIQUE
);
CREATE UNIQUE INDEX ux_country_alias_lookup ON country_aliases(lower(trim(alias)));
ALTER TABLE films ADD COLUMN country_id INTEGER REFERENCES countries(id);
CREATE INDEX ix_films_country_id ON films(country_id);

CREATE TRIGGER sync_film_country_insert
AFTER INSERT ON films
WHEN NEW.country IS NOT NULL AND trim(NEW.country)<>''
BEGIN
  INSERT OR IGNORE INTO countries(name)
  VALUES(COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
    WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)));
  UPDATE films SET country_id=(SELECT id FROM countries WHERE lower(trim(name))=lower(trim(
    COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
      WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)))) LIMIT 1),
    country=COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
      WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country))
  WHERE id=NEW.id;
END;

CREATE TRIGGER sync_film_country_update
AFTER UPDATE OF country ON films
WHEN NEW.country_id IS NOT (
  SELECT id FROM countries WHERE lower(trim(name))=lower(trim(
    COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
      WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country))
  )) LIMIT 1
) OR (NEW.country IS NOT NULL AND NEW.country <> COALESCE(
  (SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
   WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)
))
BEGIN
  INSERT OR IGNORE INTO countries(name)
  SELECT trim(NEW.country)
  WHERE NEW.country IS NOT NULL AND trim(NEW.country)<>''
    AND NOT EXISTS(SELECT 1 FROM country_aliases WHERE lower(trim(alias))=lower(trim(NEW.country)));
  UPDATE films SET country_id=CASE WHEN NEW.country IS NULL OR trim(NEW.country)=''
    THEN NULL ELSE (SELECT id FROM countries WHERE lower(trim(name))=lower(trim(
      COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
        WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)))) LIMIT 1) END,
    country=CASE WHEN NEW.country IS NULL OR trim(NEW.country)='' THEN NULL
      ELSE COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
        WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)) END
  WHERE id=NEW.id;
END;
