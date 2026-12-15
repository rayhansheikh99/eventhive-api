import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { eventController } from './event.controller';
import {
  createEventSchema,
  eventIdParamSchema,
  searchEventQuerySchema,
  updateEventSchema,
} from './event.validation';

export const eventRoutes = Router();

eventRoutes.post(
  '/',
  authenticate,
  authorize('organizer'),
  validateRequest({ body: createEventSchema }),
  eventController.createEvent,
);

eventRoutes.get(
  '/',
  validateRequest({ query: searchEventQuerySchema }),
  eventController.getAllEvents,
);

eventRoutes.get(
  '/:id',
  validateRequest({ params: eventIdParamSchema }),
  eventController.getEventById,
);

eventRoutes.patch(
  '/:id',
  authenticate,
  validateRequest({ params: eventIdParamSchema, body: updateEventSchema }),
  eventController.updateEvent,
);

eventRoutes.delete(
  '/:id',
  authenticate,
  validateRequest({ params: eventIdParamSchema }),
  eventController.deleteEvent,
);
