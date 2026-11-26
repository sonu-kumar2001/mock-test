import { InlineNotice } from '../components/feedback/Feedback'
import { ToastProvider } from '../components/feedback/ToastProvider'
import { useErrorToast } from '../components/feedback/useErrorToast'
import { environment } from '../config/environment'
import { AppProviders } from './providers/AppProviders'
import { AppRouter } from './router'

function ConfiguredApp() {
  useErrorToast(
    environment.success
      ? null
      : 'Check the frontend environment settings and rebuild the application.',
  )
  if (!environment.success) {
    return (
      <main className="page">
        <h1>Configuration needs attention</h1>
        <InlineNotice tone="danger">
          Check the frontend environment settings and rebuild the application.
        </InlineNotice>
        <ul>
          {environment.error.issues.map((issue) => (
            <li key={issue.path.join('.')}>
              {issue.path.join('.')}: {issue.message}
            </li>
          ))}
        </ul>
      </main>
    )
  }
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  )
}

export function App() {
  return (
    <ToastProvider>
      <ConfiguredApp />
    </ToastProvider>
  )
}
