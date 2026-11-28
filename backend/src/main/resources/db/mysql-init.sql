CREATE DATABASE IF NOT EXISTS resolve_desk_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'resolvedesk'@'localhost' IDENTIFIED BY 'resolvedesk123';
GRANT ALL PRIVILEGES ON resolve_desk_db.* TO 'resolvedesk'@'localhost';
FLUSH PRIVILEGES;
