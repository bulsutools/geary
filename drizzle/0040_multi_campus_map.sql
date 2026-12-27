ALTER TABLE `map_config` ADD COLUMN `name` text NOT NULL DEFAULT 'Main Campus';
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `short_name` text NOT NULL DEFAULT 'Main';
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `municipality` text NOT NULL DEFAULT 'Malolos';
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `latitude` real;
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `longitude` real;
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `sort_order` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `is_published` integer NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE `map_config` ADD COLUMN `water_paths_json` text NOT NULL DEFAULT '[]';
--> statement-breakpoint
UPDATE `map_config` SET `id` = 'main', `name` = 'Main Campus', `short_name` = 'Main', `municipality` = 'Malolos', `latitude` = 14.858, `longitude` = 120.8139, `sort_order` = 0, `is_published` = 1 WHERE `id` = 'default';
--> statement-breakpoint
ALTER TABLE `map_paths` ADD COLUMN `campus_id` text NOT NULL DEFAULT 'main';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `map_path_campus_id_order` ON `map_paths` (`campus_id`,`campus`,`sort_order`);
--> statement-breakpoint
ALTER TABLE `map_parks` ADD COLUMN `campus_id` text NOT NULL DEFAULT 'main';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `map_parks_campus_id_order` ON `map_parks` (`campus_id`,`sort_order`);
--> statement-breakpoint
ALTER TABLE `map_gates` ADD COLUMN `campus_id` text NOT NULL DEFAULT 'main';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `map_gates_campus_id_order` ON `map_gates` (`campus_id`,`sort_order`);
--> statement-breakpoint
ALTER TABLE `map_buildings` ADD COLUMN `campus_id` text NOT NULL DEFAULT 'main';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `map_buildings_campus_id_order` ON `map_buildings` (`campus_id`,`sort_order`);
--> statement-breakpoint
DROP TRIGGER IF EXISTS `directory_initial_walkways`;
--> statement-breakpoint
CREATE TRIGGER `directory_initial_walkways` AFTER INSERT ON `map_config`
BEGIN
 INSERT INTO map_paths(id,campus_id,campus,svg_path,sort_order)
 SELECT (CASE WHEN NEW.id IN ('default','main') THEN 'main-' ELSE NEW.id || '-main-' END) || j.key,
        CASE WHEN NEW.id = 'default' THEN 'main' ELSE NEW.id END,
        'main',
        j.value,
        cast(j.key as integer)
 FROM json_each(NEW.paths_json) j
 UNION ALL
 SELECT (CASE WHEN NEW.id IN ('default','main') THEN 'campus2-' ELSE NEW.id || '-campus2-' END) || j.key,
        CASE WHEN NEW.id = 'default' THEN 'main' ELSE NEW.id END,
        'campus2',
        j.value,
        cast(j.key as integer)
 FROM json_each(NEW.campus_2_paths_json) j;
END;
--> statement-breakpoint
INSERT OR IGNORE INTO `map_config` (`id`, `name`, `short_name`, `municipality`, `latitude`, `longitude`, `sort_order`, `is_published`, `show_campus_2`, `view_box`, `perimeter_path`, `labels_json`, `water_paths_json`, `paths_json`, `campus_2_paths_json`) VALUES ('sarmiento', 'Sarmiento Campus', 'Sarmiento', 'San Jose del Monte', 14.813676, 121.057376, 1, 1, 0, '0 0 1000 850', 'M562.3,95.0 L244.0,415.0 L322.7,595.8 L333.0,588.9 L345.2,625.2 L358.1,657.3 L396.2,755.0 L426.5,729.0 L479.2,646.0 L512.1,487.7 L750.0,260.2 L756.0,148.6 L627.2,157.3 Z', '[{"id":"university-st","name":"University St","placements":[{"x":262.2,"y":671.9,"rotation":-25.4}]},{"id":"stanford-st","name":"Stanford Street","placements":[{"x":206.6,"y":795.5,"rotation":-23.3}]}]', '[]', '["M1065.4,-256.6 L1021.7,-229.4 L993.4,-218.8 L958.9,-212.9 L873.3,-209.2 L597.2,-210.6 L556.3,-207.2 L522.4,-194.6 L498.7,-175.7 L467.0,-134.5 L438.8,-105.6 L397.4,-80.4 L350.7,-55.6 L302.1,-38.4 L214.2,-10.3 L180.7,0.3 L123.0,16.6 L58.4,34.9 L-36.1,45.5 L-205.6,55.8 L-231.9,55.6","M-231.9,55.6 L-248.3,49.8 L-263.1,40.1 L-276.9,27.9 L-295.1,8.6 L-316.9,-10.3 L-347.9,-29.5 L-493.0,-99.4 L-642.8,-174.1 L-705.3,-204.1 L-729.1,-210.8 L-755.2,-214.0 L-780.1,-212.5","M248.7,777.3 L164.5,813.6 L128.3,829.2","M309.9,649.2 L214.4,694.6 L133.2,727.5 L54.1,761.8 L-23.3,795.0 L-39.2,801.6 L-105.4,828.7 L-130.8,837.9 L-220.3,873.0","M303.3,623.9 L344.9,603.9 L354.2,599.3 L373.2,590.2 L390.9,576.9 L392.7,558.9 L327.3,415.7 L454.4,286.8 L531.5,208.6 L575.9,163.6","M454.4,286.8 L463.5,295.6 L513.2,343.6 L592.5,263.6 L539.4,215.8 L531.5,208.6","M575.9,149.9 L589.8,166.0 L539.4,215.8 L463.5,295.6 L345.3,416.4 L327.3,415.7 L318.2,413.4","M354.2,599.3 L351.9,590.3 L383.7,575.4 L385.3,562.5 L318.2,413.4 L466.2,261.4 L575.9,149.9","M318.2,413.4 L297.2,417.3 L290.9,408.9 L278.4,403.3 L263.7,413.4 L264.5,421.3 L273.5,430.4 L294.6,421.3 L297.2,417.3"]', '[]');
--> statement-breakpoint
INSERT INTO `map_gates` (`campus_id`, `name`, `x`, `y`, `kind`, `sort_order`) SELECT 'sarmiento', 'Main Gate', 344.9, 603.9, 'gate', 0 WHERE NOT EXISTS (SELECT 1 FROM `map_gates` WHERE `campus_id` = 'sarmiento' AND `name` = 'Main Gate');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-1', 'sarmiento', 'Sarmiento Building 1', 'B1', 0, NULL, 'M420.0,251.6 L443.0,273.6 L575.5,135.7 L552.5,113.6 Z', 497.8, 193.6, '', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-2', 'sarmiento', 'Sarmiento Building 2', 'B2', 0, NULL, 'M591.6,209.4 L620.0,181.8 L663.6,226.8 L635.3,254.4 Z', 627.6, 218.1, '', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-3', 'sarmiento', 'Sarmiento Building 3', 'B3', 0, NULL, 'M483.9,288.5 L534.5,234.9 L572.0,270.3 L521.4,323.9 Z', 528, 279.4, '', 2);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-4', 'sarmiento', 'Sarmiento Building 4', 'B4', 0, NULL, 'M543.0,324.4 L606.7,254.2 L626.7,272.2 L562.9,342.5 Z', 584.8, 298.3, '', 3);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-5', 'sarmiento', 'Sarmiento Building 5', 'B5', 0, NULL, 'M283.9,390.0 L309.4,414.4 L435.8,282.6 L410.3,258.2 Z', 359.8, 336.3, '', 4);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-6', 'sarmiento', 'Sarmiento Building 6', 'B6', 0, NULL, 'M278.8,405.9 L269.9,411.1 L268.9,422.0 L273.9,426.9 L285.3,424.2 L291.2,418.0 L290.2,411.1 Z', 279.8, 417, '', 5);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('sarmiento-building-7', 'sarmiento', 'Sarmiento Building 7', 'B7', 0, NULL, 'M273.8,441.2 L310.2,424.4 L329.8,467.2 L337.8,463.5 L356.5,504.1 L312.2,524.5 Z', 320, 470.8, '', 6);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_config` (`id`, `name`, `short_name`, `municipality`, `latitude`, `longitude`, `sort_order`, `is_published`, `show_campus_2`, `view_box`, `perimeter_path`, `labels_json`, `water_paths_json`, `paths_json`, `campus_2_paths_json`) VALUES ('bustos', 'Bustos Campus', 'Bustos', 'Bustos', 14.953738, 120.910785, 2, 1, 0, '0 0 1000 850', 'M744.3,265.0 L724.8,257.3 L738.2,218.5 L659.2,186.7 L683.3,95.0 L550.6,114.9 L562.5,363.7 L498.5,556.1 L370.8,514.2 L336.5,618.6 L278.6,606.4 L255.7,685.7 L482.1,755.0 L496.6,711.6 L470.7,702.4 L486.7,643.0 L616.2,681.9 Z', '[{"id":"cl-hilario-street","name":"C. L. Hilario Street","style":"highway","placements":[{"x":754.4,"y":96.1,"rotation":26.4}]},{"id":"l-mercado-street","name":"L. Mercado Street","placements":[{"x":666.7,"y":-37.7,"rotation":89.9}]}]', '[]', '["M2483.5,854.8 L2310.7,776.1 L2269.0,758.8 L2260.5,755.1 L2170.1,715.9 L2151.9,709.5 L2093.1,682.0 L1854.4,577.5 L1835.4,569.4 L1611.4,470.8 L1528.4,436.4 L1474.0,412.6 L1344.0,357.4 L1329.1,349.2 L1145.7,270.9 L1133.3,263.1 L1076.0,238.3 L842.0,139.7 L666.8,52.6 L372.3,-89.2 L330.5,-110.3 L260.7,-143.7 L231.2,-154.3 L209.9,-162.5 L185.1,-171.8 L115.8,-199.9 L85.6,-210.3 L-123.9,-280.2","M666.8,52.6 L666.5,-127.9 L678.8,-143.1 L772.0,-172.6 L829.1,-190.7 L836.8,-206.8 L818.9,-359.1","M125.4,287.5 L261.7,318.3 L340.2,340.5 L367.9,335.9 L379.7,330.0 L417.0,182.9 L433.8,121.5 L447.8,108.1 L611.0,95.4 L636.9,88.2 L654.1,74.8 L666.8,52.6","M627.7,362.9 L658.9,268.4","M636.9,88.2 L636.1,112.9 L627.7,362.9 L549.9,592.3"]', '[]');
--> statement-breakpoint
INSERT INTO `map_gates` (`campus_id`, `name`, `x`, `y`, `kind`, `sort_order`) SELECT 'bustos', 'Main Gate', 636.1, 112.9, 'gate', 0 WHERE NOT EXISTS (SELECT 1 FROM `map_gates` WHERE `campus_id` = 'bustos' AND `name` = 'Main Gate');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-1', 'bustos', 'Bustos Building 1', 'B1', 0, NULL, 'M557.2,140.7 L618.0,139.1 L620.0,210.8 L559.1,212.4 Z', 588.6, 175.7, '', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-2', 'bustos', 'Bustos Building 2', 'B2', 0, NULL, 'M559.5,228.8 L596.5,226.7 L599.5,280.4 L562.5,282.5 Z', 579.5, 254.6, '', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-3', 'bustos', 'Bustos Building 3', 'B3', 0, NULL, 'M689.5,247.9 L740.9,265.8 L662.0,507.6 L607.1,488.9 Z', 674.9, 377.5, '', 2);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-4', 'bustos', 'Bustos Building 4', 'B4', 0, NULL, 'M364.7,591.9 L385.9,524.9 L517.3,566.4 L496.2,633.4 Z', 441, 579.2, '', 3);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-5', 'bustos', 'Bustos Building 5', 'B5', 0, NULL, 'M513.5,641.9 L611.2,673.1 L663.0,510.7 L605.5,492.4 L565.5,617.8 L525.3,604.9 Z', 580.7, 590.1, '', 4);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('bustos-building-6', 'bustos', 'Bustos Building 6', 'B6', 0, NULL, 'M399.0,610.2 L480.4,633.7 L458.3,710.3 L376.9,686.8 Z', 428.7, 660.2, '', 5);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_config` (`id`, `name`, `short_name`, `municipality`, `latitude`, `longitude`, `sort_order`, `is_published`, `show_campus_2`, `view_box`, `perimeter_path`, `labels_json`, `water_paths_json`, `paths_json`, `campus_2_paths_json`) VALUES ('meneses', 'Meneses Campus', 'Meneses', 'Bulakan', 14.81228, 120.880417, 3, 1, 0, '0 0 1000 850', 'M668.9,154.3 L668.5,144.8 L674.8,125.4 L686.7,107.2 L664.8,95.0 L628.2,161.7 L546.3,142.8 L488.9,326.1 L418.9,553.5 L361.9,545.0 L313.3,734.3 L472.6,755.0 L540.7,638.7 L603.7,480.2 L646.7,318.0 L679.3,165.4 Z', '[{"id":"everlasting-street","name":"Everlasting Street","placements":[{"x":1049.2,"y":148.3,"rotation":0.5}]},{"id":"dama-de-noche-street","name":"Dama De Noche Street","placements":[{"x":1040.4,"y":357,"rotation":-0.4}]},{"id":"daisy-street","name":"Daisy Street","placements":[{"x":905.3,"y":560.1,"rotation":-1.5}]},{"id":"guiguinto-river","name":"Guiguinto River","placements":[{"x":-61.8,"y":2458.1,"rotation":-64.2}]}]', '["M832.9,-2646.1 L892.7,-2443.0 L951.1,-2153.9 L931.1,-1904.5 L688.8,-1266.5 L591.7,-1019.6 L486.2,-553.6 L480.0,-495.2 L473.2,-431.9","M184.4,1620.9 L179.9,1704.7 L146.7,1980.0 L92.3,2138.8 L-215.8,2777.3 L-450.8,3324.9 L-560.2,3768.2 L-481.7,3993.9 L-414.7,4212.3 L-133.1,4733.3 L88.9,5142.3 L240.5,5338.7","M473.2,-431.9 L440.5,-126.5 L244.6,533.1 L170.9,859.4 L196.5,1394.3 L184.4,1620.9"]', '["M678.3,145.2 L1420.1,151.4 L1677.9,160.1 L1927.4,168.0 L2183.5,172.1 L2448.8,168.8 L2715.6,172.1 L2745.2,177.5 L2802.3,202.5","M585.8,568.3 L1224.8,551.9 L1420.3,556.7 L1548.1,552.2","M648.6,359.6 L1432.2,354.3","M678.3,145.2 L668.5,144.8 L642.4,167.4 L561.5,452.9"]', '[]');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('meneses-building-1', 'meneses', 'Meneses Building 1', 'B1', 0, NULL, 'M585.9,261.5 L608.6,186.3 L547.3,166.8 L539.4,194.2 L564.9,202.3 L550.7,250.6 Z', 566.1, 210.3, '', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('meneses-building-2', 'meneses', 'Meneses Building 2', 'B2', 0, NULL, 'M491.8,417.1 L532.3,286.0 L583.9,301.9 L543.3,433.0 Z', 537.8, 359.5, '', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('meneses-building-3', 'meneses', 'Meneses Building 3', 'B3', 0, NULL, 'M388.4,711.3 L468.8,420.9 L540.8,445.3 L526.3,494.8 L534.6,497.6 L546.0,462.3 L572.8,472.2 L521.7,624.9 L496.7,615.6 L501.5,601.7 L495.6,599.8 L457.3,730.8 Z', 504.2, 556.4, '', 2);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_config` (`id`, `name`, `short_name`, `municipality`, `latitude`, `longitude`, `sort_order`, `is_published`, `show_campus_2`, `view_box`, `perimeter_path`, `labels_json`, `water_paths_json`, `paths_json`, `campus_2_paths_json`) VALUES ('hagonoy', 'Hagonoy Campus', 'Hagonoy', 'Hagonoy', 14.865855, 120.766584, 4, 1, 0, '0 0 1000 850', 'M431.5,450.4 L419.3,341.3 L380.2,196.4 L543.3,95.0 L603.8,296.6 L619.8,378.5 L602.8,701.8 L441.4,755.0 Z', '[{"id":"carillo-iba-road","name":"Carillo-Iba Road","placements":[{"x":422.3,"y":467,"rotation":84.1}]},{"id":"iba-longos-road","name":"Iba-Longos Road","placements":[{"x":475,"y":126.2,"rotation":-31.2}]},{"id":"angat-river","name":"Angat River","placements":[{"x":696.4,"y":436.7,"rotation":78.9}]}]', '["M496.3,-257.2 L537.9,-246.5 L576.4,-261.6 L656.8,-335.9 L729.8,-498.4 L787.8,-593.7 L836.1,-645.7 L920.8,-668.5 L1045.2,-680.8 L1122.7,-663.0 L1160.2,-626.6 L1190.9,-561.2 L1234.3,-448.9 L1265.9,-238.1 L1253.7,-144.4 L1200.0,-36.9 L968.3,196.7 L790.9,532.9 L727.1,594.1","M-175.1,-1779.8 L-147.8,-1615.0 L-57.3,-1201.7 L225.1,-625.7 L414.5,-367.2 L478.7,-279.6 L496.3,-257.2 L579.5,17.1 L665.6,279.2 L727.1,594.1 L684.4,1143.7 L672.1,1263.6 L615.2,1420.1 L552.6,1689.6 L514.9,2073.6 L331.6,3525.8 L304.1,3794.2 L187.1,4674.0"]', '["M363.1,1358.9 L367.0,1282.4 L383.1,1152.9 L395.8,1052.7 L406.0,972.5 L420.2,855.7 L422.5,835.7 L423.5,818.5 L425.3,766.0 L425.7,732.6 L434.0,656.4 L433.6,589.8 L433.5,576.0 L411.1,358.0 L405.0,327.4 L373.5,189.6","M535.1,89.7 L414.9,162.6 L394.4,174.7 L373.5,189.6","M669.6,26.7 L548.2,81.9","M373.5,189.6 L332.9,210.2 L260.9,249.9 L210.0,280.8 L176.2,293.6 L159.1,296.9 L140.4,297.5 L119.5,293.8 L102.1,286.7 L81.7,271.7 L65.7,260.6 L51.1,248.2 L39.5,235.9 L29.6,218.5 L21.0,200.8 L-44.9,41.2 L-69.0,-17.2","M1165.2,-292.3 L1123.1,-280.7 L1084.2,-263.7 L1062.2,-243.1 L1033.7,-197.3 L999.6,-144.4 L972.7,-125.3 L958.1,-114.9 L903.8,-86.4 L798.4,-31.0 L669.6,26.7","M433.5,576.0 L503.0,569.6 L485.4,421.1 L479.3,336.2 L475.3,299.0 L469.6,284.9 L462.3,271.8 L394.4,174.7","M548.2,81.9 L541.3,85.9 L535.1,89.7"]', '[]');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('hagonoy-building-1', 'hagonoy', 'Hagonoy Building 1', 'B1', 0, NULL, 'M477.8,258.0 L526.2,237.2 L539.6,268.3 L491.1,289.2 Z', 508.7, 263.2, '', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('hagonoy-building-2', 'hagonoy', 'Hagonoy Building 2', 'B2', 0, NULL, 'M412.6,286.5 L432.6,283.2 L439.5,325.1 L419.5,328.4 Z', 426.1, 305.8, '', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('hagonoy-building-3', 'hagonoy', 'Hagonoy Building 3', 'B3', 0, NULL, 'M493.1,355.3 L521.4,352.3 L536.1,490.5 L508.8,493.4 L502.2,431.4 L493.7,432.3 L492.4,419.3 L499.8,418.5 Z', 505.9, 424.1, '', 2);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('hagonoy-building-4', 'hagonoy', 'Hagonoy Building 4', 'B4', 0, NULL, 'M436.2,453.2 L451.2,452.0 L454.8,496.8 L439.9,498.1 Z', 445.5, 475, '', 3);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_config` (`id`, `name`, `short_name`, `municipality`, `latitude`, `longitude`, `sort_order`, `is_published`, `show_campus_2`, `view_box`, `perimeter_path`, `labels_json`, `water_paths_json`, `paths_json`, `campus_2_paths_json`) VALUES ('san-rafael', 'San Rafael Campus', 'San Rafael', 'San Rafael', 15.013832, 120.945533, 5, 1, 0, '0 0 1000 850', 'M311.4,152.8 L207.7,755.0 L583.7,736.3 L792.3,507.6 L699.2,426.4 L687.2,415.9 L621.4,343.2 L504.3,168.2 L481.6,146.1 L403.3,95.0 L396.7,166.8 Z', '[{"id":"plaridel-bypass-road","name":"Plaridel Bypass Road","style":"highway","placements":[{"x":176.9,"y":478.2,"rotation":-80.1}]},{"id":"san-rafael-auditorium-label","name":"Auditorium","placements":[{"x":426.8,"y":506.2,"rotation":0}]}]', '["M702.5,312.0 L616.6,242.0 L540.4,188.0 L443.3,84.4 L407.8,58.7 L378.2,51.3 L301.4,19.4","M1616.3,1439.5 L1622.7,1396.6 L1606.8,1291.9 L1460.8,1231.6 L1392.6,1169.7 L1316.4,1034.8 L1273.5,911.0 L1175.1,796.7 L1033.9,725.3 L930.7,644.4 L859.3,544.4 L787.9,474.6 L735.4,387.6 L722.8,366.7 L702.5,312.0","M197.1,1.5 L143.5,28.8 L80.4,56.3 L25.4,78.0 L-31.9,92.0 L-76.4,82.1 L-146.0,2.5 L-202.7,-12.7 L-275.2,-6.9 L-374.1,-29.1 L-386.4,-50.3 L-392.8,-121.5 L-408.6,-133.2 L-458.9,-113.9 L-495.1,-106.9 L-521.0,-122.5 L-522.7,-162.4 L-531.4,-188.2 L-546.4,-198.7 L-565.7,-195.8 L-595.5,-182.9 L-630.6,-172.4 L-675.1,-191.7 L-728.3,-213.9 L-815.4,-237.3 L-880.3,-252.5 L-944.1,-271.8 L-970.4,-280.6 L-992.7,-297.0 L-1007.9,-351.9 L-1024.9,-390.5 L-1039.7,-393.8 L-1078.0,-390.5 L-1112.0,-398.1 L-1139.5,-429.1 L-1166.4,-442.0 L-1201.5,-449.0 L-1248.3,-464.3 L-1286.3,-469.5 L-1334.8,-456.0 L-1373.5,-436.2 L-1394.5,-422.7 L-1442.5,-460.2 L-1473.5,-489.4 L-1493.4,-467.7 L-1497.4,-433.8 L-1519.1,-405.8 L-1553.0,-390.5 L-1571.1,-397.6 L-1582.3,-432.1 L-1593.4,-458.4 L-1629.6,-470.7 L-1700.4,-475.9 L-1750.1,-475.9 L-1758.9,-470.1 L-1762.4,-428.0 L-1762.4,-406.4 L-1771.2,-386.5 L-1799.8,-371.8 L-1827.9,-377.7 L-1840.2,-406.9 L-1853.1,-425.7 L-1871.8,-435.0 L-1891.7,-432.1 L-1958.3,-387.0 L-1995.2,-367.2 L-2034.4,-347.9 L-2065.4,-335.0 L-2102.8,-351.3 L-2127.4,-382.4 L-2148.4,-414.5 L-2158.4,-440.3 L-2157.8,-464.8 L-2156.0,-502.9 L-2160.7,-528.6 L-2173.0,-548.5 L-2220.4,-552.0 L-2252.0,-554.3 L-2297.6,-582.8 L-2326.8,-604.6 L-2361.9,-620.9 L-2384.2,-609.9 L-2403.4,-625.5"]', '["M-1385.4,8749.3 L-1373.0,8706.5 L-1259.1,8316.7 L-1221.9,8154.9 L-696.5,5330.2 L-327.6,3331.0 L-231.7,2819.9 L75.0,1076.5","M75.0,1076.5 L101.3,912.0 L163.5,555.1 L190.3,401.3 L284.4,-138.7 L324.9,-486.0 L341.2,-640.2 L354.7,-793.4","M303.2,-3647.8 L315.5,-3327.1 L378.1,-1734.6 L376.2,-1409.0 L357.9,-1120.0 L324.2,-785.2 L289.0,-451.3 L32.4,1144.1 L-260.7,2808.5 L-351.7,3321.6 L-525.6,4301.9 L-713.5,5328.6 L-1248.6,8150.3 L-1285.3,8307.3 L-1401.6,8697.5 L-1413.5,8737.3 L-1533.2,9071.8 L-1613.7,9266.9","M699.2,426.4 L656.7,468.3 L542.2,451.9 L312.7,418.9 L190.3,401.3","M312.7,418.9 L285.2,587.3 L259.1,746.8","M542.2,451.9 L548.3,580.3 L552.6,668.3 L350.6,676.5","M548.3,580.3 L348.3,591.6 L285.2,587.3 L163.5,555.1","M351.8,723.4 L350.6,676.5 L348.3,591.6"]', '[]');
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-1', 'san-rafael', 'San Rafael Building 1', 'B1', 0, NULL, 'M564.5,263.6 L536.2,283.3 L591.5,363.1 L619.8,343.5 Z', 578, 313.4, '', 0);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-2', 'san-rafael', 'San Rafael Building 2', 'B2', 0, NULL, 'M541.3,300.4 L423.2,280.9 L410.1,360.3 L528.1,379.8 Z', 475.7, 330.4, '', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-3', 'san-rafael', 'San Rafael Building 3', 'B3', 0, NULL, 'M657.9,441.3 L684.9,417.5 L620.7,344.7 L593.7,368.5 Z', 639.3, 393, '', 2);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-4', 'san-rafael', 'San Rafael Building 4', 'B4', 0, NULL, 'M566.4,433.2 L571.3,399.4 L388.1,372.5 L383.2,406.3 Z', 477.2, 402.8, '', 3);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-auditorium', 'san-rafael', 'Auditorium', 'AUDI', 0, NULL, 'M484.8,458.4 L364.8,463.7 L368.8,554.0 L488.7,548.7 Z', 426.8, 506.2, '', 4);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-6', 'san-rafael', 'San Rafael Building 6', 'B6', 0, NULL, 'M760.5,528.8 L731.4,501.4 L642.9,595.5 L672.1,623.0 Z', 701.7, 562.2, '', 5);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-7', 'san-rafael', 'San Rafael Building 7', 'B7', 0, NULL, 'M589.8,477.5 L552.7,479.4 L562.3,668.0 L599.3,666.1 Z', 576, 572.7, '', 6);
--> statement-breakpoint
INSERT OR IGNORE INTO `map_buildings` (`id`, `campus_id`, `name`, `short_label`, `interactive`, `floors`, `svg_path`, `center_x`, `center_y`, `summary`, `sort_order`) VALUES ('san-rafael-building-8', 'san-rafael', 'San Rafael Building 8', 'B8', 0, NULL, 'M364.0,683.4 L365.9,723.1 L552.5,714.3 L550.6,674.7 Z', 458.2, 698.9, '', 7);
