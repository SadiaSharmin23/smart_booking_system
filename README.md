# Smart Booking System

A full-stack booking and service management application. Customers can explore services, reserve seats, pay through a hosted checkout, and track booking updates. Administrators can manage services, reservations, availability, and reports.

## Highlights

- JWT registration and login with role-based access for customers and administrators.
- Service catalog with booking, cancellation, and customer-specific reservation views.
- Stripe Checkout and SSLCommerz payment integrations, with a local demo mode.
- Availability blackout dates with overlapping-range checks and seat-capacity tracking.
- Booking analytics for reservation status and seat utilisation.
- Email and SMS notification hooks through SMTP and Twilio.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Payments | Stripe Checkout, SSLCommerz |
| Notifications | Nodemailer/SMTP, Twilio |
| Charts and testing | Recharts, Jest, Supertest |

## Project layout

```text
smart_booking_system/
|-- middleware/    Authentication and authorization
|-- models/        Mongoose data models
|-- routes/        Authentication, payment, and availability routes
|-- services/      Payment, capacity, and notification services
|-- src/           React application and admin dashboard
|-- tests/         Jest and Supertest API tests
|-- docs/          Schema, API, and testing documentation
|-- server.js      Express API entry point
`-- package.json   Dependencies and npm scripts
```

## Requirements

- Node.js and npm
- A MongoDB database, local or hosted

## Setup

1. Install dependencies from the project directory:

   ```bash
   npm install
   ```

2. Create a `.env` file based on `.env.example`. Set `MONGODB_URI`, a strong `JWT_SECRET`, `ADMIN_EMAIL`, and an `ADMIN_PASSWORD` with at least 12 characters.

3. Start the API and frontend in separate terminals:

   **API**

   ```bash
   node server.js
   ```

   **Frontend**

   ```bash
   npm run dev
   ```

   Open the local URL printed by Vite, usually `http://localhost:5173`. The API defaults to port `5000`.

The example configuration uses `PAYMENT_MODE=demo`, which runs the checkout flow without charging money. To configure Stripe or SSLCommerz sandbox checkout, follow the [payment setup guide](docs/PAYMENT_PRESENTATION.md). Provider credentials must stay in the server environment. SMTP and Twilio settings are optional; configure them to deliver email and SMS notifications.

## Common commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `node server.js` | Start the Express API |
| `npm test` | Run Jest and Supertest API tests |
| `npm run lint` | Check JavaScript and JSX with ESLint |
| `npm run build` | Create the production frontend build |
| `npm run preview` | Preview the production build locally |

## API and technical docs

- [OpenAPI specification](docs/openapi.yaml) - routes, authentication, and sample requests and responses.
- [Database schema reference](docs/SCHEMA.md) - Mongoose fields, types, constraints, and indexes.
- [Testing methodology and results](docs/TESTING.md) - test coverage, setup, and captured Jest results.
- [Payment setup guide](docs/PAYMENT_PRESENTATION.md) - demo and provider sandbox configuration.

## Security notes

- Set `JWT_SECRET` and admin credentials before running the API.
- Keep payment, SMTP, and Twilio credentials in `.env`; do not commit that file.
- Keep `ALLOW_REAL_PAYMENTS=false` while using provider test or sandbox credentials.
