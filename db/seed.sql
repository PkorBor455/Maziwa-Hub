-- The five rows from the paper, split into three tables.
USE maziwahub;

-- Clear old rows so this file can be run again from a clean state.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE deliveries;
TRUNCATE TABLE farmers;
TRUNCATE TABLE centres;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO centres (centre_name, rate_per_litre) VALUES
  ('Kimilili', 52.00),
  ('Chwele',   50.00);

-- Farmer F012 appears once. The two phone numbers from the flat table
-- (0700000111 and 0700999888) are now one value, and phone is UNIQUE.
INSERT INTO farmers (farmer_no, full_name, phone, centre_id) VALUES
  ('F012', 'Wafula Simiyu',  '0700000111', 1),
  ('F047', 'Naliaka Wekesa', '0700000222', 1),
  ('F088', 'Makokha Juma',   '0700000333', 2);

INSERT INTO deliveries
  (delivery_no, farmer_no, centre_id, delivery_date, litres, rate) VALUES
  ('D001', 'F012', (SELECT centre_id FROM centres WHERE centre_name = 'Kimilili'), '2026-10-01', 25.00, 52.00),
  ('D002', 'F047', (SELECT centre_id FROM centres WHERE centre_name = 'Kimilili'), '2026-10-01', 18.00, 52.00),
  ('D003', 'F012', (SELECT centre_id FROM centres WHERE centre_name = 'Chwele'),   '2026-10-01', 10.00, 50.00),
  ('D004', 'F012', (SELECT centre_id FROM centres WHERE centre_name = 'Kimilili'), '2026-10-02', 22.00, 52.00),
  ('D005', 'F088', (SELECT centre_id FROM centres WHERE centre_name = 'Chwele'),   '2026-10-02', 30.00, 50.00);
