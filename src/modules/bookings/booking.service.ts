import { inTransaction, pool } from '../../config/db';
import { AppError } from '../../utils/app-error';
import { lockEvent } from '../events/event.service';

export type BookingInput = { event_id: number; tickets_booked: number };
type Booking = BookingInput & {
  id: number;
  attendee_id: number;
  total_price: string;
  status: 'confirmed' | 'cancelled';
  created_at: Date;
  updated_at: Date;
};

export async function create(input: BookingInput, attendeeId: number): Promise<Booking> {
  return inTransaction(async (client) => {
    const { event_id, tickets_booked } = input;
    const event = await lockEvent(client, event_id);
    if (event.organizer_id === attendeeId) {
      throw new AppError(403, 'Organizers cannot book their own events');
    }
    if (event.date.getTime() <= Date.now()) throw new AppError(400, 'Event has already started');
    if (event.available_seats < tickets_booked) {
      throw new AppError(400, 'Insufficient available seats for this event');
    }

    await client.query(
      'UPDATE events SET available_seats = available_seats - $2, updated_at = statement_timestamp() WHERE id = $1',
      [event_id, tickets_booked],
    );
    const result = await client.query<Booking>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
       VALUES ($1, $2, $3, $4::numeric * $3::integer) RETURNING *`,
      [event_id, attendeeId, tickets_booked, event.price],
    );
    return result.rows[0];
  });
}

type BookingSummary = Pick<Booking, 'id' | 'tickets_booked' | 'total_price' | 'status' | 'created_at'>;
type EventSummary = { id: number; title: string; date: Date; location: string };

export async function list(attendeeId: number): Promise<Array<BookingSummary & { event: EventSummary }>> {
  const result = await pool.query<BookingSummary & {
    event_id: number; event_title: string; event_date: Date; event_location: string;
  }>(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title, e.date AS event_date, e.location AS event_location
     FROM bookings b JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1 ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );
  return result.rows.map(({ event_id, event_title, event_date, event_location, ...booking }) => ({
    ...booking,
    event: { id: event_id, title: event_title, date: event_date, location: event_location },
  }));
}

export async function cancel(id: number, attendeeId: number): Promise<Booking> {
  return inTransaction(async (client) => {
    const { rows: [reference] } = await client.query<Pick<Booking, 'event_id'>>(
      'SELECT event_id FROM bookings WHERE id = $1',
      [id],
    );
    if (!reference) throw new AppError(404, 'Booking not found');

    const event = await lockEvent(client, reference.event_id);
    const { rows: [booking] } = await client.query<Booking>('SELECT * FROM bookings WHERE id = $1', [id]);
    if (!booking) throw new AppError(404, 'Booking not found');
    if (booking.attendee_id !== attendeeId) throw new AppError(403, 'You do not own this booking');
    if (booking.status === 'cancelled') throw new AppError(409, 'Booking is already cancelled');
    if (event.date.getTime() <= Date.now()) throw new AppError(400, 'Event has already started');

    const result = await client.query<Booking>(
      "UPDATE bookings SET status = 'cancelled', updated_at = statement_timestamp() WHERE id = $1 RETURNING *",
      [id],
    );
    await client.query(
      'UPDATE events SET available_seats = available_seats + $2, updated_at = statement_timestamp() WHERE id = $1',
      [event.id, booking.tickets_booked],
    );
    return result.rows[0];
  });
}
