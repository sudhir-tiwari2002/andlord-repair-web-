import { ApiError } from './errors'
import type {
  CreateRepairInput,
  Landlord,
  LoginInput,
  NoteInput,
  ReceiptInput,
  RentLine,
  RentReceipt,
  Repair,
  RepairApi,
  RepairNote,
  StatusChange,
  Tenancy,
  TenantRepairInput,
  TenantView,
  Unit,
  UnitDetail,
  UnitWrite,
} from './types'
import {
  cleanAmount,
  cleanDate,
  cleanDescription,
  cleanMethod,
  cleanMonth,
  cleanName,
  cleanNote,
  cleanPhone,
  cleanPhoto,
  cleanReference,
  cleanStatus,
  cleanUnitWrite,
  type TenancyDraft,
} from './validate'
import { currentMonth } from '../lib/format'

const DB_KEY = 'repair-book.v1'
const SESSION_KEY = 'repair-book.session'

interface Session {
  landlord: Landlord
}

interface StoredReceipt {
  id: string
  tenancyId: string
  unitId: string
  month: string
  amountRupees: number
  date: string
  method: string
  reference: string | null
  recordedAt: string
}

interface Db {
  units: Unit[]
  repairs: Repair[]
  receipts: StoredReceipt[]
}

interface Kv {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function emptyDb(): Db {
  return { units: [], repairs: [], receipts: [] }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function nid(): string {
  return crypto.randomUUID()
}

function linkToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function readJson<T>(storage: Kv, key: string): T | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export class MockApi implements RepairApi {
  readonly mode = 'mock' as const
  readonly baseUrl = null
  private unauthorized: () => void = () => {}

  constructor(
    private readonly dbStorage: Kv = globalThis.localStorage,
    private readonly sessions: Kv = globalThis.sessionStorage,
  ) {}

  setUnauthorizedHandler(handler: () => void): void {
    this.unauthorized = handler
  }

  currentLandlord(): Landlord | null {
    return readJson<Session>(this.sessions, SESSION_KEY)?.landlord ?? null
  }

  async login(input: LoginInput): Promise<Landlord> {
    const landlord: Landlord = {
      id: nid(),
      name: cleanName(input.name, 'Enter your name.'),
      phone: cleanPhone(input.phone),
    }
    this.writeSession({ landlord })
    return landlord
  }

  logout(): void {
    try {
      this.sessions.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }

  async listUnits(): Promise<Unit[]> {
    this.requireLandlord()
    return clone(this.read().units).sort((a, b) => a.label.localeCompare(b.label))
  }

  async createUnit(input: UnitWrite): Promise<Unit> {
    this.requireLandlord()
    const draft = cleanUnitWrite(input)
    const db = this.read()
    const unit: Unit = {
      id: nid(),
      label: draft.label,
      occupancy: draft.occupancy,
      tenancy: draft.tenancy ? this.newTenancy(draft.tenancy) : null,
    }
    db.units.push(unit)
    this.write(db)
    return clone(unit)
  }

  async getUnit(id: string): Promise<UnitDetail> {
    this.requireLandlord()
    const db = this.read()
    const unit = this.mustUnit(db, id)
    return {
      unit: clone(unit),
      repairs: this.repairsFor(db, unit.id),
      rentLines: this.linesForUnit(db, unit),
    }
  }

  async updateUnit(id: string, input: UnitWrite): Promise<Unit> {
    this.requireLandlord()
    const draft = cleanUnitWrite(input)
    const db = this.read()
    const unit = this.mustUnit(db, id)
    unit.label = draft.label
    if (draft.occupancy === 'vacant' || !draft.tenancy) {
      unit.occupancy = 'vacant'
      unit.tenancy = null
    } else if (unit.tenancy) {
      unit.occupancy = 'occupied'
      unit.tenancy.tenantName = draft.tenancy.tenantName
      unit.tenancy.tenantPhone = draft.tenancy.tenantPhone
      unit.tenancy.monthlyRentRupees = draft.tenancy.monthlyRentRupees
      unit.tenancy.dueDay = draft.tenancy.dueDay
      unit.tenancy.leaseEndDate = draft.tenancy.leaseEndDate
    } else {
      unit.occupancy = 'occupied'
      unit.tenancy = this.newTenancy(draft.tenancy)
    }
    this.write(db)
    return clone(unit)
  }

  async listRepairs(): Promise<Repair[]> {
    this.requireLandlord()
    const db = this.read()
    return db.repairs
      .map((repair) => this.present(db, repair))
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
  }

  async getRepair(id: string): Promise<Repair> {
    this.requireLandlord()
    const db = this.read()
    return this.present(db, this.mustRepair(db, id))
  }

  async createRepair(input: CreateRepairInput): Promise<Repair> {
    const landlord = this.requireLandlord()
    const db = this.read()
    this.mustUnit(db, input.unitId)
    const repair = this.buildRepair(db, {
      unitId: input.unitId,
      description: cleanDescription(input.description),
      photoDataUrl: cleanPhoto(input.photoDataUrl, true) ?? '',
      role: 'landlord',
      name: landlord.name,
    })
    db.repairs.push(repair)
    this.write(db)
    return this.present(db, repair)
  }

  async setStatus(id: string, status: Repair['status']): Promise<Repair> {
    const landlord = this.requireLandlord()
    const next = cleanStatus(status)
    const db = this.read()
    const repair = this.mustRepair(db, id)
    if (repair.status !== next) {
      repair.status = next
      repair.statusHistory.push(this.change(next, 'landlord', landlord.name))
    }
    this.write(db)
    return this.present(db, repair)
  }

  async addNote(id: string, input: NoteInput): Promise<Repair> {
    const landlord = this.requireLandlord()
    const db = this.read()
    const repair = this.mustRepair(db, id)
    repair.notes.push(this.note(input, 'landlord', landlord.name))
    this.write(db)
    return this.present(db, repair)
  }

  async listRent(month: string): Promise<RentLine[]> {
    this.requireLandlord()
    const key = cleanMonth(month)
    const db = this.read()
    return db.units
      .filter((unit) => unit.occupancy === 'occupied' && unit.tenancy)
      .map((unit) => this.line(db, unit, key))
      .sort((a, b) => a.unitLabel.localeCompare(b.unitLabel))
  }

  async addReceipt(unitId: string, input: ReceiptInput): Promise<RentLine> {
    this.requireLandlord()
    const db = this.read()
    const unit = this.mustUnit(db, unitId)
    if (!unit.tenancy || unit.occupancy !== 'occupied') {
      throw new ApiError('A vacant flat has no rent line.', 400)
    }
    const month = cleanMonth(input.month)
    db.receipts.push({
      id: nid(),
      tenancyId: unit.tenancy.id,
      unitId: unit.id,
      month,
      amountRupees: cleanAmount(input.amountRupees),
      date: cleanDate(input.date, 'Enter the date it arrived.'),
      method: cleanMethod(input.method),
      reference: cleanReference(input.reference),
      recordedAt: new Date().toISOString(),
    })
    this.write(db)
    return this.line(db, unit, month)
  }

  async getTenant(token: string): Promise<TenantView> {
    const db = this.read()
    const unit = this.unitByToken(db, token)
    return {
      unitLabel: unit.label,
      tenantName: unit.tenancy?.tenantName ?? '',
      repairs: this.repairsFor(db, unit.id),
    }
  }

  async createTenantRepair(token: string, input: TenantRepairInput): Promise<Repair> {
    const db = this.read()
    const unit = this.unitByToken(db, token)
    const repair = this.buildRepair(db, {
      unitId: unit.id,
      description: cleanDescription(input.description),
      photoDataUrl: cleanPhoto(input.photoDataUrl, true) ?? '',
      role: 'tenant',
      name: unit.tenancy?.tenantName ?? 'Tenant',
    })
    db.repairs.push(repair)
    this.write(db)
    return this.present(db, repair)
  }

  async addTenantNote(token: string, repairId: string, input: NoteInput): Promise<Repair> {
    const db = this.read()
    const unit = this.unitByToken(db, token)
    const repair = this.mustRepair(db, repairId)
    if (repair.unitId !== unit.id) {
      throw new ApiError('That repair is not on this flat.', 404)
    }
    repair.notes.push(this.note(input, 'tenant', unit.tenancy?.tenantName ?? 'Tenant'))
    this.write(db)
    return this.present(db, repair)
  }

  private requireLandlord(): Landlord {
    const landlord = this.currentLandlord()
    if (!landlord) {
      this.unauthorized()
      throw new ApiError('Sign in again.', 401)
    }
    return landlord
  }

  private newTenancy(draft: TenancyDraft): Tenancy {
    return { id: nid(), linkToken: linkToken(), ...draft }
  }

  private change(status: Repair['status'], role: 'landlord' | 'tenant', name: string): StatusChange {
    return { id: nid(), status, authorRole: role, authorName: name, at: new Date().toISOString() }
  }

  private note(input: NoteInput, role: 'landlord' | 'tenant', name: string): RepairNote {
    const photo = cleanPhoto(input.photoDataUrl, false)
    return {
      id: nid(),
      text: cleanNote(input.text),
      photo: photo ? { url: photo } : null,
      authorRole: role,
      authorName: name,
      at: new Date().toISOString(),
    }
  }

  private buildRepair(
    db: Db,
    input: {
      unitId: string
      description: string
      photoDataUrl: string
      role: 'landlord' | 'tenant'
      name: string
    },
  ): Repair {
    const at = new Date().toISOString()
    const unit = this.mustUnit(db, input.unitId)
    return {
      id: nid(),
      unitId: unit.id,
      unitLabel: unit.label,
      description: input.description,
      openingPhoto: { url: input.photoDataUrl },
      status: 'open',
      openedByRole: input.role,
      openedByName: input.name,
      openedAt: at,
      statusHistory: [
        { id: nid(), status: 'open', authorRole: input.role, authorName: input.name, at },
      ],
      notes: [],
    }
  }

  private present(db: Db, repair: Repair): Repair {
    const unit = db.units.find((item) => item.id === repair.unitId)
    return clone({ ...repair, unitLabel: unit?.label ?? repair.unitLabel })
  }

  private repairsFor(db: Db, unitId: string): Repair[] {
    return db.repairs
      .filter((repair) => repair.unitId === unitId)
      .map((repair) => this.present(db, repair))
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
  }

  private line(db: Db, unit: Unit, month: string): RentLine {
    const tenancy = unit.tenancy
    if (!tenancy) throw new ApiError('A vacant flat has no rent line.', 400)
    const receipts = db.receipts
      .filter((receipt) => receipt.tenancyId === tenancy.id && receipt.month === month)
      .sort((a, b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt))
    const amountReceivedRupees = receipts.reduce((sum, receipt) => sum + receipt.amountRupees, 0)
    return {
      tenancyId: tenancy.id,
      unitId: unit.id,
      unitLabel: unit.label,
      tenantName: tenancy.tenantName,
      month,
      dueDay: tenancy.dueDay,
      amountDueRupees: tenancy.monthlyRentRupees,
      amountReceivedRupees,
      receipts: receipts.map((receipt) => this.toReceipt(receipt)),
    }
  }

  private linesForUnit(db: Db, unit: Unit): RentLine[] {
    if (!unit.tenancy || unit.occupancy !== 'occupied') return []
    const months = new Set<string>([currentMonth()])
    for (const receipt of db.receipts) {
      if (receipt.tenancyId === unit.tenancy.id) months.add(receipt.month)
    }
    return [...months].sort((a, b) => b.localeCompare(a)).map((month) => this.line(db, unit, month))
  }

  private toReceipt(receipt: StoredReceipt): RentReceipt {
    return {
      id: receipt.id,
      amountRupees: receipt.amountRupees,
      date: receipt.date,
      method: receipt.method,
      reference: receipt.reference,
      recordedAt: receipt.recordedAt,
    }
  }

  private unitByToken(db: Db, token: string): Unit {
    const unit = db.units.find((item) => item.tenancy?.linkToken === token && item.occupancy === 'occupied')
    if (!unit) throw new ApiError('This link does not match a flat.', 404)
    return unit
  }

  private mustUnit(db: Db, id: string): Unit {
    const unit = db.units.find((item) => item.id === id)
    if (!unit) throw new ApiError('That flat is not in the book.', 404)
    return unit
  }

  private mustRepair(db: Db, id: string): Repair {
    const repair = db.repairs.find((item) => item.id === id)
    if (!repair) throw new ApiError('That repair is not in the book.', 404)
    return repair
  }

  private read(): Db {
    const parsed = readJson<Db>(this.dbStorage, DB_KEY)
    if (!parsed || !Array.isArray(parsed.units) || !Array.isArray(parsed.repairs) || !Array.isArray(parsed.receipts)) {
      return emptyDb()
    }
    return parsed
  }

  private write(db: Db): void {
    try {
      this.dbStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch {
      /* The tab still holds the record for this call. */
    }
  }

  private writeSession(session: Session): void {
    try {
      this.sessions.setItem(SESSION_KEY, JSON.stringify(session))
    } catch {
      throw new ApiError('This browser could not keep the sign-in.', 500)
    }
  }
}
