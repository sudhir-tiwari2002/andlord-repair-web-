import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { messageOf } from './api/errors'
import { createApi } from './api/client'
import type { RepairApi } from './api/types'
import { Layout } from './components/Layout'
import { ApiProvider, useApi } from './context'
import { BoardPage } from './pages/BoardPage'
import { LoginPage } from './pages/LoginPage'
import { RepairPage } from './pages/RepairPage'
import { TenantPage } from './pages/TenantPage'
import { UnitPage } from './pages/UnitPage'
import { UnitsPage } from './pages/UnitsPage'

function RequireAuth() {
  const { landlord } = useApi()
  const location = useLocation()
  if (!landlord) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

function Router() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/t/:token" element={<TenantPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route path="/" element={<BoardPage />} />
            <Route path="/units" element={<UnitsPage />} />
            <Route path="/units/:unitId" element={<UnitPage />} />
            <Route path="/repairs/:repairId" element={<RepairPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export function App() {
  const [api, setApi] = useState<RepairApi | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void createApi()
      .then((next) => {
        if (live) setApi(next)
      })
      .catch((caught) => {
        if (live) setError(messageOf(caught))
      })
    return () => {
      live = false
    }
  }, [])

  if (error) {
    return (
      <p className="boot" role="alert">
        {error}
      </p>
    )
  }
  if (!api) return <p className="boot">Opening the book…</p>
  return (
    <ApiProvider api={api}>
      <Router />
    </ApiProvider>
  )
}
