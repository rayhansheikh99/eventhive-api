import type { RequestHandler } from 'express';
import { AppError } from '../../utils/AppError';
import { sendResponse } from '../../utils/sendResponse';
import type { CreateEventDto, UpdateEventDto } from './event.interface';
import { eventService } from './event.service';

export const eventController = {
  createEvent: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const event = await eventService.createEvent(req.body as CreateEventDto, req.user.id);
    sendResponse(res, {
      statusCode: 201,
      message: 'Event created successfully',
      data: event,
    });
  }) as RequestHandler,

  getAllEvents: (async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const events = await eventService.getAllEvents(search);
    sendResponse(res, {
      statusCode: 200,
      message: 'Events retrieved successfully',
      data: events,
    });
  }) as RequestHandler,

  getEventById: (async (req, res) => {
    const eventId = Number(req.params.id);
    const event = await eventService.getEventById(eventId);
    sendResponse(res, {
      statusCode: 200,
      message: 'Event retrieved successfully',
      data: event,
    });
  }) as RequestHandler,

  updateEvent: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const eventId = Number(req.params.id);
    const updated = await eventService.updateEvent(eventId, req.body as UpdateEventDto, req.user);
    sendResponse(res, {
      statusCode: 200,
      message: 'Event updated successfully',
      data: updated,
    });
  }) as RequestHandler,

  deleteEvent: (async (req, res) => {
    if (!req.user) throw new AppError(401, 'Authentication token is missing');
    const eventId = Number(req.params.id);
    await eventService.deleteEvent(eventId, req.user);
    sendResponse(res, {
      statusCode: 200,
      message: 'Event deleted successfully',
      data: null,
    });
  }) as RequestHandler,
};
