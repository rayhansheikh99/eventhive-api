import type { RequestHandler } from 'express';
import { AppError } from '../../utils/AppError';
import { sendResponse } from '../../utils/sendResponse';
import type { CreateBookingDto } from './booking.interface';
import { bookingService } from './booking.service';

export const bookingController = {
  createBooking: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const booking = await bookingService.createBooking(req.body as CreateBookingDto, req.user.id);
    sendResponse(res, {
      statusCode: 201,
      message: 'Tickets booked successfully',
      data: booking,
    });
  }) as RequestHandler,

  getUserBookings: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const bookings = await bookingService.getUserBookings(req.user.id);
    sendResponse(res, {
      statusCode: 200,
      message: 'Bookings retrieved successfully',
      data: bookings,
    });
  }) as RequestHandler,

  cancelBooking: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const bookingId = Number(req.params.id);
    const cancelled = await bookingService.cancelBooking(bookingId, req.user.id);
    sendResponse(res, {
      statusCode: 200,
      message: 'Booking cancelled successfully',
      data: cancelled,
    });
  }) as RequestHandler,
};
