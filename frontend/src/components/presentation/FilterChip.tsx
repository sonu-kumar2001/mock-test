import { Button } from '../actions/Button'
import './filter-chip.scss'
export function FilterChip({
  label,
  selected,
  onClick,
  disabled = false,
}: {
  label: string
  selected: boolean
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Button
      variant="ghost"
      className="filter-chip"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </Button>
  )
}
