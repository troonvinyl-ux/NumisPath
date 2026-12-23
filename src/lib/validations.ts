import { z } from 'zod';
import { parseCoinMeasurement } from '@/lib/coinMeasurements';
const optionalMeasurement=z.string().trim().refine(value=>!value||parseCoinMeasurement(value)!==undefined,'Enter a number greater than zero, or leave blank.');
export const coinMeasurementsSchema=z.object({weight:optionalMeasurement,diameter:optionalMeasurement,notes:z.string().trim().max(600,'Use up to 600 characters.')});
export const bullionSchema=z.object({metal:z.enum(['Gold','Silver']),weight:z.coerce.number().positive('Enter a weight greater than zero.').max(1000000),purity:z.coerce.number().positive('Enter purity greater than zero.').max(100,'Purity cannot exceed 100%.'),price:z.coerce.number().positive('Enter a current price greater than zero.'),unit:z.enum(['gram','troy-ounce'])});
export type BullionInput=z.infer<typeof bullionSchema>;
export const puritySchema=z.object({karat:z.coerce.number().positive().max(24,'Gold purity cannot exceed 24 karats.'),weight:z.coerce.number().positive('Enter a weight greater than zero.')});
export const romanSchema=z.object({value:z.coerce.number().int().min(1,'Enter a year from 1 to 3999.').max(3999,'Enter a year from 1 to 3999.')});
