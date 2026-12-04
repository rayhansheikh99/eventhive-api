# EventHive API

EventHive manages public events, role-based event administration, and ticket bookings with seat inventory. It uses Node.js, Express 5, strict TypeScript, PostgreSQL, bcrypt, and JWT. [Assignment specification](https://github.com/Apollo-Level2-Web-Dev/B8A2#readme)

| Submission link | Status |
| --- | --- |
| Public GitHub repository | Pending publication |
| Live API | Pending deployment |
| Technical interview | Pending recording and upload |

## Local setup

1. Install Node.js 22 or 24 and start PostgreSQL. Create separate databases for the app and tests.
2. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the app database and `JWT_SECRET` to a long random value.
3. Install dependencies, apply the database schema, and start the API.

```bash
npm ci
npm run db:migrate
npm run dev
```

The default API base URL is `http://localhost:3000/api/v1`. For compiled startup, run `npm run build` followed by `npm start`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL for the API and schema migration |
| `JWT_SECRET` | Secret used to sign and verify access tokens |
| `JWT_EXPIRES_IN` | Token lifetime, such as `7d` |
| `PORT` | HTTP listener port, default `3000` |
| `TEST_DATABASE_URL` | Separate PostgreSQL database URL required by the integration suite |

Run `npm run typecheck` and `npm test` before submitting. The suite creates and removes its own schema in the test database and checks all endpoints, inventory concurrency, and rollback.

## API reference

All paths below use the prefix `/api/v1`. Requests with a JSON body use `Content-Type: application/json`. For protected routes send either `Authorization: Bearer <JWT>` or `Authorization: <JWT>`. Prices in responses are strings with two decimal places. Timestamps are serialized as ISO 8601 UTC strings.

Validation errors use this format. Other errors return `success` and `message`.

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [
    {
      "field": "tickets_booked",
      "message": "Must be a positive integer"
    }
  ]
}
```

### 1. `POST /auth/signup`

Access is **Public**. `400` validation, `409` email taken. Omit `role` to register as an `attendee`.

Request body

```json
{
  "name": "Sarah Connor",
  "email": "sarah@example.com",
  "password": "example-password",
  "role": "organizer"
}
```

Response `201`

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@example.com",
    "role": "organizer",
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

### 2. `POST /auth/login`

Access is **Public**. `400` validation, `401` incorrect credentials.

Request body

```json
{
  "email": "sarah@example.com",
  "password": "example-password"
}
```

Response `200`

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT>",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@example.com",
      "role": "organizer"
    }
  }
}
```

### 3. `POST /events`

Access is **Organizer**. `400` validation, `401` authentication, `403` role. The JWT determines `organizer_id`.

Request body

```json
{
  "title": "TypeScript Workshop",
  "description": "Hands-on exercises with TypeScript.",
  "category": "tech",
  "date": "2099-12-10T10:00:00.000Z",
  "location": "Dhaka",
  "total_seats": 50,
  "price": 1500
}
```

Response `201`

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Workshop",
    "description": "Hands-on exercises with TypeScript.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka",
    "total_seats": 50,
    "price": "1500.00",
    "available_seats": 50,
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

### 4. `GET /events`

Access is **Public**. Use `?search=typescript` to search title or description. Results are newest first. A search with no matches returns `data: []`.

Response `200`

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Workshop",
      "description": "Hands-on exercises with TypeScript.",
      "category": "tech",
      "date": "2099-12-10T10:00:00.000Z",
      "location": "Dhaka",
      "total_seats": 50,
      "price": "1500.00",
      "available_seats": 50,
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

### 5. `GET /events/:id`

Access is **Public**. `400` invalid ID, `404` event missing.

Response `200`

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Workshop",
    "description": "Hands-on exercises with TypeScript.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka",
    "total_seats": 50,
    "price": "1500.00",
    "available_seats": 50,
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z",
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@example.com"
    }
  }
}
```

### 6. `PATCH /events/:id`

Access is **Event organizer**. `400` invalid or empty patch, or capacity below confirmed sales. `401` authentication, `403` ownership, `404` event missing. Any subset of the seven event-create fields is allowed if at least one is present. The example assumes no confirmed tickets.

Request body

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

Response `200`

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Hands-on exercises with TypeScript.",
    "category": "tech",
    "date": "2099-12-10T10:00:00.000Z",
    "location": "Dhaka",
    "total_seats": 60,
    "price": "1500.00",
    "available_seats": 60,
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

### 7. `DELETE /events/:id`

Access is **Event organizer**. `400` invalid ID or confirmed bookings, `401` authentication, `403` ownership, `404` event missing. Deletion also removes cancelled bookings for that event.

Response `200`

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

### 8. `POST /bookings`

Access is **Authenticated attendee or organizer**. `400` invalid input, event started, or insufficient seats. `401` authentication, `403` booking own event, `404` event missing.

Request body

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Response `201`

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
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

### 9. `GET /bookings`

Access is **Authenticated attendee or organizer**. `401` authentication. Returns the signed-in account’s own bookings, newest first. No bookings returns `data: []`.

Response `200`

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Workshop",
        "date": "2099-12-10T10:00:00.000Z",
        "location": "Dhaka"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

### 10. `PATCH /bookings/:id/cancel`

Access is **Booking owner**. `400` invalid ID or event started, `401` authentication, `403` ownership, `404` booking missing, `409` already cancelled.

Response `200`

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
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

## Deployment and submission

- Use Render, Railway, or Vercel for the API and NeonDB, Supabase, or Aiven for PostgreSQL. Render or Railway can use `npm ci && npm run build` as the build command and `npm start` as the service command. Run `npm run db:migrate` against the target database before serving traffic. Set the variables from `.env.example` in the host.
- Publish the repository and live API, then add both public URLs above.
- Record any two of the official interview questions in landscape, with your face visible and 2–4 minutes per answer. Upload to Google Drive with link access or to YouTube as Unlisted, and add the link above. Submit all three links. [Official interview and submission instructions](https://github.com/Apollo-Level2-Web-Dev/B8A2#-technical-interview-video-answer-any-2)
