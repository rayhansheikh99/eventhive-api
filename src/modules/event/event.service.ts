import { withTransaction } from '../../config/db';
import { AppError } from '../../utils/AppError';
import type { AuthPayload } from '../auth/auth.interface';
import type {
  CreateEventDto,
  EventRecord,
  EventWithOrganizer,
  UpdateEventDto,
} from './event.interface';
import { eventRepository } from './event.repository';

function ensureOrganizerOwner(event: EventRecord, user: AuthPayload): void {
  if (user.role !== 'organizer' || event.organizer_id !== user.id) {
    throw new AppError(403, 'You do not have permission to modify this event');
  }
}

export const eventService = {
  async createEvent(payload: CreateEventDto, organizerId: number): Promise<EventRecord> {
    return eventRepository.create(payload, organizerId);
  },

  async getAllEvents(search?: string): Promise<EventRecord[]> {
    return eventRepository.findAll(search);
  },

  async getEventById(id: number): Promise<EventWithOrganizer> {
    const event = await eventRepository.findByIdWithOrganizer(id);
    if (!event) {
      throw new AppError(404, 'Event not found');
    }
    return event;
  },

  async updateEvent(
    id: number,
    payload: UpdateEventDto,
    user: AuthPayload,
  ): Promise<EventRecord> {
    return withTransaction(async (client) => {
      const existing = await eventRepository.findByIdForUpdate(client, id);
      if (!existing) {
        throw new AppError(404, 'Event not found');
      }
      ensureOrganizerOwner(existing, user);

      let nextAvailableSeats: number | undefined;
      if (payload.total_seats !== undefined) {
        const soldTickets = await eventRepository.getConfirmedTicketsCount(client, id);
        nextAvailableSeats = payload.total_seats - soldTickets;
        if (nextAvailableSeats < 0) {
          throw new AppError(400, 'Total seats cannot be lower than confirmed tickets already sold');
        }
      }

      return eventRepository.updateDynamic(client, id, payload, nextAvailableSeats);
    });
  },

  async deleteEvent(id: number, user: AuthPayload): Promise<void> {
    await withTransaction(async (client) => {
      const existing = await eventRepository.findByIdForUpdate(client, id);
      if (!existing) {
        throw new AppError(404, 'Event not found');
      }
      ensureOrganizerOwner(existing, user);

      const hasConfirmed = await eventRepository.hasConfirmedBookings(client, id);
      if (hasConfirmed) {
        throw new AppError(400, 'Cannot delete event with confirmed bookings');
      }

      await eventRepository.deleteById(client, id);
    });
  },
};
