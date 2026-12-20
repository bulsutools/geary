CREATE TABLE `cross_feature_relationships` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`owner_domain` text NOT NULL,
	`owner_id` text NOT NULL,
	`target_domain` text NOT NULL,
	`target_id` text NOT NULL,
	`section` text DEFAULT '' NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`cycle` text DEFAULT '' NOT NULL,
	`audience` text DEFAULT '' NOT NULL,
	`campus` text DEFAULT '' NOT NULL,
	`upcoming` integer DEFAULT false NOT NULL,
	`review` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `cross_feature_owner` ON `cross_feature_relationships` (`owner_domain`,`owner_id`);--> statement-breakpoint
CREATE INDEX `cross_feature_target` ON `cross_feature_relationships` (`target_domain`,`target_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `cross_feature_unique` ON `cross_feature_relationships` (`kind`,`owner_domain`,`owner_id`,`target_domain`,`target_id`,`section`);--> statement-breakpoint
CREATE UNIQUE INDEX `cross_feature_single_owner` ON `cross_feature_relationships` (`kind`,`owner_domain`,`owner_id`) WHERE "cross_feature_relationships"."kind" in ('office-location', 'issuing-office');--> statement-breakpoint
CREATE TABLE `cross_feature_state` (
	`id` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `lifecycle` text DEFAULT 'active' NOT NULL;