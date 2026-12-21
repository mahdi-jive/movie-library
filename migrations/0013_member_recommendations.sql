-- Basic member accounts and personal movie recommendation states.
INSERT OR IGNORE INTO roles(name,description)
VALUES('Member','عضویت عادی برای استفاده از پیشنهاد فیلم');

INSERT OR IGNORE INTO permissions(name,description)
VALUES('recommendations.use','دریافت و مدیریت پیشنهادهای شخصی فیلم');

INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('Admin','Member') AND p.name='recommendations.use';

INSERT OR IGNORE INTO user_roles(user_id,role_id)
SELECT u.id,r.id FROM users u CROSS JOIN roles r
WHERE r.name='Member'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur JOIN roles existing ON existing.id=ur.role_id
    WHERE ur.user_id=u.id AND existing.name='Admin'
  );

CREATE TABLE user_film_recommendation_states (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK(state IN ('seen','skipped','never')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,film_id)
);
CREATE INDEX ix_user_film_recommendation_states
ON user_film_recommendation_states(user_id,state,updated_at);
