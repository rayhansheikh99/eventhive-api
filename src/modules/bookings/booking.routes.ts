import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import * as bookings from './booking.controller';

export const bookingRouter = Router();
bookingRouter.use(authenticate);
bookingRouter.post('/', bookings.create);
bookingRouter.get('/', bookings.list);
bookingRouter.patch('/:id/cancel', bookings.cancel);
