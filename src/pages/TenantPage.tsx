import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { TenantView } from '../api/types'
import { STATUS_LABEL } from '../api/types'
import { FormError, NoteComposer, PhotoView, RepairComposer, StatusBadge, useTitle } from '../components/widgets'
import { useApi } from '../context'
import { formatWhen, roleLabel } from '../lib/format'

export function TenantPage() {
  const { token = '' } = useParams()
  const { api } = useApi()
  const [view, setView] = useState<TenantView | null>(null)
  const [error, setError] = useState<string | null>(null)
  useTitle(view?.unitLabel ?? 'Your flat')

  const load = useCallback(async () => {
    setView(await api.getTenant(token))
    setError(null)
  }, [api, token])

  useEffect(() => {
    let live = true
    setView(null)
    setError(null)
    void api
      .getTenant(token)
      .then((next) => {
        if (!live) return
        setError(null)
        setView(next)
      })
      .catch((caught) => {
        if (live) setError(messageOf(caught))
      })
    return () => {
      live = false
    }
  }, [api, token])

  return (
    <main className="tenant">
      <header className="page-head">
        <p className="eyebrow">Your flat</p>
        <h1>{view?.unitLabel ?? 'Repair'}</h1>
        {view ? <p className="lede">{view.tenantName}. This link is only for this flat.</p> : null}
      </header>
      <FormError>{error}</FormError>
      {!view ? (
        error ? null : <p className="hint">Opening the link…</p>
      ) : (
        <div className="stack page-sections">
          <section className="panel">
            <h2>Report a repair</h2>
            <p className="hint">Describe it in a sentence and add one photo. A photo of the room or the fitting is enough.</p>
            <RepairComposer
              onSubmit={async (input) => {
                await api.createTenantRepair(token, input)
                await load()
              }}
            />
          </section>
          <section className="panel">
            <h2>Repairs on this flat</h2>
            {view.repairs.length === 0 ? (
              <p className="empty">No repairs yet.</p>
            ) : (
              <div className="stack">
                {view.repairs.map((repair) => (
                  <article key={repair.id} className="tenant-repair" data-status={repair.status}>
                    <StatusBadge status={repair.status} />
                    <h3>{repair.description}</h3>
                    <PhotoView src={repair.openingPhoto.url} alt={repair.description} />
                    <p className="meta">
                      Opened by {repair.openedByName}, {roleLabel(repair.openedByRole)} ·{' '}
                      <time dateTime={repair.openedAt}>{formatWhen(repair.openedAt)}</time>
                    </p>
                    <ol className="history">
                      {repair.statusHistory.map((change) => (
                        <li key={change.id}>
                          <strong>{STATUS_LABEL[change.status]}</strong>
                          <span>
                            {change.authorName}, {roleLabel(change.authorRole)}
                          </span>
                          <time dateTime={change.at}>{formatWhen(change.at)}</time>
                        </li>
                      ))}
                    </ol>
                    <ul className="note-list">
                      {repair.notes.map((note) => (
                        <li key={note.id} className="note">
                          <p>{note.text}</p>
                          <p className="meta">
                            {note.authorName}, {roleLabel(note.authorRole)} ·{' '}
                            <time dateTime={note.at}>{formatWhen(note.at)}</time>
                          </p>
                          {note.photo ? <PhotoView src={note.photo.url} alt="" /> : null}
                        </li>
                      ))}
                    </ul>
                    <details>
                      <summary>Add a note</summary>
                      <NoteComposer
                        submitLabel="Add note"
                        onSubmit={async (input) => {
                          await api.addTenantNote(token, repair.id, input)
                          await load()
                        }}
                      />
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
