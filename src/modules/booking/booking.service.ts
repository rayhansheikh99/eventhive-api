import { withTransaction } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { eventRepository } from '../event/event.repository';
import type { BookingRecord, CreateBookingDto, UserBookingItem } from './booking.interface';
import { bookingRepository } from './booking.repository';

export const bookingService = {
  async createBooking(payload: CreateBookingDto, userId: number): Promise<BookingRecord> {
    return withTransaction(async (client) => {
      const event = await eventRepository.findByIdForUpdate(client, payload.event_id);
      if (!event) {
        throw new AppError(404, 'Event not found');
      }

      if (event.organizer_id === userId) {
        throw new AppError(403, 'Organizers cannot book tickets for their own events');
      }

      if (event.date.getTime() <= Date.now()) {
        throw new AppError(400, 'Cannot book tickets for an event that has already passed');
      }

      if (event.available_seats < payload.tickets_booked) {
        throw new AppError(400, 'Insufficient available seats for this event');
      }

      await bookingRepository.deductEventSeats(client, event.id, payload.tickets_booked);
      return bookingRepository.createBooking(
        client,
        event.id,
        userId,
        payload.tickets_booked,
        event.price,
      );
    });
  },

  async getUserBookings(userId: number): Promise<UserBookingItem[]> {
    return bookingRepository.findByUserId(userId);
  },

  async cancelBooking(bookingId: number, userId: number): Promise<BookingRecord> {
    return withTransaction(async (client) => {
      const initial = await bookingRepository.findById(client, bookingId);
      if (!initial) {
        throw new AppError(404, 'Booking not found');
      }

      const event = await eventRepository.findByIdForUpdate(client, initial.event_id);
      if (!event) {
        throw new AppError(404, 'Event not found');
      }

      const booking = await bookingRepository.findById(client, bookingId);
      if (!booking) {
        throw new AppError(404, 'Booking not found');
      }

      if (booking.attendee_id !== userId) {
        throw new AppError(403, 'You do not have permission to cancel this booking');
      }

      if (booking.status === 'cancelled') {
        throw new AppError(409, 'Booking is already cancelled');
      }

      if (event.date.getTime() <= Date.now()) {
        throw new AppError(400, 'Cannot cancel a booking after the event has started');
      }

      const cancelled = await bookingRepository.markCancelled(client, booking.id);
      await bookingRepository.restoreEventSeats(client, event.id, booking.tickets_booked);
      return cancelled;
    });
  },
};
