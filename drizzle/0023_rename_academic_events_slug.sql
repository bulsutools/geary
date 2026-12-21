INSERT INTO `directory_collections` (`slug`,`title`,`description`,`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`)
SELECT 'academic-calendar-events','Academic Calendar Events',`description`,`icon`,`record_type`,`updated_date`,`sources_json`,`notes`,`verified_by`,`columns_json`,`show_entry_details`
FROM `directory_collections` WHERE `slug` = 'academic-events'
ON CONFLICT(`slug`) DO NOTHING;
--> statement-breakpoint
UPDATE `directory_collections` SET `title` = 'Academic Calendar Events' WHERE `slug` = 'academic-calendar-events';
--> statement-breakpoint
UPDATE `directory_entities` SET `collection_slug` = 'academic-calendar-events' WHERE `collection_slug` = 'academic-events';
--> statement-breakpoint
UPDATE `directory_records` SET `directory_slug` = 'academic-calendar-events' WHERE `directory_slug` = 'academic-events';
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_event_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_event_insert` AFTER INSERT ON `calendar_events`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('event:' || NEW.`id`,'event',cast(NEW.`id` as text),'academic-calendar-events');
END;
--> statement-breakpoint
DELETE FROM `directory_collections` WHERE `slug` = 'academic-events';
