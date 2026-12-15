import express, { type Application, type Request, type Response } from 'express';
import { globalErrorHandler, notFoundHandler } from './middleware/error.middleware';
import { authRoutes } from './modules/auth/auth.route';
import { bookingRoutes } from './modules/booking/booking.route';
import { eventRoutes } from './modules/event/event.route';

export const app: Application = express();

app.disable('x-powered-by');
app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'EventHive API is running',
    data: null,
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/bookings', bookingRoutes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
