import { Router } from 'express';
import { authenticate, requireOrganizer } from '../../middleware/auth.middleware';
import * as events from './event.controller';

export const eventRouter = Router();
eventRouter.post('/', authenticate, requireOrganizer, events.create);
eventRouter.get('/', events.list);
eventRouter.get('/:id', events.get);
eventRouter.patch('/:id', authenticate, events.update);
eventRouter.delete('/:id', authenticate, events.remove);
