import type { PoolClient } from 'pg';
import { pool } from '../../config/db';
import type { BookingRecord, BookingStatus, UserBookingItem } from './booking.interface';

type Queryable = Pick<PoolClient, 'query'>;

interface UserBookingRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
}

export const bookingRepository = {
  async deductEventSeats(client: Queryable, eventId: number, quantity: number): Promise<void> {
    await client.query(
      `UPDATE events
       SET available_seats = available_seats - $2,
           updated_at = statement_timestamp()
       WHERE id = $1`,
      [eventId, quantity],
    );
  },

  async restoreEventSeats(client: Queryable, eventId: number, quantity: number): Promise<void> {
    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $2,
           updated_at = statement_timestamp()
       WHERE id = $1`,
      [eventId, quantity],
    );
  },

  async createBooking(
    client: Queryable,
    eventId: number,
    attendeeId: number,
    ticketsBooked: number,
    unitPrice: string,
  ): Promise<BookingRecord> {
    const result = await client.query<BookingRecord>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
       VALUES ($1, $2, $3, round($4::numeric * $3::integer, 2))
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [eventId, attendeeId, ticketsBooked, unitPrice],
    );
    return result.rows[0];
  },

  async findByUserId(userId: number): Promise<UserBookingItem[]> {
    const result = await pool.query<UserBookingRow>(
      `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
              e.id AS event_id, e.title AS event_title, e.date AS event_date, e.location AS event_location
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.attendee_id = $1
       ORDER BY b.created_at DESC, b.id DESC`,
      [userId],
    );

    return result.rows.map((row) => ({
      id: row.id,
      event: {
        id: row.event_id,
        title: row.event_title,
        date: row.event_date,
        location: row.event_location,
      },
      tickets_booked: row.tickets_booked,
      total_price: row.total_price,
      status: row.status,
      created_at: row.created_at,
    }));
  },

  async findById(client: Queryable, id: number): Promise<BookingRecord | null> {
    const result = await client.query<BookingRecord>(
      `SELECT id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at
       FROM bookings
       WHERE id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  },

  async markCancelled(client: Queryable, id: number): Promise<BookingRecord> {
    const result = await client.query<BookingRecord>(
      `UPDATE bookings
       SET status = 'cancelled',
           updated_at = statement_timestamp()
       WHERE id = $1
       RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`,
      [id],
    );
    return result.rows[0];
  },
};
