CREATE TABLE `acre_index_state` (
	`entity_id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`indexed_at` text NOT NULL,
	CONSTRAINT "acre_index_status" CHECK("acre_index_state"."status" in ('ok','failed'))
);
--> statement-breakpoint
CREATE TABLE `acre_unresolved_references` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`href` text NOT NULL,
	`reason` text NOT NULL,
	`indexed_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `acre_unresolved_unique` ON `acre_unresolved_references` (`source_id`,`href`);--> statement-breakpoint
CREATE INDEX `acre_unresolved_source` ON `acre_unresolved_references` (`source_id`);--> statement-breakpoint
CREATE INDEX `directory_relationship_source` ON `directory_relationships` (`source_id`);