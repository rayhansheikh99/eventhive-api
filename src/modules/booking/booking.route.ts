import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { bookingController } from './booking.controller';
import { bookingIdParamSchema, createBookingSchema } from './booking.validation';

export const bookingRoutes = Router();

bookingRoutes.use(authenticate);

bookingRoutes.post(
  '/',
  validateRequest({ body: createBookingSchema }),
  bookingController.createBooking,
);

bookingRoutes.get('/', bookingController.getUserBookings);

bookingRoutes.patch(
  '/:id/cancel',
  validateRequest({ params: bookingIdParamSchema }),
  bookingController.cancelBooking,
);
