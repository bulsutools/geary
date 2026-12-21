ALTER TABLE `directory_collections` ADD `columns_json` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `directory_collections` ADD `show_entry_details` integer;
--> statement-breakpoint
UPDATE directory_collections SET columns_json = '[{"key":"name","label":"Organization","type":"name","filter":false},{"key":"group","label":"Category / College","type":"category-college","filter":true},{"key":"links","label":"Links","type":"links","filter":false}]', notes = NULL, show_entry_details = 0 WHERE slug = 'student-organizations';
--> statement-breakpoint
UPDATE directory_collections SET columns_json = '[{"key":"name","label":"Program","type":"name","filter":false},{"key":"campus","label":"Campus","type":"text","filter":true},{"key":"group","label":"College","type":"category-college","filter":true},{"key":"exam","label":"Exam type","type":"text","filter":true},{"key":"gwa","label":"Minimum GWA","type":"text","filter":false},{"key":"new","label":"New program","type":"checkbox","filter":true}]', notes = 'Grade Requirements (Grade 11)
With Board / Licensure Exam: GWA of at least 87% and subject grades of at least 85%. Engineering, Architecture and Accountancy require 87% in Math and Science. Secondary Education requires 87% in the major subject. Nursing, Psychology and Medical Technology require 87% in Science.
Non-Board: Minimum GWA of 85%.
No GWA requirement: Industrial Technology and Sports, Exercise and Recreation.', show_entry_details = 0 WHERE slug = 'bulsu-programs';
--> statement-breakpoint
UPDATE directory_collections SET columns_json = '[{"key":"name","label":"Office","type":"name","filter":false},{"key":"campus","label":"Campus","type":"text","filter":true},{"key":"location","label":"Location","type":"text","filter":false},{"key":"links","label":"Contacts","type":"links","filter":false}]', notes = NULL, show_entry_details = 1 WHERE slug = 'bulsu-offices';
--> statement-breakpoint
UPDATE directory_collections SET columns_json = '[{"key":"name","label":"Name","type":"name","filter":false},{"key":"category","label":"Category","type":"text","filter":true},{"key":"details","label":"Details","type":"text","filter":false},{"key":"links","label":"Links","type":"links","filter":false}]' WHERE columns_json IS NULL;
