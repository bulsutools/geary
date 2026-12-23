CREATE INDEX IF NOT EXISTS `map_locations_building_id` ON `map_locations` (`building_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `articles_category` ON `articles` (`category`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `calendar_events_lifecycle` ON `calendar_events` (`lifecycle`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `directory_collections_legacy_article_slug` ON `directory_collections` (`legacy_article_slug`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `directory_records_directory_slug` ON `directory_records` (`directory_slug`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `documents_legacy_article_slug` ON `documents` (`legacy_article_slug`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `map_colleges_building_id` ON `map_colleges` (`building_id`);
