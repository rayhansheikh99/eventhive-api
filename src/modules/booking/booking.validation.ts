import { z } from 'zod';

const positiveInt = z.number().int().min(1).max(2_147_483_647);

export const createBookingSchema = z.object({
  event_id: positiveInt,
  tickets_booked: positiveInt,
});

export const bookingIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'Invalid booking id')
    .refine((val) => Number(val) <= 2_147_483_647, 'Invalid booking id'),
});
