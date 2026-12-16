CREATE TABLE `category_settings` (
	`slug` text PRIMARY KEY NOT NULL,
	`default_freshness_mode` text DEFAULT 'auto' NOT NULL,
	`updated_at` text NOT NULL
);
