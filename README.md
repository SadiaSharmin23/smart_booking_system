# Smart Booking System

A full-stack service booking and management platform built with **React**, **Vite**, **Express**, and **MongoDB**. It supports role-based authentication, service catalog management, booking workflows, payment intent handling, and automated notifications.

---

## Features

- **Authentication & Authorization**: JWT-based registration, login, and protected routes with role-based access control (`admin` and standard users), plus automatic default admin seeding on startup.
- **Service Management**: Admins can create and manage services; authenticated users can browse available services.
- **Booking Workflow**: Users can create, view, and cancel bookings. Admins can update booking statuses.
- **Payment Integration**: Built-in payment endpoints (`/api/payments/create-intent` and `/api/payments/confirm`) with support for Stripe and SSLCommerz configuration.
- **Notifications**: Event-driven booking notifications via `nodemailer` (SMTP) and optional Twilio SMS integration.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Lucide React |
| **Backend** | Node.js, Express 5, Mongoose |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv` |
| **Notifications** | `nodemailer` (SMTP), Twilio (optional) |

---

## Project Structure

```text
smart_booking_system/
├── middleware/         # JWT authentication & admin role guards
├── models/             # Mongoose schemas (User, Service, Booking)
├── routes/             # Express route modules (auth, payments)
├── services/           # Notification service (email/SMS)
├── src/                # React frontend (components, context, data, utils)
├── server.js           # Express server entry point
├── vite.config.js      # Vite configuration
└── package.json        # Dependencies and scripts
```

---

## Getting Started

### 1. Prerequisites

- **Node.js** (v18+ recommended)
- **npm**
- **MongoDB** (MongoDB Atlas URI or local MongoDB instance)

### 2. Installation

Navigate to the project directory and install dependencies:

```bash
cd smart_booking_system
npm install
```

Copy `.env.example` to `.env` and set `MONGODB_URI`, a strong `JWT_SECRET`, and the admin credentials. `PAYMENT_MODE=demo` runs the local demonstration checkout. To present the actual hosted provider checkout without real charges, set `PAYMENT_MODE=live`, use a Stripe test key (`sk_test_...`) or SSLCommerz sandbox Store ID/password, and keep `SSLCOMMERZ_SANDBOX=true` and `ALLOW_REAL_PAYMENTS=false`. Stripe test checkout can return to localhost. SSLCommerz needs `API_PUBLIC_URL` set to a public HTTPS address (use an HTTPS tunnel for a local backend) so the gateway can call back and the server can verify the transaction. The server blocks Stripe live keys and SSLCommerz live mode unless `ALLOW_REAL_PAYMENTS=true` is explicitly enabled. Keep gateway secrets on the server and never commit `.env`. See [Payment presentation setup](docs/PAYMENT_PRESENTATION.md) for the exact walkthrough.

### 3. Running the Application

Run the backend and frontend in two separate terminals from `smart_booking_system/`:

**Backend Server:**
```bash
node server.js
```

**Frontend (Vite Dev Server):**
```bash
npm run dev
```

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server |
| `npm run build` | Builds the frontend for production |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs ESLint across the project |

---

## API Endpoints

### Auth
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Authenticate user and return JWT
- `GET /api/auth/me` — Get current authenticated user profile

### Services
- `GET /api/services` — List all services *(Authenticated)*
- `POST /api/services` — Create a new service *(Admin only)*
- `PUT /api/services/:id` — Update a service *(Admin only)*
- `DELETE /api/services/:id` — Delete a service *(Admin only)*
- `GET /api/services/:id/availability` — List blackout dates and active bookings
- `POST /api/services/:id/availability/block` — Add a blackout range *(Admin only)*
- `DELETE /api/services/:id/availability/block/:blockId` — Remove a blackout range *(Admin only)*

### Bookings
- `GET /api/bookings` — List bookings *(Authenticated)*
- `POST /api/bookings` — Create a new booking *(Authenticated)*
- `PUT /api/bookings/:id/status` — Update booking status *(Admin only)*
- `POST /api/bookings/:id/cancel` — Cancel an owned booking
- `PUT /api/bookings/:id/refund-status` — Update refund tracking *(Admin only)*
- `DELETE /api/bookings/:id` — Delete an eligible owned booking or admin booking

### Payments
- `POST /api/payments/create-intent` — Create a payment intent *(Authenticated)*
- `POST /api/payments/confirm` — Confirm a payment *(Authenticated)*
- Stripe Checkout and SSLCommerz callback/webhook routes are documented in [docs/openapi.yaml](docs/openapi.yaml).

Set `JWT_SECRET` and `ADMIN_PASSWORD` before running the API. The first admin account is created only when `ADMIN_PASSWORD` is configured with at least 12 characters. Keep provider secrets on the server and configure SMTP/Twilio variables to deliver notifications.

---

## Technical Documentation

- **Database Schemas (Field-Level, Types & Indexes)**: [docs/SCHEMA.md](docs/SCHEMA.md)
- **OpenAPI / Swagger Specification**: [docs/openapi.yaml](docs/openapi.yaml)
- **API Integration Testing (Jest + Supertest Results)**: [docs/TESTING.md](docs/TESTING.md)
