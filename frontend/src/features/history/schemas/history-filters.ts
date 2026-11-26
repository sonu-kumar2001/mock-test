import { z } from 'zod'
import { localDateTimeToTimestamp } from '../../../lib/date-time'
const choice = z
  .string()
  .trim()
  .refine((value) => !value.includes('\0'), 'Choose a valid reference')
const localDate = z
  .string()
  .refine(
    (value) => value === '' || localDateTimeToTimestamp(value) !== null,
    'Enter a valid date and time in the displayed timezone.',
  )
export const historyFilterDraftSchema = z
  .object({
    vehicleId: choice,
    geofenceId: choice,
    startLocal: localDate,
    endLocal: localDate,
  })
  .superRefine((value, context) => {
    const start = localDateTimeToTimestamp(value.startLocal),
      end = localDateTimeToTimestamp(value.endLocal)
    if (start && end && start > end)
      context.addIssue({
        code: 'custom',
        path: ['endLocal'],
        message: 'End date must not be before start date.',
      })
  })
export type HistoryFilterDraft = z.infer<typeof historyFilterDraftSchema>
