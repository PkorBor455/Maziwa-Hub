USE maziwahub;

-- Report 1: each farmer's total litres and total amount for October 2026.
SELECT
  f.farmer_no,
  f.full_name,
  SUM(d.litres)               AS total_litres,
  SUM(d.amount)               AS total_amount
FROM farmers f
JOIN deliveries d ON d.farmer_no = f.farmer_no
WHERE d.delivery_date >= '2026-10-01'
  AND d.delivery_date <  '2026-11-01'
GROUP BY f.farmer_no, f.full_name
ORDER BY total_amount DESC;

-- Report 2: number of deliveries received at each collection centre.
SELECT
  c.centre_name,
  COUNT(d.delivery_id) AS deliveries
FROM centres c
LEFT JOIN deliveries d ON d.centre_id = c.centre_id
GROUP BY c.centre_id, c.centre_name
ORDER BY deliveries DESC, c.centre_name;
