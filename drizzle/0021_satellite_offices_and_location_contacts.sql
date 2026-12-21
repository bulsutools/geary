ALTER TABLE `map_locations` ADD `phone` text;
--> statement-breakpoint
ALTER TABLE `map_locations` ADD `emails_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `map_locations` ADD `links_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'alvarado-hall::office-of-the-chief-administrative-officer-for-administration','alvarado-hall','Office of the Chief Administrative Officer for Administration','4th Floor','offices','[]',901
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'alvarado-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'alvarado-hall::human-resource-management-office','alvarado-hall','Human Resource Management Office','4th Floor','offices','[]',902
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'alvarado-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'mendoza-hall::asset-management-office','mendoza-hall','Asset Management Office',NULL,'offices','[]',903
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'mendoza-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'flores-hall::records-management-office','flores-hall','Records Management Office','2nd Floor','offices','[]',904
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'flores-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'flores-hall::accounting-office','flores-hall','Accounting Office','1st Floor','offices','[]',905
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'flores-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'flores-hall::budget-office','flores-hall','Budget Office','1st Floor','offices','[]',906
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'flores-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'flores-hall::osas-external-campus','flores-hall','Office of the Student Affairs and Services – External Campus','2nd Floor','offices','[]',907
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'flores-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'roxas-hall::office-of-the-student-organization-and-activities','roxas-hall','Office of the Student Organization and Activities','1st Floor','offices','[]',908
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'roxas-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'roxas-hall::office-of-the-student-welfare-and-development','roxas-hall','Office of the Student Welfare and Development – Main Campus','1st Floor','offices','[]',909
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'roxas-hall');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'nstp-building::gender-and-development-center','nstp-building','Gender and Development Center','2nd Floor','offices','[]',910
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'nstp-building');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'nstp-building::sports-development-office','nstp-building','Sports Development Office','2nd Floor','offices','[]',911
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'nstp-building');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_locations` (`id`,`building_id`,`name`,`floor`,`category`,`keywords_json`,`sort_order`)
SELECT 'e-library::office-of-the-university-library','e-library','Office of the University Library',NULL,'offices','[]',912
WHERE EXISTS (SELECT 1 FROM `map_buildings` WHERE `id` = 'e-library');
--> statement-breakpoint
CREATE TEMP TABLE `_office_location_map` (`office_id` text PRIMARY KEY, `location_id` text NOT NULL);
--> statement-breakpoint
INSERT INTO `_office_location_map` (`office_id`, `location_id`) VALUES
  ('main-campus-office-of-the-chief-administrative-officer-for-administration', 'alvarado-hall::office-of-the-chief-administrative-officer-for-administration'),
  ('main-campus-human-resource-management-office', 'alvarado-hall::human-resource-management-office'),
  ('main-campus-asset-management-office', 'mendoza-hall::asset-management-office'),
  ('main-campus-records-management-office', 'flores-hall::records-management-office'),
  ('main-campus-accounting-office', 'flores-hall::accounting-office'),
  ('main-campus-budget-office', 'flores-hall::budget-office'),
  ('main-campus-office-of-the-student-affairs-and-services-external-campus', 'flores-hall::osas-external-campus'),
  ('main-campus-office-of-the-student-organization-and-activities', 'roxas-hall::office-of-the-student-organization-and-activities'),
  ('main-campus-office-of-the-student-welfare-and-development-main-campus', 'roxas-hall::office-of-the-student-welfare-and-development'),
  ('main-campus-gender-and-development-center', 'nstp-building::gender-and-development-center'),
  ('main-campus-sports-development-office', 'nstp-building::sports-development-office'),
  ('main-campus-office-of-the-university-library', 'e-library::office-of-the-university-library'),
  ('main-campus-cashiers-office', 'flores-hall::flores-cashier'),
  ('main-campus-office-of-the-student-affairs-and-services-main-campus', 'flores-hall::office-of-the-student-affairs-and-services'),
  ('main-campus-office-of-the-university-registrar', 'flores-hall::registrar'),
  ('main-campus-placement-and-public-employment-service-office', 'roxas-hall::ppeso-office'),
  ('main-campus-procurement-office', 'mendoza-hall::procurement-office'),
  ('main-campus-university-admissions-office', 'e-library::admissions-office'),
  ('main-campus-university-health-services', 'flores-hall::clinic');
--> statement-breakpoint
UPDATE `map_locations`
SET
  `phone` = COALESCE((
    SELECT NULLIF(json_extract(r.`data_json`, '$.phone'), '')
    FROM `_office_location_map` m
    JOIN `directory_records` r ON r.`id` = m.`office_id` AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `phone`),
  `emails_json` = COALESCE((
    SELECT COALESCE(json_extract(r.`data_json`, '$.emails'), '[]')
    FROM `_office_location_map` m
    JOIN `directory_records` r ON r.`id` = m.`office_id` AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `emails_json`),
  `links_json` = COALESCE((
    SELECT COALESCE(json_extract(r.`data_json`, '$.links'), '[]')
    FROM `_office_location_map` m
    JOIN `directory_records` r ON r.`id` = m.`office_id` AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `links_json`)
WHERE `id` IN (SELECT `location_id` FROM `_office_location_map`);
--> statement-breakpoint
INSERT INTO `directory_collections` (`slug`,`title`,`description`,`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`)
SELECT 'satellite-campus-offices','Satellite Campus Offices','Official offices and contact details for BulSU satellite campuses.',`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`
FROM `directory_collections` WHERE `slug` = 'bulsu-offices'
ON CONFLICT(`slug`) DO NOTHING;
--> statement-breakpoint
UPDATE `directory_entities`
SET `collection_slug` = 'satellite-campus-offices'
WHERE `collection_slug` = 'bulsu-offices'
  AND EXISTS (SELECT 1 FROM `directory_collections` WHERE `slug` = 'satellite-campus-offices');
--> statement-breakpoint
UPDATE `directory_records`
SET `directory_slug` = 'satellite-campus-offices'
WHERE `directory_slug` = 'bulsu-offices'
  AND COALESCE(json_extract(`data_json`, '$.campus'), '') != 'Main Campus'
  AND EXISTS (SELECT 1 FROM `directory_collections` WHERE `slug` = 'satellite-campus-offices');
--> statement-breakpoint
UPDATE `directory_relationships`
SET `target_id` = (
  SELECT 'location:' || m.`location_id`
  FROM `_office_location_map` m
  WHERE 'record:bulsu-offices:' || m.`office_id` = `directory_relationships`.`target_id`
)
WHERE `kind` = 'issued-by'
  AND EXISTS (
    SELECT 1 FROM `_office_location_map` m
    JOIN `directory_entities` e ON e.`id` = 'location:' || m.`location_id`
    WHERE 'record:bulsu-offices:' || m.`office_id` = `directory_relationships`.`target_id`
  );
--> statement-breakpoint
DELETE FROM `directory_records`
WHERE `directory_slug` = 'bulsu-offices'
  AND COALESCE(json_extract(`data_json`, '$.campus'), '') = 'Main Campus'
  AND `id` IN (SELECT `office_id` FROM `_office_location_map`);
--> statement-breakpoint
DELETE FROM `directory_collections`
WHERE `slug` = 'bulsu-offices'
  AND NOT EXISTS (SELECT 1 FROM `directory_records` WHERE `directory_slug` = 'bulsu-offices')
  AND NOT EXISTS (SELECT 1 FROM `directory_entities` WHERE `collection_slug` = 'bulsu-offices');
--> statement-breakpoint
DROP TABLE `_office_location_map`;
