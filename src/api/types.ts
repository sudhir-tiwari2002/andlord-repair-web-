/** Shapes shared by the HTTP client and the local mock. */

export type RepairStatus = 'open' | 'in_progress' | 'closed'

export type AuthorRole = 'landlord' | 'tenant'

export type Occupancy = 'occupied' | 'vacant'

export const REPAIR_STATUSES: readonly RepairStatus[] = ['open', 'in_progress', 'closed']

export const STATUS_LABEL: Record<RepairStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  closed: 'Closed',
}

export interface Landlord {
  id: string
  name: string
  phone: string
}

export interface LoginInput {
  name: string
  phone: string
}

export interface LoginResult {
  accessToken: string
  landlord: Landlord
}

export interface Tenancy {
  id: string
  tenantName: string
  tenantPhone: string
  monthlyRentRupees: number
  dueDay: number
  leaseEndDate: string | null
  linkToken: string
}

export interface Unit {
  id: string
  label: string
  occupancy: Occupancy
  tenancy: Tenancy | null
}

/** Blank due day means the 1st. */
export interface TenancyInput {
  tenantName: string
  tenantPhone: string
  monthlyRentRupees: number
  dueDay: number | null
  leaseEndDate: string | null
}

export interface UnitWrite {
  label: string
  occupancy: Occupancy
  tenancy: TenancyInput | null
}

export interface Photo {
  url: string
}

export interface StatusChange {
  id: string
  status: RepairStatus
  authorRole: AuthorRole
  authorName: string
  at: string
}

export interface RepairNote {
  id: string
  text: string
  photo: Photo | null
  authorRole: AuthorRole
  authorName: string
  at: string
}

export interface Repair {
  id: string
  unitId: string
  unitLabel: string
  description: string
  openingPhoto: Photo
  status: RepairStatus
  openedByRole: AuthorRole
  openedByName: string
  openedAt: string
  statusHistory: StatusChange[]
  notes: RepairNote[]
}

export interface CreateRepairInput {
  unitId: string
  description: string
  photoDataUrl: string
}

export interface TenantRepairInput {
  description: string
  photoDataUrl: string
}

export interface NoteInput {
  text: string
  photoDataUrl: string | null
}

export interface RentReceipt {
  id: string
  amountRupees: number
  date: string
  method: string
  reference: string | null
  recordedAt: string
}

export interface RentLine {
  tenancyId: string
  unitId: string
  unitLabel: string
  tenantName: string
  month: string
  dueDay: number
  amountDueRupees: number
  amountReceivedRupees: number
  receipts: RentReceipt[]
}

export interface ReceiptInput {
  month: string
  amountRupees: number
  date: string
  method: string
  reference: string | null
}

export interface UnitDetail {
  unit: Unit
  repairs: Repair[]
  rentLines: RentLine[]
}

/** The tenant link. Repairs for that flat only. Rent is not on this view. */
export interface TenantView {
  unitLabel: string
  tenantName: string
  repairs: Repair[]
}

export interface RepairApi {
  readonly mode: 'http' | 'mock'
  readonly baseUrl: string | null
  setUnauthorizedHandler(handler: () => void): void
  currentLandlord(): Landlord | null
  login(input: LoginInput): Promise<Landlord>
  logout(): void

  listUnits(): Promise<Unit[]>
  createUnit(input: UnitWrite): Promise<Unit>
  getUnit(id: string): Promise<UnitDetail>
  updateUnit(id: string, input: UnitWrite): Promise<Unit>

  listRepairs(): Promise<Repair[]>
  getRepair(id: string): Promise<Repair>
  createRepair(input: CreateRepairInput): Promise<Repair>
  setStatus(id: string, status: RepairStatus): Promise<Repair>
  addNote(id: string, input: NoteInput): Promise<Repair>

  listRent(month: string): Promise<RentLine[]>
  addReceipt(unitId: string, input: ReceiptInput): Promise<RentLine>

  getTenant(token: string): Promise<TenantView>
  createTenantRepair(token: string, input: TenantRepairInput): Promise<Repair>
  addTenantNote(token: string, repairId: string, input: NoteInput): Promise<Repair>
}
