import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { Unit } from '../api/types'
import { FormError, TenantLink, UnitForm, useTitle } from '../components/widgets'
import { useApi } from '../context'
import { formatDueDay, formatRupees } from '../lib/format'

export function UnitsPage() {
  const { api } = useApi()
  const [units, setUnits] = useState<Unit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [formKey, setFormKey] = useState(0)
  useTitle('Units')

  const load = useCallback(async () => {
    setUnits(await api.listUnits())
    setError(null)
  }, [api])

  useEffect(() => {
    let live = true
    void load().catch((caught) => {
      if (!live) return
      setUnits([])
      setError(messageOf(caught))
    })
    return () => {
      live = false
    }
  }, [load])

  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Portfolio</p>
        <h1>Units</h1>
        <p className="lede">Add a flat with the label you already use. For an occupied flat, copy the tenant link and send it yourself.</p>
      </header>
      <div className="grid-board">
        <section className="panel">
          <h2>Add a unit</h2>
          <UnitForm
            key={formKey}
            submitLabel="Add unit"
            onSubmit={async (input) => {
              await api.createUnit(input)
              await load()
              setFormKey((key) => key + 1)
            }}
          />
        </section>
        <section className="panel" aria-labelledby="unit-list-heading">
          <h2 id="unit-list-heading">Flats</h2>
          <FormError>{error}</FormError>
          {units === null ? (
            <p className="hint">Loading units…</p>
          ) : units.length === 0 ? (
            <p className="empty">No flats yet. Add the first one.</p>
          ) : (
            <div className="stack">
              {units.map((unit) => (
                <article key={unit.id} className="unit-card">
                  <h3>
                    <Link to={`/units/${unit.id}`}>{unit.label}</Link>
                  </h3>
                  {unit.occupancy === 'occupied' && unit.tenancy ? (
                    <>
                      <p className="meta">
                        Occupied · {unit.tenancy.tenantName} · {formatRupees(unit.tenancy.monthlyRentRupees)} · due day{' '}
                        {formatDueDay(unit.tenancy.dueDay)}
                      </p>
                      <TenantLink token={unit.tenancy.linkToken} />
                    </>
                  ) : (
                    <p className="meta">Vacant. No tenant link.</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
