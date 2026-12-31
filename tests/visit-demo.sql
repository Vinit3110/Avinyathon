-- Local pilot fixture only
INSERT OR IGNORE INTO registrations(id,company,email,utr,details,files)
VALUES('demo-registration-01','Example Motors (demo)','contact@example.org','DEMO-ONLY-01',
'{"contactName":"Example contact","amountDueINR":5000,"problems":[{"domain":"Automation","problemTitle":"Detect production delays","problemDescription":"Identify bottlenecks on an example line.","targetedAudience":"Operations team","expectedOutcome":"Reduce waiting time."}]}','{}');
