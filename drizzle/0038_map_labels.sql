ALTER TABLE map_config ADD COLUMN labels_json TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
UPDATE map_config SET labels_json = '[
  {"id":"lovers-lane","name":"Lover''s Lane","placements":[{"x":239.4,"y":519.2,"rotation":-42}]},
  {"id":"mojon-diversion-road","name":"Mojon Diversion Road","placements":[{"x":225.9,"y":294.1,"rotation":-43.6},{"x":686.3,"y":-135.3,"rotation":-43,"campus2":true}]},
  {"id":"macarthur-highway","name":"MacArthur Highway","style":"highway","placements":[{"x":64,"y":674,"rotation":52}]}
]';
