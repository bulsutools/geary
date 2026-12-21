CREATE TABLE `directory_entities` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`record_id` text NOT NULL,
	`collection_slug` text,
	FOREIGN KEY (`collection_slug`) REFERENCES `directory_collections`(`slug`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "directory_entity_kind" CHECK("directory_entities"."kind" in ('building','location','college','park','gate','walkway','document','event','record','guide')),
	CONSTRAINT "directory_entity_collection_required" CHECK(("directory_entities"."kind" = 'guide' and "directory_entities"."collection_slug" is null) or ("directory_entities"."kind" != 'guide' and "directory_entities"."collection_slug" is not null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `directory_entity_storage` ON `directory_entities` (`kind`,`record_id`);--> statement-breakpoint
CREATE INDEX `directory_entity_collection` ON `directory_entities` (`collection_slug`);--> statement-breakpoint
CREATE TABLE `directory_relationships` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`source_id` text NOT NULL,
	`target_id` text NOT NULL,
	`section` text DEFAULT '' NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `directory_entities`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_id`) REFERENCES `directory_entities`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "directory_relationship_distinct" CHECK("directory_relationships"."source_id" != "directory_relationships"."target_id"),
	CONSTRAINT "directory_relationship_kind" CHECK("directory_relationships"."kind" in ('located-at','issued-by','contained-in','organized-by','requires','references'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `directory_relationship_unique` ON `directory_relationships` (`kind`,`source_id`,`target_id`,`section`);--> statement-breakpoint
CREATE UNIQUE INDEX `directory_relationship_single` ON `directory_relationships` (`kind`,`source_id`) WHERE "directory_relationships"."kind" in ('located-at', 'issued-by', 'contained-in');--> statement-breakpoint
CREATE INDEX `directory_relationship_target` ON `directory_relationships` (`target_id`);--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `record_type` text DEFAULT 'record' NOT NULL;
--> statement-breakpoint
INSERT INTO directory_collections (slug,title,description,icon,record_type,updated_date,sources_json) VALUES ('campus-locations','Campus Locations','Buildings, offices, facilities, parks, entrances, and campus paths.','campus','location','2026-12-21','[{"label": "OpenStreetMap contributors and Geary", "url": "https://www.openstreetmap.org/copyright"}]') ON CONFLICT(slug) DO NOTHING;

--> statement-breakpoint
INSERT INTO directory_collections (slug,title,description,icon,record_type,updated_date,sources_json) VALUES ('university-documents','University Documents','University records, forms, and request procedures.','document','document','2026-12-21','[{"label": "Geary document sources", "url": "https://geary.bulsu.tools/documents"}]') ON CONFLICT(slug) DO NOTHING;

--> statement-breakpoint
INSERT INTO directory_collections (slug,title,description,icon,record_type,updated_date,sources_json) VALUES ('academic-events','Academic Events','Academic dates, deadlines, and university events.','academics','event','2026-12-21','[{"label": "Academic Calendar sources", "url": "https://geary.bulsu.tools/calendar"}]') ON CONFLICT(slug) DO NOTHING;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'building:' || id,'building',cast(id as text),'campus-locations' FROM map_buildings;

--> statement-breakpoint
CREATE TRIGGER directory_identity_building_insert AFTER INSERT ON map_buildings
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('building:' || NEW.id,'building',cast(NEW.id as text),'campus-locations');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_building_delete AFTER DELETE ON map_buildings
BEGIN
 DELETE FROM directory_entities WHERE id='building:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_building_stable BEFORE UPDATE OF id ON map_buildings
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'location:' || id,'location',cast(id as text),'campus-locations' FROM map_locations;

--> statement-breakpoint
CREATE TRIGGER directory_identity_location_insert AFTER INSERT ON map_locations
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('location:' || NEW.id,'location',cast(NEW.id as text),'campus-locations');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_location_delete AFTER DELETE ON map_locations
BEGIN
 DELETE FROM directory_entities WHERE id='location:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_location_stable BEFORE UPDATE OF id ON map_locations
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'college:' || id,'college',cast(id as text),'campus-locations' FROM map_colleges;

--> statement-breakpoint
CREATE TRIGGER directory_identity_college_insert AFTER INSERT ON map_colleges
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('college:' || NEW.id,'college',cast(NEW.id as text),'campus-locations');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_college_delete AFTER DELETE ON map_colleges
BEGIN
 DELETE FROM directory_entities WHERE id='college:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_college_stable BEFORE UPDATE OF id ON map_colleges
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'park:' || id,'park',cast(id as text),'campus-locations' FROM map_parks;

--> statement-breakpoint
CREATE TRIGGER directory_identity_park_insert AFTER INSERT ON map_parks
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('park:' || NEW.id,'park',cast(NEW.id as text),'campus-locations');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_park_delete AFTER DELETE ON map_parks
BEGIN
 DELETE FROM directory_entities WHERE id='park:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_park_stable BEFORE UPDATE OF id ON map_parks
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'gate:' || id,'gate',cast(id as text),'campus-locations' FROM map_gates;

--> statement-breakpoint
CREATE TRIGGER directory_identity_gate_insert AFTER INSERT ON map_gates
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('gate:' || NEW.id,'gate',cast(NEW.id as text),'campus-locations');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_gate_delete AFTER DELETE ON map_gates
BEGIN
 DELETE FROM directory_entities WHERE id='gate:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_gate_stable BEFORE UPDATE OF id ON map_gates
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'document:' || slug,'document',cast(slug as text),'university-documents' FROM documents;

--> statement-breakpoint
CREATE TRIGGER directory_identity_document_insert AFTER INSERT ON documents
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('document:' || NEW.slug,'document',cast(NEW.slug as text),'university-documents');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_document_delete AFTER DELETE ON documents
BEGIN
 DELETE FROM directory_entities WHERE id='document:' || OLD.slug;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_document_stable BEFORE UPDATE OF slug ON documents
WHEN NEW.slug != OLD.slug
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'event:' || id,'event',cast(id as text),'academic-events' FROM calendar_events;

--> statement-breakpoint
CREATE TRIGGER directory_identity_event_insert AFTER INSERT ON calendar_events
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('event:' || NEW.id,'event',cast(NEW.id as text),'academic-events');
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_event_delete AFTER DELETE ON calendar_events
BEGIN
 DELETE FROM directory_entities WHERE id='event:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_event_stable BEFORE UPDATE OF id ON calendar_events
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'record:' || id,'record',cast(id as text),directory_slug FROM directory_records;

--> statement-breakpoint
CREATE TRIGGER directory_identity_record_insert AFTER INSERT ON directory_records
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('record:' || NEW.id,'record',cast(NEW.id as text),NEW.directory_slug);
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_record_delete AFTER DELETE ON directory_records
BEGIN
 DELETE FROM directory_entities WHERE id='record:' || OLD.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_record_stable BEFORE UPDATE OF id ON directory_records
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug) SELECT 'guide:' || slug,'guide',cast(slug as text),NULL FROM articles;

--> statement-breakpoint
CREATE TRIGGER directory_identity_guide_insert AFTER INSERT ON articles
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('guide:' || NEW.slug,'guide',cast(NEW.slug as text),NULL);
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_guide_delete AFTER DELETE ON articles
BEGIN
 DELETE FROM directory_entities WHERE id='guide:' || OLD.slug;
END;

--> statement-breakpoint
CREATE TRIGGER directory_identity_guide_stable BEFORE UPDATE OF slug ON articles
WHEN NEW.slug != OLD.slug
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_relationships(id,kind,source_id,target_id) SELECT 'parent:location:' || id,'contained-in','location:' || id,'building:' || building_id FROM map_locations;

--> statement-breakpoint
CREATE TRIGGER directory_parent_location_insert AFTER INSERT ON map_locations
BEGIN
 DELETE FROM directory_relationships WHERE kind='contained-in' AND source_id='location:' || NEW.id;
 INSERT INTO directory_relationships(id,kind,source_id,target_id) VALUES ('parent:location:' || NEW.id,'contained-in','location:' || NEW.id,'building:' || NEW.building_id);
END;

--> statement-breakpoint
CREATE TRIGGER directory_parent_location_update AFTER UPDATE OF building_id ON map_locations
BEGIN
 DELETE FROM directory_relationships WHERE kind='contained-in' AND source_id='location:' || NEW.id;
 INSERT INTO directory_relationships(id,kind,source_id,target_id) VALUES ('parent:location:' || NEW.id,'contained-in','location:' || NEW.id,'building:' || NEW.building_id);
END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_relationships(id,kind,source_id,target_id) SELECT 'parent:college:' || id,'contained-in','college:' || id,'building:' || building_id FROM map_colleges;

--> statement-breakpoint
CREATE TRIGGER directory_parent_college_insert AFTER INSERT ON map_colleges
BEGIN
 DELETE FROM directory_relationships WHERE kind='contained-in' AND source_id='college:' || NEW.id;
 INSERT INTO directory_relationships(id,kind,source_id,target_id) VALUES ('parent:college:' || NEW.id,'contained-in','college:' || NEW.id,'building:' || NEW.building_id);
END;

--> statement-breakpoint
CREATE TRIGGER directory_parent_college_update AFTER UPDATE OF building_id ON map_colleges
BEGIN
 DELETE FROM directory_relationships WHERE kind='contained-in' AND source_id='college:' || NEW.id;
 INSERT INTO directory_relationships(id,kind,source_id,target_id) VALUES ('parent:college:' || NEW.id,'contained-in','college:' || NEW.id,'building:' || NEW.building_id);
END;

--> statement-breakpoint
INSERT OR IGNORE INTO directory_entities(id,kind,record_id,collection_slug)
SELECT 'collection:' || slug,'record','collection:' || slug,slug FROM directory_collections;
--> statement-breakpoint
CREATE TRIGGER directory_identity_collection_insert AFTER INSERT ON directory_collections
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug) VALUES ('collection:' || NEW.slug,'record','collection:' || NEW.slug,NEW.slug);
END;
--> statement-breakpoint
INSERT OR IGNORE INTO directory_relationships(id,kind,source_id,target_id,section,label)
SELECT 'legacy:' || r.id, CASE kind WHEN 'office-location' THEN 'located-at' WHEN 'issuing-office' THEN 'issued-by' ELSE 'references' END,
CASE owner_domain WHEN 'guide' THEN 'guide:' || owner_id WHEN 'document' THEN 'document:' || owner_id WHEN 'calendar' THEN 'event:' || owner_id WHEN 'directory' THEN CASE WHEN instr(owner_id,':') > 0 THEN 'record:' || owner_id ELSE 'collection:' || owner_id END WHEN 'map' THEN CASE WHEN instr(owner_id,'::')>0 THEN 'location:' ELSE 'building:' END || owner_id END,CASE target_domain WHEN 'guide' THEN 'guide:' || target_id WHEN 'document' THEN 'document:' || target_id WHEN 'calendar' THEN 'event:' || target_id WHEN 'directory' THEN CASE WHEN instr(target_id,':') > 0 THEN 'record:' || target_id ELSE 'collection:' || target_id END WHEN 'map' THEN CASE WHEN instr(target_id,'::')>0 THEN 'location:' ELSE 'building:' END || target_id END,section,label FROM cross_feature_relationships r
WHERE EXISTS(SELECT 1 FROM directory_entities WHERE id=(CASE owner_domain WHEN 'guide' THEN 'guide:' || owner_id WHEN 'document' THEN 'document:' || owner_id WHEN 'calendar' THEN 'event:' || owner_id WHEN 'directory' THEN CASE WHEN instr(owner_id,':') > 0 THEN 'record:' || owner_id ELSE 'collection:' || owner_id END WHEN 'map' THEN CASE WHEN instr(owner_id,'::')>0 THEN 'location:' ELSE 'building:' END || owner_id END))
AND EXISTS(SELECT 1 FROM directory_entities WHERE id=(CASE target_domain WHEN 'guide' THEN 'guide:' || target_id WHEN 'document' THEN 'document:' || target_id WHEN 'calendar' THEN 'event:' || target_id WHEN 'directory' THEN CASE WHEN instr(target_id,':') > 0 THEN 'record:' || target_id ELSE 'collection:' || target_id END WHEN 'map' THEN CASE WHEN instr(target_id,'::')>0 THEN 'location:' ELSE 'building:' END || target_id END));
