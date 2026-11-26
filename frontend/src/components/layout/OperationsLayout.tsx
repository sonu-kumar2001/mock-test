import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  History,
  LayoutDashboard,
  MapPin,
  Menu,
  Pentagon,
  Plus,
  RadioTower,
  Truck,
} from 'lucide-react'
import { ActionLink, IconButton } from '../actions/Button'
import { Dialog } from '../overlays/Dialog'
import './operations-layout.scss'
const destinations = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/geofences', label: 'Geofences', icon: Pentagon },
  { path: '/vehicles', label: 'Vehicles', icon: Truck },
  { path: '/alerts', label: 'Alert rules', icon: BellRing },
  { path: '/history', label: 'Event history', icon: History },
]
function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="operations-navigation" aria-label="Main navigation">
      {destinations.map(({ path, label, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          title={label}
          aria-label={label}
          onClick={onNavigate}
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
export function OperationsLayout({ status }: { status?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const currentPage =
    destinations.find((item) => item.path === location.pathname)?.label ??
    'Page not found'
  return (
    <div
      className={`operations-layout${collapsed ? ' operations-layout--collapsed' : ''}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="operations-sidebar" aria-label="Operations sidebar">
        <div className="operations-sidebar__brand">
          <RadioTower aria-hidden="true" size={28} />
          <div className="operations-sidebar__wordmark">
            FleetPulse<span>Operations console</span>
          </div>
          <IconButton
            variant="ghost"
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight aria-hidden="true" />
            ) : (
              <ChevronLeft aria-hidden="true" />
            )}
          </IconButton>
        </div>
        <Navigation />
        <div className="operations-sidebar__footer">
          <span>Geofencing & tracking</span>
          <p>One place for your fleet.</p>
        </div>
      </aside>
      <div className="operations-layout__body">
        <header className="operations-header">
          <div className="operations-header__location">
            <IconButton
              className="operations-header__menu"
              variant="ghost"
              label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu aria-hidden="true" />
            </IconButton>
            <span className="operations-header__workspace">
              Fleet operations
            </span>
            <span className="operations-header__separator" aria-hidden="true">
              /
            </span>
            <span className="operations-header__current">{currentPage}</span>
          </div>
          <div className="operations-header__actions">
            {status}
            <ActionLink variant="secondary" to="/?recordLocation=1">
              <MapPin aria-hidden="true" />
              Record location
            </ActionLink>
            <ActionLink to="/geofences?create=1">
              <Plus aria-hidden="true" />
              Create geofence
            </ActionLink>
          </div>
        </header>
        <main
          id="main-content"
          className="page operations-content"
          tabIndex={-1}
        >
          <Outlet />
        </main>
        <footer className="operations-layout__footer">
          <span>FleetPulse</span>
          <span>Geofencing & real-time alerts</span>
        </footer>
      </div>
      <Dialog
        open={mobileOpen}
        title="FleetPulse navigation"
        placement="start"
        onClose={() => setMobileOpen(false)}
      >
        <Navigation onNavigate={() => setMobileOpen(false)} />
      </Dialog>
    </div>
  )
}
