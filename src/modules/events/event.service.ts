import type { PoolClient } from 'pg';
import { inTransaction, pool } from '../../config/db';
import type { Identity } from '../../middleware/auth.middleware';
import { AppError } from '../../utils/app-error';

export type EventInput = {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
};

type EventRow = Omit<EventInput, 'date' | 'price'> & {
  id: number;
  date: Date;
  price: string;
  available_seats: number;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
};

const updateFields = [
  'title', 'description', 'category', 'date', 'location', 'total_seats', 'price',
] as const;

export async function create(input: EventInput, organizerId: number): Promise<EventRow> {
  const { title, description, category, date, location, total_seats, price } = input;
  const result = await pool.query<EventRow>(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, round($7::numeric, 2), $8) RETURNING *`,
    [title, description, category, date, location, total_seats, price, organizerId],
  );
  return result.rows[0];
}

export async function list(search?: string): Promise<EventRow[]> {
  if (search === undefined) {
    const result = await pool.query<EventRow>('SELECT * FROM events ORDER BY created_at DESC, id DESC');
    return result.rows;
  }

  const literal = search.replace(/[!%_]/g, '!$&');
  const result = await pool.query<EventRow>(
    `SELECT * FROM events
     WHERE title ILIKE $1 ESCAPE '!' OR description ILIKE $1 ESCAPE '!'
     ORDER BY created_at DESC, id DESC`,
    [`%${literal}%`],
  );
  return result.rows;
}

type EventDetail = EventRow & { organizer: { id: number; name: string; email: string } };

export async function get(id: number): Promise<EventDetail> {
  const { rows: [event] } = await pool.query<EventDetail>(
    `SELECT events.*, json_build_object('id', users.id, 'name', users.name, 'email', users.email) AS organizer
     FROM events JOIN users ON users.id = events.organizer_id WHERE events.id = $1`,
    [id],
  );
  if (!event) throw new AppError(404, 'Event not found');
  return event;
}

export async function lockEvent(client: PoolClient, id: number): Promise<EventRow> {
  const { rows: [event] } = await client.query<EventRow>(
    'SELECT * FROM events WHERE id = $1 FOR UPDATE',
    [id],
  );
  if (!event) throw new AppError(404, 'Event not found');
  return event;
}

function verifyOwner(event: EventRow, user: Identity): void {
  if (user.role !== 'organizer' || event.organizer_id !== user.id) {
    throw new AppError(403, 'Only the event organizer can modify this event');
  }
}

export async function update(
  id: number,
  user: Identity,
  readChanges: () => Partial<EventInput>,
): Promise<EventRow> {
  return inTransaction(async (client) => {
    const event = await lockEvent(client, id);
    verifyOwner(event, user);

    const changes = readChanges();
    const assignments: string[] = ['updated_at = statement_timestamp()'];
    const values: Array<string | number> = [id];

    for (const key of updateFields) {
      const value = changes[key];
      if (value === undefined) continue;
      values.push(value);
      const parameter = `$${values.length}`;
      assignments.push(key === 'price' ? `price = round(${parameter}::numeric, 2)` : `${key} = ${parameter}`);
    }

    if (changes.total_seats !== undefined) {
      const { rows: [seats] } = await client.query<{ sold: number }>(
        "SELECT COALESCE(sum(tickets_booked), 0)::integer AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
        [id],
      );
      const available = changes.total_seats - seats.sold;
      if (available < 0) throw new AppError(400, 'Total seats cannot be less than confirmed tickets');
      values.push(available);
      assignments.push(`available_seats = $${values.length}`);
    }

    const result = await client.query<EventRow>(
      `UPDATE events SET ${assignments.join(', ')} WHERE id = $1 RETURNING *`,
      values,
    );
    return result.rows[0];
  });
}

export async function remove(id: number, user: Identity): Promise<void> {
  await inTransaction(async (client) => {
    const event = await lockEvent(client, id);
    verifyOwner(event, user);

    const confirmed = await client.query(
      "SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1",
      [id],
    );
    if (confirmed.rows.length) throw new AppError(400, 'Event has confirmed bookings');
    await client.query('DELETE FROM events WHERE id = $1', [id]);
  });
}
