import { ApiError } from './errors'
import type {
  CreateRepairInput,
  Landlord,
  LoginInput,
  LoginResult,
  NoteInput,
  Photo,
  ReceiptInput,
  RentLine,
  Repair,
  RepairApi,
  RepairNote,
  TenantRepairInput,
  TenantView,
  Unit,
  UnitDetail,
  UnitWrite,
} from './types'

const SESSION_KEY = 'repair-book.http-session'

interface Session {
  accessToken: string
  landlord: Landlord
}

interface Kv {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function readSession(storage: Kv): Session | null {
  try {
    const raw = storage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Session
    if (!parsed.accessToken || !parsed.landlord) return null
    return parsed
  } catch {
    return null
  }
}

export class HttpApi implements RepairApi {
  readonly mode = 'http' as const
  private unauthorized: () => void = () => {}

  constructor(
    readonly baseUrl: string,
    private readonly storage: Kv = sessionStorage,
  ) {}

  setUnauthorizedHandler(handler: () => void): void {
    this.unauthorized = handler
  }

  currentLandlord(): Landlord | null {
    return readSession(this.storage)?.landlord ?? null
  }

  async login(input: LoginInput): Promise<Landlord> {
    const result = await this.request<LoginResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    }, false)
    const session: Session = { accessToken: result.accessToken, landlord: result.landlord }
    try {
      this.storage.setItem(SESSION_KEY, JSON.stringify(session))
    } catch {
      throw new ApiError('This browser could not keep the sign-in.', 500)
    }
    return result.landlord
  }

  logout(): void {
    try {
      this.storage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }

  listUnits(): Promise<Unit[]> {
    return this.request('/units')
  }

  createUnit(input: UnitWrite): Promise<Unit> {
    return this.request('/units', { method: 'POST', body: JSON.stringify(input) })
  }

  getUnit(id: string): Promise<UnitDetail> {
    return this.request<UnitDetail>(`/units/${encodeURIComponent(id)}`).then((detail) => ({
      ...detail,
      repairs: detail.repairs.map((repair) => this.withPhotos(repair)),
    }))
  }

  updateUnit(id: string, input: UnitWrite): Promise<Unit> {
    return this.request(`/units/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  }

  listRepairs(): Promise<Repair[]> {
    return this.request<Repair[]>('/repairs').then((repairs) => repairs.map((repair) => this.withPhotos(repair)))
  }

  getRepair(id: string): Promise<Repair> {
    return this.request<Repair>(`/repairs/${encodeURIComponent(id)}`).then((repair) => this.withPhotos(repair))
  }

  createRepair(input: CreateRepairInput): Promise<Repair> {
    return this.request<Repair>('/repairs', { method: 'POST', body: JSON.stringify(input) }).then((repair) =>
      this.withPhotos(repair),
    )
  }

  setStatus(id: string, status: Repair['status']): Promise<Repair> {
    return this.request<Repair>(`/repairs/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }).then((repair) => this.withPhotos(repair))
  }

  addNote(id: string, input: NoteInput): Promise<Repair> {
    return this.request<Repair>(`/repairs/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((repair) => this.withPhotos(repair))
  }

  listRent(month: string): Promise<RentLine[]> {
    return this.request(`/rent?month=${encodeURIComponent(month)}`)
  }

  addReceipt(unitId: string, input: ReceiptInput): Promise<RentLine> {
    return this.request(`/units/${encodeURIComponent(unitId)}/rent/receipts`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }

  getTenant(token: string): Promise<TenantView> {
    return this.request<TenantView>(`/tenant/${encodeURIComponent(token)}`, {}, false).then((view) => ({
      ...view,
      repairs: view.repairs.map((repair) => this.withPhotos(repair)),
    }))
  }

  createTenantRepair(token: string, input: TenantRepairInput): Promise<Repair> {
    return this.request<Repair>(
      `/tenant/${encodeURIComponent(token)}/repairs`,
      { method: 'POST', body: JSON.stringify(input) },
      false,
    ).then((repair) => this.withPhotos(repair))
  }

  addTenantNote(token: string, repairId: string, input: NoteInput): Promise<Repair> {
    return this.request<Repair>(
      `/tenant/${encodeURIComponent(token)}/repairs/${encodeURIComponent(repairId)}/notes`,
      { method: 'POST', body: JSON.stringify(input) },
      false,
    ).then((repair) => this.withPhotos(repair))
  }

  private withPhotos(repair: Repair): Repair {
    return {
      ...repair,
      openingPhoto: this.photo(repair.openingPhoto),
      notes: repair.notes.map((note) => this.note(note)),
    }
  }

  private note(note: RepairNote): RepairNote {
    return { ...note, photo: note.photo ? this.photo(note.photo) : null }
  }

  private photo(photo: Photo): Photo {
    return { url: this.absolute(photo.url) }
  }

  private absolute(url: string): string {
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url
    if (url.startsWith('/')) return `${this.baseUrl}${url}`
    return url
  }

  private async request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
    const headers = new Headers(init.headers)
    if (init.body) headers.set('Content-Type', 'application/json')
    if (auth) {
      const token = readSession(this.storage)?.accessToken
      if (!token) {
        this.unauthorized()
        throw new ApiError('Sign in again.', 401)
      }
      headers.set('Authorization', `Bearer ${token}`)
    }
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, { ...init, headers })
    } catch {
      throw new ApiError('The API could not be reached.', 0)
    }
    if (response.status === 401 && auth) {
      this.logout()
      this.unauthorized()
      throw new ApiError('Sign in again.', 401)
    }
    if (!response.ok) {
      throw await errorFrom(response)
    }
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }
}

async function errorFrom(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { message?: unknown }
    if (typeof body.message === 'string' && body.message.trim()) {
      return new ApiError(body.message, response.status)
    }
  } catch {
    /* The body was not JSON. */
  }
  return new ApiError('The API returned an error.', response.status)
}
