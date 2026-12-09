import { z } from 'zod';

const OBJECT_ID = /^[a-fA-F0-9]{24}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDateOnly = (value: string) => {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

const dateField = (label: string) =>
  z
    .union([z.date(), z.string()])
    .refine((v) => v !== undefined && v !== '', { message: `${label} is required` })
    .refine(
      (v) => v instanceof Date ? !Number.isNaN(v.getTime()) : isDateOnly(v),
      { message: `${label} must be a valid date (YYYY-MM-DD)` },
    );

const moneyField = z.union([
  z.number().finite().min(0),
  z.string().regex(/^\d+(?:\.\d+)?$/, 'Enter a valid non-negative amount'),
]);

export const invoiceItemSchema = z.object({
  _id: z.string().optional(),
  lineId: z.string().regex(OBJECT_ID).optional(),
  clientLineKey: z.string().optional(),
  item: z
    .string({ error: 'Please select an item' })
    .regex(OBJECT_ID, 'Please select an item'),
  description: z.string().optional(),
  nameSnapshot: z.string().optional(),
  quantity: z
    .number({ error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1'),
  price: moneyField,
  discount: moneyField.optional(),
  subtotal: moneyField.optional(),
  unitPrice: moneyField.optional(),
  taxRateBps: z.number().int().min(0).max(10000).optional(),
});

export const invoiceSchema = z
  .object({
    _id: z.string().optional(),
    customer: z
      .string({ error: 'Please select a customer' })
      .regex(OBJECT_ID, 'Please select a customer'),
    number: z.string().trim().min(8, 'Invoice number must be at least 8 characters'),
    issued: dateField('Issued date'),
    due: dateField('Due date'),
    notes: z.string().optional(),
    items: z.array(invoiceItemSchema).min(1, 'At least one item is required'),
    subtotal: z.number().min(0).optional(),
    discount: moneyField.optional(),
    total: z.number().min(0).optional(),
  })
  .superRefine((data, ctx) => {
    const dateOnly = (value: string | Date) => value instanceof Date
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : value.slice(0, 10);
    const issued = dateOnly(data.issued as string | Date);
    const due = dateOnly(data.due as string | Date);
    if (ISO_DATE.test(issued) && ISO_DATE.test(due) && due < issued) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['due'],
        message: 'Due date cannot be before the issued date',
      });
    }
  });

export type InvoiceItem = z.infer<typeof invoiceItemSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;

export default invoiceSchema;
