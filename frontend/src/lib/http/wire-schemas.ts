import { z } from 'zod'
export const timeNsSchema = z.string().regex(/^\d+$/)
export const timestampSchema = z.iso.datetime({ offset: true })
export const latitudeSchema = z.number().finite().min(-90).max(90)
export const longitudeSchema = z.number().finite().min(-180).max(180)
