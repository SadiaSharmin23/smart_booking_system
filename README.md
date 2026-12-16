<div align="center">
  <img src="public/hero-bg.webp" alt="Smart Booking System booking experience" width="100%" />

  <h1>Smart Booking System</h1>
  <p><strong>Discover services. Book with confidence. Manage every reservation.</strong></p>

  <p>
    <img alt="React" src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" />
    <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white" />
    <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white" />
    <img alt="Tests" src="https://img.shields.io/badge/API_tests-22_passed-16A34A?logo=jest&logoColor=white" />
  </p>

  <p><em>A full-stack booking and service management platform with secure accounts, online checkout, availability controls, and an admin analytics dashboard.</em></p>
</div>

<br />

## Contents

[Overview](#overview) · [Features](#features) · [Architecture](#architecture) · [Technology](#technology) · [Run locally](#run-locally) · [API and docs](#api-and-documentation) · [Contributors](#contributors)

## Overview

Smart Booking System brings customers and service administrators into one booking workflow. Customers can explore services, reserve seats, complete a demo or hosted payment flow, and follow reservation updates. Administrators can manage services, approve or reject bookings, block unavailable dates, and review booking analytics.

## Features

| Customer experience | Administration | Platform |
| --- | --- | --- |
| Account registration and sign in | Service catalog management | JWT authentication and role checks |
| Service search and reservations | Booking approval and rejection | Owner-scoped booking access |
| Stripe and SSLCommerz checkout | Availability blackout dates | Seat capacity and overlap checks |
| Booking status and journey | Booking counts and status charts | Email and SMS notification hooks |

## Architecture

```mermaid
flowchart LR
    C[Customer] --> UI[React + Vite web app]
    A[Administrator] --> UI
    UI --> API[Express API]
    API --> DB[(MongoDB)]
    API --> PAY[Stripe / SSLCommerz]
    API --> MSG[SMTP / Twilio]
```

## Technology

| Layer | Technologies |
| --- | --- |
| Web application | React 19, Vite 8, JavaScript, CSS, Lucide React |
| API server | Node.js, Express 5 |
| Data | MongoDB, Mongoose |
| Security | JWT (`jsonwebtoken`), `bcryptjs`, CORS, dotenv |
| Checkout and notifications | Stripe Checkout, SSLCommerz, Nodemailer/SMTP, Twilio |
| Reporting and quality | Recharts, Jest, Supertest, ESLint |

## Project structure

```text
smart_booking_system/
|-- middleware/    JWT authentication and authorization
|-- models/        Mongoose schemas and indexes
|-- routes/        Authentication, availability, and payment APIs
|-- services/      Payment, booking capacity, and notification logic
|-- src/           Customer website and admin dashboard
|-- tests/         Jest and Supertest API tests
|-- docs/          API, schema, payment, and testing guides
|-- server.js      Express API entry point
`-- package.json   Dependencies and development scripts
```

## Run locally

### Requirements

- Node.js and npm
- MongoDB, either local or hosted

### 1. Install dependencies

Run from the `smart_booking_system` directory:

```bash
npm install
```

### 2. Configure the environment

Create `.env` from `.env.example` and set `MONGODB_URI`, a strong `JWT_SECRET`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters.

The example configuration uses `PAYMENT_MODE=demo`. Demo checkout exercises the payment flow without charging money. For Stripe or SSLCommerz sandbox checkout, follow the [payment setup guide](docs/PAYMENT_PRESENTATION.md). Keep provider, SMTP, and Twilio credentials in the server environment and out of source control.

### 3. Start the API and web app

Open two terminals in `smart_booking_system`.

**Terminal 1 - API**

```bash
node server.js
```

**Terminal 2 - frontend**

```bash
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. The API uses port `5000` by default.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `node server.js` | Start the Express API |
| `npm test` | Run the Jest and Supertest suite |
| `npm run lint` | Run ESLint |
| `npm run build` | Build the frontend for production |
| `npm run preview` | Preview the production build |

## API and documentation

The API includes authentication, service management, availability, bookings, payments, and provider callbacks. See the [OpenAPI specification](docs/openapi.yaml) for routes, access requirements, and request/response examples.

| Guide | Contents |
| --- | --- |
| [Database schema](docs/SCHEMA.md) | Model fields, data types, defaults, constraints, and indexes |
| [OpenAPI specification](docs/openapi.yaml) | API operations and example requests/responses |
| [Payment setup](docs/PAYMENT_PRESENTATION.md) | Demo and provider sandbox configuration |
| [Testing methodology and results](docs/TESTING.md) | Test approach, coverage, and captured results |

## Security

- Configure `JWT_SECRET` and admin credentials before running the API.
- Never commit `.env` or expose payment, SMTP, or Twilio credentials.
- Keep `ALLOW_REAL_PAYMENTS=false` when using test or sandbox provider credentials.

## Contributors

<div align="center">
  <strong>Sadia Sharmin Tumpa</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <strong>Sumaiya Akter Rosse</strong>
</div>
