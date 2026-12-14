# Presentation guide - every file, and what to say

Read this with the code open. Each section shows a line or a block, then what you
say about it. Ask yourself "why is this line here?" before you speak.

Start the system first:

```bash
cd maziwahub
npm start                                   # API on http://localhost:3000
npx serve public -l 5500                    # portal on http://localhost:5500
node scripts/make-token.js 3 clerk          # a short-lived test token
```

---

## 1. server.js

```js
require('dotenv').config({ quiet: true });
```
**Say:** this loads `.env` into `process.env` before any other file runs. `quiet`
only hides the little log line. All secrets come from `.env`, never from code.

```js
const { createApp } = require('./app');
```
**Say:** the app is built in `app.js`. This file only starts it. Tests import
`app.js` directly, so they never open a port.

```js
const PORT = process.env.PORT || 3000;
```
**Say:** locally the port is 3000 from `.env`. On Render, the hosting service sets
`PORT` itself, and this line uses that value. Without `|| 3000` the live site would
listen on the wrong port and fail its health check.

```js
app.listen(PORT, () => console.log(...));
```
**Say:** this opens the port. Nothing above it answers requests yet.

---

## 2. app.js

```js
const express = require('express');
const cors = require('cors');
```
**Say:** `express` builds the server. `cors` adds the header that lets the portal
on port 5500 read answers from port 3000.

```js
function createApp() { ... return app; }
```
**Say:** the app is a function, not a running server. That one choice is what makes
the Jest tests possible.

```js
app.use(cors());
```
**Say:** this must come before the routes. Middleware runs in the order it is
added, and a response that leaves before `cors()` has no
`Access-Control-Allow-Origin` header, so the browser blocks it. In Task 3 this
header was missing and the portal failed.

```js
app.use(express.json());
```
**Say:** this reads the JSON body and fills `req.body`. In the old code this line
came **after** the delivery route, so the handler saw `undefined`. That was one of
the old bugs.

```js
app.use(express.static('public'));
```
**Say:** serves the farmer portal files from `public/`. `index.html` is the page,
`app.js` is its script.

```js
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));
```
**Say:** the hosting service calls this every few seconds. It needs no token and no
database, so a restart of MySQL does not make the site look dead.

```js
app.use('/api/auth', authRoutes);
app.use('/api/deliveries', deliveryRoutes);
...
```
**Say:** each line sends one URL family to one file in `routes/`. The route files
hold no logic; the logic is in `controllers/`. That is why Task 1 asked to move it.

```js
app.use(notFound);
app.use(errorHandler);
```
**Say:** these two are last on purpose. Express reaches them only when no route
answered, or when a controller called `next(err)`. They guarantee that every
request gets an answer. This is the real cure for the "page keeps loading" report.

---

## 3. config/db.js

```js
const pool = mysql.createPool({ ... });
```
**Say:** one pool for the whole server. A pool reuses connections instead of
opening a new one per request. On a busy morning at 6 a.m. that matters.

```js
host: process.env.DB_HOST || 'localhost',
user: process.env.DB_USER || 'root',
```
**Say:** all five values come from `.env`. Nothing to change when the project moves
to the live server; only the environment variables change.

```js
dateStrings: true,
```
**Say:** without this, MySQL sends a DATE as a JavaScript Date in UTC. A delivery
on `2026-10-01` can then appear as `2026-09-30` in East Africa. `dateStrings`
keeps it as the text `"2026-10-01"`, which is what the report and the portal show.

---

## 4. middleware/auth.js

### requireLogin

```js
const header = req.headers.authorization || '';
const [scheme, token] = header.split(' ');
```
**Say:** the token travels in a header that looks like `Bearer eyJhbGci...`.
This splits it into the word `Bearer` and the token.

```js
if (scheme !== 'Bearer' || !token) return res.status(401).json({...});
```
**Say:** no header or the wrong shape means the person is not logged in. `401`
is the code for "who are you?". This is the check that was missing on the old
`GET /api/deliveries`.

```js
const payload = jwt.verify(token, process.env.JWT_SECRET);
```
**Say:** `verify` does two jobs: it proves the token was signed with our secret, so
nobody can invent one, and it checks `exp`, so a token older than one hour fails.
If the token is edited by even one character this throws.

```js
req.user = { id: payload.sub ?? payload.id, role: payload.role, farmerNo: payload.farmerNo || null };
```
**Say:** the trusted facts from the token are attached to the request. The role and
the farmer number come from the **token**, not from the URL. That is why a farmer
cannot change the number in the address bar and see another farmer.

```js
catch (err) { return res.status(401)... }
```
**Say:** a bad or expired token gets a clear `401`, not a `500` and not a hang.

### requireRole

```js
function requireRole(...roles) {
  return (req, res, next) => { ... };
}
```
**Say:** this is a function that returns middleware, so a route can say
`requireRole('clerk', 'manager')`. `...roles` collects the names into an array.

```js
if (!roles.includes(req.user.role)) return res.status(403)...
```
**Say:** `403` is different from `401`. `401` means "I do not know you". `403`
means "I know you, and you may not do this." A farmer who tries to record a
delivery is logged in, so `403` is the honest answer.

### requireSelfOrRole

```js
const askedFor = String(req.params.farmerNo || '').toUpperCase();
if (roles.includes(req.user.role)) return next();
if (req.user.role === 'farmer' && req.user.farmerNo === askedFor) return next();
return res.status(403)...
```
**Say:** this is the privacy fix from Task 4. A clerk or manager passes at once. A
farmer passes only when the number in the URL equals the number inside his token.
F012 asking for F047 gets `403`. `toUpperCase()` stops `f047` from slipping past.

---

## 5. middleware/errorHandler.js

```js
function notFound(req, res) { res.status(404).json({ error: `Route ${req.method} ...` }); }
```
**Say:** an address that does not exist gets `404` in JSON, not the default HTML
page. A phone app can then read the error.

```js
if (err.code === 'LIMIT_FILE_SIZE') return res.status(413)...
```
**Say:** multer reports an oversized upload with its own code. This turns it into
`413 Payload Too Large` with a sentence a clerk understands.

```js
const status = err.status || 500;
res.status(status).json({ error: err.message || 'Something went wrong on the server' });
```
**Say:** an error that carries its own status keeps it (the upload filter sets
`400`). Anything else is `500`, because the fault is on the server. `next(err)` in
every controller ends up here, so no request is left open.

---

## 6. middleware/upload.js

```js
const ALLOWED_TYPES = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' };
```
**Say:** an object used as a lookup table. The key is the type we accept, the value
is the extension **we** choose. The user's own extension is never used.

```js
filename: (req, file, cb) => {
  const ext = ALLOWED_TYPES[file.mimetype] || '.bin';
  const newName = `certificate-c${req.params.centreId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  cb(null, newName);
}
```
**Say:** every saved file gets a new name: centre, time, six random bytes, our
extension. `Date.now()` stops one month's file from replacing another.
`randomBytes(6)` stops two uploads in the same millisecond from colliding. The
name can never contain `../`, so a file cannot be written outside `uploads/`.

```js
limits: { fileSize: 2 * 1024 * 1024 },
```
**Say:** 2 MB. Multer counts the bytes while the file arrives, so a huge file is
stopped early and never fills the disk.

```js
fileFilter: (req, file, cb) => {
  if (!ALLOWED_TYPES[file.mimetype]) { const err = new Error('Only PDF, JPG and PNG...'); err.status = 400; return cb(err); }
  file.originalname = path.basename(file.originalname);
  return cb(null, true);
}
```
**Say:** the filter refuses anything else with `400`. `path.basename` cuts any
folder part from the name before it is stored, so `../../.env` becomes `.env`
and is only kept as a label. The honest limit: `file.mimetype` is still the type
the sender claims, so a real system must also read the first bytes of the file.

---

## 7. routes/*.js

A route file has one job: map URL and method to a function. Nothing else.

```js
const router = express.Router();
router.get('/', requireLogin, listDeliveries);
```
**Say:** `express.Router()` is a small Express app for one URL family. The guards
run left to right: login first, then the role, then the controller. A request that
fails a guard never reaches the controller.

```js
const clerkOrManager = [requireLogin, requireRole('clerk', 'manager')];
router.get('/', ...clerkOrManager, listDeliveries);
```
**Say:** the array is written once instead of four times. `...` spreads it back
into separate arguments. If the rule changes, one line changes.

```js
router.post('/register', register);
router.post('/login', login);
```
**Say:** these two are the only routes without `requireLogin`, because you cannot
send a token before you have one.

```js
router.get('/:farmerNo', requireLogin, requireSelfOrRole('clerk', 'manager'), farmerPayments);
```
**Say:** `:farmerNo` is a named part of the URL. `/api/payments/F012` puts `F012`
in `req.params.farmerNo`, which is the value `requireSelfOrRole` compares with the
token.

---

## 8. controllers/authController.js

### register

```js
if (!/^0\d{9}$/.test(String(phone))) return res.status(400)...
```
**Say:** a Nairobi mobile number is 10 digits and starts with 0. The regex is the
cheapest place to stop nonsense before it reaches the database.

```js
if (String(password).length < 8) return res.status(400)...
```
**Say:** a minimum length. Short passwords are the first thing a thief tries.

```js
if (role === 'farmer' && !farmerNo) ... if (role !== 'farmer' && farmerNo) ...
```
**Say:** a farmer login must point at a farmer, so the portal knows whose milk to
show. A clerk has no farmer record, so a `farmerNo` on a clerk is a mistake and is
refused.

```js
const passwordHash = await bcrypt.hash(String(password), 10);
```
**Say:** this is the fix for problem 2. bcrypt adds a random salt, then hashes the
password 2^10 times. The salt is different every time, so two farmers with the
same password get different hashes. The stored value cannot be turned back into
the password.

```js
await pool.query('INSERT INTO users (phone, password_hash, role, farmer_no) VALUES (?, ?, ?, ?)', [...]);
```
**Say:** only the hash is saved. The `?` marks are placeholders; `mysql2` sends the
values separately and escapes them, so a value can never become SQL.

```js
if (err.code === 'ER_DUP_ENTRY') return res.status(409)...
```
**Say:** the table has `UNIQUE` on phone. A second registration gets `409 Conflict`
with a sentence, not a `500`.

### login

```js
const [rows] = await pool.query('SELECT ... WHERE phone = ?', [phone]);
```
**Say:** this is the exact fix for the SQL injection from Task 4(a). The old code
joined the phone into the string with `+`, so `x' OR role='manager' --` changed
the meaning of the query. With `?` the value is only ever a value. I tested the
same input on the new route: `401`.

```js
const sameMessage = { error: 'Wrong phone number or password' };
if (rows.length === 0) return res.status(401).json(sameMessage);
const passwordOk = await bcrypt.compare(String(password), user.password_hash);
if (!passwordOk) return res.status(401).json(sameMessage);
```
**Say:** both failures give the same words. If "no such phone" answered
differently, anyone could test phone numbers until they found which farmers use
MaziwaHub.

```js
const token = jwt.sign({ sub: user.user_id, role: user.role, farmerNo: user.farmer_no }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' });
```
**Say:** three facts are inside the token: who you are, your role, and your farmer
number. The secret comes from `.env`, and `1h` means the token dies after one hour.
The old code used `'12345'` and no expiry.

```js
user: { user_id, phone, role, farmer_no }
```
**Say:** the answer lists fields by hand. `rows[0]` would have sent
`password_hash` to the browser, which was the fourth old problem.

---

## 9. controllers/deliveryController.js

### normaliseFarmerNo

```js
if (/^\d+$/.test(text)) return `F${text.padStart(3, '0')}`;
```
**Say:** Task 1 used `farmerId: 12`; the database uses `F012`. This accepts a
number and turns it into the database form, so the old Postman requests still work.
`padStart` gives `012`, not `12`.

### listDeliveries

```js
FROM deliveries d
JOIN farmers f ON f.farmer_no = d.farmer_no
JOIN centres c ON c.centre_id = d.centre_id
```
**Say:** the delivery row holds only numbers, so the names come from the other two
tables. This is what the three-table design buys: a farmer's name is written once,
in `farmers`.

### createDelivery - the important one

```js
if (body.litres === undefined || ... ) return res.status(400)
if (Number.isNaN(litres) || litres <= 0) return res.status(400)
```
**Say:** this is the `else` that the old code did not have. Every path now returns.
- empty → `400` "litres is required"
- text like "abc" → `400` "must be a number"
- `-5` → `400` "must be greater than zero"

The old code answered nothing at all, so the browser waited forever.

```js
const [farmers] = await pool.query('SELECT ... JOIN centres ... WHERE f.farmer_no = ?', [farmerNo]);
if (farmers.length === 0) return res.status(404).json({ error: `Farmer ${farmerNo} does not exist` });
```
**Say:** a delivery for a farmer who does not exist would break the foreign key.
We check first and answer `404`, which also stops the `500` that a raw SQL error
would give.

```js
const rate = Number(body.rate || farmer.rate_per_litre);
```
**Say:** the rate comes from the centre: Kimilili 52, Chwele 50. The clerk does not
type money. That is why the amount cannot disagree with the rate.

```js
await conn.beginTransaction();
const [[{ maxId }]] = await conn.query('SELECT COALESCE(MAX(delivery_id), 0) AS maxId FROM deliveries FOR UPDATE');
const deliveryNo = `D${String(maxId + 1).padStart(3, '0')}`;
```
**Say:** the delivery number is `D` plus the next id. `FOR UPDATE` locks the rows
for this transaction, so if two clerks save at the same second, the second one
waits and gets the next number. Without it both would build `D006` and one save
would fail.

```js
await conn.commit();
```
**Say:** the insert becomes permanent. If anything above throws, the `catch` calls
`rollback()` and the half-done work is undone.

```js
res.status(201).json({ message: 'Delivery saved', delivery: {...} });
```
**Say:** `201 Created` because a new record exists. The body also returns the new
`delivery_no` and the `amount`, so the page can show it without a second request.
The old code sent the plain text "Saved" with `200`.

### updateDelivery (PATCH)

```js
const [result] = await pool.query('UPDATE deliveries SET litres = ? WHERE delivery_id = ?', [litres, id]);
if (result.affectedRows === 0) { const [check] = ...; if (check.length === 0) return res.status(404)... }
```
**Say:** `affectedRows` is 0 in two very different cases: the row does not exist,
or the value is the same as before. So a 0 is not enough; we look again. Only a
missing row gets `404`. The `amount` column is generated, so MySQL recalculates it
after this `UPDATE`; we never write it.

### deleteDelivery

```js
if (result.affectedRows === 0) return res.status(404)...
res.status(204).end();
```
**Say:** `204 No Content`: it worked and there is nothing to send back. `.end()`
closes the answer without a body.

---

## 10. controllers/farmerController.js

```js
const page = Math.max(1, parseInt(req.query.page, 10) || 1);
const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));
const offset = (page - 1) * limit;
```
**Say:** three lines of safety around user input.
- `page=0` or `page=-3` becomes 1 (`Math.max`).
- `limit=1000` becomes 50 (`Math.min`), so nobody can ask for the whole table.
- not a number → `|| 1` and `|| 5` give the defaults.
- `offset` is how many rows to skip: page 2 with limit 5 skips 5.

```js
SELECT COUNT(*) AS total FROM deliveries WHERE farmer_no = ?
```
**Say:** the page needs the total to say "page 1 of 2" and to know when to disable
Next. The rows query alone cannot tell you that.

```js
LIMIT ? OFFSET ?
```
**Say:** the database returns only the rows for this page. Five rows per request is
light on a farmer's phone data bundle.

```js
res.status(200).json({ farmer_no, full_name, page, limit, total, totalPages, deliveries: rows });
```
**Say:** `totalPages` is worked out on the server so the page does not do the sum.
`Math.max(1, ...)` means an empty list still says "page 1 of 1", never "page 1 of 0".

---

## 11. controllers/reportController.js

```js
const month = req.query.month || '2026-10';
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400)...
```
**Say:** the report defaults to October 2026, the month in the case study.
`?month=2026-11` changes it. The regex refuses `october`, which would otherwise
become a broken date.

```js
const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
```
**Say:** day 0 of the next month is the last day of this month. That gives 31 for
October and 28 for February, without a list of month lengths.

```js
WHERE d.delivery_date >= ? AND d.delivery_date < DATE_ADD(?, INTERVAL 1 MONTH)
```
**Say:** `>=` the first and `<` the first of the next month. This is safer than
`BETWEEN`, which would drop a delivery saved at 10:00 on the last day if the column
ever became a date and time. The database does the month arithmetic, so a leap
year is not our problem.

```js
GROUP BY d.farmer_no, f.full_name
```
**Say:** one line per farmer, with `SUM(litres)` and `SUM(amount)`. F012's three
deliveries become 57 litres and 2944 shillings. That is the figure paid by mobile
money.

---

## 12. controllers/paymentController.js

```js
SELECT DATE_FORMAT(d.delivery_date, '%Y-%m') AS month, COUNT(*), SUM(d.litres), SUM(d.amount)
FROM deliveries d WHERE d.farmer_no = ?
GROUP BY DATE_FORMAT(d.delivery_date, '%Y-%m')
```
**Say:** this is a farmer's payment history, one line per month. `DATE_FORMAT`
turns the date into `2026-10`, so October is one group. A farmer sees "October:
57 litres, 2944 shillings", which is what he can check against his phone.

Access is decided **before** this function runs, by `requireSelfOrRole`. The
controller does not ask who is calling, because the middleware already did.

---

## 13. controllers/certificateController.js

```js
const [centres] = await pool.query('SELECT ... WHERE centre_id = ?', [centreId]);
if (centres.length === 0) return res.status(404)...
```
**Say:** the centre must exist, or the certificate has nowhere to belong.

```js
if (!req.file) return res.status(400).json({ error: 'Attach a file in the field named certificate' });
```
**Say:** a POST with no file is a mistake by the clerk, so `400` with the field name
to use.

```js
res.status(201).json({ message, centre, file: { original_name, saved_name, size_bytes, type, path } });
```
**Say:** `201` because a new stored file exists. We show `original_name` back to the
clerk so he can see what he sent, and `saved_name` so the office can find the file
on disk. The two names are different on purpose.

---

## 14. db/schema.sql

```sql
CREATE DATABASE IF NOT EXISTS maziwahub CHARACTER SET utf8mb4 ...
```
**Say:** `utf8mb4` stores every character, including names with accents or
characters from other languages.

```sql
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS deliveries; ... 
SET FOREIGN_KEY_CHECKS = 1;
```
**Say:** the tables are dropped child first, and the checks are off during the
drop. With them on, MySQL would refuse to drop `farmers` while `deliveries` still
points at it. The script can then be run again on any machine.

```sql
centre_id INT AUTO_INCREMENT PRIMARY KEY
```
**Say:** the database makes the id, so two clerks cannot pick the same one.

```sql
phone CHAR(10) NOT NULL UNIQUE
```
**Say:** this is the fix for F012 having two phone numbers. `UNIQUE` means the
database itself refuses a second farmer with `0700000111`. I tested it:
`ERROR 1062 Duplicate entry '0700000111'`.

```sql
CONSTRAINT fk_farmers_centre FOREIGN KEY (centre_id) REFERENCES centres (centre_id)
```
**Say:** a farmer must belong to a real centre. The database enforces it, not only
the code, so a bug in the API cannot create an orphan.

```sql
amount DECIMAL(10,2) GENERATED ALWAYS AS (litres * rate) STORED
```
**Say:** the amount is not typed by anyone. MySQL works it out from litres and
rate and stores the result. A wrong amount is impossible. `DECIMAL` is used for
money because it has no rounding error like a float.

```sql
CONSTRAINT chk_litres_positive CHECK (litres > 0)
```
**Say:** the rule from Task 2(b). `0` and `-5` are refused by the database as well
as by the API. Two locks on one door, and the second one cannot be bypassed by a
script.

---

## 15. db/seed.sql

```sql
CREATE TABLE ... INSERT INTO centres (centre_name, rate_per_litre) VALUES ('Kimilili', 52.00), ('Chwele', 50.00);
```
**Say:** the two centres with their rates, taken from the old flat table.

```sql
INSERT INTO farmers (farmer_no, full_name, phone, centre_id) VALUES ('F012', 'Wafula Simiyu', '0700000111', 1), ...
```
**Say:** F012 appears **once**. The second phone number from the paper
(`0700999888`) is dropped, because the new design keeps one phone per farmer.

```sql
('D003', 'F012', (SELECT centre_id FROM centres WHERE centre_name = 'Chwele'), ...)
```
**Say:** the centre is looked up by name instead of hard-coding id 2. If the ids
change, the script still works.

```sql
SET FOREIGN_KEY_CHECKS = 0; TRUNCATE TABLE deliveries; ...
```
**Say:** the script can be run again without duplicate-key errors. That matters
when a test or a demo has added rows.

---

## 16. db/users.sql

```sql
password_hash VARCHAR(60) NOT NULL
```
**Say:** 60 is the exact length of a bcrypt hash. There is no column for a readable
password, so a readable password cannot be saved by accident.

```sql
role ENUM('farmer','clerk','manager') NOT NULL
```
**Say:** the database accepts only these three words. A typo like `manger` is
refused at the table, not discovered later in a report.

```sql
farmer_no VARCHAR(10) NULL,
FOREIGN KEY (farmer_no) REFERENCES farmers (farmer_no)
```
**Say:** a farmer login is tied to a farmer record, so the token can carry the
farmer number. A clerk's value is `NULL`.

```sql
CONSTRAINT chk_farmer_login CHECK ((role='farmer' AND farmer_no IS NOT NULL) OR (role<>'farmer' AND farmer_no IS NULL))
```
**Say:** this stops a half-made account: a farmer login with no farmer, or a clerk
carrying a farmer number. The rule is enforced by the database, so any future
program that writes to this table obeys it.

---

## 17. db/reports.sql

```sql
FROM farmers f JOIN deliveries d ON d.farmer_no = f.farmer_no
WHERE d.delivery_date >= '2026-10-01' AND d.delivery_date < '2026-11-01'
GROUP BY f.farmer_no, f.full_name
```
**Say:** report 1, the money per farmer for October 2026. `JOIN` brings the name
from `farmers`; the amounts are already stored in `deliveries`.

```sql
FROM centres c LEFT JOIN deliveries d ON d.centre_id = c.centre_id
GROUP BY c.centre_id, c.centre_name
```
**Say:** report 2, deliveries per centre. `LEFT JOIN` keeps a centre with no
deliveries in the answer, showing `0`. An inner `JOIN` would hide it, and the
manager would think the centre had closed.

---

## 18. public/index.html

```html
<meta name="viewport" content="width=device-width, initial-scale=1" />
```
**Say:** farmers use a phone, so the page must fit a small screen.

```html
<input id="farmerNo" value="F012" /> <input id="token" ... />
```
**Say:** the farmer number and the token. The token field exists because the
portal has no login form of its own yet; the clerk passes the token on. (Login
exists at `/api/auth/login`; the same page could call it and hide this box.)

```html
<table><thead>...<tbody id="rows">
```
**Say:** the table is empty in the file. JavaScript fills the body after the fetch,
so the page does not need to reload.

```html
<button id="prevBtn" disabled>Previous</button> <button id="nextBtn" disabled>Next</button>
```
**Say:** both start disabled. They are turned on only after the first answer, when
the page knows how many pages exist.

```css
.table-wrap { overflow-x: auto; }
```
**Say:** five columns do not fit a narrow phone. This lets the table scroll inside
its box instead of pushing the whole page sideways.

---

## 19. public/app.js

```js
const API = 'http://localhost:3000';
```
**Say:** the page runs on 5500, the API on 3000. Different ports are different
origins for the browser, which is exactly the CORS case from Task 3.

```js
const url = `${API}/api/farmers/${encodeURIComponent(farmerNo)}/deliveries?page=${page}&limit=${limit}`;
```
**Say:** `?page=` and `?limit=` are the two values the API reads. `encodeURIComponent`
protects the URL if someone types a strange character in the box.

```js
const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
```
**Say:** `fetch` sends the request. The `Authorization` header carries the token,
which is why the browser first sends an `OPTIONS` preflight request. Before the
`cors()` fix, that preflight came back without `Access-Control-Allow-Origin`, and
the browser blocked the answer. The page cannot bypass that rule; only the server
can allow it.

```js
if (!response.ok) { showMessage(data.error || `The server answered ${response.status}.`, 'error'); ... }
```
**Say:** `fetch` does not throw on `401` or `404`. It only throws when the network
fails. So we look at `response.ok` and show the server's own message.

```js
rowsBody.innerHTML = data.deliveries.map((d) => `...`).join('');
```
**Say:** one table row per delivery. `toFixed(2)` shows litres as `25.00`, and
`formatMoney` shows `1,300.00` with a thousands comma.

```js
prevBtn.disabled = data.page <= 1;
nextBtn.disabled = data.page >= totalPages;
```
**Say:** the buttons switch off at the ends, so the farmer cannot ask for page 0 or
page 99. The server would answer anyway, but the page should not invite a mistake.

```js
catch (err) { showMessage(`Could not reach the server. ${err.message}`, 'error'); }
```
**Say:** a CORS block lands here with the vague "Failed to fetch". That is why the
message says "could not reach" and not "the server is down".

---

## 20. tests/deliveries.test.js

```js
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-jest';
```
**Say:** this line runs first, before `app.js` is loaded. `dotenv` never overwrites
a value that already exists, so the tests sign with a known secret. If `.env` is
missing, they still work.

```js
const request = require('supertest');
const { createApp } = require('../app');
const app = createApp();
```
**Say:** Supertest sends a real HTTP request to `app` without opening a port. The
whole chain runs: JSON parser, CORS, guards, controller, database.

```js
const token = jwt.sign({ sub: 3, role: 'clerk' }, process.env.JWT_SECRET, { expiresIn: '1h' });
```
**Say:** a clerk token, built the same way the login route builds it. The tests
test the delivery route, not the login route, so they do not have to log in.

```js
const TEST_DATE = '2027-01-15';
```
**Say:** far from October 2026. Running the tests must not change a real report or
a payout.

```js
afterAll(async () => { await pool.query('DELETE FROM deliveries WHERE delivery_id IN (?)', [insertedIds]); await pool.end(); });
```
**Say:** the test deletes its own rows. `IN (?)` with an array is `mysql2`'s array
expansion. `pool.end()` closes the connections, or Jest would hang.

```js
expect(res.status).toBe(201);
expect(res.body.delivery.amount).toBe(1040);
```
**Say:** `expect` is the check. `20 x 52 = 1040` proves the rate and the
multiplication together. If the rate logic broke, this line fails before a farmer
is paid the wrong money.

```js
expect(res.status).toBe(401);
expect(res.body.error).toMatch(/log in/i);
```
**Say:** `toMatch` with a regex checks the sentence without demanding the exact
words. A small wording change does not break the test, but a missing login check
does.

---

## 21. demo/legacy-app.js and demo/legacy-login.js

```js
app.get('/api/deliveries', (req, res) => { res.json(deliveries); });
app.use(express.json());
app.use(requireLogin);
```
**Say:** the old order. Express runs middleware top to bottom, so the `GET` route
was declared before `requireLogin` and never reached it. The list was public. My
test: `200 []` with no token.

```js
if (litres > 0) { deliveries.push(...); res.send('Saved'); }
```
**Say:** no `else`, so `-5` reached no `res` call and the request never closed.
`res.send` also sends `200`, not `201`. My test: curl gave up after 5 seconds.

```js
"SELECT * FROM legacy_users WHERE phone = '" + phone + "' AND password = '" + password + "'"
```
**Say:** the injection. The phone is pasted into the command, so the input becomes
part of the SQL. I logged in as the manager with `x' OR role='manager' -- ` and no
password.

```js
const token = jwt.sign({ id: rows[0].id }, '12345');
```
**Say:** the secret is in the code and there is no `expiresIn`, so a token lasts
forever and anyone who reads the repository can sign one.

`demo/legacy-token.js` makes a token with that old secret, so the old app can be
tested. `legacy-login.js` uses a separate table, `legacy_users`, so the real users
table is never touched.

---

## 22. scripts/make-token.js

```js
jwt.sign({ sub: id, role, farmerNo }, process.env.JWT_SECRET, { expiresIn: '1h' });
```
**Say:** a shortcut for testing by hand, not part of the app. `node
scripts/make-token.js 2 farmer F012` gives a farmer token. Every real token comes
from `/api/auth/login`.

---

## 23. .env.example, .gitignore, render.yaml

`.env.example` lists every variable the app reads, with safe placeholder values.
Say: **"This file is a template. The real `.env` holds the password and the secret
and is never pushed."**

`.gitignore` has `node_modules/`, `.env`, `uploads/`, `coverage/`, `*.log`.
Say: **"`.env` because it holds secrets. `node_modules/` because it is 40 MB of
downloaded code that `npm install` rebuilds. `uploads/` because certificates are
data, not source."**

`render.yaml` has `buildCommand: npm install`, `startCommand: node server.js`,
`healthCheckPath: /health`, and the variables with `sync: false`.
Say: **"`sync: false` tells Render to ask for the value in the dashboard and to
keep it out of the repository."**

---

## 24. The five documents

- `docs/task-1.md` - the save diagram, the three old requests with their faults,
  and the three new requests.
- `docs/task-2.md` - the two problems, the ERD, the `CREATE TABLE`s, the five rows,
  both reports.
- `docs/task-3.md` - the endpoint table, the status code table, the portal, the
  CORS error and its fix.
- `docs/task-4.md` - the four security problems with real proof, the new
  register/login, the role table, the `403` proof.
- `docs/task-5.md` - the five tests, the uploads, `.gitignore`, the live steps.

---

## Questions you are likely to get, and short answers

**Why `201` and not `200`?** `200` means "fine, here is the answer". `201` means
"a new thing was created", and the answer includes its address. A delivery number
is a new thing.

**Why `401` for a farmer and `403` for a farmer who tries another farmer's
payments?** `401` is "I do not know who you are". `403` is "I know you, and this
is not yours".

**Why not keep the amount and drop the extra tables?** Then the amount can
disagree with litres times rate, and F012's phone can be two values again. The
database enforces the truth when the data is split. `GENERATED` makes the amount
always correct.

**Why `PATCH` and not `PUT`?** `PUT` replaces the whole record. The clerk changes
one field. With `PUT` a forgotten field would be wiped, and the record is money.

**Why is the farmer number taken from the token?** The URL is written by the user.
The token is signed by the server. Only one of the two can be trusted.

**Why does the page need CORS if the API works in Postman?** Postman is not a
browser and has no same-origin rule. The browser asks the server for permission
and hides the answer without it. The server was fine; the browser refused to hand
it to the page.

**Why not trust the uploaded file name?** The name is written by the sender. It
can contain `../` to escape the folder, it can end in `.php` while looking like an
image, and two centres can send the same name and overwrite each other. We give
every file our own random name.

**Why not put `.env` on GitHub if the repo is private?** Private today, public
tomorrow, and old commits stay readable. The secret must never enter the history.

**What does `next(err)` do?** It stops the current function and hands the error to
`errorHandler`. That is how `500` is produced and how the "endless loading" bug
cannot come back: every path ends with a `res` call or a `next`.

**Why `DECIMAL` for litres and money?** `FLOAT` cannot store 0.1 exactly, so sums
of many deliveries drift by a few cents. `DECIMAL` stores the exact digits.
