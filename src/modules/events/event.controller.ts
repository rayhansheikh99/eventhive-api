import type { RequestHandler } from 'express';
import { z } from 'zod';
import { requireIdentity } from '../../middleware/auth.middleware';
import { positiveInteger, readId, sendSuccess, validate } from '../../utils/http';
import * as events from './event.service';

const text = z.string().trim().min(1);
const eventBody = z.object({
  title: text,
  description: text,
  category: text,
  date: z.iso.datetime({ offset: true }),
  location: text,
  total_seats: positiveInteger,
  price: z.number().nonnegative().multipleOf(0.01),
}).strict();
const eventPatch = eventBody.partial().refine((value) => Object.keys(value).length > 0, {
  message: 'At least one event field is required',
});
const listQuery = z.object({ search: z.string().optional() });

export const create: RequestHandler = async (req, res) => {
  const data = await events.create(validate(eventBody, req.body), requireIdentity(req).id);
  sendSuccess(res, 201, 'Event created successfully', data);
};

export const list: RequestHandler = async (req, res) => {
  const { search } = validate(listQuery, req.query, 'query');
  sendSuccess(res, 200, 'Events retrieved successfully', await events.list(search));
};

export const get: RequestHandler = async (req, res) => {
  sendSuccess(res, 200, 'Event retrieved successfully', await events.get(readId(req.params.id)));
};

export const update: RequestHandler = async (req, res) => {
  const data = await events.update(readId(req.params.id), requireIdentity(req), () => validate(eventPatch, req.body));
  sendSuccess(res, 200, 'Event updated successfully', data);
};

export const remove: RequestHandler = async (req, res) => {
  await events.remove(readId(req.params.id), requireIdentity(req));
  sendSuccess(res, 200, 'Event deleted successfully', null);
};
