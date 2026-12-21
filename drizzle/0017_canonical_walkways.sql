CREATE TABLE `map_paths` (
	`id` text PRIMARY KEY NOT NULL,
	`campus` text NOT NULL,
	`svg_path` text NOT NULL,
	`sort_order` integer NOT NULL,
	CONSTRAINT "map_path_campus" CHECK("map_paths"."campus" in ('main','campus2'))
);
--> statement-breakpoint
CREATE INDEX `map_path_campus_order` ON `map_paths` (`campus`,`sort_order`);
--> statement-breakpoint
INSERT INTO map_paths(id,campus,svg_path,sort_order)
SELECT 'main-' || j.key,'main',j.value,cast(j.key as integer) FROM map_config, json_each(paths_json) j
UNION ALL
SELECT 'campus2-' || j.key,'campus2',j.value,cast(j.key as integer) FROM map_config, json_each(campus_2_paths_json) j;
--> statement-breakpoint
INSERT INTO directory_entities(id,kind,record_id,collection_slug)
SELECT 'walkway:' || id,'walkway',id,'campus-locations' FROM map_paths;
--> statement-breakpoint
CREATE TRIGGER directory_identity_walkway_insert AFTER INSERT ON map_paths
BEGIN
 INSERT INTO directory_entities(id,kind,record_id,collection_slug) VALUES ('walkway:' || NEW.id,'walkway',NEW.id,'campus-locations');
END;
--> statement-breakpoint
CREATE TRIGGER directory_identity_walkway_delete AFTER DELETE ON map_paths
BEGIN
 DELETE FROM directory_entities WHERE id='walkway:' || OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER directory_identity_walkway_stable BEFORE UPDATE OF id ON map_paths
WHEN NEW.id != OLD.id
BEGIN SELECT RAISE(ABORT,'Canonical record identifiers are immutable'); END;
--> statement-breakpoint
CREATE TRIGGER directory_initial_walkways AFTER INSERT ON map_config
BEGIN
 INSERT INTO map_paths(id,campus,svg_path,sort_order)
 SELECT 'main-' || j.key,'main',j.value,cast(j.key as integer) FROM json_each(NEW.paths_json) j
 UNION ALL
 SELECT 'campus2-' || j.key,'campus2',j.value,cast(j.key as integer) FROM json_each(NEW.campus_2_paths_json) j;
END;
