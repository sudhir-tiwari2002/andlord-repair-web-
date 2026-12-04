import { HttpApi } from './http'
import { MockApi } from './mock'
import type { RepairApi } from './types'

/**
 * Uses VITE_API_BASE_URL when GET /health answers.
 * Otherwise the record stays in this browser.
 */
export async function createApi(): Promise<RepairApi> {
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/$/, '')
  if (base) {
    try {
      const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return new HttpApi(base)
    } catch {
      /* The API is not up. */
    }
  }
  return new MockApi()
}
