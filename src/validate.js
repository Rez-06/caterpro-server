import { z } from 'zod';
const text = z.string().trim().min(1).max(1000);
export const schemas = {
  category: z.object({ name: text, description: text, image: z.string().url() }),
  package: z.object({ name: text, description: text, categoryId: text, image: z.string().url(),
    gallery: z.array(z.string().url()).max(3).default([]), price: z.number().positive(), minGuests: z.number().int().positive(), info: z.string().max(2000).default(''), available: z.boolean().default(true),
    menu: z.array(z.object({ name: text, description: text, category: text, image: z.string().default('') })).min(1) }),
  booking: z.object({ packageId: text, eventType: text, eventDate: z.coerce.date().refine(d => d > new Date(), 'Date must be in the future'),
    location: text, guests: z.number().int().positive().max(10000), notes: z.string().max(1000).default('') }),
  profile: z.object({ name: text, image: z.string(), phone: z.string(), address: z.string(), businessName: z.string(), businessDescription: z.string(), businessImage: z.string() }).partial(),
  review: z.object({ rating: z.number().int().min(1).max(5), comment: text })
};

