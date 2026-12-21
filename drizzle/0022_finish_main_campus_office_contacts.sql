CREATE TEMP TABLE `_office_location_map_22` (`office_id` text PRIMARY KEY, `location_id` text NOT NULL);
--> statement-breakpoint
INSERT INTO `_office_location_map_22` (`office_id`, `location_id`) VALUES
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
    FROM `_office_location_map_22` m
    JOIN `directory_records` r ON (r.`id` = 'bulsu-offices:' || m.`office_id` OR r.`id` = m.`office_id`)
      AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `phone`),
  `emails_json` = COALESCE((
    SELECT COALESCE(json_extract(r.`data_json`, '$.emails'), '[]')
    FROM `_office_location_map_22` m
    JOIN `directory_records` r ON (r.`id` = 'bulsu-offices:' || m.`office_id` OR r.`id` = m.`office_id`)
      AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `emails_json`),
  `links_json` = COALESCE((
    SELECT COALESCE(json_extract(r.`data_json`, '$.links'), '[]')
    FROM `_office_location_map_22` m
    JOIN `directory_records` r ON (r.`id` = 'bulsu-offices:' || m.`office_id` OR r.`id` = m.`office_id`)
      AND r.`directory_slug` = 'bulsu-offices'
    WHERE m.`location_id` = `map_locations`.`id`
  ), `links_json`)
WHERE `id` IN (SELECT `location_id` FROM `_office_location_map_22`);
--> statement-breakpoint
UPDATE `directory_relationships`
SET `target_id` = (
  SELECT 'location:' || m.`location_id`
  FROM `_office_location_map_22` m
  WHERE 'record:bulsu-offices:' || m.`office_id` = `directory_relationships`.`target_id`
)
WHERE `kind` = 'issued-by'
  AND EXISTS (
    SELECT 1 FROM `_office_location_map_22` m
    JOIN `directory_entities` e ON e.`id` = 'location:' || m.`location_id`
    WHERE 'record:bulsu-offices:' || m.`office_id` = `directory_relationships`.`target_id`
  );
--> statement-breakpoint
DELETE FROM `directory_records`
WHERE `directory_slug` = 'bulsu-offices'
  AND COALESCE(json_extract(`data_json`, '$.campus'), '') = 'Main Campus'
  AND (
    `id` IN (SELECT 'bulsu-offices:' || `office_id` FROM `_office_location_map_22`)
    OR `id` IN (SELECT `office_id` FROM `_office_location_map_22`)
  );
--> statement-breakpoint
DELETE FROM `directory_collections`
WHERE `slug` = 'bulsu-offices'
  AND NOT EXISTS (SELECT 1 FROM `directory_records` WHERE `directory_slug` = 'bulsu-offices')
  AND NOT EXISTS (SELECT 1 FROM `directory_entities` WHERE `collection_slug` = 'bulsu-offices');
--> statement-breakpoint
DROP TABLE `_office_location_map_22`;
