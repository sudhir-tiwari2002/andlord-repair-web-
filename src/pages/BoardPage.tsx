import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { RentLine, Repair } from '../api/types'
import {
  FormError,
  ReceiptForm,
  ReceiptList,
  RentFigures,
  RepairSummary,
  useTitle,
} from '../components/widgets'
import { useApi } from '../context'
import { currentMonth, formatMonth, isUnpaid } from '../lib/format'

export function BoardPage() {
  const { api } = useApi()
  const month = currentMonth()
  const [repairs, setRepairs] = useState<Repair[] | null>(null)
  const [lines, setLines] = useState<RentLine[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [repairFilter, setRepairFilter] = useState<'all' | 'open'>('all')
  const [rentFilter, setRentFilter] = useState<'all' | 'unpaid'>('all')
  useTitle('Board')

  const load = useCallback(async () => {
    const [nextRepairs, nextLines] = await Promise.all([api.listRepairs(), api.listRent(month)])
    setRepairs(nextRepairs)
    setLines(nextLines)
    setError(null)
  }, [api, month])

  useEffect(() => {
    let live = true
    void load().catch((caught) => {
      if (!live) return
      setRepairs([])
      setLines([])
      setError(messageOf(caught))
    })
    return () => {
      live = false
    }
  }, [load])

  const shownRepairs = (repairs ?? []).filter((repair) => repairFilter === 'all' || repair.status !== 'closed')
  const shownLines = (lines ?? []).filter(
    (line) => rentFilter === 'all' || isUnpaid(line.amountDueRupees, line.amountReceivedRupees),
  )

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">{formatMonth(month)}</p>
        <h1>The book</h1>
        <p className="lede">
          Repairs across the flats, and this month’s rent. Open a repair from the flat, including a vacant one.{' '}
          <Link to="/units">Units</Link>
        </p>
      </header>
      <FormError>{error}</FormError>
      <div className="grid-board">
        <section className="panel" aria-labelledby="repairs-heading">
          <div className="panel-head">
            <h2 id="repairs-heading">Repairs</h2>
            <div className="filter-row" role="group" aria-label="Repair filter">
              <button type="button" aria-pressed={repairFilter === 'all'} onClick={() => setRepairFilter('all')}>
                All
              </button>
              <button type="button" aria-pressed={repairFilter === 'open'} onClick={() => setRepairFilter('open')}>
                Open or in progress
              </button>
            </div>
          </div>
          {repairs === null ? (
            <p className="hint">Loading repairs…</p>
          ) : shownRepairs.length === 0 ? (
            <p className="empty">
              {repairs.length === 0
                ? 'No repairs yet. A tenant can file one from their link, or you can open one on a unit.'
                : 'Nothing is still open. Closed repairs stay on each flat.'}
            </p>
          ) : (
            <div className="stack">
              {shownRepairs.map((repair) => (
                <RepairSummary key={repair.id} repair={repair} />
              ))}
            </div>
          )}
        </section>
        <section className="panel" aria-labelledby="rent-heading">
          <div className="panel-head">
            <h2 id="rent-heading">This month’s rent</h2>
            <div className="filter-row" role="group" aria-label="Rent filter">
              <button type="button" aria-pressed={rentFilter === 'all'} onClick={() => setRentFilter('all')}>
                All occupied
              </button>
              <button type="button" aria-pressed={rentFilter === 'unpaid'} onClick={() => setRentFilter('unpaid')}>
                Unpaid
              </button>
            </div>
          </div>
          <p className="hint">Each occupied flat has one line for the calendar month. A vacant flat is not on this list.</p>
          {lines === null ? (
            <p className="hint">Loading rent…</p>
          ) : lines.length === 0 ? (
            <p className="empty">No occupied flats, so there is no rent line this month.</p>
          ) : shownLines.length === 0 ? (
            <p className="empty">Every occupied flat has received at least the amount due.</p>
          ) : (
            <div className="stack">
              {shownLines.map((line) => (
                <article key={line.unitId} className="rent-card" data-unpaid={isUnpaid(line.amountDueRupees, line.amountReceivedRupees)}>
                  <h3>
                    <Link to={`/units/${line.unitId}`}>{line.unitLabel}</Link>
                  </h3>
                  <p className="meta">{line.tenantName}</p>
                  <RentFigures line={line} />
                  <ReceiptList receipts={line.receipts} />
                  <ReceiptForm
                    month={month}
                    onSubmit={async (input) => {
                      await api.addReceipt(line.unitId, input)
                      await load()
                    }}
                  />
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
