import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { NoteInput, ReceiptInput, Repair, RepairStatus, TenantRepairInput, UnitWrite } from '../api/types'
import { STATUS_LABEL } from '../api/types'
import { formatDay, formatDueDay, formatMonth, formatRupees, isUnpaid, roleLabel, todayISO } from '../lib/format'
import { fileToPhotoDataUrl } from '../lib/photos'

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title === 'Repair book' ? title : `${title} · Repair book`
  }, [title])
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p className="form-error" role="alert">
      {children}
    </p>
  )
}

export function StatusBadge({ status }: { status: RepairStatus }) {
  return (
    <span className="status" data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  )
}

export function PhotoView({ src, alt }: { src: string; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="photo-frame" onClick={() => dialog.current?.showModal()}>
        <img src={src} alt={alt} />
      </button>
      <dialog
        ref={dialog}
        className="photo-dialog"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close()
        }}
      >
        <img src={src} alt={alt} />
        <form method="dialog">
          <button type="submit">Done</button>
        </form>
      </dialog>
    </>
  )
}

export function PhotoField({
  label,
  required = false,
  value,
  onChange,
  error,
}: {
  label: string
  required?: boolean
  value: string | null
  onChange: (dataUrl: string | null) => void
  error: string | null
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState<string | null>(null)
  const shown = readError ?? error

  useEffect(() => {
    if (!value && inputRef.current) inputRef.current.value = ''
  }, [value])

  async function pick(file: File | undefined) {
    if (!file) {
      setReadError(null)
      onChange(null)
      return
    }
    setReading(true)
    setReadError(null)
    try {
      onChange(await fileToPhotoDataUrl(file))
    } catch (caught) {
      onChange(null)
      setReadError(messageOf(caught))
      if (inputRef.current) inputRef.current.value = ''
    } finally {
      setReading(false)
    }
  }

  function clear() {
    setReadError(null)
    onChange(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="field wide">
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-required={required}
        aria-invalid={shown ? true : undefined}
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      {reading ? <p className="hint">Reading the photo…</p> : null}
      {value ? (
        <div className="preview-row">
          <img src={value} alt="Chosen photo" />
          <button type="button" className="btn btn-quiet" onClick={clear}>
            Remove photo
          </button>
        </div>
      ) : null}
      <FormError>{shown}</FormError>
    </div>
  )
}

export function RepairSummary({ repair, showUnit = true }: { repair: Repair; showUnit?: boolean }) {
  return (
    <Link className="repair-card" to={`/repairs/${repair.id}`} data-status={repair.status}>
      <img src={repair.openingPhoto.url} alt="" />
      <div>
        <StatusBadge status={repair.status} />
        <h3>{repair.description}</h3>
        {showUnit ? <p>{repair.unitLabel}</p> : null}
        <p className="meta">
          Opened by {repair.openedByName}, {roleLabel(repair.openedByRole)}
        </p>
      </div>
    </Link>
  )
}

export function TenantLink({ token }: { token: string }) {
  const url = `${window.location.origin}/t/${token}`
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="link-row">
      <label>
        Tenant link
        <input readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      </label>
      <button type="button" className="btn btn-quiet" onClick={() => void copy()}>
        {copied ? 'Copied' : 'Copy tenant link'}
      </button>
      <p className="hint" aria-live="polite">
        {copied ? 'Copied. ' : ''}
        Send this link in the chat or SMS you already use. Repair book does not send it.
      </p>
    </div>
  )
}

export function RentFigures({ line }: { line: { amountDueRupees: number; amountReceivedRupees: number; month: string; dueDay: number } }) {
  const short = line.amountDueRupees - line.amountReceivedRupees
  const unpaid = isUnpaid(line.amountDueRupees, line.amountReceivedRupees)
  return (
    <div className="rent-figures" data-unpaid={unpaid ? 'true' : 'false'}>
      <p className="rent-month">
        {formatMonth(line.month)}
        <span>Due day {formatDueDay(line.dueDay)}</span>
      </p>
      <dl>
        <div>
          <dt>Due</dt>
          <dd>{formatRupees(line.amountDueRupees)}</dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>{formatRupees(line.amountReceivedRupees)}</dd>
        </div>
      </dl>
      <p className={unpaid ? 'pill pill-unpaid' : 'pill pill-paid'}>
        {unpaid
          ? `Unpaid · ${formatRupees(short)} still short of the amount due`
          : short === 0
            ? 'Received in full for this month'
            : `Received is above the amount due by ${formatRupees(-short)}. It stays on this month.`}
      </p>
    </div>
  )
}

export function ReceiptList({ receipts }: { receipts: { id: string; amountRupees: number; date: string; method: string; reference: string | null }[] }) {
  if (receipts.length === 0) {
    return <p className="hint">No amount recorded for this month yet.</p>
  }
  return (
    <ul className="receipt-list">
      {receipts.map((receipt) => (
        <li key={receipt.id}>
          <span>{formatRupees(receipt.amountRupees)}</span>
          <span>{formatDay(receipt.date)}</span>
          <span>{receipt.method}</span>
          {receipt.reference ? <span>{receipt.reference}</span> : null}
        </li>
      ))}
    </ul>
  )
}

function wholeRupees(raw: string, empty: string): number {
  const cleaned = raw.replace(/[₹,\s]/g, '')
  if (!/^\d+$/.test(cleaned)) throw new Error(empty)
  return Number(cleaned)
}

export function ReceiptForm({
  month,
  onMonth,
  showMonth = false,
  onSubmit,
}: {
  month: string
  onMonth?: (month: string) => void
  showMonth?: boolean
  onSubmit: (input: ReceiptInput) => Promise<void>
}) {
  const base = useId()
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO)
  const [method, setMethod] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        month,
        amountRupees: wholeRupees(amount, 'Enter the amount that arrived, in rupees.'),
        date,
        method,
        reference: reference.trim() ? reference : null,
      })
      setAmount('')
      setMethod('')
      setReference('')
      setDate(todayISO())
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      {showMonth && onMonth ? (
        <div className="field">
          <label htmlFor={`${base}-month`}>Month</label>
          <input id={`${base}-month`} type="month" value={month} onChange={(event) => onMonth(event.target.value)} />
        </div>
      ) : null}
      <div className="form-grid two">
        <div className="field">
          <label htmlFor={`${base}-amount`}>Amount received</label>
          <input
            id={`${base}-amount`}
            inputMode="numeric"
            autoComplete="off"
            placeholder="15000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${base}-date`}>Date</label>
          <input id={`${base}-date`} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${base}-method`}>Method</label>
          <input
            id={`${base}-method`}
            autoComplete="off"
            placeholder="Type UPI, bank, cash, or other"
            value={method}
            onChange={(event) => setMethod(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${base}-reference`}>Reference, if you have one</label>
          <input
            id={`${base}-reference`}
            autoComplete="off"
            placeholder="UTR or other reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        </div>
      </div>
      <FormError>{error}</FormError>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Record what arrived'}
      </button>
      <p className="hint">This is your note of what arrived. It does not move money.</p>
    </form>
  )
}

export function RepairComposer({ onSubmit }: { onSubmit: (input: TenantRepairInput) => Promise<void> }) {
  const base = useId()
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!photo) {
      setPhotoError('Add one photo. A photo of the room or the fitting is enough.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ description, photoDataUrl: photo })
      setDescription('')
      setPhoto(null)
      setPhotoError(null)
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      <div className="field wide">
        <label htmlFor={`${base}-description`}>What is wrong</label>
        <textarea
          id={`${base}-description`}
          rows={3}
          value={description}
          placeholder="One sentence, such as water under the kitchen sink."
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <PhotoField
        label="One photo"
        required
        value={photo}
        error={photoError}
        onChange={(next) => {
          setPhoto(next)
          if (next) setPhotoError(null)
        }}
      />
      <FormError>{error}</FormError>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Sending…' : 'Send repair'}
      </button>
    </form>
  )
}

export function NoteComposer({
  submitLabel,
  onSubmit,
}: {
  submitLabel: string
  onSubmit: (input: NoteInput) => Promise<void>
}) {
  const base = useId()
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ text, photoDataUrl: photo })
      setText('')
      setPhoto(null)
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      <div className="field wide">
        <label htmlFor={`${base}-note`}>Note</label>
        <textarea id={`${base}-note`} rows={3} value={text} onChange={(event) => setText(event.target.value)} />
      </div>
      <PhotoField label="Photo, if you have one" value={photo} onChange={setPhoto} error={null} />
      <FormError>{error}</FormError>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}

export function UnitForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: {
    label: string
    occupancy: UnitWrite['occupancy']
    tenancy: {
      tenantName: string
      tenantPhone: string
      monthlyRentRupees: number
      dueDay: number
      leaseEndDate: string | null
    } | null
  } | null
  submitLabel: string
  onSubmit: (input: UnitWrite) => Promise<void>
}) {
  const base = useId()
  const [label, setLabel] = useState(initial?.label ?? '')
  const [occupancy, setOccupancy] = useState<UnitWrite['occupancy']>(initial?.occupancy ?? 'occupied')
  const [tenantName, setTenantName] = useState(initial?.tenancy?.tenantName ?? '')
  const [tenantPhone, setTenantPhone] = useState(initial?.tenancy?.tenantPhone ?? '')
  const [rent, setRent] = useState(initial?.tenancy ? String(initial.tenancy.monthlyRentRupees) : '')
  const [dueDay, setDueDay] = useState(initial?.tenancy ? String(initial.tenancy.dueDay) : '')
  const [leaseEnd, setLeaseEnd] = useState(initial?.tenancy?.leaseEndDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const dueRaw = dueDay.trim()
      let due: number | null = null
      if (dueRaw) {
        if (!/^\d+$/.test(dueRaw)) throw new Error('Enter a due day from 1 to 31.')
        due = Number(dueRaw)
      }
      await onSubmit({
        label,
        occupancy,
        tenancy:
          occupancy === 'occupied'
            ? {
                tenantName,
                tenantPhone,
                monthlyRentRupees: wholeRupees(rent, 'Enter the monthly rent in rupees.'),
                dueDay: due,
                leaseEndDate: leaseEnd || null,
              }
            : null,
      })
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      <div className="field wide">
        <label htmlFor={`${base}-label`}>Flat label</label>
        <input
          id={`${base}-label`}
          value={label}
          placeholder="B-204, Andheri"
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <fieldset className="wide">
        <legend>Occupied or vacant</legend>
        <div className="radio-row">
          <label>
            <input
              type="radio"
              name={`${base}-occupancy`}
              checked={occupancy === 'occupied'}
              onChange={() => setOccupancy('occupied')}
            />
            Occupied
          </label>
          <label>
            <input
              type="radio"
              name={`${base}-occupancy`}
              checked={occupancy === 'vacant'}
              onChange={() => setOccupancy('vacant')}
            />
            Vacant
          </label>
        </div>
      </fieldset>
      {occupancy === 'occupied' ? (
        <div className="form-grid two">
          <div className="field">
            <label htmlFor={`${base}-tenant`}>Tenant name</label>
            <input id={`${base}-tenant`} value={tenantName} onChange={(event) => setTenantName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={`${base}-phone`}>Tenant phone</label>
            <input
              id={`${base}-phone`}
              type="tel"
              autoComplete="tel"
              value={tenantPhone}
              onChange={(event) => setTenantPhone(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${base}-rent`}>Monthly rent, in rupees</label>
            <input
              id={`${base}-rent`}
              inputMode="numeric"
              placeholder="15000"
              value={rent}
              onChange={(event) => setRent(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${base}-due`}>Due day</label>
            <input
              id={`${base}-due`}
              inputMode="numeric"
              placeholder="1"
              value={dueDay}
              onChange={(event) => setDueDay(event.target.value)}
            />
            <p className="hint">Leave this blank to use the 1st. The rent line is still the calendar month.</p>
          </div>
          <div className="field wide">
            <label htmlFor={`${base}-lease`}>Lease end, if you have one</label>
            <input id={`${base}-lease`} type="date" value={leaseEnd} onChange={(event) => setLeaseEnd(event.target.value)} />
            <p className="hint">A date on the tenancy. It does not create a document or a reminder.</p>
          </div>
        </div>
      ) : (
        <p className="hint">A vacant flat has no tenant link and no rent line. You can still open a repair on it.</p>
      )}
      <FormError>{error}</FormError>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}
