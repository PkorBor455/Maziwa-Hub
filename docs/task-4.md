# Task 4 - Login and Access Control (6 marks)

## (a) Four security problems in the old login code

The old code is kept as `demo/legacy-login.js`. It uses its own copy table
`legacy_users`, so the real `users` table is never touched while testing.

```js
app.post('/api/login', async (req, res) => {
  const { phone, password } = req.body;
  const [rows] = await db.query(
    "SELECT * FROM users WHERE phone = '" + phone +
    "' AND password = '" + password + "'");
  if (rows.length > 0) {
    const token = jwt.sign({ id: rows[0].id }, '12345');
    res.json({ token: token, user: rows[0] });
  } else {
    res.status(401).json({ error: 'Wrong phone or password' });
  }
});
```

### Problem 1 - SQL injection (the phone is pasted into the SQL text)

The phone value is joined to the SQL string with `+`. Anything the person types
becomes part of the command. If someone types

```
phone:    x' OR role='manager' -- 
password: anything
```

the database receives and runs:

```sql
SELECT * FROM legacy_users WHERE phone = 'x' OR role='manager' -- ' AND password = 'anything'
```

`-- ` comments out the password test, so the query returns the manager row and
the server signs a token for the manager. Tested on my own copy:

```
=== injection that returns the MANAGER first ===
{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
 "user":{"id":3,"name":"Achieng Manager","phone":"0722222222",
         "password":"managerpass1","role":"manager"}}
```

**What could go wrong for the cooperative:** a stranger with no account becomes
the manager. He can approve the monthly payout for 3,200 farmers, change delivery
records, or read every farmer's payments. He does not need to guess one password.

### Problem 2 - Passwords are stored and compared as plain text

`password` is a normal column and the query compares it directly, so any person
with access to the database, a backup file, or a printed report can read every
password. Real bank of the old table:

```
+----+-----------------+------------+--------------+---------+
| id | name            | phone      | password     | role    |
+----+-----------------+------------+--------------+---------+
|  1 | Wafula Simiyu   | 0700000111 | maziwa1234   | farmer  |
|  2 | Naliaka Wekesa  | 0700000222 | maziwa1234   | farmer  |
|  3 | Achieng Manager | 0722222222 | managerpass1 | manager |
+----+-----------------+------------+--------------+---------+
```

**What could go wrong:** a stolen backup gives the thief the manager's password
in clear text. Farmers often reuse the same password on mobile money and on other
services, so one leaked file can expose money, not only milk records.

### Problem 3 - The token secret is written in the code and the token never expires

`jwt.sign({ id: rows[0].id }, '12345')` uses `12345` as the signing key, and no
`expiresIn` is given. The source code is in a shared GitHub repository, so the
secret is public. A token also stays valid forever.

```
payload: {"id":1,"iat":1797177457}          <- no "exp" field
verified with 12345: true                    <- anybody who read the code can sign this
```

**What could go wrong:** anyone who can read the repository can create their own
token for user id 1 (or 3, the manager) and use the API forever, even after the
password is changed. There is no way to log a stolen token out.

### Problem 4 - The login answer includes the whole user row, password included

`res.json({ token: token, user: rows[0] })` sends `rows[0]`, which is `SELECT *`,
so the password travels to the browser:

```
{"token":"...","user":{"id":1,"name":"Wafula Simiyu","phone":"0700000111",
                       "password":"maziwa1234","role":"farmer"}}
```

**What could go wrong:** the password appears in the browser, in the network tab,
in proxy logs and in any screenshot the clerk takes. Also, the token only carries
`id`: no role, so the server cannot tell a farmer from a manager and cannot
refuse anything by role.

(Five more small faults for the record: no check on the length or shape of the
input, the same SQL runs on every request with no limit on attempts, there is no
way to register a new clerk, a farmer can log in with a phone that belongs to a
different farmer, and there is no rule that a farmer login belongs to a farmer.)

## (b) The new register and login routes

Files: `controllers/authController.js`, `routes/auth.js`, `db/users.sql`.

| Old fault | Fix in the new code |
|---|---|
| SQL injection | `pool.query('... WHERE phone = ?', [phone])` - placeholders. The value can never change the statement. |
| Plain text password | `bcrypt.hash(password, 10)` before `INSERT`; `bcrypt.compare()` at login. The database stores only the hash. |
| Secret in code, no expiry | `jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN })` from `.env`, `1h`. |
| Whole row returned | The answer sends `user_id, phone, role, farmer_no` only. `password_hash` never leaves the server. |
| No role in the token | The payload is `{ sub, role, farmerNo }`, so the server can refuse a request by role. |
| Same message for every failure | "Wrong phone number or password" for both cases, so nobody can find out which phones have accounts. |

The `users` table (`db/users.sql`) also has rules of its own:

```sql
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  phone         CHAR(10)     NOT NULL UNIQUE,
  password_hash VARCHAR(60)  NOT NULL,
  role          ENUM('farmer','clerk','manager') NOT NULL,
  farmer_no     VARCHAR(10)  NULL,
  ...
  CONSTRAINT chk_farmer_login CHECK (
    (role = 'farmer' AND farmer_no IS NOT NULL) OR
    (role <> 'farmer' AND farmer_no IS NULL)
  )
) ENGINE = InnoDB;
```

Registration rules: phone must be 10 digits starting with 0, password at least 8
characters, role must be farmer, clerk or manager, a farmer login must point at a
farmer that exists, and a phone can be registered once.

### Proof that passwords are no longer readable (MySQL)

```
mysql> SELECT user_id, phone, password_hash, role, farmer_no FROM users;
+---------+------------+--------------------------------------------------------------+---------+-----------+
| user_id | phone      | password_hash                                                | role    | farmer_no |
+---------+------------+--------------------------------------------------------------+---------+-----------+
|       1 | 0700000111 | $2b$10$Aoa3ZV2HreMoCxW.3YuAmOaXpJwejWRkCIfR85zIiPZa2XzTr5f0i | farmer  | F012      |
|       2 | 0700000222 | $2b$10$cXGi5UcB3VuA4ymnfkDieOKwpXb1CV9egUg09fdvu4/ryUW.NeQSy | farmer  | F047      |
|       3 | 0711111111 | $2b$10$JatYFU9iEu3bGVedP2KofOoUGSnQNNfMcq/0HDtVAhVpwgxJt3LbK | clerk   | NULL      |
|       4 | 0722222222 | $2b$10$msQCft6KOB.nFwAz6PoYr.U7bvRmS6Pxm4itJpTynjBpJl14yk2T. | manager | NULL      |
+---------+------------+--------------------------------------------------------------+---------+-----------+
```

Every hash starts with `$2b$10$`: `2b` is the bcrypt format and `10` is the work
factor. Two farmers with the same password (`maziwa1234`) have different hashes,
because bcrypt adds a random salt.

### Proof the routes behave

```
POST /api/auth/register {"phone":"0700000111","password":"maziwa1234","role":"farmer","farmerNo":"F012"}
-> 201 Created {"message":"User registered","user":{"user_id":1,"phone":"0700000111","role":"farmer","farmer_no":"F012"}}

POST /api/auth/register (same phone again)
-> 409 Conflict {"error":"That phone number is already registered"}

POST /api/auth/register {"password":"abc", ...}
-> 400 Bad Request {"error":"password must be at least 8 characters"}

POST /api/auth/register {"role":"farmer","farmerNo":"F999", ...}
-> 404 Not Found {"error":"Farmer F999 does not exist"}

POST /api/auth/login {"phone":"0700000111","password":"maziwa1234"}
-> 200 OK {"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...","expiresIn":"1h",
           "user":{"user_id":1,"phone":"0700000111","role":"farmer","farmer_no":"F012"}}

POST /api/auth/login {"phone":"0700000111","password":"wrongpass"}
-> 401 Unauthorized {"error":"Wrong phone number or password"}

POST /api/auth/login {"phone":"' OR '1'='1' -- ","password":"x"}
-> 401 Unauthorized {"error":"Wrong phone number or password"}     <- the old attack now fails
```

The new token payload, read from the token itself:

```json
{"sub":1,"role":"farmer","farmerNo":"F012","iat":1797177312,"exp":1797180912}
```

`exp - iat = 3600` seconds, so the token dies after one hour, and the secret comes
from `.env` (`JWT_SECRET`), which is in `.gitignore`.

## (c) Roles and middleware

| Action | Farmer | Clerk | Manager |
|---|---|---|---|
| View own payments | **Yes** | No | Yes |
| View any farmer's payments | No | **Yes** | **Yes** |
| Record a delivery | No | **Yes** | **Yes** |
| Approve the monthly payout | No | No | **Yes** |

Why: a farmer must see his own money and nothing else. A clerk writes deliveries
all morning and may need a farmer's figures at the desk. Only the manager decides
that the month is correct and releases the mobile-money payout, so a clerk cannot
approve it and a farmer certainly cannot.

The rules are enforced in `middleware/auth.js`:

```js
// Only these roles may continue. 403 = "I know who you are, but you may not do this".
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `This action is only for: ${roles.join(', ')}.` });
    }
    return next();
  };
}

// A farmer may only read his or her own records. Clerks and managers may read any.
function requireSelfOrRole(...roles) {
  return (req, res, next) => {
    const askedFor = String(req.params.farmerNo || '').toUpperCase();
    if (roles.includes(req.user.role)) return next();
    if (req.user.role === 'farmer' && req.user.farmerNo === askedFor) return next();
    return res.status(403).json({ error: 'You may only see your own records.' });
  };
}
```

Where they are used:

| Route | Guard |
|---|---|
| `POST /api/deliveries`, `PATCH`, `DELETE` | `requireLogin, requireRole('clerk', 'manager')` |
| `GET /api/farmers/:farmerNo/deliveries` | `requireLogin, requireSelfOrRole('clerk', 'manager')` |
| `GET /api/payments/:farmerNo` | `requireLogin, requireSelfOrRole('clerk', 'manager')` |
| `POST /api/payouts/approve` | `requireLogin, requireRole('manager')` |
| `GET /api/reports/farmer-totals` | `requireLogin, requireRole('clerk', 'manager')` |

The farmer's own farmer number comes from the **token**, not from the URL. That is
the whole point: F012 can change the number in the web address as much as he likes,
but the server compares it with `req.user.farmerNo` inside his token.

### Proof in Postman (real output)

```
GET /api/payments/F012   as farmer F012  -> 200 OK
{"farmer_no":"F012","full_name":"Wafula Simiyu",
 "payments":[{"month":"2026-10","deliveries":3,"total_litres":"57.00","total_amount":"2944.00"}]}

GET /api/payments/F047   as farmer F012  -> 403 Forbidden
{"error":"You may only see your own records."}

GET /api/payments/F047   as farmer F047  -> 200 OK  (his own, allowed)
{"farmer_no":"F047","full_name":"Naliaka Wekesa",
 "payments":[{"month":"2026-10","deliveries":1,"total_litres":"18.00","total_amount":"936.00"}]}

GET /api/payments/F047   as clerk        -> 200 OK  (clerk may)
GET /api/payments/F012   as manager      -> 200 OK  (manager may)

POST /api/deliveries     as farmer F012  -> 403 Forbidden
{"error":"This action is only for: clerk, manager. Your role is farmer."}

POST /api/deliveries     as clerk        -> 201 Created

POST /api/payouts/approve as clerk       -> 403 Forbidden
{"error":"This action is only for: manager. Your role is clerk."}

POST /api/payouts/approve as manager     -> 200 OK
{"message":"Payout for 2026-10 approved","month":"2026-10","approved_by_user_id":4}

GET /api/farmers/F047/deliveries as F012 -> 403 Forbidden
{"error":"You may only see your own records."}
```

This proves the privacy problem from the case study is fixed: farmer F012 asks for
F047's payments by changing the number in the address, and gets `403` instead of
another farmer's money.

Screenshots to attach: Postman showing `403` for F012 asking for F047, `200` for
F047 asking for his own, and the MySQL window with the bcrypt hashes.
