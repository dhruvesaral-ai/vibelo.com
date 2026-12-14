import { useState, type FormEvent } from 'react'
import { Admin } from './Admin'
import { AdminPricing } from './AdminPricing'
import { AdminSession } from './AdminSession'
import { api, enquiryData } from './operations'
import { EnquiryFields } from './Fields'

function CreatorEnquiry() {
  const [state, setState] = useState<'ready' | 'sending' | 'sent'>('ready')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = enquiryData(new FormData(event.currentTarget))
    if (!data.slots.length) {
      setError('Choose at least one availability slot.')
      return
    }
    setError('')
    setState('sending')
    try {
      await api('creator-enquiries', { method: 'POST', body: data })
      setState('sent')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to submit your enquiry.')
      setState('ready')
    }
  }

  return <main className="landing shell">
    <div className="intro">
      <h1>Become a Vibelo creator.</h1>
      <p>Share your availability and we’ll call you to talk through the next steps.</p>
    </div>
    {state === 'sent' ? <section className="form-surface" aria-live="polite">
      <h2>Enquiry received</h2>
      <p>Our team will review your details and reach out on the phone number you provided.</p>
    </section> : <form className="form-surface stack" onSubmit={submit}>
      <h2>Creator enquiry</h2>
      <EnquiryFields />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send enquiry'}</button>
    </form>}
  </main>
}

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '')
  const isAdmin = path === '/admin' || path.startsWith('/admin/')
  return <>
    <header className="site-header"><div className="shell header-inner">
      <a className="brand" href="/">vibelo<span>.</span></a>
      {isAdmin && <a href="/creator-enquiry">Creator enquiry form</a>}
    </div></header>
    {isAdmin ? <AdminSession>
      {path === '/admin/pricing' ? <AdminPricing /> : <Admin initialSection={path === '/admin/users' ? 'users' : 'enquiries'} />}
    </AdminSession> : <CreatorEnquiry />}
  </>
}
