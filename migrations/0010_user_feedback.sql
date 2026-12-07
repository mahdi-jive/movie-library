-- User ratings and moderated public comments.

CREATE TABLE film_ratings (id INTEGER PRIMARY KEY AUTOINCREMENT,film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(film_id,user_id));
CREATE INDEX ix_film_ratings_film_id ON film_ratings(film_id);
CREATE TABLE film_comments (id INTEGER PRIMARY KEY AUTOINCREMENT,film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 3 AND 2000),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),moderated_by INTEGER REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX ix_film_comments_film_status ON film_comments(film_id,status,created_at DESC);
CREATE INDEX ix_film_comments_user_created ON film_comments(user_id,created_at DESC);

INSERT OR IGNORE INTO permissions(name,description) VALUES('comments.manage','مدیریت نظرات کاربران');
INSERT OR IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.name='Admin' AND p.name='comments.manage';
