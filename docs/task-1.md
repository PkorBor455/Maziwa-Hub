# Task 1 - Server and Routes (6 marks)

## (a) What happens when a clerk saves a delivery

```mermaid
sequenceDiagram
    participant C as Clerk (browser)
    participant S as Express server
    participant D as Database
    C->>S: POST /api/deliveries (JSON body, Bearer token)
    S->>S: express.json() reads the body
    S->>S: requireLogin checks the token
    S->>S: validate litres and farmer
    S->>D: INSERT INTO deliveries (farmer_no, litres, rate, date)
    D-->>S: new delivery id
    S-->>C: 201 Created {"message":"Delivery saved"}
```

Text version of the same diagram:

```
  Clerk browser            Express server                 Database
       |                        |                             |
       |  POST /api/deliveries  |                             |
       |  (token + JSON body)   |                             |
       |----------------------->|                             |
       |                        | 1 express.json()            |
       |                        | 2 requireLogin              |
       |                        | 3 validate litres           |
       |                        | 4 INSERT delivery           |
       |                        |---------------------------->|
       |                        |<----------------------------|
       |  201 Created           |       new delivery id       |
       |<-----------------------|                             |
```

**Step by step**

1. **The clerk submits the form.** The browser sends `POST /api/deliveries` with the token in the `Authorization` header and a JSON body such as `{"farmerId": 12, "litres": 20}`. `POST` is used because the clerk creates a new record.
2. **Express parses the body.** `app.use(express.json())` runs first and fills `req.body`. In the old code this line came after the `GET` route, so any handler that ran before it saw `req.body` as `undefined`.
3. **`requireLogin` checks the token.** Middleware mounted on the route rejects a missing or bad token with `401`, before any controller code runs. This is what stops "anyone can see the data".
4. **The controller validates the data.** `litres` must be a number greater than zero and the farmer must exist. If a value is wrong the controller answers `400 Bad Request` at once, so the request always ends and the page does not hang.
5. **The server writes to the database.** The delivery is inserted and the database returns the new id. (Task 1 still uses an array; Task 2 replaces it with MySQL.)
6. **The server replies `201 Created`.** `201` tells the browser a new record was made. The browser can then show "Saved" and clear the form.

## (b) The old code, three requests (before the fix)

The old code is kept as `demo/legacy-app.js` and runs on port 3001:

```
node demo/legacy-app.js
```

| # | Request | Result | Which line caused it |
|---|---------|--------|----------------------|
| 1 | `GET /api/deliveries` with no token | **200 OK** and `[]` - the data was public | `app.get('/api/deliveries', ...)` is declared **above** `app.use(requireLogin)`. Express runs middleware in order, so this route never reaches `requireLogin`. |
| 2 | `POST /api/deliveries`, token, `{"farmerId":12,"litres":20}` | **200 OK** with the text `Saved` | `res.send('Saved')` sends 200 by default. A new record must answer `201 Created`. It also sends plain text, not JSON, so the page cannot read a delivery id. |
| 3 | `POST /api/deliveries`, token, `{"farmerId":12,"litres":-5}` | **No response. The client waits until it gives up (curl exit code 28 after 5 s).** | `if (litres > 0) { ... }` has **no `else`**. When litres is `-5` the condition is false, no `res` method is called, and Express never closes the request. This is the "saving hangs" problem. |

Real terminal output (curl, not edited):

```
=== 1. GET /api/deliveries WITHOUT a token ===
HTTP/1.1 200 OK
[]
=== 2. POST /api/deliveries WITH token, litres 20 ===
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Saved
=== 3. POST /api/deliveries WITH token, litres -5 ===
curl exit code: 28        <- timed out, the server never answered
```

Screenshots to attach: Postman, same three requests (Body / Status tabs), plus the browser showing the endless spinner for request 3.

## (c) The fixed code, same three requests

Files:

- `routes/deliveries.js` - only routes; both routes are protected by `requireLogin`.
- `controllers/deliveryController.js` - validation and the 201 / 400 answers.
- `middleware/auth.js` - `requireLogin` checks a JWT signed with `JWT_SECRET`.
- `middleware/errorHandler.js` - `notFound` and `errorHandler` make sure every request gets an answer.

Token for testing: `node scripts/make-token.js 1 clerk`

| # | Request | Result now | Fixed by |
|---|---------|-----------|----------|
| 1 | `GET /api/deliveries` with no token | **401 Unauthorized** `{"error":"You must log in first. Send a Bearer token."}` | `router.get('/', requireLogin, listDeliveries)` - the guard is on the route itself, not on the whole app, so order no longer matters. |
| 2 | `POST /api/deliveries`, token, `{"farmerId":12,"litres":20}` | **201 Created** `{"message":"Delivery saved","delivery":{"id":1,"farmerId":12,"litres":20}}` | `res.status(201).json(...)` |
| 3 | `POST /api/deliveries`, token, `{"farmerId":12,"litres":-5}` | **400 Bad Request** `{"error":"litres must be greater than zero"}` | Explicit `if (litresValue <= 0) return res.status(400)...` - every branch returns. |

Real terminal output after the fix:

```
=== 1. GET /api/deliveries WITHOUT a token ===
HTTP/1.1 401 Unauthorized
{"error":"You must log in first. Send a Bearer token."}
=== 2. POST /api/deliveries WITH token, litres 20 ===
HTTP/1.1 201 Created
{"message":"Delivery saved","delivery":{"id":1,"farmerId":12,"litres":20}}
=== 3. POST /api/deliveries WITH token, litres -5 ===
HTTP/1.1 400 Bad Request
{"error":"litres must be greater than zero"}
=== 4. GET /api/deliveries WITH token ===
HTTP/1.1 200 OK
[{"id":1,"farmerId":12,"litres":20}]
=== 5. Bad token ===
HTTP/1.1 401 Unauthorized
{"error":"Your token is invalid or has expired."}
```

What changed in behaviour: a wrong value now fails in milliseconds instead of hanging, a save says `201`, and a stranger gets `401` on both routes.

Screenshots to attach: Postman, the same three requests with the new status codes.
