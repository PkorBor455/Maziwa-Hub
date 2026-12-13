# Task 5 - Testing, Uploads and Deployment (6 marks)

## (a) Automated tests for POST /api/deliveries

File: `tests/deliveries.test.js`. Run with `npm test`.

The tests use Jest and Supertest. Supertest starts the Express app without opening
a port, sends a real HTTP request to it, and returns the answer for the test to
check. The app talks to the real `maziwahub` database, so the tests also catch
SQL and foreign-key mistakes. Every row the tests insert is deleted in `afterAll`.

```js
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../app');
const pool = require('../config/db');

const app = createApp();
const token = jwt.sign({ sub: 3, role: 'clerk', farmerNo: null }, process.env.JWT_SECRET, { expiresIn: '1h' });
```

| # | Test | What it checks |
|---|---|---|
| 1 | `saves a correct delivery and answers 201` | F012 with 20 litres gives `201`, `delivery_no`, `farmer_no: "F012"`, rate `52` and amount `1040` (20 x 52). |
| 2 | `rejects a missing litres value with 400` | A body without `litres` gives `400` and the message "litres is required and must be a number". |
| 3 | `rejects negative litres with 400` | 20 litres replaced by -5 gives `400` and "litres must be greater than zero". |
| 4 | `rejects a request without a token with 401` | No `Authorization` header gives `401`, so the delivery list and record routes are not public. |
| 5 | `rejects a farmer that does not exist with 404` | `F999` gives `404` and "Farmer F999 does not exist", instead of a broken foreign key. |

The test date is `2027-01-15`, far from October 2026, so running the tests does not
change the monthly reports or a farmer's payout.

### Real output: all tests passing

```
PASS tests/deliveries.test.js
  POST /api/deliveries
    √ saves a correct delivery and answers 201 (120 ms)
    √ rejects a missing litres value with 400 (9 ms)
    √ rejects negative litres with 400 (6 ms)
    √ rejects a request without a token with 401 (7 ms)
    √ rejects a farmer that does not exist with 404 (8 ms)

Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
Time:        1.912 s
```

### What a failing test would have told the group

- **Test 1 fails with `401` / `403`**: the journey from the token to the route is
  broken. The clerk could not record milk at all, so the whole cooperative would
  stop at 6 a.m.
- **Test 1 fails with `500`**: something is wrong with the database or the SQL, not
  with the clerk's data. The other four tests still pass, so the group knows where
  to look first.
- **Test 1 fails on `amount` (`1040` expected, something else returned)**: the rate
  or the multiplication is wrong. That is a money bug: 3,200 farmers would be paid
  the wrong amount.
- **Test 2 or 3 fails with `201`**: the validation was removed, or `0` and `-5`
  were accepted. That is the "saving hangs" problem coming back, or bad rows in
  the database.
- **Test 4 fails with `200`**: somebody protected only the `GET` route and left
  `POST` open, or moved `requireLogin` so it no longer runs before the route.
  This is the exact bug from Task 1(b).
- **Test 5 fails with `201`**: the farmer check was lost and a delivery is now
  attached to a farmer that does not exist, so nobody can be paid for it.

A failing test shows the fault **before** the group presents, and it shows it again
on the next run after a change, which is why the tests stay in the repository.

## (b) Monthly milk quality certificate upload

Files: `middleware/upload.js`, `controllers/certificateController.js`,
`routes/centres.js`. The route is `POST /api/centres/:centreId/certificate`, and the
form field is `certificate`.

```js
const ALLOWED_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED_TYPES[file.mimetype] || '.bin';
    const newName = `certificate-c${req.params.centreId}-${Date.now()}-${crypto
      .randomBytes(6).toString('hex')}${ext}`;
    cb(null, newName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },   // 2 MB
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES[file.mimetype]) {
      const err = new Error('Only PDF, JPG and PNG files are allowed');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});
```

Only a clerk or a manager may upload, and the centre must exist (`404` if not).
The file-size error is turned into `413 Payload Too Large` in
`middleware/errorHandler.js`.

### One accepted upload (real output)

```bash
curl -X POST http://localhost:3000/api/centres/1/certificate \
  -H "Authorization: Bearer <clerk token>" \
  -F "certificate=@cert-october.png;type=image/png"
```

```
HTTP/1.1 201 Created
{"message":"Certificate uploaded","centre":"Kimilili",
 "file":{"original_name":"cert-october.png",
         "saved_name":"certificate-c1-1797177973276-f4d4452eae82.png",
         "size_bytes":70,"type":"image/png",
         "path":"uploads\\certificate-c1-1797177973276-f4d4452eae82.png"}}
```

The name on disk is new: centre 1, the time, 6 random bytes, and `.png`.

### Two rejected uploads (real output)

```
# a text file
HTTP/1.1 400 Bad Request
{"error":"Only PDF, JPG and PNG files are allowed"}

# a 3 MB PNG (limit is 2 MB)
HTTP/1.1 100 Continue
HTTP/1.1 413 Payload Too Large
{"error":"File is larger than 2 MB"}
```

The rejected files are not written to `uploads/`. After the three attempts the
folder held only the accepted certificate:

```
uploads/
  certificate-c1-1797177973276-f4d4452eae82.png      (the accepted one)
```

### Why it is unsafe to trust the file name and type from the user

- **The name can contain a path.** A name like `../../.env` or `..\..\server.js`
  can make the server write outside `uploads/`, overwriting the project's own files.
  The server must take only the last part of the name, or better, ignore it.
- **The name can lie about the type.** `certificate.png` can be an `.exe`, a script
  or a zip. If the server runs or serves it later, that is a way into the machine.
  The extension in a name means nothing.
- **The type in the request is a claim.** `Content-Type: image/png` is a header the
  sender writes by hand; a real attacker types `image/png` while sending something
  else. The server must check the actual bytes (the file signature) - a PNG starts
  with `89 50 4E 47`, a PDF with `%PDF`, a JPEG with `FF D8 FF`.
- **The name can collide.** Two centres sending `certificate.pdf` overwrite each
  other, and the old certificate is lost. The cooperative needs every month kept.

What the code does about it: it accepts only the three types, gives every file a
new random name built by the server, uses an extension the server chose (not one
from the user's name), runs the upload only for a logged-in clerk or manager, and
saves nothing outside `UPLOAD_DIR`. Because the size limit is enforced while the
file is being received, a huge file is stopped early and never fills the disk.

For a production system, one more step is needed: read the first bytes of the file
and compare them with the claimed type.

## (c) Putting MaziwaHub online

### .gitignore

```
node_modules/
.env
uploads/
coverage/
*.log
.DS_Store
```

`git status` never lists `.env`, `node_modules/` or `uploads/`.

### README

`README.md` explains: requirements, database setup (`db/schema.sql`,
`db/seed.sql`, `db/users.sql`), the `.env` values, how to start the server, how to
create the first users, the full list of endpoints with who may call them,
`npm test`, the project structure, deployment, and the security notes.

### /health

```js
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});
```

Real output:

```
$ curl -i http://localhost:3000/health
HTTP/1.1 200 OK
{"status":"ok"}
```

The hosting service calls this address; if it stops answering, the service is
restarted. It touches no database and needs no token, so a slow database does not
look like a dead server.

### Why .env and node_modules must not be pushed

- **`.env` holds the secrets**: the database password and `JWT_SECRET`. Anyone who
  reads `JWT_SECRET` can sign a token that says "I am the manager" and approve a
  payout for all 3,200 farmers. Anyone who reads the database password can read or
  change every farmer's money. GitHub history is permanent: a secret that was
  pushed once stays readable in old commits, even after it is deleted.
- **`node_modules/` is not our code.** It is thousands of files produced by
  `npm install`. It makes every clone and every deployment slow, it hides the real
  changes in a diff, and it only works for one operating system. `package.json`
  and `package-lock.json` say exactly what to install, so `npm install` rebuilds
  it in seconds.
- It also stores machine-specific binaries; a Windows `node_modules` can break a
  Linux server.

### How the live server gets its secret values

On Render, the values are set in **Dashboard > the service > Environment**, one
row per variable: `JWT_SECRET`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`,
`DB_NAME`. Render stores them, injects them as environment variables when the
server starts, and hides them in the dashboard afterwards. `server.js` reads them
through `dotenv`/`process.env`, so the same code works locally (where `.env` exists)
and online (where the dashboard supplies the same names). `render.yaml` marks each
secret with `sync: false`, so the deployment never expects a value from the
repository.

### Steps to deploy on Render

1. Push the project to GitHub (main branch).
2. Create a free MySQL database on a free host (for example Aiven or
   FreeSQLDatabase) and run `db/schema.sql`, `db/seed.sql` and `db/users.sql` on it.
3. On Render: **New > Blueprint**, pick this repository. Render reads `render.yaml`.
4. Fill in the six environment variables listed above, with a fresh long
   `JWT_SECRET` (not the one from your laptop).
5. Deploy. When it is live, open `/health` and check `{"status":"ok"}`, then test
   `POST /api/auth/login` and one protected route with the live address.
6. Add the live link here: `https://____________________.onrender.com`

Screenshots to attach: `npm test` with 5 passing tests, Postman showing the
accepted upload and the two rejections, the Render dashboard with the environment
variables (values hidden), and the live `/health` page.

> Note: the live deploy and the live link are the one part of Task 5 that I could
> not do for you, because it needs your own Render account and a hosted MySQL
> database. Everything else in this file was run on this machine.
