# MaziwaHub

Milk delivery and payment system for **Elgon Valley Dairy Cooperative**, Bungoma County.
Built for the BIT 3120 (Web Technologies II) take-away CAT.

Node.js + Express.js + MySQL. Plain HTML/JavaScript farmer portal (no front-end framework).

## What it does

- A clerk records each morning's delivery for a farmer and a collection centre.
- Each farmer can log in and see only his or her own deliveries and payments.
- The manager sees totals and approves the monthly payout.
- Each centre can upload its monthly milk quality certificate (PDF, JPG or PNG, up to 2 MB).

## Requirements

- Node.js 18 or newer
- MySQL 8 or MariaDB 10.4 or newer

## Setup

1. Install the packages:

   ```bash
   npm install
   ```

2. Create the database and the tables:

   ```bash
   mysql -u root -p < db/schema.sql
   mysql -u root -p < db/seed.sql
   mysql -u root -p < db/users.sql
   ```

   `schema.sql` makes the database `maziwahub` and the three tables `centres`,
   `farmers` and `deliveries`. `seed.sql` adds the five deliveries from the paper
   and the three farmers. `users.sql` adds the `users` table.

3. Make your own `.env` from the example, and fill in your database password
   and a long random secret:

   ```bash
   cp .env.example .env
   ```

   | Variable | Meaning |
   |---|---|
   | `PORT` | Port the server listens on (3000 locally) |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
   | `JWT_SECRET` | Key that signs login tokens. Keep it secret. |
   | `JWT_EXPIRES_IN` | Token lifetime, `1h` |
   | `UPLOAD_DIR` | Folder for certificates, `uploads` |

4. Start the server:

   ```bash
   npm start
   ```

   The API answers on `http://localhost:3000`. Check it: `http://localhost:3000/health`
   must return `{"status":"ok"}`.

5. Open the farmer portal. It is in `public/`. Serve it from a different port to
   see the CORS behaviour described in `docs/task-3.md`, for example:

   ```bash
   npx serve public -l 5500     # http://localhost:5500
   ```

   The API also serves the same page at `http://localhost:3000/`, which is the
   same origin, so there is no CORS test then.

## First users

Register them with the API (passwords are hashed before they are saved):

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"0700000111","password":"maziwa1234","role":"farmer","farmerNo":"F012"}'

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"0711111111","password":"clerkpass1","role":"clerk"}'

curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"0722222222","password":"managerpass1","role":"manager"}'
```

Then log in to get a token:

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"0711111111","password":"clerkpass1"}'
```

Send that token on every other request: `Authorization: Bearer <token>`.

## API

| Method | URL | Who may call it | Success |
|---|---|---|---|
| `GET` | `/health` | anyone | `200 {"status":"ok"}` |
| `POST` | `/api/auth/register` | anyone | `201` |
| `POST` | `/api/auth/login` | anyone | `200` |
| `POST` | `/api/farmers` | clerk, manager | `201` |
| `GET` | `/api/farmers/:farmerNo/deliveries?page=1&limit=5` | that farmer, clerk, manager | `200` |
| `GET` | `/api/deliveries` | clerk, manager | `200` |
| `POST` | `/api/deliveries` | clerk, manager | `201` |
| `PATCH` | `/api/deliveries/:id` | clerk, manager | `200` |
| `DELETE` | `/api/deliveries/:id` | clerk, manager | `204` |
| `GET` | `/api/payments/:farmerNo` | that farmer, clerk, manager | `200` |
| `POST` | `/api/payouts/approve` | manager | `200` |
| `POST` | `/api/centres/:centreId/certificate` | clerk, manager | `201` |
| `GET` | `/api/reports/farmer-totals?month=2026-10` | clerk, manager | `200` |

Errors: `400` bad input, `401` not logged in or bad token, `403` wrong role,
`404` not found, `409` duplicate, `413` file too large, `500` server fault.

## Tests

```bash
npm test
```

The tests need the database from step 2, and they delete the rows they insert.
They use a date in January 2027 so the October 2026 reports are not changed.

## Project structure

```
app.js                     Express app (middleware and routes)
server.js                  starts the server
config/db.js               MySQL connection pool (values from .env)
routes/                    URL -> controller
controllers/               the logic for each route
middleware/                auth (login, roles), error handler, multer upload
db/                        schema.sql, seed.sql, users.sql, reports.sql
public/                    farmer portal (index.html, app.js)
tests/                     Jest + Supertest tests
docs/                      written answers for Task 1 to Task 5
demo/                      the previous student's broken code, for comparison
```

## Putting it online (Render)

`render.yaml` is ready. On Render: **New > Blueprint**, choose this repository,
then set these values in the dashboard (do not put them in the repository):

- `JWT_SECRET` - a long random string
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` - the free MySQL
  database you created (for example on Aiven or FreeSQLDatabase)

Then run `db/schema.sql`, `db/seed.sql` and `db/users.sql` against that hosted
database. Render gives a public address such as `https://maziwahub.onrender.com`;
the live check is `/health`.

Note: Render's free disk is temporary. Certificates in `uploads/` disappear when
the service restarts, so a real installation should store them in a rented disk
or an object store.

## Security notes

- `.env` and `node_modules/` are in `.gitignore` and must never be pushed. The
  live server gets its secrets from the hosting dashboard's environment variables.
- Passwords are bcrypt hashes. Login answers never contain the hash.
- Tokens expire after one hour. The secret is not in the code.
- A farmer can only read his or her own rows; the farmer number comes from the
  token, not from the URL.
