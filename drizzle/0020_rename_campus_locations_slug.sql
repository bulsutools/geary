INSERT INTO `directory_collections` (`slug`,`title`,`description`,`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`)
SELECT 'main-campus-locations','Main Campus Locations',`description`,`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`
FROM `directory_collections` WHERE `slug` = 'campus-locations'
ON CONFLICT(`slug`) DO NOTHING;
--> statement-breakpoint
UPDATE `directory_collections` SET `title` = 'Main Campus Locations' WHERE `slug` = 'main-campus-locations';
--> statement-breakpoint
UPDATE `directory_entities` SET `collection_slug` = 'main-campus-locations' WHERE `collection_slug` = 'campus-locations';
--> statement-breakpoint
UPDATE `directory_records` SET `directory_slug` = 'main-campus-locations' WHERE `directory_slug` = 'campus-locations';
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_building_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_building_insert` AFTER INSERT ON `map_buildings`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('building:' || NEW.`id`,'building',cast(NEW.`id` as text),'main-campus-locations');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_location_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_location_insert` AFTER INSERT ON `map_locations`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('location:' || NEW.`id`,'location',cast(NEW.`id` as text),'main-campus-locations');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_college_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_college_insert` AFTER INSERT ON `map_colleges`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('college:' || NEW.`id`,'college',cast(NEW.`id` as text),'main-campus-locations');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_park_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_park_insert` AFTER INSERT ON `map_parks`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('park:' || NEW.`id`,'park',cast(NEW.`id` as text),'main-campus-locations');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_gate_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_gate_insert` AFTER INSERT ON `map_gates`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('gate:' || NEW.`id`,'gate',cast(NEW.`id` as text),'main-campus-locations');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_walkway_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_walkway_insert` AFTER INSERT ON `map_paths`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('walkway:' || NEW.`id`,'walkway',NEW.`id`,'main-campus-locations');
END;
--> statement-breakpoint
DELETE FROM `directory_collections` WHERE `slug` = 'campus-locations';
