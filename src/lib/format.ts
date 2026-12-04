function part(date: Date, type: Intl.DateTimeFormatPartTypes, timeZone: string): string {
  const found = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .formatToParts(date)
    .find((item) => item.type === type)
  return found?.value ?? ''
}

/** Calendar month in Asia/Kolkata, as YYYY-MM. */
export function currentMonth(now = new Date()): string {
  return `${part(now, 'year', 'Asia/Kolkata')}-${part(now, 'month', 'Asia/Kolkata')}`
}

/** Today's date in Asia/Kolkata, as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  return `${part(now, 'year', 'Asia/Kolkata')}-${part(now, 'month', 'Asia/Kolkata')}-${part(now, 'day', 'Asia/Kolkata')}`
}

export function formatRupees(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 12)))
}

export function formatDay(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatDueDay(day: number): string {
  const mod = day % 100
  const suffix =
    mod >= 11 && mod <= 13 ? 'th' : day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th'
  return `${day}${suffix}`
}

export function isUnpaid(due: number, received: number): boolean {
  return received < due
}

export function roleLabel(role: 'landlord' | 'tenant'): string {
  return role === 'landlord' ? 'landlord' : 'tenant'
}
