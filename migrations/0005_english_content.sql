-- 中英雙語：補上英文欄位，並為既有的初始內容填入英文版（不覆蓋中文欄位）。

ALTER TABLE categories ADD COLUMN summary_en TEXT;
ALTER TABLE news_posts ADD COLUMN summary_en TEXT;
ALTER TABLE news_posts ADD COLUMN content_html_en TEXT;
ALTER TABLE site_pages ADD COLUMN title_en TEXT;
ALTER TABLE site_pages ADD COLUMN content_json_en TEXT;

UPDATE categories SET summary_en = CASE slug
  WHEN 'cvj' THEN 'Outboard C.V. joints with specification and dimension cross references for more than 70 car makes.'
  WHEN 'ds' THEN 'Complete drive shaft assemblies, listing left and right part numbers and dimensions by make and model.'
  WHEN 'universal-joint' THEN 'Universal joints, flange yokes, splined shafts and drive shaft components.'
  WHEN 'steering-rack' THEN 'Power and manual steering racks for left-hand and right-hand drive.'
  WHEN 'accessories' THEN 'C.V. joint accessories: boots, tripods, cages, balls, circlips, clamps and more.'
  WHEN 'inboard-joint' THEN 'Specification cross references for inboard C.V. joints (tripod and ball type).'
  WHEN 'hubs' THEN 'Wheel hub bearing assemblies with OEM cross references and product photos.'
  WHEN 'locking-hub' THEN 'Manual and automatic locking hubs for 4WD vehicles.'
  WHEN 'steering-pump' THEN 'Hydraulic power steering pumps with OEM cross references by car make.'
  WHEN 'water-pump' THEN 'Engine cooling water pumps with OEM cross references by car make.'
  WHEN 'brake-disc' THEN 'Brake discs with OEM cross references by car make and type.'
END;

UPDATE news_posts SET
  title_en = COALESCE(NULLIF(title_en, ''), 'YAC New Product NEW 01'),
  summary_en = 'New products from YAC. Inquiries welcome.',
  content_html_en = '<p><img src="/images/new-p/yacnew01.jpg" alt="YAC New Product NEW 01"></p>'
WHERE slug = 'yac-new-01';

UPDATE news_posts SET
  title_en = COALESCE(NULLIF(title_en, ''), 'ATV-AD New Product'),
  summary_en = 'New products from YAC. Inquiries welcome.',
  content_html_en = '<p><img src="/images/new-p/ATV-AD.jpg" alt="ATV-AD New Product"></p>'
WHERE slug = 'atv-ad';

UPDATE news_posts SET
  title_en = COALESCE(NULLIF(title_en, ''), 'ATV-AD New Product (2)'),
  summary_en = 'New products from YAC. Inquiries welcome.',
  content_html_en = '<p><img src="/images/new-p/ATV-AD-2.jpg" alt="ATV-AD New Product (2)"></p>'
WHERE slug = 'atv-ad-2';

UPDATE site_pages SET
  title_en = 'About YAC',
  content_json_en = '{"lead":"The only drive shaft brand in Taiwan''s industry ever to be recognized and recommended with the Taiwan Excellence Award.","sections":[{"title":"Taiwan Excellence Award","body":["When the 1999 Taiwan Excellence Award winners were announced, YAC drive shaft products, with their world-class innovation and high competitive standards, earned the only Taiwan Excellence Award ever given in Taiwan''s drive shaft industry. The winning models were the YAC-BJ-75, 82, 87, 92 and 100 series, which represent the common standard and quality requirement for the more than 250 vehicle lines YAC produces.","The YAC brand works closely with government institutions (Mechanical Industry Research Laboratories, ITRI), is ISO 9000 certified, has received the National Design Month brand image design award and the Taiwan Excellence Award recommendation, and is committed to a pollution-free production environment and higher energy efficiency."]},{"title":"Original technology","body":["Medium-frequency induction heat treatment, hot-forged involute processing and cold-forged tooth finishing."]},{"title":"Flexible low-volume, high-mix manufacturing","body":["YAC''s flexible manufacturing gives customers a competitive edge in the aftermarket and supports their growth with a diverse product mix. This capability comes from continuous improvement of YAC''s computerized production scheduling system (FMS), meeting the demands of global collaborative growth."]},{"title":"Quality policy","body":["World-class quality, in-house process technology, first-rate products and meeting customer needs."]},{"title":"Product features","list":["Improves fuel efficiency and reduces fuel cost.","Greater durability and wear resistance, with less driving noise.","Highly uniform quality, with hardened depth 1.8 times the usual level.","Suited to higher-speed drivelines, rotating smoothly and freely.","Impact resistant with high torque capacity; accuracy held within 0.02 of standard.","Easy to install and service, saving time."],"body":["Beyond product safety and quality, YAC is committed to environmentally friendly production, replacing the low-cost, high-pollution carburizing process with advanced medium-frequency heat treatment."]}],"gallery":["/images/pics/company-1s.jpg","/images/pics/company-2s.jpg","/images/pics/company-4s.jpg","/images/pics/company-18s.jpg","/images/pics/company-19s.jpg","/images/pics/company-20s.jpg"]}'
WHERE page_key = 'about';

UPDATE site_pages SET
  title_en = 'Contact Us',
  content_json_en = '{"company":"YAC (C.V. JOINT CO., LTD)","address":"No.200-2, Sec.2, Kwang-Ming Rd., Hao-Shiou Village, Pu-Yan Hsiang, Changhua, Taiwan, R.O.C.","tel":"886-4-865-0926","fax":"886-4-865-6238","email":"yac106@yac.com.tw","website":"https://www.yac.com.tw"}'
WHERE page_key = 'contact';

UPDATE site_pages SET
  title_en = 'Home content',
  content_json_en = '{"heroTitle":"Drivetrain and chassis parts,\nmatched to every model.","heroSubtitle":"A Taiwan Excellence Award recommended brand. Catalogs for 11 product lines including C.V. joints, drive shafts, steering racks and wheel hubs, searchable by YAC / OEM part number or vehicle model.","quality":[{"title":"Taiwan Excellence Award","text":"The only drive shaft brand to win it (1999)"},{"title":"ISO 9000","text":"International quality certification"},{"title":"Low volume, high mix","text":"Flexible FMS manufacturing for the aftermarket"}]}'
WHERE page_key = 'home';
