import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { messageOf } from '../api/errors'
import { FormError, useTitle } from '../components/widgets'
import { useApi } from '../context'

export function LoginPage() {
  const { landlord, login } = useApi()
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useTitle('Sign in')

  if (landlord) return <Navigate to="/" replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login({ name, phone })
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from.startsWith('/') && !from.startsWith('/login') ? from : '/', { replace: true })
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <section className="login-copy">
        <p className="eyebrow">For the landlord</p>
        <h1>Repairs and rent, in one book.</h1>
        <p>
          Keep each flat’s repairs, with the photo and the status, and mark what arrived this month. The tenant uses a
          link you send yourself. Nothing on this page collects a payment.
        </p>
      </section>
      <form className="login-card stack" onSubmit={(event) => void submit(event)}>
        <h2>Open the book</h2>
        <div className="field">
          <label htmlFor="landlord-name">Your name</label>
          <input id="landlord-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="landlord-phone">Phone</label>
          <input
            id="landlord-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>
        <FormError>{error}</FormError>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Opening…' : 'Open the book'}
        </button>
      </form>
    </main>
  )
}
