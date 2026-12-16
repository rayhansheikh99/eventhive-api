# EventHive API — Event & Ticket Booking Platform

EventHive is a modular backend REST API for managing community events, role-based event administration, and ticket bookings with real-time seat inventory tracking. Built with Node.js, Express 5, strict TypeScript, PostgreSQL (`pg` native driver with raw parameterized SQL), bcrypt, JWT, and Zod.

## Important Links

| Resource | Link |
| --- | --- |
| Live Deployment URL | https://eventhive-api-azure.vercel.app |
| GitHub Repository | `https://github.com/yourusername/eventhive-api` *(Replace with public repo URL)* |
| Technical Interview Video | `https://drive.google.com/...` *(Replace with Google Drive / Unlisted YouTube link)* |

---

## Tech Stack

- **Runtime:** Node.js (`22.x` or `24.x`)
- **Language:** TypeScript (`strict: true`, `noImplicitAny: true`)
- **Framework:** Express 5
- **Database:** PostgreSQL using native `pg` (`Pool`) and raw parameterized SQL queries (no ORM)
- **Authentication & Security:** `bcrypt` (10 salt rounds) & `jsonwebtoken` (`HS256`)
- **Validation:** `zod` via centralized validation middleware
- **Error Handling:** Centralized error-handling middleware using custom `AppError`

---

## Project Structure

```text
├── db/
│   └── 001_initial.sql
├── scripts/
│   └── migrate.cjs
├── test/
│   └── api.test.cjs
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── db.ts
│   │   └── env.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── error.middleware.ts
│   │   └── validate.middleware.ts
│   ├── types/
│   │   └── express.d.ts
│   ├── utils/
│   │   ├── AppError.ts
│   │   └── sendResponse.ts
│   └── modules/
│       ├── auth/
│       │   ├── auth.controller.ts
│       │   ├── auth.interface.ts
│       │   ├── auth.repository.ts
│       │   ├── auth.route.ts
│       │   ├── auth.service.ts
│       │   └── auth.validation.ts
│       ├── event/
│       │   ├── event.controller.ts
│       │   ├── event.interface.ts
│       │   ├── event.repository.ts
│       │   ├── event.route.ts
│       │   ├── event.service.ts
│       │   └── event.validation.ts
│       └── booking/
│           ├── booking.controller.ts
│           ├── booking.interface.ts
│           ├── booking.repository.ts
│           ├── booking.route.ts
│           ├── booking.service.ts
│           └── booking.validation.ts
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## User Roles & Permissions

- **`attendee`**: Register/log in, browse and search public events, book tickets for events, view own booking history, and cancel own bookings before the event starts.
- **`organizer`**: All attendee capabilities (except booking tickets for their own events, which returns `403 Forbidden`), plus create, update, and delete their own organized events.

---

## Database Schema

Defined in `db/001_initial.sql` with database-level `PRIMARY KEY`, `UNIQUE`, `NOT NULL`, `CHECK`, and `FOREIGN KEY` constraints:

1. **`users`**: `id`, `name`, `email` (unique), `password` (bcrypt hash), `role` (`attendee` | `organizer`), `created_at`, `updated_at`
2. **`events`**: `id`, `title`, `description`, `category`, `date`, `location`, `total_seats` (`> 0`), `available_seats` (`0..total_seats`), `price` (`>= 0`, 2 decimals), `organizer_id` (`FK -> users.id`), `created_at`, `updated_at`
3. **`bookings`**: `id`, `event_id` (`FK -> events.id ON DELETE CASCADE`), `attendee_id` (`FK -> users.id`), `tickets_booked` (`> 0`), `total_price` (`>= 0`, 2 decimals), `status` (`confirmed` | `cancelled`), `created_at`, `updated_at`

---

## Local Setup Instructions

### 1. Prerequisites
- Node.js `22.x` or `24.x`
- PostgreSQL running locally or in the cloud

### 2. Install Dependencies
```bash
git clone https://github.com/rayhansheikh99/eventhive-api
cd eventhive-api
npm ci
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and JWT secret:

```bash
cp .env.example .env
```

Example `.env.example`:
```env
DATABASE_URL=postgresql://eventhive:replace-me@127.0.0.1:5432/eventhive
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=3000
```

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the API and migrations |
| `JWT_SECRET` | Secret key used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | Token expiration duration (e.g., `7d`) |
| `PORT` | HTTP server port (default `3000`) |
| `TEST_DATABASE_URL` | *(Optional, for tests)* Separate PostgreSQL connection string used by `npm test` |

### 4. Run Database Migration
```bash
npm run db:migrate
```

### 5. Start the Server
- **Development mode (auto-reload):**
  ```bash
  npm run dev
  ```
- **Production build & start:**
  ```bash
  npm run build
  npm start
  ```

The API will run at `http://localhost:3000/api/v1` (with a health check at `GET http://localhost:3000/`).

### 6. Typecheck & Integration Tests
```bash
npm run typecheck
npm test
```

---

## API Documentation

- **Base URL (Live):** `https://eventhive-api-azure.vercel.app/api/v1` (Local: `http://localhost:3000/api/v1`)
- **Request Content-Type:** `application/json`
- **Authentication Header:** Accepts both `Authorization: Bearer <JWT_TOKEN>` and `Authorization: <JWT_TOKEN>`

### Standard Response Formats

**Success Response:**
```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

**Validation Error Response (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [
    {
      "field": "tickets_booked",
      "message": "Too small: expected number to be >=1"
    }
  ]
}
```

**General / Business Error Response:**
```json
{
  "success": false,
  "message": "Insufficient available seats for this event"
}
```

---

### Authentication Endpoints

#### 1. User Registration
- **Endpoint:** `POST /api/v1/auth/signup`
- **Access:** Public
- **Request Body:** (`role` is optional and defaults to `attendee`)
```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```
- **Error Cases:** `400` Validation Error, `409` Email already registered

#### 2. User Login
- **Endpoint:** `POST /api/v1/auth/login`
- **Access:** Public
- **Request Body:**
```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```
- **Error Cases:** `400` Validation Error, `401` Invalid email or password

---

### Events Endpoints

#### 3. Create Event
- **Endpoint:** `POST /api/v1/events`
- **Access:** Protected (`organizer` role only)
- **Request Body:**
```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2099-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```
- **Error Cases:** `400` Validation Error, `401` Unauthorized, `403` Forbidden (non-organizer)

#### 4. Get All Events (With Optional Search)
- **Endpoint:** `GET /api/v1/events` or `GET /api/v1/events?search=TypeScript`
- **Access:** Public
- **Notes:** `search` matches `title` or `description` case-insensitively (`ILIKE`). Results are ordered newest first. Returns `data: []` when empty.
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2099-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

#### 5. Get Single Event by ID
- **Endpoint:** `GET /api/v1/events/:id`
- **Access:** Public
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z",
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    }
  }
}
```
- **Error Cases:** `400` Invalid ID, `404` Event not found

#### 6. Update Event
- **Endpoint:** `PATCH /api/v1/events/:id`
- **Access:** Protected (Event owner organizer only)
- **Updatable Fields:** `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one required)
- **Seat Adjustment Rule:** Updating `total_seats` recalculates `available_seats = new_total_seats - confirmed_tickets_sold`. Rejects with `400` if negative.
- **Request Body:**
```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```
- **Error Cases:** `400` Validation error / empty body / `total_seats` below confirmed tickets, `401` Unauthorized, `403` Forbidden (not the owner), `404` Event not found

#### 7. Delete Event
- **Endpoint:** `DELETE /api/v1/events/:id`
- **Access:** Protected (Event owner organizer only)
- **Business Rule:** Blocked with `400` if the event has any `confirmed` bookings. Otherwise deletes the event (remaining `cancelled` bookings are cascade deleted).
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```
- **Error Cases:** `400` Invalid ID / confirmed bookings exist, `401` Unauthorized, `403` Forbidden, `404` Event not found

---

### Bookings Endpoints

#### 8. Book Event Tickets
- **Endpoint:** `POST /api/v1/bookings`
- **Access:** Protected (Authenticated `attendee` or `organizer`, excluding own events)
- **Request Body:**
```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```
- **Error Cases:** `400` Validation error / event passed / insufficient seats, `401` Unauthorized, `403` Organizer booking own event, `404` Event not found

#### 9. Get User Bookings
- **Endpoint:** `GET /api/v1/bookings`
- **Access:** Protected (Authenticated user; returns own bookings, newest first)
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2099-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```
- **Error Cases:** `401` Unauthorized

#### 10. Cancel Booking
- **Endpoint:** `PATCH /api/v1/bookings/:id/cancel`
- **Access:** Protected (Booking owner only)
- **Business Rule:** Sets booking `status` to `cancelled` and restores `tickets_booked` back to `events.available_seats`.
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```
- **Error Cases:** `400` Invalid ID / event already passed, `401` Unauthorized, `403` Forbidden, `404` Booking not found, `409` Booking already cancelled

---

## Deployment Notes

1. Provision a PostgreSQL database on **NeonDB**, **Supabase**, or **Aiven**.
2. Deploy the API to **Render**, **Railway**, or **Vercel** with:
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm start`
3. Set `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `PORT` in your host environment variables.
4. Run `npm run db:migrate` against the production database before sending traffic.
