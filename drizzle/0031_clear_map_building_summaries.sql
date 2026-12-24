UPDATE `map_buildings` SET `summary` = '' WHERE `summary` <> '';
--> statement-breakpoint
UPDATE `map_locations` SET `notes` = NULL WHERE `notes` IS NOT NULL;
