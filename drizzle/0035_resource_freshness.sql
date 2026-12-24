ALTER TABLE `articles` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `articles` ADD `review_interval_days` integer;--> statement-breakpoint
ALTER TABLE `articles` ADD `volatility` text;--> statement-breakpoint
ALTER TABLE `articles` ADD `verification_source` text;--> statement-breakpoint
ALTER TABLE `articles` ADD `verification_status` text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE `articles` ADD `valid_until` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `review_interval_days` integer;--> statement-breakpoint
ALTER TABLE `documents` ADD `volatility` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `verification_source` text;--> statement-breakpoint
ALTER TABLE `documents` ADD `verification_status` text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE `documents` ADD `valid_until` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `review_interval_days` integer;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `volatility` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `verification_source` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `verification_status` text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `valid_until` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `verified_by` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `review_interval_days` integer;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `volatility` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `verification_source` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `verification_status` text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `valid_until` text;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `verified_by` text;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `last_verified_at` text;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `review_interval_days` integer;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `volatility` text;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `verification_source` text;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `verification_status` text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE `map_locations` ADD `valid_until` text;--> statement-breakpoint
CREATE TABLE `verification_history` (
	`id` text PRIMARY KEY NOT NULL,
	`resource_type` text NOT NULL,
	`resource_id` text NOT NULL,
	`verified_at` text NOT NULL,
	`verified_by` text,
	`verification_source` text,
	`note` text,
	`actor_login` text NOT NULL
);--> statement-breakpoint
CREATE INDEX `verification_history_resource` ON `verification_history` (`resource_type`,`resource_id`);--> statement-breakpoint
CREATE TABLE `review_flags` (
	`id` text PRIMARY KEY NOT NULL,
	`resource_type` text NOT NULL,
	`resource_id` text NOT NULL,
	`trigger` text NOT NULL,
	`note` text,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` text NOT NULL,
	`created_by` text,
	`resolved_at` text,
	`resolved_by` text,
	CONSTRAINT `review_flags_status` CHECK(`review_flags`.`status` in ('open','resolved')),
	CONSTRAINT `review_flags_trigger` CHECK(`review_flags`.`trigger` in ('reported-inaccuracy','source-change','superseding-policy','expiration','dependency-change','source-unavailable'))
);--> statement-breakpoint
CREATE INDEX `review_flags_resource` ON `review_flags` (`resource_type`,`resource_id`);--> statement-breakpoint
CREATE INDEX `review_flags_status` ON `review_flags` (`status`);--> statement-breakpoint
UPDATE `articles` SET `verification_status` = 'verified' WHERE `verified_by` IS NOT NULL AND trim(`verified_by`) != '';--> statement-breakpoint
UPDATE `documents` SET `verification_status` = 'verified' WHERE `verified_by` IS NOT NULL AND trim(`verified_by`) != '';--> statement-breakpoint
UPDATE `directory_collections` SET `verification_status` = 'verified' WHERE `verified_by` IS NOT NULL AND trim(`verified_by`) != '';--> statement-breakpoint
UPDATE `articles` SET `volatility` = CASE
	WHEN `freshness_mode` = 'evergreen' THEN 'low'
	WHEN `freshness_mode` = 'time-sensitive' THEN 'moderate'
	WHEN lower(`category`) IN ('enrollment', 'scholarships', 'documents', 'academics') THEN 'moderate'
	ELSE 'low'
END WHERE `volatility` IS NULL;--> statement-breakpoint
UPDATE `documents` SET `volatility` = 'high' WHERE `volatility` IS NULL;--> statement-breakpoint
UPDATE `directory_collections` SET `volatility` = 'low' WHERE `volatility` IS NULL;--> statement-breakpoint
UPDATE `calendar_events` SET `volatility` = 'high' WHERE `volatility` IS NULL;--> statement-breakpoint
UPDATE `map_locations` SET `volatility` = 'low' WHERE `volatility` IS NULL;
