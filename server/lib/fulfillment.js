import { z } from 'zod'

const pickupConfirmationSchema = z.object({
  pickupLocation: z.string().trim().min(5).max(500),
  pickupWindow: z.string().trim().min(3).max(120),
  pickupInstructions: z.string().trim().max(1000).default(''),
}).strict()

export function parsePickupConfirmation(fulfillment, input) {
  if (fulfillment !== 'pickup') return null
  return pickupConfirmationSchema.parse(input)
}
