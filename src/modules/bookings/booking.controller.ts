import type { RequestHandler } from 'express';
import { z } from 'zod';
import { requireIdentity } from '../../middleware/auth.middleware';
import { positiveInteger, readId, sendSuccess, validate } from '../../utils/http';
import * as bookings from './booking.service';

const bookingBody = z.object({ event_id: positiveInteger, tickets_booked: positiveInteger }).strict();

export const create: RequestHandler = async (req, res) => {
  const data = await bookings.create(validate(bookingBody, req.body), requireIdentity(req).id);
  sendSuccess(res, 201, 'Tickets booked successfully', data);
};

export const list: RequestHandler = async (req, res) => {
  const data = await bookings.list(requireIdentity(req).id);
  sendSuccess(res, 200, 'Bookings retrieved successfully', data);
};

export const cancel: RequestHandler = async (req, res) => {
  const data = await bookings.cancel(readId(req.params.id), requireIdentity(req).id);
  sendSuccess(res, 200, 'Booking cancelled successfully', data);
};
