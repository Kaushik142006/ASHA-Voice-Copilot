-- ============================================================
-- SEED DATA — ASHA Voice Copilot
-- DO NOT USE IN PRODUCTION
-- ============================================================

-- Facility
INSERT INTO facilities (id, name, type, district, state) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'PHC Rampur', 'phc', 'Pune', 'Maharashtra');

-- Villages (approximate lat/lng near Pune)
INSERT INTO villages (id, name, district, lat, lng, facility_id) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Rampur',  'Pune', 18.5204, 73.8567, 'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000002', 'Shirur',  'Pune', 18.8266, 74.3661, 'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000003', 'Wadgaon', 'Pune', 18.6830, 73.7697, 'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000004', 'Nimgaon', 'Pune', 18.9105, 74.1123, 'a0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000005', 'Kharda',  'Pune', 18.7441, 73.9284, 'a0000000-0000-0000-0000-000000000001');

-- Profiles (ANM)
INSERT INTO profiles (id, full_name, role, language, facility_id) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Sunanda Jadhav', 'anm', 'mr', 'a0000000-0000-0000-0000-000000000001');

-- Supervisors used by the demo sign-in (must exist for alert actions)
INSERT INTO profiles (id, full_name, role, language, district, facility_id) VALUES
  ('c0000000-0000-0000-0000-000000000006', 'District officer (demo)', 'mo',    'en', 'Pune', 'a0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000007', 'Demo administrator',      'admin', 'en', NULL,   'a0000000-0000-0000-0000-000000000001');

-- ASHAs
INSERT INTO ashas (id, full_name, language, village_id, facility_id, anm_id) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'Rupali Patil',   'mr', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000002', 'Lakshmi Gowda',  'kn', 'b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000003', 'Meena Devi',     'hi', 'b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000004', 'Selvi Murugan',  'ta', 'b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001');

-- Beneficiaries (key mock patients)
INSERT INTO beneficiaries (id, full_name, age, village_id, asha_id, lmp) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'Sunita Shinde', 24, 'b0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', NOW() - INTERVAL '7 months'),
  ('e0000000-0000-0000-0000-000000000002', 'Anita Pawar',   28, 'b0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', NOW() - INTERVAL '8 months'),
  ('e0000000-0000-0000-0000-000000000003', 'Kavita Kamble', 22, 'b0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', NOW() - INTERVAL '5 months'),
  ('e0000000-0000-0000-0000-000000000004', 'Pooja Jadhav',  26, 'b0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', NOW() - INTERVAL '6 months'),
  -- Additional beneficiaries for historical visits
  ('e0000000-0000-0000-0000-000000000005', 'Priya Shinde',  23, 'b0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003', NOW() - INTERVAL '4 months'),
  ('e0000000-0000-0000-0000-000000000006', 'Rekha Mane',    30, 'b0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000004', NOW() - INTERVAL '6 months'),
  ('e0000000-0000-0000-0000-000000000007', 'Suman Waghmare',25, 'b0000000-0000-0000-0000-000000000005', 'd0000000-0000-0000-0000-000000000001', NOW() - INTERVAL '3 months'),
  ('e0000000-0000-0000-0000-000000000008', 'Lata Deshmukh', 29, 'b0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', NOW() - INTERVAL '7 months');

-- Core visits (the 4 mock patients)
INSERT INTO visits (id, client_id, beneficiary_id, asha_id, visit_date, language, structured, field_confidence, confirmed_at, risk_level, risk_reasons, rule_version, synced_at) VALUES
  -- Sunita Shinde — BP 135/88, Hb 8.2 → Refer
  ('f0000000-0000-0000-0000-000000000001',
   'cf000000-0000-0000-0000-000000000001',
   'e0000000-0000-0000-0000-000000000001',
   'd0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '2 hours',
   'mr',
   '{"bp_systolic":135,"bp_diastolic":88,"hemoglobin":8.2,"gestation_months":7,"symptoms":[],"weight":58}',
   '{"bp_systolic":0.97,"bp_diastolic":0.97,"hemoglobin":0.91,"gestation_months":0.99}',
   NOW() - INTERVAL '2 hours' + INTERVAL '5 minutes',
   'Refer',
   '["BP_ELEVATED","HB_LOW_REFER"]',
   '1.0',
   NOW() - INTERVAL '1 hour 55 minutes'),

  -- Anita Pawar — BP 152/104, headache → Urgent
  ('f0000000-0000-0000-0000-000000000002',
   'cf000000-0000-0000-0000-000000000002',
   'e0000000-0000-0000-0000-000000000002',
   'd0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '30 minutes',
   'mr',
   '{"bp_systolic":152,"bp_diastolic":104,"hemoglobin":9.1,"gestation_months":8,"symptoms":["severe_headache"],"weight":62}',
   '{"bp_systolic":0.98,"bp_diastolic":0.98,"hemoglobin":0.90,"gestation_months":0.99}',
   NOW() - INTERVAL '25 minutes',
   'Urgent',
   '["BP_SEVERE","DANGER_SYMPTOM_HEADACHE"]',
   '1.0',
   NOW() - INTERVAL '20 minutes'),

  -- Kavita Kamble — BP 118/76, Hb 11.2 → Normal
  ('f0000000-0000-0000-0000-000000000003',
   'cf000000-0000-0000-0000-000000000003',
   'e0000000-0000-0000-0000-000000000003',
   'd0000000-0000-0000-0000-000000000002',
   NOW() - INTERVAL '3 hours',
   'kn',
   '{"bp_systolic":118,"bp_diastolic":76,"hemoglobin":11.2,"gestation_months":5,"symptoms":[],"weight":55}',
   '{"bp_systolic":0.99,"bp_diastolic":0.99,"hemoglobin":0.95,"gestation_months":0.99}',
   NOW() - INTERVAL '3 hours' + INTERVAL '4 minutes',
   'Normal',
   '[]',
   '1.0',
   NOW() - INTERVAL '2 hours 55 minutes'),

  -- Pooja Jadhav — Hb 6.4 → Urgent
  ('f0000000-0000-0000-0000-000000000004',
   'cf000000-0000-0000-0000-000000000004',
   'e0000000-0000-0000-0000-000000000004',
   'd0000000-0000-0000-0000-000000000003',
   NOW() - INTERVAL '45 minutes',
   'hi',
   '{"bp_systolic":120,"bp_diastolic":78,"hemoglobin":6.4,"gestation_months":6,"symptoms":["fatigue"],"weight":52}',
   '{"bp_systolic":0.95,"bp_diastolic":0.95,"hemoglobin":0.93,"gestation_months":0.99}',
   NOW() - INTERVAL '40 minutes',
   'Urgent',
   '["HB_CRITICAL"]',
   '1.0',
   NOW() - INTERVAL '35 minutes');

-- Alerts for the high-risk / urgent visits
INSERT INTO alerts (id, visit_id, level, status, escalate_at) VALUES
  ('g0000000-0000-0000-0000-000000000001',
   'f0000000-0000-0000-0000-000000000001',
   'Refer', 'new',
   NOW() + INTERVAL '22 hours'),

  ('g0000000-0000-0000-0000-000000000002',
   'f0000000-0000-0000-0000-000000000002',
   'Urgent', 'new',
   NOW() + INTERVAL '2 hours'),

  ('g0000000-0000-0000-0000-000000000003',
   'f0000000-0000-0000-0000-000000000004',
   'Urgent', 'acknowledged',
   NOW() + INTERVAL '4 hours');

-- Historical visits (30 visits over past 7 days for dashboard metrics)
INSERT INTO visits (id, client_id, beneficiary_id, asha_id, visit_date, language, structured, field_confidence, confirmed_at, risk_level, risk_reasons, rule_version, synced_at) VALUES
  ('f1000000-0000-0000-0000-000000000001','cf100000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '1 day','hi','{"bp_systolic":116,"bp_diastolic":74,"hemoglobin":10.8,"gestation_months":4,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '1 day'+'5 min','Normal','[]','1.0',NOW()-INTERVAL '23 hours'),
  ('f1000000-0000-0000-0000-000000000002','cf100000-0000-0000-0000-000000000002','e0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-000000000004',NOW()-INTERVAL '1 day','ta','{"bp_systolic":142,"bp_diastolic":93,"hemoglobin":9.0,"gestation_months":6,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '1 day'+'6 min','Refer','["BP_ELEVATED","HB_LOW_REFER"]','1.0',NOW()-INTERVAL '23 hours'),
  ('f1000000-0000-0000-0000-000000000003','cf100000-0000-0000-0000-000000000003','e0000000-0000-0000-0000-000000000007','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '1 day','mr','{"bp_systolic":120,"bp_diastolic":80,"hemoglobin":11.5,"gestation_months":3,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '1 day'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '22 hours'),
  ('f1000000-0000-0000-0000-000000000004','cf100000-0000-0000-0000-000000000004','e0000000-0000-0000-0000-000000000008','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '1 day','kn','{"bp_systolic":158,"bp_diastolic":102,"hemoglobin":8.5,"gestation_months":7,"symptoms":["headache"]}','{"bp_systolic":0.96}',NOW()-INTERVAL '1 day'+'7 min','Urgent','["BP_SEVERE","DANGER_SYMPTOM_HEADACHE"]','1.0',NOW()-INTERVAL '22 hours'),
  ('f1000000-0000-0000-0000-000000000005','cf100000-0000-0000-0000-000000000005','e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '2 days','mr','{"bp_systolic":130,"bp_diastolic":85,"hemoglobin":8.5,"gestation_months":6,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '2 days'+'5 min','Refer','["BP_ELEVATED","HB_LOW_REFER"]','1.0',NOW()-INTERVAL '2 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000006','cf100000-0000-0000-0000-000000000006','e0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '2 days','mr','{"bp_systolic":145,"bp_diastolic":95,"hemoglobin":9.8,"gestation_months":7,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '2 days'+'6 min','Refer','["BP_ELEVATED"]','1.0',NOW()-INTERVAL '2 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000007','cf100000-0000-0000-0000-000000000007','e0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '2 days','kn','{"bp_systolic":115,"bp_diastolic":72,"hemoglobin":12.0,"gestation_months":4,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '2 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '2 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000008','cf100000-0000-0000-0000-000000000008','e0000000-0000-0000-0000-000000000004','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '2 days','hi','{"bp_systolic":118,"bp_diastolic":76,"hemoglobin":7.2,"gestation_months":5,"symptoms":[]}','{"bp_systolic":0.96}',NOW()-INTERVAL '2 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '2 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000009','cf100000-0000-0000-0000-000000000009','e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '3 days','hi','{"bp_systolic":122,"bp_diastolic":78,"hemoglobin":10.5,"gestation_months":3,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '3 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '3 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000010','cf100000-0000-0000-0000-000000000010','e0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-000000000004',NOW()-INTERVAL '3 days','ta','{"bp_systolic":138,"bp_diastolic":90,"hemoglobin":9.3,"gestation_months":5,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '3 days'+'5 min','Refer','["BP_ELEVATED","HB_LOW_REFER"]','1.0',NOW()-INTERVAL '3 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000011','cf100000-0000-0000-0000-000000000011','e0000000-0000-0000-0000-000000000007','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '3 days','mr','{"bp_systolic":112,"bp_diastolic":70,"hemoglobin":11.8,"gestation_months":2,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '3 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '3 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000012','cf100000-0000-0000-0000-000000000012','e0000000-0000-0000-0000-000000000008','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '3 days','kn','{"bp_systolic":160,"bp_diastolic":110,"hemoglobin":8.8,"gestation_months":8,"symptoms":["blurred_vision","headache"]}','{"bp_systolic":0.95}',NOW()-INTERVAL '3 days'+'7 min','Urgent','["BP_URGENT","DANGER_SYMPTOM_HEADACHE"]','1.0',NOW()-INTERVAL '3 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000013','cf100000-0000-0000-0000-000000000013','e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '4 days','mr','{"bp_systolic":128,"bp_diastolic":84,"hemoglobin":8.9,"gestation_months":6,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '4 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '4 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000014','cf100000-0000-0000-0000-000000000014','e0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '4 days','mr','{"bp_systolic":148,"bp_diastolic":96,"hemoglobin":9.5,"gestation_months":7,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '4 days'+'6 min','Refer','["BP_ELEVATED"]','1.0',NOW()-INTERVAL '4 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000015','cf100000-0000-0000-0000-000000000015','e0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '4 days','kn','{"bp_systolic":116,"bp_diastolic":74,"hemoglobin":10.9,"gestation_months":4,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '4 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '4 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000016','cf100000-0000-0000-0000-000000000016','e0000000-0000-0000-0000-000000000004','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '4 days','hi','{"bp_systolic":124,"bp_diastolic":80,"hemoglobin":6.8,"gestation_months":5,"symptoms":["fatigue"]}','{"bp_systolic":0.96}',NOW()-INTERVAL '4 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '4 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000017','cf100000-0000-0000-0000-000000000017','e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '5 days','hi','{"bp_systolic":118,"bp_diastolic":76,"hemoglobin":11.0,"gestation_months":2,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '5 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '5 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000018','cf100000-0000-0000-0000-000000000018','e0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-000000000004',NOW()-INTERVAL '5 days','ta','{"bp_systolic":136,"bp_diastolic":88,"hemoglobin":9.6,"gestation_months":5,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '5 days'+'5 min','Refer','["BP_ELEVATED","HB_LOW_REFER"]','1.0',NOW()-INTERVAL '5 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000019','cf100000-0000-0000-0000-000000000019','e0000000-0000-0000-0000-000000000007','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '5 days','mr','{"bp_systolic":110,"bp_diastolic":68,"hemoglobin":12.1,"gestation_months":2,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '5 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '5 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000020','cf100000-0000-0000-0000-000000000020','e0000000-0000-0000-0000-000000000008','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '5 days','kn','{"bp_systolic":154,"bp_diastolic":100,"hemoglobin":8.2,"gestation_months":7,"symptoms":[]}','{"bp_systolic":0.96}',NOW()-INTERVAL '5 days'+'6 min','Urgent','["BP_SEVERE"]','1.0',NOW()-INTERVAL '5 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000021','cf100000-0000-0000-0000-000000000021','e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '6 days','mr','{"bp_systolic":132,"bp_diastolic":86,"hemoglobin":8.4,"gestation_months":6,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '6 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '6 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000022','cf100000-0000-0000-0000-000000000022','e0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '6 days','mr','{"bp_systolic":150,"bp_diastolic":98,"hemoglobin":9.2,"gestation_months":7,"symptoms":["swollen_feet"]}','{"bp_systolic":0.98}',NOW()-INTERVAL '6 days'+'7 min','Refer','["BP_ELEVATED"]','1.0',NOW()-INTERVAL '6 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000023','cf100000-0000-0000-0000-000000000023','e0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '6 days','kn','{"bp_systolic":114,"bp_diastolic":72,"hemoglobin":10.6,"gestation_months":4,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '6 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '6 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000024','cf100000-0000-0000-0000-000000000024','e0000000-0000-0000-0000-000000000004','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '6 days','hi','{"bp_systolic":122,"bp_diastolic":78,"hemoglobin":7.5,"gestation_months":5,"symptoms":[]}','{"bp_systolic":0.95}',NOW()-INTERVAL '6 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '6 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000025','cf100000-0000-0000-0000-000000000025','e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '7 days','hi','{"bp_systolic":120,"bp_diastolic":78,"hemoglobin":10.2,"gestation_months":2,"symptoms":[]}','{"bp_systolic":0.98}',NOW()-INTERVAL '7 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '7 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000026','cf100000-0000-0000-0000-000000000026','e0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-000000000004',NOW()-INTERVAL '7 days','ta','{"bp_systolic":140,"bp_diastolic":92,"hemoglobin":9.4,"gestation_months":6,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '7 days'+'5 min','Refer','["BP_ELEVATED"]','1.0',NOW()-INTERVAL '7 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000027','cf100000-0000-0000-0000-000000000027','e0000000-0000-0000-0000-000000000007','d0000000-0000-0000-0000-000000000001',NOW()-INTERVAL '7 days','mr','{"bp_systolic":108,"bp_diastolic":66,"hemoglobin":11.4,"gestation_months":2,"symptoms":[]}','{"bp_systolic":0.99}',NOW()-INTERVAL '7 days'+'4 min','Normal','[]','1.0',NOW()-INTERVAL '7 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000028','cf100000-0000-0000-0000-000000000028','e0000000-0000-0000-0000-000000000008','d0000000-0000-0000-0000-000000000002',NOW()-INTERVAL '7 days','kn','{"bp_systolic":162,"bp_diastolic":108,"hemoglobin":7.9,"gestation_months":8,"symptoms":["reduced_fetal_movement"]}','{"bp_systolic":0.96}',NOW()-INTERVAL '7 days'+'8 min','Urgent','["BP_URGENT","DANGER_SYMPTOM_FETAL_MOVEMENT"]','1.0',NOW()-INTERVAL '7 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000029','cf100000-0000-0000-0000-000000000029','e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000003',NOW()-INTERVAL '7 days','hi','{"bp_systolic":125,"bp_diastolic":82,"hemoglobin":10.0,"gestation_months":3,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '7 days'+'5 min','Normal','[]','1.0',NOW()-INTERVAL '7 days'+'1 hour'),
  ('f1000000-0000-0000-0000-000000000030','cf100000-0000-0000-0000-000000000030','e0000000-0000-0000-0000-000000000006','d0000000-0000-0000-0000-000000000004',NOW()-INTERVAL '7 days','ta','{"bp_systolic":134,"bp_diastolic":88,"hemoglobin":9.1,"gestation_months":5,"symptoms":[]}','{"bp_systolic":0.97}',NOW()-INTERVAL '7 days'+'5 min','Refer','["HB_LOW_REFER"]','1.0',NOW()-INTERVAL '7 days'+'1 hour');
