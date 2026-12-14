import { z } from 'zod';
export const bullionSchema=z.object({metal:z.enum(['Gold','Silver']),weight:z.coerce.number().positive('Enter a weight greater than zero.').max(1000000),purity:z.coerce.number().positive('Enter purity greater than zero.').max(100,'Purity cannot exceed 100%.'),price:z.coerce.number().positive('Enter a current price greater than zero.'),unit:z.enum(['gram','troy-ounce'])});
export type BullionInput=z.infer<typeof bullionSchema>;
export const puritySchema=z.object({karat:z.coerce.number().positive().max(24,'Gold purity cannot exceed 24 karats.'),weight:z.coerce.number().positive('Enter a weight greater than zero.')});
export const romanSchema=z.object({value:z.coerce.number().int().min(1,'Enter a year from 1 to 3999.').max(3999,'Enter a year from 1 to 3999.')});
