CREATE TABLE IF NOT EXISTS `resource_categories` (
	`domain` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`icon` text DEFAULT 'document' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`domain`, `slug`)
);
