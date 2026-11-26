import { lazy, Suspense } from 'react'
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom'
import { LoadingSkeleton, ErrorState } from '../components/feedback/Feedback'
import { useErrorToast } from '../components/feedback/useErrorToast'
import { OperationsShell } from './integration/OperationsShell'

const Dashboard = lazy(() => import('./integration/DashboardRoute'))
const Geofences = lazy(() => import('./integration/GeofencesRoute'))
const Vehicles = lazy(() => import('./integration/VehiclesRoute'))
const Alerts = lazy(() => import('./integration/AlertsRoute'))
const History = lazy(() => import('./integration/HistoryRoute'))
const NotFound = lazy(() => import('../pages/NotFoundPage'))

function PageLoadingBoundary() {
  return (
    <Suspense fallback={<LoadingSkeleton label="Loading page" />}>
      <Outlet />
    </Suspense>
  )
}
function RouteError() {
  useErrorToast('Unable to open this page. Reload the page to try again.')
  return (
    <main className="page">
      <h1>Unable to open this page</h1>
      <ErrorState
        message="Reload the page to try again."
        onRetry={() => window.location.reload()}
      />
      <a href="/">Return to dashboard</a>
    </main>
  )
}
const router = createBrowserRouter([
  {
    element: <OperationsShell />,
    errorElement: <RouteError />,
    children: [
      {
        element: <PageLoadingBoundary />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'geofences', element: <Geofences /> },
          { path: 'vehicles', element: <Vehicles /> },
          { path: 'alerts', element: <Alerts /> },
          { path: 'history', element: <History /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
