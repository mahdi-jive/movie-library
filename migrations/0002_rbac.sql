-- RBAC migration: identity, sessions, roles and permissions are independent.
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
ALTER TABLE admin_sessions RENAME TO legacy_admin_sessions;
CREATE TABLE sessions (
 id TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
DROP TABLE legacy_admin_sessions;
DROP TABLE IF EXISTS login_attempts;
INSERT INTO roles(name,description) VALUES('Admin','مدیریت کامل سامانه');
INSERT INTO permissions(name,description) VALUES
 ('films.create','ثبت فیلم'),
 ('films.update','ویرایش فیلم'),
 ('films.delete','حذف فیلم'),
 ('users.read','مشاهده کاربران'),
 ('users.roles.manage','مدیریت نقش کاربران'),
 ('audit.read','مشاهده سوابق فعالیت');
INSERT INTO role_permissions(role_id,permission_id)
 SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.name='Admin';
