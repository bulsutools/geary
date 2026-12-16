CREATE TABLE `articles` (
	`slug` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`category_icon` text,
	`updated_date` text NOT NULL,
	`source` text,
	`source_url` text,
	`sources_json` text,
	`body` text NOT NULL,
	`html` text NOT NULL,
	`headings_json` text NOT NULL,
	`preview` text NOT NULL
);
