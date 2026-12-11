# Database Schema Documentation (Mongoose Models)

This document provides field-level technical documentation for all MongoDB/Mongoose models used in **Smart Booking System**, including field types, validation rules, default values, and indexes.

---

## 1. User (`models/User.js`)

Stores registered customers and administrators.

| Field | Type | Required | Default | Constraints / Notes | Index |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto-generated | Primary key | Primary |
| `name` | `String` | Yes | — | Trimmed | — |
| `email` | `String` | Yes | — | Lowercase, trimmed | `unique: true` |
| `password` | `String` | Yes | — | Hashed with `bcryptjs`, `minlength: 6` | — |
| `role` | `String` | No | `'user'` | Enum: `['user', 'admin']` | — |
| `createdAt` | `Date` | No | `Date.now` | Account creation timestamp | — |

---

## 2. Service (`models/Service.js`)

Stores bookable services (Restaurants, Hotels, Resorts, Flights, Events).

| Field | Type | Required | Default | Constraints / Notes | Index |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto-generated | Primary key | Primary |
| `name` | `String` | Yes | — | Service display name | — |
| `category` | `String` | Yes | — | e.g., `Restaurant`, `Hotel`, `Resort`, `Flight`, `Events` | — |
| `price` | `String` | Yes | — | Price per unit/night/seat | — |
| `availableSeats` | `String` | No | — | Capacity / available seats | — |
| `location` | `String` | Yes | — | City or venue location | — |
| `duration` | `String` | No | — | e.g., `2 Hours`, `Night`, `45 Mins` | — |
| `imageUrl` | `String` | No | — | Cover image URL or `/public` path | — |
| `shortDescription` | `String` | No | — | Brief summary for cards | — |
| `status` | `String` | No | `'Active'` | Service availability status | — |
| `isFeatured` | `Boolean` | No | `false` | Highlights service on landing page | — |
| `createdAt` | `Date` | No | `Date.now` | Creation timestamp | — |

---

## 3. Booking (`models/Booking.js`)

Collection name: `smart_booking`. Stores customer reservations and payment metadata.

| Field | Type | Required | Default | Constraints / Notes | Index |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto-generated | Primary key | Primary |
| `userId` | `ObjectId` | Yes | — | Ref: `'User'` | `index: true` |
| `customerName` | `String` | Yes | — | Guest/customer full name | — |
| `customerEmail` | `String` | Yes | — | Guest/customer email | — |
| `customerPhone` | `String` | No | — | Contact phone number | — |
| `serviceId` | `String` | Yes | — | Service ID (`ObjectId` or `SRV-*`) | — |
| `serviceName` | `String` | Yes | — | Booked service name | — |
| `bookingDate` | `String` | Yes | — | `YYYY-MM-DD` | — |
| `bookingTime` | `String` | Yes | — | Preferred time slot | — |
| `seats` | `Number` | Yes | — | `min: 1` | — |
| `totalPrice` | `Number` | Yes | — | Calculated total amount | — |
| `paymentMethod` | `String` | No | `'Card'` | Enum: `['Stripe', 'SSLCommerz', 'Card', 'bKash', 'Nagad', 'Sandbox']` | — |
| `paymentStatus` | `String` | No | `'Pending'` | Enum: `['Pending', 'Paid', 'Failed', 'Refunded']` | — |
| `paymentAccountMasked` | `String` | No | — | Masked card or wallet number | — |
| `transactionId` | `String` | No | — | Gateway transaction reference | — |
| `paidAt` | `Date` | No | — | Payment completion timestamp | — |
| `bookingStatus` | `String` | No | `'Pending'` | `Pending`, `Confirmed`, `Cancelled`, `Completed` | — |
| `createdAt` | `String` | No | — | Creation date string | — |

---

## 4. Availability (`models/Availability.js`)

Stores admin-configured blackout/blocked date ranges per service.

| Field | Type | Required | Default | Constraints / Notes | Index |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Auto-generated | Primary key | Primary |
| `serviceId` | `String` | Yes | — | Service ID (`ObjectId` or `SRV-*`) | `index: true` |
| `startDate` | `Date` | Yes | — | Start of blackout period | Compound |
| `endDate` | `Date` | Yes | — | End of blackout period | Compound |
| `reason` | `String` | No | `'Blocked by Admin'` | Trimmed reason (e.g. `Holiday`) | — |
| `isBlackout` | `Boolean` | No | `true` | Marks range as unavailable | — |
| `createdBy` | `ObjectId` | No | — | Ref: `'User'` (Admin) | — |
| `createdAt` / `updatedAt` | `Date` | Auto | `timestamps: true` | Mongoose timestamps | — |

**Compound Index:** `{ serviceId: 1, startDate: 1, endDate: 1 }` for fast overlap and availability queries.
