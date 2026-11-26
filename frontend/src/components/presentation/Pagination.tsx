import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../actions/Button'
import { Field, Select } from '../forms/Field'
import './pagination.scss'
export function Pagination({
  limit,
  offset,
  totalCount,
  loading = false,
  countPending = false,
  onPageChange,
}: {
  limit: number
  offset: number
  totalCount: number
  loading?: boolean
  countPending?: boolean
  onPageChange: (page: { limit: number; offset: number }) => void
}) {
  const busy = loading || countPending
  const hasRows = totalCount > offset
  return (
    <nav className="pagination" aria-label="Pagination" aria-busy={busy}>
      <p className="pagination__count">
        {countPending
          ? 'Updating results…'
          : `${hasRows ? offset + 1 : 0}–${hasRows ? Math.min(offset + limit, totalCount) : 0} of ${totalCount}`}
      </p>
      <div className="pagination__controls">
        <Field label="Rows per page">
          {(props) => (
            <Select
              {...props}
              value={limit}
              disabled={busy}
              onChange={(event) =>
                onPageChange({ limit: Number(event.target.value), offset: 0 })
              }
            >
              {Array.from(new Set([25, 50, 100, limit]))
                .sort((a, b) => a - b)
                .map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
            </Select>
          )}
        </Field>
        <div className="pagination__actions">
          <Button
            variant="secondary"
            disabled={busy || offset === 0}
            onClick={() =>
              onPageChange({ limit, offset: Math.max(0, offset - limit) })
            }
          >
            <ChevronLeft aria-hidden="true" />
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={busy || offset + limit >= totalCount}
            onClick={() => onPageChange({ limit, offset: offset + limit })}
          >
            Next
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  )
}
