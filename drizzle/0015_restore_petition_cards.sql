-- Restore the upcoming petition windows as editable inline cards.
UPDATE articles
SET body = replace(body, '### File a class petition' || char(10),
      '### File a class petition' || char(10,10) || '```geary-card
{"href":"/calendar?month=2027-04&event=2027-04-10"}
```

```geary-card
{"href":"/calendar?month=2027-06&event=2027-06-07"}
```' || char(10)),
    html = replace(html, '<h3 id="file-a-class-petition">File a class petition</h3>',
      '<h3 id="file-a-class-petition">File a class petition</h3>' || char(10) ||
      '<div data-geary-card="%7B%22href%22%3A%22%2Fcalendar%3Fmonth%3D2027-04%26event%3D2027-04-10%22%7D"></div>
<div data-geary-card="%7B%22href%22%3A%22%2Fcalendar%3Fmonth%3D2027-06%26event%3D2027-06-07%22%7D"></div>'),
    updated_date = max(updated_date, '2026-12-21T00:00:00.000Z')
WHERE slug = 'academic-load-prerequisites-and-residency'
  AND instr(body, '### File a class petition' || char(10)) > 0
  AND instr(html, '<h3 id="file-a-class-petition">File a class petition</h3>') > 0
  AND instr(body, 'event=2027-04-10') = 0
  AND instr(body, 'event=2027-06-07') = 0;
