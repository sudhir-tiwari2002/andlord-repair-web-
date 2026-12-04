import { ApiError } from './errors'
import type { RepairStatus, TenancyInput, UnitWrite } from './types'
import { REPAIR_STATUSES } from './types'

export interface TenancyDraft {
  tenantName: string
  tenantPhone: string
  monthlyRentRupees: number
  dueDay: number
  leaseEndDate: string | null
}

function fail(message: string): never {
  throw new ApiError(message, 400)
}

export function cleanName(value: string, empty: string): string {
  const name = value.trim()
  if (!name) fail(empty)
  if (name.length > 80) fail('Keep the name short.')
  return name
}

export function cleanPhone(value: string): string {
  const phone = value.trim()
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) fail('Enter a phone number.')
  return phone
}

export function cleanLabel(value: string): string {
  const label = value.trim()
  if (!label) fail('Enter the flat label you already use.')
  if (label.length > 80) fail('Keep the label short.')
  return label
}

export function cleanDescription(value: string): string {
  const text = value.trim()
  if (!text) fail('Describe the problem in a sentence.')
  if (text.length > 500) fail('Keep the description to a sentence or two.')
  return text
}

export function cleanNote(value: string): string {
  const text = value.trim()
  if (!text) fail('Write a note.')
  if (text.length > 500) fail('Keep the note short.')
  return text
}

export function cleanPhoto(value: string | null, required: boolean): string | null {
  if (!value) {
    if (required) fail('Add one photo. A photo of the room or the fitting is enough.')
    return null
  }
  if (!value.startsWith('data:image/')) fail('Use a JPEG or PNG photo.')
  return value
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function cleanDueDay(value: number | null): number {
  if (value == null) return 1
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    fail('Enter a due day from 1 to 31.')
  }
  return value
}

export function cleanRent(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 10_000_000) {
    fail('Enter the monthly rent in rupees.')
  }
  return value
}

export function cleanAmount(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 10_000_000) {
    fail('Enter the amount that arrived, in rupees.')
  }
  return value
}

export function cleanMethod(value: string): string {
  const method = value.trim()
  if (!method) fail('Type how it arrived, such as UPI, bank, cash, or other.')
  if (method.length > 40) fail('Keep the method to a short note.')
  return method
}

export function cleanReference(value: string | null): string | null {
  const reference = value?.trim() ?? ''
  if (!reference) return null
  if (reference.length > 64) fail('Keep the reference short.')
  return reference
}

export function cleanDate(value: string, empty: string): string {
  if (!isRealDate(value)) fail(empty)
  return value
}

export function cleanMonth(value: string): string {
  if (!/^\d{4}-\d{2}$/.test(value)) fail('Choose a month.')
  const month = Number(value.slice(5))
  if (month < 1 || month > 12) fail('Choose a month.')
  return value
}

export function cleanLeaseEnd(value: string | null): string | null {
  if (value == null || value === '') return null
  if (!isRealDate(value)) fail('Enter a real lease end date.')
  return value
}

export function cleanStatus(value: string): RepairStatus {
  if (!(REPAIR_STATUSES as readonly string[]).includes(value)) {
    fail('Status can only be Open, In progress, or Closed.')
  }
  return value as RepairStatus
}

export function cleanTenancy(input: TenancyInput): TenancyDraft {
  return {
    tenantName: cleanName(input.tenantName, "Enter the tenant's name."),
    tenantPhone: cleanPhone(input.tenantPhone),
    monthlyRentRupees: cleanRent(input.monthlyRentRupees),
    dueDay: cleanDueDay(input.dueDay),
    leaseEndDate: cleanLeaseEnd(input.leaseEndDate),
  }
}

export function cleanUnitWrite(input: UnitWrite): {
  label: string
  occupancy: UnitWrite['occupancy']
  tenancy: TenancyDraft | null
} {
  const label = cleanLabel(input.label)
  if (input.occupancy === 'vacant') {
    return { label, occupancy: 'vacant', tenancy: null }
  }
  if (input.occupancy !== 'occupied') fail('Mark the flat occupied or vacant.')
  if (!input.tenancy) fail("Enter the tenant's name, phone, and monthly rent.")
  return { label, occupancy: 'occupied', tenancy: cleanTenancy(input.tenancy) }
}
