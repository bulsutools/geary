CREATE TABLE IF NOT EXISTS `review_state` (
	`entity_id` text PRIMARY KEY NOT NULL,
	`verified_at` text,
	`review_interval_days` integer DEFAULT 365 NOT NULL,
	`review_note` text DEFAULT '' NOT NULL,
	`updated_by` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`entity_id`) REFERENCES `directory_entities`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "review_interval_positive" CHECK("review_state"."review_interval_days" > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `review_state_verified_at_idx` ON `review_state` (`verified_at`);
