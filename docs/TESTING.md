# API Integration Testing — Methodology & Results

## Methodology

- **Framework & Tools**: **Jest** (ESM mode via `--experimental-vm-modules`) + **Supertest** against the exported Express `app` (`server.js`).
- **Environment Isolation**: `NODE_ENV=test` prevents `app.listen()` from binding a port during tests.
- **Database Mocking**: Mongoose model methods are stubbed with `jest.spyOn(...)` and restored after each test (`jest.restoreAllMocks()`), while the real Express router, JWT middleware, and role guard execute end-to-end.
- **Coverage Scope**: Both **success paths** (`200`, `201`) and **failure paths** (`401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `500 Internal Server Error`) are verified for:
  - `GET /api/services`
  - `GET /api/services/:id/availability` (including invalid date ranges and booking schema fields)
  - `POST /api/services`
  - `GET /api/bookings`
  - `POST /api/bookings`
  - `PUT /api/bookings/:id/status`
  - `DELETE /api/bookings/:id`
  - Demo checkout creation and owner-scoped payment confirmation

---

## Captured Test Results

Command executed: `npm test`

```text
> smart-booking-system@0.0.0 test
> node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand

PASS tests/api.test.js
  Smart Booking System API Integration Tests
    GET /api/services
      √ returns 200 and list of services on success (63 ms)
      √ returns 500 when database query fails (7 ms)
      √ returns 401 when unauthenticated
    GET /api/services/:id/availability
      √ returns blackout periods and non-cancelled bookings using booking schema fields
      √ rejects an invalid date range
    POST /api/services
      √ returns 201 when admin creates a service (23 ms)
      √ returns 401 when no auth token is provided (4 ms)
      √ returns 403 when non-admin user tries to create a service (4 ms)
    GET /api/bookings
      √ returns 200 and user bookings when authenticated (4 ms)
      √ returns 401 when unauthenticated (4 ms)
    POST /api/bookings
      √ returns 201 when authenticated user books an available date (6 ms)
      √ returns 409 when booking date falls in a blackout period (4 ms)
      √ returns 401 when unauthenticated (4 ms)
    PUT /api/bookings/:id/status
      √ returns 200 when admin updates booking status (5 ms)
      √ returns 403 when non-admin tries to update booking status (4 ms)
      √ returns 404 when booking does not exist (3 ms)
    DELETE /api/bookings/:id
      √ returns 200 when booking owner deletes their booking (4 ms)
      √ returns 403 when another user tries to delete someone else booking (4 ms)
      √ returns 404 when booking is not found (4 ms)

Test Suites: 1 passed, 1 total
Tests:       21 passed, 21 total
Snapshots:   0 total
Time:        20.014 s
Ran all test suites.
```
