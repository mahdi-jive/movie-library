-- Canonical reference data for actors, directors and countries.
-- Genres and awards intentionally remain in their existing Persian editorial form.

CREATE TABLE entity_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('actors','directors')),
  entity_id INTEGER NOT NULL,
  alias TEXT NOT NULL CHECK(length(trim(alias)) BETWEEN 1 AND 160),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(entity_type, entity_id, alias)
);
CREATE UNIQUE INDEX ux_entity_alias_lookup
  ON entity_aliases(entity_type, lower(trim(alias)));
CREATE INDEX ix_entity_alias_entity
  ON entity_aliases(entity_type, entity_id);

-- Merge verified Persian spellings into existing English actor records.
CREATE TABLE _migration_actor_alias_map(alias TEXT NOT NULL, canonical_name TEXT NOT NULL);
INSERT INTO _migration_actor_alias_map(alias,canonical_name) VALUES
 ('آدام سندلر','Adam Sandler'),('آلن آرکین','Alan Arkin'),('بیلی باب تورنتون','Billy Bob Thornton'),
 ('کریس کوپر','Chris Cooper'),('دوایت یوآکم','Dwight Yoakam'),('اد هریس','Ed Harris'),
 ('ادوارد نورتون','Edward Norton'),('ایوان مک‌گرگور','Ewan McGregor'),('فرانسیس مک‌دورمند','Frances McDormand'),
 ('جین هکمن','Gene Hackman'),('جفری راش','Geoffrey Rush'),('جورج کلونی','George Clooney'),
 ('جولیا رابرتس','Julia Roberts'),('جولی کریستی','Julie Christie'),('لورا درن','Laura Dern'),
 ('لورا لینی','Laura Linney'),('لیام نیسون','Liam Neeson'),('مگی چانگ','Maggie Cheung'),
 ('نیک نولتی','Nick Nolte'),('پاتریک استوارت','Patrick Stewart'),('ران لیوینگستون','Ron Livingston'),
 ('ساندرا بولاک','Sandra Bullock'),('استنلی توچی','Stanley Tucci'),('استیو بوشمی','Steve Buscemi'),
 ('تام کروز','Tom Cruise'),('تام هنکس','Tom Hanks'),('وودی هارلسون','Woody Harrelson'),('کوین بیکن','Kevin Bacon');
INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias)
SELECT 'actors',target.id,m.alias FROM _migration_actor_alias_map m
JOIN actors source ON lower(trim(source.name))=lower(trim(m.alias))
JOIN actors target ON lower(trim(target.name))=lower(trim(m.canonical_name));
INSERT OR IGNORE INTO film_actors(film_id,actor_id,position)
SELECT fa.film_id,target.id,MIN(fa.position) FROM film_actors fa
JOIN actors source ON source.id=fa.actor_id
JOIN _migration_actor_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
JOIN actors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
GROUP BY fa.film_id,target.id;
DELETE FROM film_actors WHERE actor_id IN (
 SELECT source.id FROM actors source JOIN _migration_actor_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
 JOIN actors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
);
DELETE FROM actors WHERE id IN (
 SELECT source.id FROM actors source JOIN _migration_actor_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
 JOIN actors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
);
DROP TABLE _migration_actor_alias_map;

-- Merge verified Persian spellings into existing English director records.
CREATE TABLE _migration_director_alias_map(alias TEXT NOT NULL, canonical_name TEXT NOT NULL);
INSERT INTO _migration_director_alias_map(alias,canonical_name) VALUES
 ('آلخاندرو آمنابار','Alejandro Amenábar'),('الخاندرو آمنابار','Alejandro Amenábar'),
 ('آنگ لی','Ang Lee'),('دنی بویل','Danny Boyle'),('دیوید فینچر','David Fincher'),
 ('دیوید لینچ','David Lynch'),('داگ لیمان','Doug Liman'),('جیمز منگولد','James Mangold'),
 ('ژان-ژاک آنو','Jean-Jacques Annaud'),('کنت برانا','Kenneth Branagh'),
 ('مارتین اسکورسیزی','Martin Scorsese'),('نیکلاس ویندینگ رفن','Nicolas Winding Refn'),
 ('پل توماس اندرسن','Paul Thomas Anderson'),('پیتر جکسون','Peter Jackson'),
 ('کوئنتین تارانتینو','Quentin Tarantino'),('رابرت رودریگز','Robert Rodriguez'),
 ('رابرت زمکیس','Robert Zemeckis'),('استیون اسپیلبرگ','Steven Spielberg'),
 ('تری جورج','Terry George'),('تام تیکور','Tom Tykwer');
INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias)
SELECT 'directors',target.id,m.alias FROM _migration_director_alias_map m
JOIN directors source ON lower(trim(source.name))=lower(trim(m.alias))
JOIN directors target ON lower(trim(target.name))=lower(trim(m.canonical_name));
UPDATE films SET director_id=(
 SELECT target.id FROM directors source
 JOIN _migration_director_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
 JOIN directors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
 WHERE source.id=films.director_id LIMIT 1
)
WHERE director_id IN (
 SELECT source.id FROM directors source JOIN _migration_director_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
 JOIN directors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
);
DELETE FROM directors WHERE id IN (
 SELECT source.id FROM directors source JOIN _migration_director_alias_map m ON lower(trim(source.name))=lower(trim(m.alias))
 JOIN directors target ON lower(trim(target.name))=lower(trim(m.canonical_name))
);
DROP TABLE _migration_director_alias_map;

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

-- Known Persian country labels are converted to a single English canonical name.
INSERT INTO countries(name) VALUES
 ('United States'),('United Kingdom'),('Iran'),('France'),('Germany'),('Italy'),
 ('Japan'),('Canada'),('Australia'),('Spain'),('China'),('South Korea'),('Russia'),
 ('Mexico'),('New Zealand'),('Sweden'),('Denmark'),('Norway'),('Belgium'),
 ('Netherlands'),('Brazil'),('Argentina'),('South Africa'),('Ireland'),('Austria'),
 ('Switzerland'),('Poland'),('Turkey'),('Hong Kong'),('Taiwan'),('Thailand'),
 ('Indonesia'),('Malaysia'),('Singapore'),('Egypt'),('Israel'),('Palestine'),
 ('United Arab Emirates'),('Saudi Arabia'),('Pakistan'),('Afghanistan'),('India');

INSERT INTO country_aliases(country_id,alias)
SELECT c.id, x.alias
FROM countries c
JOIN (
  SELECT 'United States' canonical,'آمریکا' alias UNION ALL
  SELECT 'United States','ایالات متحده' UNION ALL
  SELECT 'United States','ایالات متحده آمریکا' UNION ALL
  SELECT 'United Kingdom','انگلستان' UNION ALL
  SELECT 'United Kingdom','بریتانیا' UNION ALL
  SELECT 'United Kingdom','پادشاهی متحد' UNION ALL
  SELECT 'Iran','ایران' UNION ALL
  SELECT 'France','فرانسه' UNION ALL
  SELECT 'Germany','آلمان' UNION ALL
  SELECT 'Italy','ایتالیا' UNION ALL
  SELECT 'Japan','ژاپن' UNION ALL
  SELECT 'Canada','کانادا' UNION ALL
  SELECT 'Australia','استرالیا' UNION ALL
  SELECT 'Spain','اسپانیا' UNION ALL
  SELECT 'China','چین' UNION ALL
  SELECT 'South Korea','کره جنوبی' UNION ALL
  SELECT 'Russia','روسیه' UNION ALL
  SELECT 'Mexico','مکزیک' UNION ALL
  SELECT 'New Zealand','نیوزیلند' UNION ALL
  SELECT 'Sweden','سوئد' UNION ALL
  SELECT 'Denmark','دانمارک' UNION ALL
  SELECT 'Norway','نروژ' UNION ALL
  SELECT 'Belgium','بلژیک' UNION ALL
  SELECT 'Netherlands','هلند' UNION ALL
  SELECT 'Brazil','برزیل' UNION ALL
  SELECT 'Argentina','آرژانتین' UNION ALL
  SELECT 'South Africa','آفریقای جنوبی' UNION ALL
  SELECT 'Ireland','ایرلند' UNION ALL
  SELECT 'Austria','اتریش' UNION ALL
  SELECT 'Switzerland','سوئیس' UNION ALL
  SELECT 'Poland','لهستان' UNION ALL
  SELECT 'Turkey','ترکیه' UNION ALL
  SELECT 'Hong Kong','هنگ کنگ' UNION ALL
  SELECT 'Taiwan','تایوان' UNION ALL
  SELECT 'Thailand','تایلند' UNION ALL
  SELECT 'Indonesia','اندونزی' UNION ALL
  SELECT 'Malaysia','مالزی' UNION ALL
  SELECT 'Singapore','سنگاپور' UNION ALL
  SELECT 'Egypt','مصر' UNION ALL
  SELECT 'Israel','اسرائیل' UNION ALL
  SELECT 'Palestine','فلسطین' UNION ALL
  SELECT 'United Arab Emirates','امارات' UNION ALL
  SELECT 'United Arab Emirates','امارات متحده عربی' UNION ALL
  SELECT 'Saudi Arabia','عربستان' UNION ALL
  SELECT 'Saudi Arabia','عربستان سعودی' UNION ALL
  SELECT 'Pakistan','پاکستان' UNION ALL
  SELECT 'Afghanistan','افغانستان' UNION ALL
  SELECT 'India','هند'
) x ON x.canonical=c.name;

-- Existing country strings are converted to canonical English labels when known.
UPDATE films
SET country = COALESCE(
  (SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
   WHERE lower(trim(a.alias))=lower(trim(films.country)) LIMIT 1),
  trim(country)
)
WHERE country IS NOT NULL AND trim(country)<>'';

INSERT OR IGNORE INTO countries(name)
SELECT DISTINCT trim(country) FROM films
WHERE country IS NOT NULL AND trim(country)<>'';

UPDATE films
SET country_id=(SELECT id FROM countries WHERE lower(trim(name))=lower(trim(films.country)) LIMIT 1)
WHERE country IS NOT NULL AND trim(country)<>'';

CREATE INDEX ix_films_country_id ON films(country_id);

-- Keep the legacy text column synchronized for existing API clients; country_id is authoritative.
CREATE TRIGGER sync_film_country_insert
AFTER INSERT ON films
WHEN NEW.country IS NOT NULL AND trim(NEW.country)<>''
BEGIN
  INSERT OR IGNORE INTO countries(name)
  VALUES(COALESCE(
    (SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
     WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),
    trim(NEW.country)
  ));
  UPDATE films
  SET country_id=(SELECT id FROM countries WHERE lower(trim(name))=lower(trim(
        COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
                  WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country))
      )) LIMIT 1),
      country=COALESCE(
        (SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
         WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),
        trim(NEW.country)
      )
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
  UPDATE films
  SET country_id=CASE WHEN NEW.country IS NULL OR trim(NEW.country)=''
    THEN NULL
    ELSE (SELECT id FROM countries WHERE lower(trim(name))=lower(trim(
      COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
                WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country))
    )) LIMIT 1) END,
    country=CASE WHEN NEW.country IS NULL OR trim(NEW.country)='' THEN NULL
      ELSE COALESCE((SELECT c.name FROM country_aliases a JOIN countries c ON c.id=a.country_id
                     WHERE lower(trim(a.alias))=lower(trim(NEW.country)) LIMIT 1),trim(NEW.country)) END
  WHERE id=NEW.id;
END;
