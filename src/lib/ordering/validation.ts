import { z } from 'zod'

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(1, 'Name is required'),
  customerPhone: z.string().regex(/^0\d{9}$/, 'Enter a valid SA mobile number'),
  collectionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  collectionTime: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().max(500).optional().default(''),
  lines: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
        optionIds: z.array(z.string().uuid()),
      }),
    )
    .min(1, 'Basket is empty'),
})
