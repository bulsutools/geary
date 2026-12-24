-- #140 edited already-applied 0029, so production still has Campus Map and Academic Calendar directory collections.
-- Finish that leftover cleanup without touching map_* or calendar_* rows.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
UPDATE articles SET
  html = replace(replace(replace(replace(replace(replace(html,
    '%2Fdirectories%2Fcampus-map-directory%3Frecord%3D', '%2Fmap%3Fbuilding%3D'),
    '%253A%253A', '%26location%3D'),
    '%2Fdirectories%2Fcampus-map-directory', '%2Fmap'),
    '/directories/campus-map-directory?record=', '/map?building='),
    '%3A%3A', '&amp;location='),
    '/directories/campus-map-directory', '/map'),
  body = replace(replace(replace(body,
    '/directories/campus-map-directory?record=', '/map?building='),
    '%3A%3A', '&location='),
    '/directories/campus-map-directory', '/map')
WHERE instr(html, 'campus-map-directory') > 0 OR instr(body, 'campus-map-directory') > 0;--> statement-breakpoint
UPDATE articles SET
  html = replace(replace(replace(replace(html,
    '%2Fdirectories%2Facademic-calendar-ay-2026-2027%3Frecord%3D', '%2Fcalendar%3Fevent%3D'),
    '%2Fdirectories%2Facademic-calendar-ay-2026-2027', '%2Fcalendar'),
    '/directories/academic-calendar-ay-2026-2027?record=', '/calendar?event='),
    '/directories/academic-calendar-ay-2026-2027', '/calendar'),
  body = replace(replace(body,
    '/directories/academic-calendar-ay-2026-2027?record=', '/calendar?event='),
    '/directories/academic-calendar-ay-2026-2027', '/calendar')
WHERE instr(html, 'academic-calendar-ay-2026-2027') > 0 OR instr(body, 'academic-calendar-ay-2026-2027') > 0;--> statement-breakpoint
DELETE FROM directory_relationships
WHERE source_id IN (
    'collection:campus-map-directory', 'collection:campus-locations', 'collection:main-campus-locations',
    'collection:academic-calendar-ay-2026-2027', 'collection:academic-events', 'collection:academic-calendar-events'
  )
  OR target_id IN (
    'collection:campus-map-directory', 'collection:campus-locations', 'collection:main-campus-locations',
    'collection:academic-calendar-ay-2026-2027', 'collection:academic-events', 'collection:academic-calendar-events'
  );--> statement-breakpoint
UPDATE contributions SET canonical_entity_id = NULL
WHERE canonical_entity_id IN (
  'collection:campus-map-directory', 'collection:campus-locations', 'collection:main-campus-locations',
  'collection:academic-calendar-ay-2026-2027', 'collection:academic-events', 'collection:academic-calendar-events'
);--> statement-breakpoint
CREATE TABLE `__new_directory_entities` (
	`created_at` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`record_id` text NOT NULL,
	`collection_slug` text,
	FOREIGN KEY (`collection_slug`) REFERENCES `directory_collections`(`slug`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "directory_entity_kind" CHECK("__new_directory_entities"."kind" in ('building','location','college','park','gate','walkway','document','event','record','guide')),
	CONSTRAINT "directory_entity_collection_required" CHECK(("__new_directory_entities"."kind" = 'record' and "__new_directory_entities"."collection_slug" is not null) or ("__new_directory_entities"."kind" != 'record' and "__new_directory_entities"."collection_slug" is null))
);
--> statement-breakpoint
INSERT INTO `__new_directory_entities`("created_at", "updated_at", "id", "kind", "record_id", "collection_slug")
SELECT "created_at", "updated_at", "id", "kind", "record_id", CASE WHEN "kind" = 'record' THEN "collection_slug" ELSE NULL END
FROM `directory_entities`
WHERE "id" NOT IN (
    'collection:campus-map-directory', 'collection:campus-locations', 'collection:main-campus-locations',
    'collection:academic-calendar-ay-2026-2027', 'collection:academic-events', 'collection:academic-calendar-events'
  )
  AND NOT (
    "kind" = 'record' AND "collection_slug" IN (
      'campus-map-directory', 'campus-locations', 'main-campus-locations',
      'academic-calendar-ay-2026-2027', 'academic-events', 'academic-calendar-events'
    )
  );--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_building_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_location_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_college_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_park_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_gate_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_document_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_document_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_event_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_record_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_record_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_guide_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_guide_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_collection_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_walkway_delete`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_building`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_location`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_college`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_park`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_gate`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_walkway`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_document`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_event`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_record`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_modified_guide`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_event_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_building_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_location_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_college_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_park_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_gate_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_walkway_insert`;--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_entity_created`;--> statement-breakpoint
DROP TABLE `directory_entities`;--> statement-breakpoint
ALTER TABLE `__new_directory_entities` RENAME TO `directory_entities`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `directory_entity_storage` ON `directory_entities` (`kind`,`record_id`);--> statement-breakpoint
CREATE INDEX `directory_entity_collection` ON `directory_entities` (`collection_slug`);--> statement-breakpoint
CREATE TRIGGER directory_entity_created AFTER INSERT ON directory_entities
WHEN NEW.created_at=''
BEGIN
 UPDATE directory_entities SET created_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.id;
END;
--> statement-breakpoint
DELETE FROM directory_records WHERE directory_slug IN (
  'campus-map-directory', 'campus-locations', 'main-campus-locations',
  'academic-calendar-ay-2026-2027', 'academic-events', 'academic-calendar-events'
);--> statement-breakpoint
DELETE FROM directory_collections WHERE slug IN (
  'campus-map-directory', 'campus-locations', 'main-campus-locations',
  'academic-calendar-ay-2026-2027', 'academic-events', 'academic-calendar-events'
);--> statement-breakpoint
CREATE TRIGGER directory_identity_building_delete AFTER DELETE ON map_buildings
BEGIN
 DELETE FROM directory_entities WHERE id='building:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_location_delete AFTER DELETE ON map_locations
BEGIN
 DELETE FROM directory_entities WHERE id='location:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_college_delete AFTER DELETE ON map_colleges
BEGIN
 DELETE FROM directory_entities WHERE id='college:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_park_delete AFTER DELETE ON map_parks
BEGIN
 DELETE FROM directory_entities WHERE id='park:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_gate_delete AFTER DELETE ON map_gates
BEGIN
 DELETE FROM directory_entities WHERE id='gate:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_document_delete AFTER DELETE ON documents
BEGIN
 DELETE FROM directory_entities WHERE id='document:' || OLD.slug;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_event_delete AFTER DELETE ON calendar_events
BEGIN
 DELETE FROM directory_entities WHERE id='event:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_record_insert AFTER INSERT ON directory_records
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('record:' || NEW.id,'record',cast(NEW.id as text),NEW.directory_slug);
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_record_delete AFTER DELETE ON directory_records
BEGIN
 DELETE FROM directory_entities WHERE id='record:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_guide_insert AFTER INSERT ON articles
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('guide:' || NEW.slug,'guide',cast(NEW.slug as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_guide_delete AFTER DELETE ON articles
BEGIN
 DELETE FROM directory_entities WHERE id='guide:' || OLD.slug;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_collection_insert AFTER INSERT ON directory_collections
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug) VALUES ('collection:' || NEW.slug,'record','collection:' || NEW.slug,NEW.slug);
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_walkway_delete AFTER DELETE ON map_paths
BEGIN
 DELETE FROM directory_entities WHERE id='walkway:' || OLD.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_building AFTER UPDATE ON map_buildings
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='building:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_location AFTER UPDATE ON map_locations
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='location:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_college AFTER UPDATE ON map_colleges
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='college:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_park AFTER UPDATE ON map_parks
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='park:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_gate AFTER UPDATE ON map_gates
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='gate:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_walkway AFTER UPDATE ON map_paths
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='walkway:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_event AFTER UPDATE ON calendar_events
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='event:' || NEW.id;
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_record AFTER UPDATE ON directory_records
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='record:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='record:' || NEW.id) AND record_type!='record';
END;--> statement-breakpoint
CREATE TRIGGER directory_modified_guide AFTER UPDATE ON articles
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='guide:' || NEW.slug;
END;--> statement-breakpoint
CREATE TRIGGER directory_identity_event_insert AFTER INSERT ON calendar_events
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('event:' || NEW.id,'event',cast(NEW.id as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_building_insert` AFTER INSERT ON `map_buildings`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('building:' || NEW.`id`,'building',cast(NEW.`id` as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_location_insert` AFTER INSERT ON `map_locations`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('location:' || NEW.`id`,'location',cast(NEW.`id` as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_college_insert` AFTER INSERT ON `map_colleges`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('college:' || NEW.`id`,'college',cast(NEW.`id` as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_park_insert` AFTER INSERT ON `map_parks`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('park:' || NEW.`id`,'park',cast(NEW.`id` as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_gate_insert` AFTER INSERT ON `map_gates`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('gate:' || NEW.`id`,'gate',cast(NEW.`id` as text),NULL);
END;--> statement-breakpoint
CREATE TRIGGER `directory_identity_walkway_insert` AFTER INSERT ON `map_paths`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('walkway:' || NEW.`id`,'walkway',NEW.`id`,NULL);
END;
--> statement-breakpoint
CREATE TRIGGER directory_identity_document_insert AFTER INSERT ON documents
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('document:' || NEW.slug,'document',cast(NEW.slug as text),NULL);
END;
--> statement-breakpoint
CREATE TRIGGER directory_modified_document AFTER UPDATE ON documents
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='document:' || NEW.slug;
END;
