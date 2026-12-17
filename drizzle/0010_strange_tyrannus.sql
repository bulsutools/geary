CREATE TABLE `directory_collections` (
	`slug` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`icon` text NOT NULL,
	`legacy_article_slug` text,
	`updated_date` text NOT NULL,
	`verified_by` text,
	`sources_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `directory_records` (
	`id` text PRIMARY KEY NOT NULL,
	`directory_slug` text NOT NULL,
	`sort_order` integer NOT NULL,
	`data_json` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`directory_slug`) REFERENCES `directory_collections`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`slug` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`short_description` text NOT NULL,
	`aliases_json` text NOT NULL,
	`summary_json` text,
	`requirements_json` text NOT NULL,
	`steps_json` text NOT NULL,
	`resources_json` text NOT NULL,
	`issuing_office_json` text,
	`notices_json` text NOT NULL,
	`faqs_json` text NOT NULL,
	`additional_notes_markdown` text,
	`sources_json` text NOT NULL,
	`updated_date` text NOT NULL,
	`verified_by` text,
	`legacy_article_slug` text
);
