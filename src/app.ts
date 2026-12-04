import express from 'express';
import { handleError, notFound } from './middleware/error.middleware';
import { authRouter } from './modules/auth/auth.routes';
import { bookingRouter } from './modules/bookings/booking.routes';
import { eventRouter } from './modules/events/event.routes';

export const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/events', eventRouter);
app.use('/api/v1/bookings', bookingRouter);
app.use(notFound);
app.use(handleError);
