# Database Schema Documentation

Field definitions below match the Mongoose models in `models/`. MongoDB creates an `_id` ObjectId primary key for every document. “—” means no explicit default or secondary index is declared.

## User (`models/User.js`)

| Field | Type | Required | Default | Constraints | Index |
|---|---|---:|---|---|---|
| `name` | String | Yes | — | Trimmed | — |
| `email` | String | Yes | — | Lowercase, trimmed, unique | Unique |
| `password` | String | Yes | — | Hashed with bcryptjs by auth routes; minimum 6 characters | — |
| `role` | String | No | `user` | Enum: `user`, `admin` | — |
| `createdAt` | Date | No | `Date.now` | Account creation time | — |

## Service (`models/Service.js`)

| Field | Type | Required | Default | Constraints | Index |
|---|---|---:|---|---|---|
| `name` | String | Yes | — | Display name | — |
| `category` | String | Yes | — | Service category | — |
| `price` | String | Yes | — | Price per unit | — |
| `availableSeats` | String | No | — | Capacity per time slot | — |
| `location` | String | Yes | — | City or venue | — |
| `contactPhone` | String | No | `''` | Provider phone | — |
| `contactEmail` | String | No | `''` | Provider email | — |
| `duration` | String | No | — | Display duration | — |
| `imageUrl` | String | No | — | Cover image path or URL | — |
| `shortDescription` | String | No | — | Card summary | — |
| `status` | String | No | `Active` | Service availability | — |
| `isFeatured` | Boolean | No | `false` | Feature on landing page | — |
| `createdAt` | Date | No | `Date.now` | Creation time | — |

## Booking (`models/Booking.js`)

Collection: `smart_booking`.

| Field | Type | Required | Default | Constraints | Index |
|---|---|---:|---|---|---|
| `userId` | ObjectId | Yes | — | Ref: `User` | `{ userId: 1 }` |
| `customerName` | String | Yes | — | Customer display name | — |
| `customerEmail` | String | Yes | — | Notification recipient | — |
| `customerPhone` | String | No | — | SMS recipient | — |
| `serviceId` | String | Yes | — | Service ObjectId or seeded service ID | — |
| `serviceName` | String | Yes | — | Service name snapshot | — |
| `bookingDate` | String | Yes | — | Date string (`YYYY-MM-DD`) | — |
| `bookingTime` | String | Yes | — | Selected time slot | — |
| `seats` | Number | Yes | — | Minimum 1 | — |
| `totalPrice` | Number | Yes | — | Calculated by server | — |
| `paymentMethod` | String | No | `Card` | Enum: `Stripe`, `SSLCommerz`, `Card`, `bKash`, `Nagad`, `Sandbox` | — |
| `paymentStatus` | String | No | `Pending` | Enum: `Pending`, `Paid`, `Failed`, `Refunded` | — |
| `paymentAccountMasked` | String | No | — | Masked account data only | — |
| `transactionId` | String | No | — | Internal gateway/session reference | — |
| `providerTransactionId` | String | No | — | Provider reference | — |
| `paidAt` | Date | No | — | Payment completion time | — |
| `bookingStatus` | String | No | `Pending` | Enum: `Pending`, `Approved`, `Confirmed`, `Rejected`, `Cancelled`, `Completed` | — |
| `capacityReleased` | Boolean | No | `false` | Prevents duplicate capacity release | — |
| `cancelledAt` | Date | No | — | Cancellation time | — |
| `cancelledBy` | String | No | — | Enum: `Customer`, `Admin`, `System` | — |
| `cancellationReason` | String | No | `''` | Cancellation/rejection reason | — |
| `refundStatus` | String | No | `NotApplicable` | Enum: `NotApplicable`, `NotRefunded`, `RefundPending`, `Refunded`, `RefundFailed` | — |
| `refundUpdatedAt` | Date | No | — | Refund status update time | — |
| `refundUpdatedBy` | String | No | — | Admin identifier | — |
| `refundReference` | String | No | `''` | Provider refund reference | — |
| `paymentFailedAt` | Date | No | — | Payment failure time | — |
| `approvedAt` | Date | No | — | Approval time | — |
| `rejectedAt` | Date | No | — | Rejection time | — |
| `serviceLocation` | String | No | `''` | Service location snapshot | — |
| `serviceContactPhone` | String | No | `''` | Service phone snapshot | — |
| `serviceContactEmail` | String | No | `''` | Service email snapshot | — |
| `createdAt` | String | No | — | Creation time formatted by route | — |

## Availability (`models/Availability.js`)

| Field | Type | Required | Default | Constraints | Index |
|---|---|---:|---|---|---|
| `serviceId` | String | Yes | — | Service identifier | `{ serviceId: 1 }` and compound index |
| `startDate` | Date | Yes | — | Inclusive blackout start | Compound index |
| `endDate` | Date | Yes | — | Inclusive blackout end | Compound index |
| `reason` | String | No | `Blocked by Admin` | Trimmed explanation | — |
| `isBlackout` | Boolean | No | `true` | Marks an unavailable range | — |
| `createdBy` | ObjectId | No | — | Ref: `User` | — |
| `createdAt` / `updatedAt` | Date | Auto | Automatic | Mongoose timestamps | — |

Compound index: `{ serviceId: 1, startDate: 1, endDate: 1 }`.

## BookingSlot (`models/BookingSlot.js`)

| Field | Type | Required | Default | Constraints | Index |
|---|---|---:|---|---|---|
| `serviceId` | String | Yes | — | Service identifier | Unique compound index |
| `bookingDate` | String | Yes | — | Slot date | Unique compound index |
| `bookingTime` | String | Yes | — | Slot time | Unique compound index |
| `capacity` | Number | Yes | — | Minimum 0 | — |
| `reservedSeats` | Number | Yes | `0` | Minimum 0 | — |
| `createdAt` / `updatedAt` | Date | Auto | Automatic | Mongoose timestamps | — |

Unique compound index: `{ serviceId: 1, bookingDate: 1, bookingTime: 1 }`.

## PaymentSession (`models/PaymentSession.js`)

Payment sessions store provider and sandbox checkout state. Fields: `bookingId` (ObjectId, required, ref `Booking`), `userId` (ObjectId, required, ref `User`), `sessionId` (String, required, unique), `gateway` (String enum `Stripe`, `SSLCommerz`, required), `channel` (String enum `Card`, `bKash`, `Nagad`, required), `amount` (Number, required, minimum `0.01`), `currency` (String, default `BDT`), `walletPhone` / `walletPhoneMasked` (String, default `''`), `otpHash` (String, default `''`), `otpExpiresAt` / `otpSentAt` / `otpVerifiedAt` (Date, default `null`), `otpAttempts` (Number, default `0`), `status` (String enum `Pending`, `Paid`, `Failed`, `Cancelled`, default `Pending`), `expiresAt` (Date, required), and automatic `createdAt`/`updatedAt` timestamps. The model declares indexes for `sessionId` (unique), `bookingId`, and `userId`.
