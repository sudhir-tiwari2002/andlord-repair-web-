import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Landlord, LoginInput, RepairApi } from './api/types'

interface ApiContextValue {
  api: RepairApi
  landlord: Landlord | null
  login: (input: LoginInput) => Promise<void>
  logout: () => void
}

const ApiContext = createContext<ApiContextValue | null>(null)

export function ApiProvider({ api, children }: { api: RepairApi; children: ReactNode }) {
  const [landlord, setLandlord] = useState<Landlord | null>(() => api.currentLandlord())

  useEffect(() => {
    api.setUnauthorizedHandler(() => setLandlord(null))
  }, [api])

  const value = useMemo<ApiContextValue>(
    () => ({
      api,
      landlord,
      login: async (input) => {
        const next = await api.login(input)
        setLandlord(next)
      },
      logout: () => {
        api.logout()
        setLandlord(null)
      },
    }),
    [api, landlord],
  )

  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>
}

export function useApi(): ApiContextValue {
  const value = useContext(ApiContext)
  if (!value) throw new Error('useApi must be used inside ApiProvider')
  return value
}
