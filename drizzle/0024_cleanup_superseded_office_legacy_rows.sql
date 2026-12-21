DELETE FROM `cross_feature_relationships`
WHERE (`kind` = 'issuing-office' AND `target_domain` = 'directory' AND `target_id` LIKE 'bulsu-offices:main-campus-%')
   OR (`kind` = 'office-location' AND `owner_domain` = 'directory' AND `owner_id` LIKE 'bulsu-offices:main-campus-%');
