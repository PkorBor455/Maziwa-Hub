# Task 2 - Database (6 marks)

## (a) Two problems with the old one-table design

Look at the five old rows. Farmer F012 appears three times.

| DeliveryID | Date | FarmerNo | FarmerName | Phone | Centre | Litres | Rate | Amount |
|---|---|---|---|---|---|---|---|---|
| D001 | 2026-10-01 | F012 | Wafula Simiyu | 0700000111 | Kimilili | 25 | 52 | 1300 |
| D002 | 2026-10-01 | F047 | Naliaka Wekesa | 0700000222 | Kimilili | 18 | 52 | 936 |
| D003 | 2026-10-01 | F012 | Wafula Simiyu | 0700000111 | Chwele | 10 | 50 | 500 |
| D004 | 2026-10-02 | F012 | Wafula Simiyu | **0700999888** | Kimilili | 22 | 52 | 1144 |
| D005 | 2026-10-02 | F088 | Makokha Juma | 0700000333 | Chwele | 30 | 50 | 1500 |

**Problem 1 - the same farmer is stored many times, so the data disagrees with itself.**
In the old table F012 has two phone numbers: `0700000111` on D001 and D003, and `0700999888` on D004. This is the "messy records" complaint. Nothing in the table says which number is correct. Three things can happen:
- The monthly mobile-money payout uses the phone on the row. If a clerk picks D004's row, Wafula's money goes to `0700999888`, which may be an old or wrong number.
- If Wafula changes his phone, the clerk must find and change **every** row. Any row that is missed keeps the old number.
- There is no rule to stop a new, different phone appearing later.

His **name** has the same problem: it is copied three times, so a typo in one row makes the farmer look like two people.

**Problem 2 - the Amount is typed in, and there is no rule on Litres or Centre.**
`Amount` is a separate column that a clerk or program typed. For D004 it is `22 x 52 = 1144`, but the table will also accept `22` litres with amount `1000`, and no rule complains. A wrong amount is money paid to a farmer or money lost by the cooperative. In the same way nothing stops litres of `0` or `-5`, and the centre name is free text, so `Kimilili`, `kimilili` and `KIMILILI ` could become three centres with the same three delivery rows counted twice in a report.

**The fix - three tables instead of one**

- `centres` - one row per collection centre, and its rate per litre.
- `farmers` - one row per farmer, so one phone number per farmer, and `phone` is `UNIQUE`.
- `deliveries` - one row per delivery. It stores `farmer_no` and `centre_id` instead of copying the name, phone and centre name. `amount` is calculated by the database.

### ERD

```mermaid
erDiagram
    CENTRES ||--o{ FARMERS : "serves"
    CENTRES ||--o{ DELIVERIES : "receives"
    FARMERS ||--o{ DELIVERIES : "makes"

    CENTRES {
        INT centre_id PK
        VARCHAR centre_name UK
        DECIMAL rate_per_litre
    }
    FARMERS {
        VARCHAR farmer_no PK
        VARCHAR full_name
        CHAR phone UK
        INT centre_id FK
    }
    DELIVERIES {
        INT delivery_id PK
        VARCHAR delivery_no UK
        VARCHAR farmer_no FK
        INT centre_id FK
        DATE delivery_date
        DECIMAL litres
        DECIMAL rate
        DECIMAL amount
    }
```

Text version:

```
+---------------------+          +----------------------+
| centres             |          | farmers              |
|---------------------|          |----------------------|
| centre_id     PK    |1        *| farmer_no       PK   |
| centre_name   UNIQUE|<---------| full_name            |
| rate_per_litre      |          | phone           UNIQUE|
+---------------------+          | centre_id       FK   |
          | 1                   +----------------------+
          |                                  | 1
          |                                  |
          | *                                | *
+--------------------------------------------------------+
| deliveries                                             |
|--------------------------------------------------------|
| delivery_id   PK                                       |
| delivery_no   UNIQUE                                   |
| farmer_no     FK -> farmers.farmer_no                  |
| centre_id     FK -> centres.centre_id                  |
| delivery_date, litres, rate, amount                    |
+--------------------------------------------------------+
```

One centre has many farmers. One centre receives many deliveries. One farmer makes many deliveries.

## (b) CREATE TABLE statements, the five rows, and the SELECT output

The full script is `db/schema.sql`. The important parts:

```sql
CREATE TABLE centres (
  centre_id      INT AUTO_INCREMENT PRIMARY KEY,
  centre_name    VARCHAR(60)   NOT NULL UNIQUE,
  rate_per_litre DECIMAL(6,2)  NOT NULL,
  CONSTRAINT chk_centre_rate CHECK (rate_per_litre > 0)
) ENGINE = InnoDB;

CREATE TABLE farmers (
  farmer_no  VARCHAR(10)  PRIMARY KEY,
  full_name  VARCHAR(80)  NOT NULL,
  phone      CHAR(10)     NOT NULL UNIQUE,
  centre_id  INT          NOT NULL,
  CONSTRAINT fk_farmers_centre
    FOREIGN KEY (centre_id) REFERENCES centres (centre_id)
) ENGINE = InnoDB;

CREATE TABLE deliveries (
  delivery_id   INT AUTO_INCREMENT PRIMARY KEY,
  delivery_no   VARCHAR(10)  NOT NULL UNIQUE,
  farmer_no     VARCHAR(10)  NOT NULL,
  centre_id     INT          NOT NULL,
  delivery_date DATE         NOT NULL,
  litres        DECIMAL(6,2) NOT NULL,
  rate          DECIMAL(6,2) NOT NULL,
  amount        DECIMAL(10,2) GENERATED ALWAYS AS (litres * rate) STORED,
  CONSTRAINT chk_litres_positive CHECK (litres > 0),
  CONSTRAINT chk_rate_positive   CHECK (rate > 0),
  CONSTRAINT fk_deliveries_farmer FOREIGN KEY (farmer_no) REFERENCES farmers (farmer_no),
  CONSTRAINT fk_deliveries_centre FOREIGN KEY (centre_id) REFERENCES centres (centre_id)
) ENGINE = InnoDB;
```

How the rules answer the case:

- `phone ... UNIQUE` and one row per farmer: F012 can no longer have two phone numbers.
- `CHECK (litres > 0)`: zero and negative litres are refused by the database, not just by the API.
- `amount GENERATED ALWAYS AS (litres * rate) STORED`: the county cannot type a wrong amount; it is always litres times rate.
- `farmers.centre_id` FK, `deliveries.farmer_no` FK and `deliveries.centre_id` FK: no delivery can point at a farmer or centre that does not exist.

Run order:

```bash
mysql -u root < db/schema.sql
mysql -u root < db/seed.sql
```

Proof that the rule works (real output):

```
mysql> INSERT INTO deliveries (...) VALUES ('D999','F012',1,'2026-10-03',0,52);
ERROR 4025 (23000): CONSTRAINT `chk_litres_positive` failed for `maziwahub`.`deliveries`

mysql> INSERT INTO deliveries (...) VALUES ('D998','F012',1,'2026-10-03',-5,52);
ERROR 4025 (23000): CONSTRAINT `chk_litres_positive` failed for `maziwahub`.`deliveries`

mysql> INSERT INTO farmers VALUES ('F099','Test Farmer','0700000111',1);
ERROR 1062 (23000): Duplicate entry '0700000111' for key 'phone'
```

The last error is the phone problem from (a) fixed: a second farmer cannot take F012's number.

### SELECT on each table (real MySQL output)

```
+-----------+-------------+----------------+
| centre_id | centre_name | rate_per_litre |
+-----------+-------------+----------------+
|         1 | Kimilili    |          52.00 |
|         2 | Chwele      |          50.00 |
+-----------+-------------+----------------+

+-----------+----------------+------------+-----------+
| farmer_no | full_name      | phone      | centre_id |
+-----------+----------------+------------+-----------+
| F012      | Wafula Simiyu  | 0700000111 |         1 |
| F047      | Naliaka Wekesa | 0700000222 |         1 |
| F088      | Makokha Juma   | 0700000333 |         2 |
+-----------+----------------+------------+-----------+

+-------------+-------------+-----------+-----------+---------------+--------+-------+---------+
| delivery_id | delivery_no | farmer_no | centre_id | delivery_date | litres | rate  | amount  |
+-------------+-------------+-----------+-----------+---------------+--------+-------+---------+
|           1 | D001        | F012      |         1 | 2026-10-01    |  25.00 | 52.00 | 1300.00 |
|           2 | D002        | F047      |         1 | 2026-10-01    |  18.00 | 52.00 |  936.00 |
|           3 | D003        | F012      |         2 | 2026-10-01    |  10.00 | 50.00 |  500.00 |
|           4 | D004        | F012      |         1 | 2026-10-02    |  22.00 | 52.00 | 1144.00 |
|           5 | D005        | F088      |         2 | 2026-10-02    |  30.00 | 50.00 | 1500.00 |
+-------------+-------------+-----------+-----------+---------------+--------+-------+---------+
```

All five original rows are there, F012 appears once in `farmers` with one phone, and every amount equals litres x rate.

## (c) The two reports

SQL is in `db/reports.sql`.

**Report 1 - each farmer's total litres and total amount for October 2026**

```sql
SELECT f.farmer_no, f.full_name,
       SUM(d.litres) AS total_litres,
       SUM(d.amount) AS total_amount
FROM farmers f
JOIN deliveries d ON d.farmer_no = f.farmer_no
WHERE d.delivery_date >= '2026-10-01'
  AND d.delivery_date <  '2026-11-01'
GROUP BY f.farmer_no, f.full_name
ORDER BY total_amount DESC;
```

Real output:

```
+-----------+----------------+--------------+--------------+
| farmer_no | full_name      | total_litres | total_amount |
+-----------+----------------+--------------+--------------+
| F012      | Wafula Simiyu  |        57.00 |      2944.00 |
| F088      | Makokha Juma   |        30.00 |      1500.00 |
| F047      | Naliaka Wekesa |        18.00 |       936.00 |
+-----------+----------------+--------------+--------------+
```

Check by hand: F012 delivered 25 + 10 + 22 = 57 litres and earned 1300 + 500 + 1144 = 2944 shillings. This is the number the cooperative pays by mobile money.

**Report 2 - number of deliveries at each collection centre**

```sql
SELECT c.centre_name, COUNT(d.delivery_id) AS deliveries
FROM centres c
LEFT JOIN deliveries d ON d.centre_id = c.centre_id
GROUP BY c.centre_id, c.centre_name
ORDER BY deliveries DESC, c.centre_name;
```

Real output:

```
+-------------+------------+
| centre_name | deliveries |
+-------------+------------+
| Kimilili    |          3 |
| Chwele      |          2 |
+-------------+------------+
```

`LEFT JOIN` is used so a centre with no deliveries still shows with `0` instead of disappearing.

### The route GET /api/reports/farmer-totals

Files: `config/db.js` (pool), `controllers/reportController.js`, `routes/reports.js`.
The route is protected by `requireLogin`, and `?month=YYYY-MM` is optional (default `2026-10`).

Real response from the browser/Postman:

```http
GET http://localhost:3000/api/reports/farmer-totals
Authorization: Bearer <clerk token>

HTTP/1.1 200 OK
{
  "month": "2026-10",
  "from": "2026-10-01",
  "to": "2026-10-31",
  "farmers": [
    { "farmer_no": "F012", "full_name": "Wafula Simiyu",  "total_litres": "57.00", "total_amount": "2944.00" },
    { "farmer_no": "F088", "full_name": "Makokha Juma",   "total_litres": "30.00", "total_amount": "1500.00" },
    { "farmer_no": "F047", "full_name": "Naliaka Wekesa", "total_litres": "18.00", "total_amount": "936.00" }
  ]
}
```

Other cases:

```
GET /api/reports/farmer-totals?month=2026-11   -> 200 {"month":"2026-11", ..., "farmers":[]}
GET /api/reports/farmer-totals?month=october   -> 400 {"error":"month must look like 2026-10"}
GET /api/reports/farmer-totals (no token)      -> 401 {"error":"You must log in first. Send a Bearer token."}
```

The same data through the API, from `GET /api/deliveries`, shows the joins working:

```
{"delivery_id":1,"delivery_no":"D001","farmer_no":"F012","full_name":"Wafula Simiyu","centre_name":"Kimilili","delivery_date":"2026-10-01","litres":"25.00","rate":"52.00","amount":"1300.00"}
```

Note: MySQL returns `DECIMAL` values as strings (`"57.00"`) so no precision is lost. The page formats them as money.

Screenshots to attach: MySQL console for the two reports, and Postman for the route.
