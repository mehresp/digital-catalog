CREATE DATABASE IF NOT EXISTS `digital_catalog_shadow` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON `digital_catalog_shadow`.* TO 'catalog_user'@'%';
GRANT CREATE, ALTER, DROP, REFERENCES ON *.* TO 'catalog_user'@'%';
FLUSH PRIVILEGES;
