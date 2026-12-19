-- ============================================================================
-- Digital Catalog — MySQL 8.0 Schema Installation Script
-- Compatible with cPanel phpMyAdmin Import (zero Terminal required)
--
-- Instructions:
--   1. Create your MySQL database & user in cPanel -> MySQL Databases.
--   2. Open phpMyAdmin, select the created database from the left sidebar.
--   3. Open the "Import" tab, choose this file (install.sql), and click "Go".
--
-- Table creation order respects all Foreign Key dependencies sequentially
-- (with FOREIGN_KEY_CHECKS = 1 enabled). The circular reference between
-- `businesses.logoMediaId` and `media.id` is added via ALTER TABLE after both
-- tables have been created.
--
-- Note: No sample businesses or default admin passwords are inserted here.
-- After importing, open /setup.php once with your INSTALL_TOKEN to create the
-- initial business and first administrator account securely.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Root table: businesses (circular FK to `media` is added after `media` exists)
CREATE TABLE `businesses` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `phone` VARCHAR(40) NULL,
    `address` TEXT NULL,
    `website` VARCHAR(500) NULL,
    `logoMediaId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `businesses_slug_key`(`slug`),
    INDEX `businesses_logoMediaId_idx`(`logoMediaId`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Depends on: businesses
CREATE TABLE `media` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `storageKey` VARCHAR(255) NOT NULL,
    `provider` VARCHAR(32) NOT NULL,
    `mimeType` VARCHAR(64) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `media_storageKey_key`(`storageKey`),
    INDEX `media_businessId_idx`(`businessId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `media_businessId_fkey`
        FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Depends on: businesses
CREATE TABLE `business_settings` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `themeId` VARCHAR(64) NOT NULL DEFAULT 'corporate',
    `productLayout` VARCHAR(32) NOT NULL DEFAULT 'grid',
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `business_settings_businessId_key`(`businessId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `business_settings_businessId_fkey`
        FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Depends on: businesses
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `username` VARCHAR(64) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_username_key`(`username`),
    INDEX `users_businessId_idx`(`businessId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `users_businessId_fkey`
        FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Depends on: users
CREATE TABLE `sessions` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastSeenAt` DATETIME(3) NULL,

    UNIQUE INDEX `sessions_tokenHash_key`(`tokenHash`),
    INDEX `sessions_userId_expiresAt_idx`(`userId`, `expiresAt`),
    INDEX `sessions_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `sessions_userId_fkey`
        FOREIGN KEY (`userId`) REFERENCES `users`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 6. Depends on: businesses, media
CREATE TABLE `products` (
    `id` VARCHAR(191) NOT NULL,
    `businessId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `priceType` ENUM('FIXED', 'CUSTOM') NOT NULL,
    `priceAmount` BIGINT NULL,
    `priceText` VARCHAR(200) NULL,
    `imageId` VARCHAR(191) NOT NULL,
    `stockStatus` ENUM('AVAILABLE', 'OUT_OF_STOCK', 'COMING_SOON') NOT NULL DEFAULT 'AVAILABLE',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `products_businessId_idx`(`businessId`),
    INDEX `products_imageId_idx`(`imageId`),
    INDEX `products_businessId_isActive_sortOrder_createdAt_idx`(`businessId`, `isActive`, `sortOrder`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `products_businessId_fkey`
        FOREIGN KEY (`businessId`) REFERENCES `businesses`(`id`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `products_imageId_fkey`
        FOREIGN KEY (`imageId`) REFERENCES `media`(`id`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 7. Standalone table: auth_throttles
CREATE TABLE `auth_throttles` (
    `id` VARCHAR(191) NOT NULL,
    `keyHash` CHAR(64) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `windowStartedAt` DATETIME(3) NOT NULL,
    `blockedUntil` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `auth_throttles_keyHash_key`(`keyHash`),
    INDEX `auth_throttles_blockedUntil_idx`(`blockedUntil`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 8. Circular Foreign Key: businesses.logoMediaId -> media.id
ALTER TABLE `businesses`
    ADD CONSTRAINT `businesses_logoMediaId_fkey`
    FOREIGN KEY (`logoMediaId`) REFERENCES `media`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
