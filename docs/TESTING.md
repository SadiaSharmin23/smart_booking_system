# API Integration Testing — Methodology & Results

## Methodology

- **Framework & tools:** Jest in Node ESM mode (`--experimental-vm-modules`) and Supertest against the exported Express `app` in `server.js`.
- **Environment isolation:** `NODE_ENV=test` prevents the server from calling `app.listen()`. Tests set `PAYMENT_MODE=demo` and configure a test-only JWT secret before importing the app.
- **Route execution:** Supertest sends HTTP requests through the real Express app, route handlers, JSON/form middleware, JWT authentication, admin authorization, and booking ownership checks.
- **Database and provider isolation:** Mongoose calls are stubbed with `jest.spyOn(...)`; the test suite does not connect to MongoDB. Booking capacity (`BookingSlot`), notification dispatch, and payment-session calls are also mocked where needed. Model spies are restored with `jest.restoreAllMocks()` after each test. This verifies route behavior without testing MongoDB index enforcement or real email/SMS/provider delivery.
- **Assertions:** tests check HTTP status and response fields, auth/role/owner scoping, blackout and payment conflicts, and that booking creation dispatches the `created` notification event.

## Coverage

The six requested API endpoints have success and failure cases:

| Endpoint | Success case | Failure / authorization cases |
|---|---|---|
| `GET /api/services` | Returns the service list | Unauthenticated `401`; database failure `500` |
| `POST /api/services` | Admin creates a service | Unauthenticated `401`; non-admin `403` |
| `GET /api/bookings` | Authenticated user receives bookings | Unauthenticated `401` |
| `POST /api/bookings` | Creates an available-date booking and dispatches created notification | Unauthenticated `401`; blackout conflict `409` |
| `PUT /api/bookings/:id/status` | Admin updates booking status | Non-admin `403`; missing booking `404` |
| `DELETE /api/bookings/:id` | Owner deletes an eligible booking | Other user `403`; missing booking `404` |

Additional coverage:

- `GET /api/services/:id/availability`: blackout and active-booking results, plus invalid date range.
- `POST /api/bookings/:id/cancel`: retains a paid booking and records cancellation without issuing an automatic refund.
- `POST /api/payments/create-intent`: creates an owner-scoped demo checkout session.
- `POST /api/payments/confirm-demo`: confirms only the signed-in owner's sandbox booking.

## Captured Test Results

Command executed: `npm test -- --verbose` (Windows shell: `npm.cmd test -- --verbose`)

```text
> smart-booking-system@0.0.0 test
> node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --verbose

Test Suites: 1 passed, 1 total
Tests:       22 passed, 22 total
Snapshots:   0 total
Time:        8.988 s
Ran all test suites.
```

This is route-level integration coverage with mocked persistence and external services. A separate run against a disposable MongoDB database and provider sandbox is needed to verify database indexes and live callback/delivery behavior.
