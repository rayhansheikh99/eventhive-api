import type { PoolClient } from 'pg';
import { pool } from '../../config/db';
import type {
  CreateEventDto,
  EventRecord,
  EventWithOrganizer,
  UpdateEventDto,
} from './event.interface';

type Queryable = Pick<PoolClient, 'query'>;

interface EventOrganizerRow extends EventRecord {
  organizer_name: string;
  organizer_email: string;
}

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateEventDto> = [
  'title',
  'description',
  'category',
  'date',
  'location',
  'total_seats',
  'price',
];

export const eventRepository = {
  async create(input: CreateEventDto, organizerId: number): Promise<EventRecord> {
    const result = await pool.query<EventRecord>(
      `INSERT INTO events (
         title, description, category, date, location,
         total_seats, available_seats, price, organizer_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $6, round($7::numeric, 2), $8)
       RETURNING id, title, description, category, date, location,
                 total_seats, available_seats, price, organizer_id, created_at, updated_at`,
      [
        input.title,
        input.description,
        input.category,
        input.date,
        input.location,
        input.total_seats,
        input.price,
        organizerId,
      ],
    );
    return result.rows[0];
  },

  async findAll(search?: string): Promise<EventRecord[]> {
    const keyword = search?.trim();
    if (!keyword) {
      const result = await pool.query<EventRecord>(
        `SELECT id, title, description, category, date, location,
                total_seats, available_seats, price, organizer_id, created_at, updated_at
         FROM events
         ORDER BY created_at DESC, id DESC`,
      );
      return result.rows;
    }

    const escaped = keyword.replace(/[!%_]/g, '!$&');
    const result = await pool.query<EventRecord>(
      `SELECT id, title, description, category, date, location,
              total_seats, available_seats, price, organizer_id, created_at, updated_at
       FROM events
       WHERE title ILIKE $1 ESCAPE '!' OR description ILIKE $1 ESCAPE '!'
       ORDER BY created_at DESC, id DESC`,
      [`%${escaped}%`],
    );
    return result.rows;
  },

  async findByIdWithOrganizer(id: number): Promise<EventWithOrganizer | null> {
    const result = await pool.query<EventOrganizerRow>(
      `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
              e.total_seats, e.available_seats, e.price, e.organizer_id,
              e.created_at, e.updated_at,
              u.name AS organizer_name, u.email AS organizer_email
       FROM events e
       JOIN users u ON u.id = e.organizer_id
       WHERE e.id = $1`,
      [id],
    );

    const row = result.rows[0];
    if (!row) return null;

    const { organizer_name, organizer_email, ...event } = row;
    return {
      ...event,
      organizer: {
        id: event.organizer_id,
        name: organizer_name,
        email: organizer_email,
      },
    };
  },

  async findByIdForUpdate(client: Queryable, id: number): Promise<EventRecord | null> {
    const result = await client.query<EventRecord>(
      `SELECT id, title, description, category, date, location,
              total_seats, available_seats, price, organizer_id, created_at, updated_at
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );
    return result.rows[0] ?? null;
  },

  async getConfirmedTicketsCount(client: Queryable, eventId: number): Promise<number> {
    const result = await client.query<{ sold: number }>(
      `SELECT COALESCE(SUM(tickets_booked), 0)::integer AS sold
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    return result.rows[0].sold;
  },

  async hasConfirmedBookings(client: Queryable, eventId: number): Promise<boolean> {
    const result = await client.query(
      `SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
      [eventId],
    );
    return result.rows.length > 0;
  },

  async updateDynamic(
    client: Queryable,
    id: number,
    changes: UpdateEventDto,
    recalculatedAvailableSeats?: number,
  ): Promise<EventRecord> {
    const setClauses: string[] = ['updated_at = statement_timestamp()'];
    const params: Array<string | number> = [id];

    for (const field of UPDATABLE_COLUMNS) {
      const value = changes[field];
      if (value === undefined) continue;

      params.push(value);
      const placeholder = `$${params.length}`;
      if (field === 'price') {
        setClauses.push(`price = round(${placeholder}::numeric, 2)`);
      } else {
        setClauses.push(`${field} = ${placeholder}`);
      }
    }

    if (recalculatedAvailableSeats !== undefined) {
      params.push(recalculatedAvailableSeats);
      setClauses.push(`available_seats = $${params.length}`);
    }

    const result = await client.query<EventRecord>(
      `UPDATE events
       SET ${setClauses.join(', ')}
       WHERE id = $1
       RETURNING id, title, description, category, date, location,
                 total_seats, available_seats, price, organizer_id, created_at, updated_at`,
      params,
    );
    return result.rows[0];
  },

  async deleteById(client: Queryable, id: number): Promise<void> {
    await client.query('DELETE FROM events WHERE id = $1', [id]);
  },
};
