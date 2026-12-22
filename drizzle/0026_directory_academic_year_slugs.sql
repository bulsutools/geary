CREATE TABLE _directory_renames (old_slug TEXT PRIMARY KEY, new_slug TEXT NOT NULL);
--> statement-breakpoint
INSERT INTO _directory_renames VALUES
 ('academic-calendar-events','academic-calendar-ay-2026-2027'),
 ('bulsu-programs','bulsu-programs-ay-2027-2028');
--> statement-breakpoint
INSERT INTO directory_collections (slug,title,description,icon,legacy_article_slug,updated_date,verified_by,sources_json,columns_json,notes,show_entry_details,record_type)
SELECT new_slug,title,description,icon,legacy_article_slug,updated_date,verified_by,sources_json,columns_json,notes,show_entry_details,record_type
FROM directory_collections JOIN _directory_renames ON slug=old_slug;
--> statement-breakpoint
-- Insert triggers create the new identities before any references move.
INSERT INTO directory_records (id,directory_slug,sort_order,data_json,updated_at)
SELECT new_slug || substr(id,length(old_slug)+1),new_slug,sort_order,data_json,updated_at
FROM directory_records JOIN _directory_renames ON directory_slug=old_slug;
--> statement-breakpoint
CREATE TABLE _entity_renames (old_id TEXT PRIMARY KEY, new_id TEXT NOT NULL REFERENCES directory_entities(id));
--> statement-breakpoint
INSERT INTO _entity_renames
SELECT id, 'collection:' || new_slug FROM directory_entities JOIN _directory_renames ON collection_slug=old_slug
WHERE id IN ('collection:academic-events','collection:academic-calendar-events','collection:bulsu-programs')
UNION ALL
SELECT 'record:' || id, 'record:' || new_slug || substr(id,length(old_slug)+1)
FROM directory_records JOIN _directory_renames ON directory_slug=old_slug;
--> statement-breakpoint
UPDATE directory_entities AS dest SET (created_at,updated_at)=(src.created_at,src.updated_at)
FROM _entity_renames JOIN directory_entities AS src ON src.id=old_id
WHERE dest.id=new_id AND src.id!='collection:academic-events';
--> statement-breakpoint
UPDATE directory_relationships SET source_id=new_id FROM _entity_renames WHERE source_id=old_id;
--> statement-breakpoint
UPDATE directory_relationships SET target_id=new_id FROM _entity_renames WHERE target_id=old_id;
--> statement-breakpoint
UPDATE contributions SET canonical_entity_id=new_id FROM _entity_renames WHERE canonical_entity_id=old_id;
--> statement-breakpoint
DELETE FROM directory_records WHERE directory_slug IN (SELECT old_slug FROM _directory_renames);
--> statement-breakpoint
DELETE FROM directory_entities WHERE id IN (SELECT old_id FROM _entity_renames);
--> statement-breakpoint
UPDATE directory_entities SET collection_slug=new_slug FROM _directory_renames WHERE collection_slug=old_slug;
--> statement-breakpoint
DELETE FROM directory_collections WHERE slug IN (SELECT old_slug FROM _directory_renames);
--> statement-breakpoint
DROP TABLE _entity_renames;
--> statement-breakpoint
DROP TABLE _directory_renames;
--> statement-breakpoint
DROP TRIGGER directory_identity_event_insert;
--> statement-breakpoint
CREATE TRIGGER directory_identity_event_insert AFTER INSERT ON calendar_events
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug)
 VALUES ('event:' || NEW.id,'event',cast(NEW.id as text),'academic-calendar-ay-2026-2027');
END;
