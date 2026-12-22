CREATE TABLE _directory_renames (old_slug TEXT PRIMARY KEY, new_slug TEXT NOT NULL);
--> statement-breakpoint
INSERT INTO _directory_renames VALUES ('main-campus-locations','campus-map-directory');
--> statement-breakpoint
INSERT INTO directory_collections (slug,title,description,icon,legacy_article_slug,updated_date,verified_by,sources_json,columns_json,notes,show_entry_details,record_type)
SELECT new_slug,'Campus Map Directory',description,icon,legacy_article_slug,updated_date,verified_by,sources_json,columns_json,notes,show_entry_details,record_type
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
WHERE id IN ('collection:campus-locations','collection:main-campus-locations')
UNION ALL
SELECT 'record:' || id, 'record:' || new_slug || substr(id,length(old_slug)+1)
FROM directory_records JOIN _directory_renames ON directory_slug=old_slug;
--> statement-breakpoint
UPDATE directory_entities AS dest SET (created_at,updated_at)=(src.created_at,src.updated_at)
FROM _entity_renames JOIN directory_entities AS src ON src.id=old_id
WHERE dest.id=new_id AND src.id!='collection:campus-locations';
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
DROP TRIGGER IF EXISTS `directory_identity_building_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_building_insert` AFTER INSERT ON `map_buildings`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('building:' || NEW.`id`,'building',cast(NEW.`id` as text),'campus-map-directory');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_location_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_location_insert` AFTER INSERT ON `map_locations`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('location:' || NEW.`id`,'location',cast(NEW.`id` as text),'campus-map-directory');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_college_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_college_insert` AFTER INSERT ON `map_colleges`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('college:' || NEW.`id`,'college',cast(NEW.`id` as text),'campus-map-directory');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_park_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_park_insert` AFTER INSERT ON `map_parks`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('park:' || NEW.`id`,'park',cast(NEW.`id` as text),'campus-map-directory');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_gate_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_gate_insert` AFTER INSERT ON `map_gates`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('gate:' || NEW.`id`,'gate',cast(NEW.`id` as text),'campus-map-directory');
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_identity_walkway_insert`;
--> statement-breakpoint
CREATE TRIGGER `directory_identity_walkway_insert` AFTER INSERT ON `map_paths`
BEGIN
 INSERT INTO `directory_entities`(`id`,`kind`,`record_id`,`collection_slug`)
 VALUES ('walkway:' || NEW.`id`,'walkway',NEW.`id`,'campus-map-directory');
END;
