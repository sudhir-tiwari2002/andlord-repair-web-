import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { UnitDetail } from '../api/types'
import {
  FormError,
  ReceiptForm,
  ReceiptList,
  RentFigures,
  RepairComposer,
  RepairSummary,
  TenantLink,
  UnitForm,
  useTitle,
} from '../components/widgets'
import { useApi } from '../context'
import { currentMonth, formatDay } from '../lib/format'

export function UnitPage() {
  const { unitId = '' } = useParams()
  const { api } = useApi()
  const [detail, setDetail] = useState<UnitDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [month, setMonth] = useState(currentMonth)
  const [formTick, setFormTick] = useState(0)
  useTitle(detail?.unit.label ?? 'Unit')

  const load = useCallback(async () => {
    setDetail(await api.getUnit(unitId))
    setError(null)
  }, [api, unitId])

  useEffect(() => {
    let live = true
    setDetail(null)
    setError(null)
    void api
      .getUnit(unitId)
      .then((next) => {
        if (!live) return
        setError(null)
        setDetail(next)
      })
      .catch((caught) => {
        if (live) setError(messageOf(caught))
      })
    return () => {
      live = false
    }
  }, [api, unitId])

  const unit = detail?.unit

  return (
    <>
      <p className="back">
        <Link to="/units">Units</Link>
        <span aria-hidden="true"> · </span>
        <Link to="/">Board</Link>
      </p>
      <FormError>{error}</FormError>
      {!unit ? (
        error ? null : <p className="hint">Loading the flat…</p>
      ) : (
        <>
          <header className="page-head">
            <p className="eyebrow">{unit.occupancy === 'occupied' ? 'Occupied' : 'Vacant'}</p>
            <h1>{unit.label}</h1>
            {unit.tenancy ? (
              <p className="lede">
                {unit.tenancy.tenantName} · {unit.tenancy.tenantPhone}
                {unit.tenancy.leaseEndDate ? ` · lease end ${formatDay(unit.tenancy.leaseEndDate)}` : ''}
              </p>
            ) : (
              <p className="lede">This flat is vacant, so there is no tenant link and no rent line.</p>
            )}
          </header>

          {unit.tenancy ? <TenantLink token={unit.tenancy.linkToken} /> : null}

          <div className="stack page-sections">
            <section className="panel">
              <h2>The flat</h2>
              <UnitForm
                key={`${unit.id}:${unit.occupancy}:${unit.label}:${unit.tenancy?.tenantName ?? ''}:${unit.tenancy?.tenantPhone ?? ''}:${unit.tenancy?.monthlyRentRupees ?? ''}:${unit.tenancy?.dueDay ?? ''}:${unit.tenancy?.leaseEndDate ?? ''}:${formTick}`}
                initial={unit}
                submitLabel="Save unit"
                onSubmit={async (input) => {
                  await api.updateUnit(unit.id, input)
                  await load()
                  setFormTick((tick) => tick + 1)
                }}
              />
            </section>

            <section className="panel">
              <h2>Open a repair</h2>
              <p className="hint">You can open one here, including on a vacant flat. It starts as Open.</p>
              <RepairComposer
                onSubmit={async (input) => {
                  await api.createRepair({ unitId: unit.id, ...input })
                  await load()
                }}
              />
            </section>

            <section className="panel">
              <h2>Repairs on this flat</h2>
              {detail.repairs.length === 0 ? (
                <p className="empty">No repairs on this flat yet.</p>
              ) : (
                <div className="stack">
                  {detail.repairs.map((repair) => (
                    <RepairSummary key={repair.id} repair={repair} showUnit={false} />
                  ))}
                </div>
              )}
            </section>

            <section className="panel">
              <h2>Rent lines</h2>
              <p className="hint">
                Each line is one calendar month. The due day does not start a new line. Further amounts in the same
                month add to that line.
              </p>
              {unit.occupancy !== 'occupied' || detail.rentLines.length === 0 ? (
                <p className="empty">A vacant flat has no rent line.</p>
              ) : (
                <div className="stack">
                  {detail.rentLines.map((line) => (
                    <article key={line.month} className="rent-card">
                      <RentFigures line={line} />
                      <ReceiptList receipts={line.receipts} />
                    </article>
                  ))}
                  <ReceiptForm
                    showMonth
                    month={month}
                    onMonth={setMonth}
                    onSubmit={async (input) => {
                      await api.addReceipt(unit.id, input)
                      await load()
                    }}
                  />
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  )
}
