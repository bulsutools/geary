UPDATE `map_locations`
SET `category` = CASE
  WHEN `category` = 'administration' THEN 'offices'
  WHEN `category` = 'food-housing' THEN 'food'
  WHEN `category` = 'sports-events' THEN 'events'
  WHEN `category` = 'library' AND (
    lower(`name`) LIKE '%amphitheater%'
    OR lower(`name`) LIKE '%multipurpose hall%'
    OR lower(`name`) LIKE '%function hall%'
    OR lower(`name`) LIKE '%theater%'
  ) THEN 'events'
  WHEN `category` = 'library' THEN 'libraries'
  WHEN `category` = 'academic' AND (
    lower(`name`) LIKE '%faculty%'
    OR lower(`name`) LIKE '%conference%'
    OR lower(`name`) LIKE '%server%'
  ) THEN 'offices'
  WHEN `category` = 'academic' AND (
    lower(`name`) LIKE '%avr%'
    OR lower(`name`) LIKE '%theater%'
    OR lower(`name`) LIKE '%amphitheater%'
    OR lower(`name`) LIKE '%hall%'
  ) THEN 'events'
  WHEN `category` = 'academic' AND (
    lower(`name`) LIKE '%lab%'
    OR lower(`name`) LIKE '%sdl%'
  ) THEN 'laboratories'
  WHEN `category` = 'academic' THEN 'classrooms'
  ELSE `category`
END;
