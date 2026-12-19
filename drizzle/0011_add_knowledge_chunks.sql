CREATE TABLE `knowledge_chunks` (
	`id` text PRIMARY KEY NOT NULL,
	`source_slug` text NOT NULL,
	`content_type` text NOT NULL,
	`title` text NOT NULL,
	`url` text NOT NULL,
	`category_label` text NOT NULL,
	`headings_json` text NOT NULL,
	`updated_date` text NOT NULL,
	`excerpt` text NOT NULL,
	`text` text NOT NULL,
	`content_hash` text NOT NULL,
	`embedding_json` text,
	`updated_at` text NOT NULL
);
