import { NavLink, Outlet } from 'react-router-dom'
import { useApi } from '../context'

export function Layout() {
  const { api, landlord, logout } = useApi()
  return (
    <div className="app">
      <header className="band">
        <div className="band-inner">
          <NavLink to="/" end className="brand">
            <span>Repair book</span>
            <small>Repairs and this month’s rent</small>
          </NavLink>
          <nav className="band-nav" aria-label="Landlord">
            <NavLink to="/" end>
              Board
            </NavLink>
            <NavLink to="/units">Units</NavLink>
          </nav>
          <div className="band-user">
            <span>{landlord?.name}</span>
            <button type="button" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      {api.mode === 'mock' ? (
        <p className="banner">The API is not connected. This browser is keeping the record on this computer.</p>
      ) : (
        <p className="banner banner-live">Connected to the API.</p>
      )}
      <main className="shell">
        <Outlet />
      </main>
    </div>
  )
}
