import { z } from 'zod';

const nonEmptyText = z.string().trim().min(1);
const positiveInt = z.number().int().min(1).max(2_147_483_647);

const validDateString = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format');

const validPrice = z
  .number()
  .nonnegative('Price must be 0 or greater')
  .refine(
    (val) => Number.isFinite(val) && Math.abs(Math.round(val * 100) - val * 100) < 1e-6,
    'Price must have at most 2 decimal places',
  );

export const createEventSchema = z.object({
  title: nonEmptyText,
  description: nonEmptyText,
  category: nonEmptyText,
  date: validDateString,
  location: nonEmptyText,
  total_seats: positiveInt,
  price: validPrice,
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const eventIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'Invalid event id')
    .refine((val) => Number(val) <= 2_147_483_647, 'Invalid event id'),
});

export const searchEventQuerySchema = z.object({
  search: z.string().optional(),
});
