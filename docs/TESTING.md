# API Integration Test Methodology and Results

## Methodology

- **Tools:** Jest in Node ESM mode and Supertest, exercising the exported Express app and its real route handlers, JWT middleware, and role guards.
- **Isolation:** `NODE_ENV=test` prevents the app from listening on a network port. Mongoose model operations and the notification delivery adapter are stubbed with Jest spies, so these tests do not require a live MongoDB or email/SMS provider and do not validate database indexes or third-party delivery.
- **Coverage:** success and representative failure paths for the six assignment endpoints: `GET /api/services`, `POST /api/services`, `GET /api/bookings`, `POST /api/bookings`, `PUT /api/bookings/:id/status`, and `DELETE /api/bookings/:id`. The booking creation case asserts that the created-event notification is dispatched. Additional cases cover blackout availability, cancellation, owner-scoped checkout, and demo payment confirmation.
- **Auth cases:** unauthenticated access and non-admin access are checked where routes require authentication/administrator privileges; booking ownership is checked for reads, deletion, and payments.

## Captured Results

Command: `npm test`

```text
PASS tests/api.test.js
Test Suites: 1 passed, 1 total
Tests:       22 passed, 22 total
Snapshots:   0 total
```

The test suite uses mocked database calls. Run the API against a disposable MongoDB database separately before deployment to verify persistence, indexes, and provider callbacks end to end.
