import { Link } from 'react-router-dom'
export default function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p>This address does not match a fleet operations page.</p>
      <Link to="/">Return to dashboard</Link>
    </>
  )
}
