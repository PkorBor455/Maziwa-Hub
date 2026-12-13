# Task 3 - REST API and Farmer Portal (6 marks)

## (a) API endpoints

| # | Operation | Method | URL | Success status |
|---|-----------|--------|-----|----------------|
| 1 | Add a new farmer | `POST` | `/api/farmers` | `201 Created` |
| 2 | Record a delivery | `POST` | `/api/deliveries` | `201 Created` |
| 3 | List one farmer's deliveries | `GET` | `/api/farmers/F012/deliveries?page=1&limit=5` | `200 OK` |
| 4 | Correct the litres on a delivery | `PATCH` | `/api/deliveries/4` | `200 OK` |
| 5 | Remove a delivery entered by mistake | `DELETE` | `/api/deliveries/4` | `204 No Content` |

**Why `PATCH` for operation 4.** The clerk changes one field, `litres`, of a delivery that already exists. `PATCH` means "change these fields and leave the rest alone". `PUT` means "replace the whole record", so the clerk would have to send `farmer_no`, `centre_id`, `delivery_date` and `rate` every time. If a field was left out with `PUT` it would be wiped, and that is dangerous for a record that decides a farmer's pay. `PATCH` sends only `{"litres": 26}` and the amount is recalculated by the database.

**Why `DELETE` for operation 5.** The delivery must stop existing, and `DELETE` is the only method with that meaning. The URL points at that one delivery (`/api/deliveries/4`), and the answer is `204 No Content` because the record is gone and there is nothing useful to send back. `POST /api/deliveries/4/delete` would be wrong: `POST` is for creating, and it would hide the action in the URL.

## (b) Status codes for each situation

| Situation | Status code | Why, in one sentence |
|---|---|---|
| A delivery is saved successfully | `201 Created` | The request worked **and** a new record was made, so the answer also returns the new delivery number D006 and its id. |
| A clerk leaves the litres box empty | `400 Bad Request` | The request itself is wrong (litres is missing), and no farmer or record is at fault, so the client must fix the body before trying again. |
| A user who has not logged in asks for deliveries | `401 Unauthorized` | The user has not proved who they are, so the server asks for a valid token. |
| A delivery number that does not exist is requested | `404 Not Found` | The URL is correct but there is no delivery 999, so the client asked for something that does not exist. |
| Something goes wrong on the server | `500 Internal Server Error` | The request was fine; the fault is in the server (for example MySQL is down), so the message must not blame the clerk. |

Proof for four of them (real terminal output):

```
POST /api/deliveries  {"farmerNo":"F047","litres":9,...}      -> HTTP/1.1 201 Created
POST /api/deliveries  {"farmerNo":"F012"}  (no litres)         -> HTTP/1.1 400 Bad Request
GET  /api/deliveries  (no Authorization header)                -> HTTP/1.1 401 Unauthorized
PATCH /api/deliveries/999 {"litres":26}                        -> HTTP/1.1 404 Not Found
GET  /api/farmers/F999/deliveries                              -> HTTP/1.1 404 Not Found
```

```
{"error":"litres is required and must be a number"}       <- 400
{"error":"You must log in first. Send a Bearer token."}    <- 401
{"error":"Delivery 999 does not exist"}                    <- 404
```

`500` comes from `middleware/errorHandler.js`: any error that a controller passes to `next(err)` becomes `500 {"error":"..."}` unless the error carries its own status.

## (c) The farmer portal

Files: `public/index.html` and `public/app.js`.

- The farmer types a farmer number and the token the clerk gave them, then presses **Show my deliveries**.
- The page calls `GET /api/farmers/F012/deliveries?page=1&limit=5` with `Authorization: Bearer <token>`.
- The table shows 5 rows at a time. **Previous** and **Next** change `page` and call the API again with the same `limit`. The buttons are disabled on the first and last page.
- Errors from the API (`401`, `404`) are shown as text in the page, and the page never hangs.

The API side is `GET /api/farmers/:farmerNo/deliveries` in `controllers/farmerController.js`. It reads `page` and `limit` from the query string, checks that the farmer exists (`404` if not), counts the rows with `COUNT(*)`, and uses `LIMIT ? OFFSET ?` so only the requested page comes back:

```js
const page = Math.max(1, parseInt(req.query.page, 10) || 1);
const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));
const offset = (page - 1) * limit;
```

Real response:

```json
{
  "farmer_no": "F012",
  "full_name": "Wafula Simiyu",
  "page": 1,
  "limit": 2,
  "total": 3,
  "totalPages": 2,
  "deliveries": [
    { "delivery_no": "D001", "delivery_date": "2026-10-01", "centre_name": "Kimilili", "litres": "25.00", "rate": "52.00", "amount": "1300.00" },
    { "delivery_no": "D003", "delivery_date": "2026-10-01", "centre_name": "Chwele",   "litres": "10.00", "rate": "50.00", "amount": "500.00" }
  ]
}
```

Run the portal:

```bash
node server.js                     # API on port 3000
npx serve public -l 5500           # portal on http://localhost:5500
```

(The API also serves the portal itself at `http://localhost:3000/`, but that is the
same origin, so it does not show the CORS problem. Use a different port for the
cross-origin test.)

### The CORS error, and the fix

The portal runs on **http://localhost:5500**. The API runs on **http://localhost:3000**. For the browser, a different port is a different origin, so this request is cross-origin.

The browser does not simply send the request. Because the request has an `Authorization` header, the browser first sends a preflight `OPTIONS` request to ask the server for permission. The old server knew nothing about `Origin`, so it answered without `Access-Control-Allow-Origin`. The browser then blocked the answer, and the console showed:

```
Access to fetch at 'http://localhost:3000/api/farmers/F012/deliveries?page=1&limit=5'
from origin 'http://localhost:5500' has been blocked by CORS policy:
No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

**In simple words:** the browser's same-origin rule says a page from one address may not read answers from another address unless that other server says "yes, pages from this address may read my answers". The API never said yes, so the browser hid the data. The server itself was working; the browser refused to hand the answer to the page.

This is also a safety lesson: the rule protects farmers, because a page from another site cannot quietly read MaziwaHub data. We open it only for the portal, and the API still needs a valid token.

Proof before the fix (the server answers, but no CORS header):

```
$ curl -X OPTIONS http://localhost:3000/api/farmers/F012/deliveries \
       -H "Origin: http://localhost:5500" \
       -H "Access-Control-Request-Method: GET" \
       -H "Access-Control-Request-Headers: authorization"
HTTP/1.1 200 OK
Allow: GET, HEAD
(no Access-Control-Allow-Origin header)
```

The fix is one line in `app.js`, using the `cors` package:

```js
const cors = require('cors');
app.use(cors());   // adds Access-Control-Allow-Origin to every answer
```

Proof after the fix:

```
$ curl -X OPTIONS http://localhost:3000/api/farmers/F012/deliveries \
       -H "Origin: http://localhost:5500" \
       -H "Access-Control-Request-Method: GET" \
       -H "Access-Control-Request-Headers: authorization"
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
```

After the fix the page loads data (checked in the browser: the table showed D001, D003 and D004 with the message "Wafula Simiyu: showing page 1 of 1" and "Page 1 of 1 - 3 deliveries").

Screenshots to attach:

1. The browser console with the red CORS message **before** the fix.
2. The portal showing F012's deliveries **after** the fix.
3. A second page of results, or the API answer with `page=2`.
