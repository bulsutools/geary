CREATE TABLE `editor_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `editor_invites_token_hash_unique` ON `editor_invites` (`token_hash`);--> statement-breakpoint
CREATE TABLE `editor_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`invited_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `editor_users_email_unique` ON `editor_users` (`email`);
--> statement-breakpoint
DELETE FROM `admin_users` WHERE `role` != 'admin';