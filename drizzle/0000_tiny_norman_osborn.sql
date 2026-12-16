CREATE TABLE `calendar_events` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`month_label` text NOT NULL,
	`date_text` text NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`subject_to_presidential_change` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `calendar_meta` (
	`id` text PRIMARY KEY NOT NULL,
	`academic_year` text NOT NULL,
	`source_label` text NOT NULL,
	`source_url` text NOT NULL,
	`presidential_note` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `map_buildings` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`short_label` text NOT NULL,
	`interactive` integer DEFAULT true NOT NULL,
	`floors` integer,
	`svg_path` text NOT NULL,
	`center_x` real NOT NULL,
	`center_y` real NOT NULL,
	`summary` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `map_colleges` (
	`id` text PRIMARY KEY NOT NULL,
	`building_id` text NOT NULL,
	`name` text NOT NULL,
	`keywords_json` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`building_id`) REFERENCES `map_buildings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `map_config` (
	`id` text PRIMARY KEY NOT NULL,
	`show_campus_2` integer DEFAULT true NOT NULL,
	`view_box` text NOT NULL,
	`perimeter_path` text NOT NULL,
	`paths_json` text NOT NULL,
	`campus_2_paths_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `map_gates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `map_locations` (
	`id` text PRIMARY KEY NOT NULL,
	`building_id` text NOT NULL,
	`name` text NOT NULL,
	`floor` text,
	`category` text NOT NULL,
	`keywords_json` text NOT NULL,
	`notes` text,
	`article_slug` text,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`building_id`) REFERENCES `map_buildings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `map_parks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`svg_path` text NOT NULL,
	`center_x` real NOT NULL,
	`center_y` real NOT NULL,
	`sort_order` integer NOT NULL
);
