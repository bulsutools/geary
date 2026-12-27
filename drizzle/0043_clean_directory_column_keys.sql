-- Rename generated UUID column keys in student-governments to clean semantic keys (campus, college).
UPDATE `directory_collections`
SET `columns_json` = replace(
  replace(
    `columns_json`,
    'column-c0cf9aec-3317-4ccd-bd68-e157d1c1c25a',
    'campus'
  ),
  'column-de678d75-0eef-4d43-9f19-4b601074b701',
  'college'
)
WHERE `slug` = 'student-governments';
--> statement-breakpoint
UPDATE `directory_records`
SET `data_json` = replace(
  replace(
    `data_json`,
    'column-c0cf9aec-3317-4ccd-bd68-e157d1c1c25a',
    'campus'
  ),
  'column-de678d75-0eef-4d43-9f19-4b601074b701',
  'college'
)
WHERE `directory_slug` = 'student-governments';
