import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { messageOf } from '../api/errors'
import type { Repair, RepairStatus } from '../api/types'
import { REPAIR_STATUSES, STATUS_LABEL } from '../api/types'
import { FormError, NoteComposer, PhotoView, StatusBadge, useTitle } from '../components/widgets'
import { useApi } from '../context'
import { formatWhen, roleLabel } from '../lib/format'

export function RepairPage() {
  const { repairId = '' } = useParams()
  const { api } = useApi()
  const [repair, setRepair] = useState<Repair | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useTitle(repair?.description ?? 'Repair')

  useEffect(() => {
    let live = true
    setRepair(null)
    setError(null)
    void api
      .getRepair(repairId)
      .then((next) => {
        if (!live) return
        setError(null)
        setRepair(next)
      })
      .catch((caught) => {
        if (live) setError(messageOf(caught))
      })
    return () => {
      live = false
    }
  }, [api, repairId])

  async function change(status: RepairStatus) {
    if (!repair || repair.status === status) return
    setBusy(true)
    setError(null)
    try {
      setRepair(await api.setStatus(repair.id, status))
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="back">
        <Link to="/">Board</Link>
        {repair ? (
          <>
            <span aria-hidden="true"> · </span>
            <Link to={`/units/${repair.unitId}`}>{repair.unitLabel}</Link>
          </>
        ) : null}
      </p>
      <FormError>{error}</FormError>
      {!repair ? (
        error ? null : <p className="hint">Loading the repair…</p>
      ) : (
        <article className="stack page-sections">
          <header className="page-head">
            <StatusBadge status={repair.status} />
            <h1>{repair.description}</h1>
            <p className="lede">
              {repair.unitLabel}. Opened by {repair.openedByName}, {roleLabel(repair.openedByRole)}.
            </p>
          </header>
          <PhotoView src={repair.openingPhoto.url} alt={repair.description} />

          <section className="panel">
            <h2>Status</h2>
            <div className="status-group" role="group" aria-label="Status">
              {REPAIR_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  data-status={status}
                  aria-pressed={repair.status === status}
                  disabled={busy}
                  onClick={() => void change(status)}
                >
                  {STATUS_LABEL[status]}
                </button>
              ))}
            </div>
            <ol className="history">
              {repair.statusHistory.map((changeItem) => (
                <li key={changeItem.id}>
                  <strong>{STATUS_LABEL[changeItem.status]}</strong>
                  <span>
                    {changeItem.authorName}, {roleLabel(changeItem.authorRole)}
                  </span>
                  <time dateTime={changeItem.at}>{formatWhen(changeItem.at)}</time>
                </li>
              ))}
            </ol>
          </section>

          <section className="panel">
            <h2>Notes</h2>
            {repair.notes.length === 0 ? <p className="hint">No notes yet.</p> : null}
            <ul className="note-list">
              {repair.notes.map((note) => (
                <li key={note.id} className="note">
                  <p>{note.text}</p>
                  <p className="meta">
                    {note.authorName}, {roleLabel(note.authorRole)} · <time dateTime={note.at}>{formatWhen(note.at)}</time>
                  </p>
                  {note.photo ? <PhotoView src={note.photo.url} alt={`Photo with the note: ${note.text}`} /> : null}
                </li>
              ))}
            </ul>
            <h3>Add a note</h3>
            <p className="hint">A photo of the finished work can go on a note. The opening photo stays as it is.</p>
            <NoteComposer
              submitLabel="Add note"
              onSubmit={async (input) => {
                setRepair(await api.addNote(repair.id, input))
              }}
            />
          </section>
        </article>
      )}
    </>
  )
}
