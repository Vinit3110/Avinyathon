-- Only for a newly initialized local outreach module.
INSERT INTO faculty(email,name,department,designation) VALUES
('faculty.one@example.org','Anjali Joshi (sample)','Mechanical','Assistant Professor'),
('faculty.two@example.org','Nitin Shinde (sample)','Computer','Associate Professor');

INSERT INTO industry_sites(site,industry,location,address,sector) VALUES
('["satmala precision works","satpur"]','Satmala Precision Works','Satpur','Demo Unit 12','Manufacturing'),
('["godavari cold chain","ambad"]','Godavari Cold Chain','Ambad','Demo Unit 23','Logistics');

INSERT INTO visits(id,faculty,site,industry,location,address,sector,person,designation,phone,email,date,remarks,response,followUp) VALUES
('00000000-0000-4000-8000-000000000501','faculty.one@example.org','["satmala precision works","satpur"]','Satmala Precision Works','Satpur','Demo Unit 12','Manufacturing','Anaya Patil','Operations manager','','industry1@example.org','2026-12-24','Shared the tool monitoring brief.','Problem statement submitted',''),
('00000000-0000-4000-8000-000000000502','faculty.two@example.org','["godavari cold chain","ambad"]','Godavari Cold Chain','Ambad','Demo Unit 23','Logistics','Rohan Shah','Manager','','industry2@example.org','2026-12-23','Confirm the temperature tracking requirements.','Follow-up required','2027-01-04');

INSERT INTO visit_links(visit,registration,linked_by)
SELECT '00000000-0000-4000-8000-000000000501',id,'committee@example.org' FROM registrations WHERE utr='TEST2027001';
