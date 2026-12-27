-- © OpenStreetMap contributors. ODbL 1.0.
-- https://www.openstreetmap.org/copyright
-- https://opendatacommons.org/licenses/odbl/1-0/
-- Street centerlines traced from the maintainer's OpenStreetMap screenshots.
-- See CAMPUS-MAP-LICENSING.md. Meneses has no missing roads inside its viewBox.
WITH roads(campus_id, road_id, position, svg_path) AS (
  VALUES
  ('main', 'terminal-access', 0, 'M-120.0,405.8 L-104.9,408.7 L-85.4,439.2 L-61.0,488.0 L-29.3,514.8 L-43.7,551.1'),
  ('main', 'north-access', 1, 'M686.3,-135.3 L718.6,-106.1 L758.8,-45.8 L863.8,111.0 L999.2,15.9 L943.1,-52.5 L893.0,-135.4'),
  ('main', 'north-branch', 2, 'M718.6,-106.1 L868.6,-181.8'),
  ('main', 'north-cross-street', 3, 'M758.8,-45.8 L862.5,-103.7 L893.0,-135.4'),
  ('main', 'north-east', 4, 'M999.2,15.9 L1088.2,-59.8'),
  ('main', 'north-link', 5, 'M863.8,111.0 L951.6,72.0 L1049.2,25.6'),
  ('main', 'north-service', 6, 'M740.5,144.0 L801.5,222.0 L821.1,213.5 L882.1,148.8 L905.2,148.8 L929.6,173.2'),
  ('main', 'hospital-access', 7, 'M949.2,189.1 L961.4,209.8 L896.7,272.1 L847.9,311.1 L919.9,392.8'),
  ('main', 'hospital-branch', 8, 'M919.9,392.8 L949.2,429.4 L968.7,408.7'),
  ('main', 'plaridel-malolos', 9, 'M940.9,456.3 L842.0,538.0 L737.0,627.0 L808.9,724.7 L905.2,839.4 L922.2,860.0'),
  ('main', 'capitol-drive', 10, 'M737.0,627.0 L702.0,601.0 L676.0,574.0 L652.0,568.0 L628.0,578.0 L559.0,634.0 L487.0,680.0 L444.0,709.0 L430.0,733.0 L434.0,756.0 L489.0,814.0 L485.0,833.0 L448.0,860.0'),
  ('main', 'capitol-access', 11, 'M559.0,634.0 L605.0,647.0 L654.0,685.0'),
  ('main', 'capitol-boulevard', 12, 'M489.0,814.0 L523.0,860.0'),
  ('main', 'capitol-east', 13, 'M808.9,724.7 L872.3,664.9 L926.0,617.3'),
  ('main', 'capitol-south', 14, 'M737.0,627.0 L702.0,667.0 L679.0,723.0 L673.0,774.0 L627.0,832.0 L587.0,860.0'),
  ('main', 'capitol-link', 15, 'M555.7,628.5 L559.0,634.0'),
  ('main', 'hospital-entrance', 16, 'M949.2,429.4 L940.9,456.3'),
  ('sarmiento', 'university-heights', 0, 'M2.4,15.4 L65.4,42.6 L119.7,171.3 L212.6,383.0 L309.9,614.6 L309.9,649.2 L378.5,829.1'),
  ('sarmiento', 'university-entrance', 1, 'M309.9,614.6 L303.3,623.9'),
  ('sarmiento', 'university-north', 2, 'M212.6,383.0 L291.3,298.6 L560.1,21.2 L579.7,0.0'),
  ('sarmiento', 'north-block', 3, 'M291.3,298.6 L252.7,202.8 L458.6,6.9'),
  ('sarmiento', 'gazebo', 4, 'M119.7,171.3 L272.7,11.2'),
  ('sarmiento', 'north-road', 5, 'M560.1,21.2 L577.3,28.3 L638.8,92.7 L959.1,92.7 L1000.0,56.3'),
  ('sarmiento', 'university-west', 6, 'M214.4,694.6 L106.8,405.8 L0.0,177.1'),
  ('sarmiento', 'west-crossing', 7, 'M133.2,727.5 L51.1,537.4 L0.0,425.3'),
  ('sarmiento', 'francisco-homes', 8, 'M1000.0,221.7 L990.6,227.1 L893.3,295.7 L806.1,365.8 L644.5,494.5 L628.8,517.4 L643.1,551.7 L668.8,573.1 L687.4,586.0 L734.6,577.4 L791.8,580.3 L894.8,596.0 L1000.0,615.5'),
  ('sarmiento', 'homes-west', 9, 'M806.1,365.8 L791.8,580.3'),
  ('sarmiento', 'homes-center', 10, 'M893.3,295.7 L877.6,593.4'),
  ('sarmiento', 'homes-east', 11, 'M990.6,227.1 L959.1,608.2'),
  ('sarmiento', 'homes-south', 12, 'M687.4,586.0 L746.0,694.7 L790.4,773.3 L814.7,823.4'),
  ('sarmiento', 'homes-lower', 13, 'M746.0,694.7 L879.0,703.3 L1000.0,717.9'),
  ('sarmiento', 'homes-bottom', 14, 'M790.4,773.3 L979.1,793.4 L1000.0,796.1'),
  ('sarmiento', 'university-street', 15, 'M309.9,649.2 L214.4,694.6 L133.2,727.5 L54.1,761.8 L0.0,785.1'),
  ('sarmiento', 'stanford-street', 16, 'M248.7,777.3 L164.5,813.6 L128.3,829.2'),
  ('bustos', 'banan', 0, 'M173.6,60.2 L125.4,287.5 L70.1,571.9 L48.7,674.3 L33.2,738.5'),
  ('bustos', 'tadeo', 1, 'M0.0,251.8 L65.3,269.7 L125.4,287.5'),
  ('bustos', 'west-spur', 2, 'M70.1,571.9 L171.2,598.1'),
  ('bustos', 'west-south', 3, 'M48.7,674.3 L114.1,695.7 L185.5,719.5'),
  ('bustos', 'east-access', 4, 'M842.0,139.7 L791.2,199.4 L731.7,379.1 L685.3,507.7 L636.5,651.6 L599.6,668.3'),
  ('hagonoy', 'carillo-north', 0, 'M373.5,189.6 L339.8,90.7 L313.2,0.0'),
  ('hagonoy', 'west-access', 1, 'M141.1,671.0 L259.2,648.0 L275.0,640.8 L272.2,599.0 L282.2,591.8 L354.2,584.6 L433.5,576.0'),
  ('hagonoy', 'west-spur', 2, 'M373.0,642.2 L433.7,642.2'),
  ('hagonoy', 'north-spur', 3, 'M344.2,370.1 L411.1,358.0'),
  ('hagonoy', 'longos-west', 4, 'M140.4,297.5 L181.4,360.0 L195.8,443.5'),
  ('hagonoy', 'longos-spur', 5, 'M210.0,280.8 L230.4,339.8 L234.7,381.6 L254.9,398.9 L257.8,424.8 L246.2,434.9 L247.7,449.3'),
  ('hagonoy', 'longos-north', 6, 'M260.9,249.9 L236.2,162.7'),
  ('hagonoy', 'school-access', 7, 'M394.4,174.7 L409.0,154.1 L413.3,133.9 L456.5,96.5'),
  ('hagonoy', 'river-road', 8, 'M947.5,8.6 L921.6,72.0 L861.1,154.1 L815.0,218.9 L780.5,302.4 L763.2,384.5 L763.2,407.5 L776.2,417.6 L816.5,437.8 L849.6,473.8 L882.7,529.9 L887.0,550.1 L859.7,583.2 L829.4,673.9 L810.7,738.7 L810.7,833.8'),
  ('hagonoy', 'river-branch', 9, 'M882.7,529.9 L933.1,512.6 L946.1,479.5 L980.6,289.4 L1000.0,251.4'),
  ('san-rafael', 'northeast-approach', 0, 'M699.2,426.4 L755.0,368.0 L851.4,230.3 L983.0,112.5 L1000.0,85.4')
), offsets AS (
  SELECT campus_id, max(sort_order) + 1 AS first_position
  FROM map_paths
  WHERE campus = 'main'
  GROUP BY campus_id
)
INSERT INTO map_paths (id, campus_id, campus, svg_path, sort_order)
SELECT 'road-' || r.campus_id || '-' || r.road_id, r.campus_id, 'main', r.svg_path,
       coalesce(o.first_position, 0) + r.position
FROM roads r
JOIN map_config c ON c.id = r.campus_id
LEFT JOIN offsets o ON o.campus_id = r.campus_id
WHERE NOT EXISTS (
  SELECT 1 FROM map_paths p
  WHERE p.campus_id = r.campus_id AND p.campus = 'main'
    AND (p.svg_path = r.svg_path
      OR (r.road_id = 'university-street' AND p.svg_path LIKE 'M309.9,649.2 L214.4,694.6%'))
);
