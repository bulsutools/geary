DROP INDEX IF EXISTS `verification_history_resource`;--> statement-breakpoint
DROP INDEX IF EXISTS `review_flags_resource`;--> statement-breakpoint
DROP INDEX IF EXISTS `review_flags_status`;--> statement-breakpoint
DROP TABLE IF EXISTS `verification_history`;--> statement-breakpoint
DROP TABLE IF EXISTS `review_flags`;--> statement-breakpoint
DROP TABLE IF EXISTS `category_settings`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `freshness_mode`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `verified_by`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `last_verified_at`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `review_interval_days`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `volatility`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `verification_source`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `verification_status`;--> statement-breakpoint
ALTER TABLE `articles` DROP COLUMN `valid_until`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `verified_by`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `last_verified_at`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `review_interval_days`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `volatility`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `verification_source`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `verification_status`;--> statement-breakpoint
ALTER TABLE `documents` DROP COLUMN `valid_until`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `verified_by`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `last_verified_at`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `review_interval_days`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `volatility`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `verification_source`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `verification_status`;--> statement-breakpoint
ALTER TABLE `directory_collections` DROP COLUMN `valid_until`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `verified_by`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `last_verified_at`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `review_interval_days`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `volatility`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `verification_source`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `verification_status`;--> statement-breakpoint
ALTER TABLE `calendar_events` DROP COLUMN `valid_until`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `verified_by`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `last_verified_at`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `review_interval_days`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `volatility`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `verification_source`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `verification_status`;--> statement-breakpoint
ALTER TABLE `map_locations` DROP COLUMN `valid_until`;
