ALTER TABLE `contributions` ADD `canonical_entity_id` text REFERENCES directory_entities(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `directory_entities` ADD `created_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `directory_entities` ADD `updated_at` text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE directory_entities SET created_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP;
--> statement-breakpoint
CREATE TRIGGER directory_entity_created AFTER INSERT ON directory_entities
WHEN NEW.created_at=''
BEGIN
 UPDATE directory_entities SET created_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.id;
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_building AFTER UPDATE ON map_buildings
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='building:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='building:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_location AFTER UPDATE ON map_locations
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='location:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='location:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_college AFTER UPDATE ON map_colleges
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='college:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='college:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_park AFTER UPDATE ON map_parks
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='park:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='park:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_gate AFTER UPDATE ON map_gates
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='gate:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='gate:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_walkway AFTER UPDATE ON map_paths
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='walkway:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='walkway:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_document AFTER UPDATE ON documents
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='document:' || NEW.slug;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='document:' || NEW.slug) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_event AFTER UPDATE ON calendar_events
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='event:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='event:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_record AFTER UPDATE ON directory_records
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='record:' || NEW.id;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='record:' || NEW.id) AND record_type!='record';
END;

--> statement-breakpoint
CREATE TRIGGER directory_modified_guide AFTER UPDATE ON articles
BEGIN
 UPDATE directory_entities SET updated_at=CURRENT_TIMESTAMP WHERE id='guide:' || NEW.slug;
 UPDATE directory_collections SET updated_date=date('now') WHERE slug=(SELECT collection_slug FROM directory_entities WHERE id='guide:' || NEW.slug) AND record_type!='record';
END;
