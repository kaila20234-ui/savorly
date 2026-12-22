import { z } from 'zod'

export const deliveryAreaInputSchema = z.object({
  state: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(80),
  deliveryFeeCents: z.number().int().min(0).max(100_000_000).default(0),
}).strict().refine(
  ({ state, city, area }) => [state, city, area].every((part) => normalizePart(part).length > 0),
  'State, city, and area must contain letters or numbers.',
)

export const deliveryAreasInputSchema = z.array(deliveryAreaInputSchema).max(30)

function normalizePart(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function deliveryAreaKey({ state, city, area }) {
  return [state, city, area].map(normalizePart).join('/')
}

export function normalizeDeliveryAreas(areas) {
  const unique = new Map()
  for (const input of deliveryAreasInputSchema.parse(areas)) {
    const area = {
      state: input.state,
      city: input.city,
      area: input.area,
      deliveryFeeCents: input.deliveryFeeCents,
    }
    area.key = deliveryAreaKey(area)
    if (!unique.has(area.key)) unique.set(area.key, area)
  }
  return [...unique.values()]
}

export function isDeliveryAreaKey(value) {
  return typeof value === 'string'
    && value.length <= 250
    && /^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/.test(value)
}

export function deliveryAreaLabel(area) {
  return [area.area, area.city, area.state].join(', ')
}

export function storeCoversDeliveryArea(store, key) {
  return Boolean(key && store.deliveryAreas?.some((area) => area.key === key))
}
