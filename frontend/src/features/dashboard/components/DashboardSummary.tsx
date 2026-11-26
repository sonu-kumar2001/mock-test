import '../styles/dashboard-summary.scss'
export function DashboardSummary({
  metrics,
}: {
  metrics: readonly { label: string; value: string | number; detail: string }[]
}) {
  return (
    <dl className="dashboard-summary">
      {metrics.map((metric) => (
        <div key={metric.label}>
          <dt>{metric.label}</dt>
          <dd>{metric.value}</dd>
          <span>{metric.detail}</span>
        </div>
      ))}
    </dl>
  )
}
