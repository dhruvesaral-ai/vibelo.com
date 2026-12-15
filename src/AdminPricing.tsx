import { useEffect, useState, type FormEvent } from 'react'
import { api } from './operations'

const rates = [
  ['voiceCoinsPerMinute', 'Voice call · coins per minute'],
  ['videoCoinsPerMinute', 'Video call · coins per minute'],
  ['chatCoinsPerMessage', 'Chat · coins per message'],
  ['photoCoinsPerPhoto', 'Photo sharing · coins per photo'],
] as const

type Plan = Record<typeof rates[number][0], number>
type Subscription = { id: string; name: string; coinAmount: number; pricePaise: number; isActive: boolean }
type Catalog = { subscriptions: Subscription[]; plan: Plan | null }

async function loadCatalog(): Promise<Catalog> {
  const [subscriptions, plan] = await Promise.all([
    api<{ subscriptions: Subscription[] }>('admin/subscriptions'),
    api<{ plan: Plan | null }>('admin/plans'),
  ])
  return { ...subscriptions, ...plan }
}

export function AdminPricing() {
  const [catalog, setCatalog] = useState<Catalog>()
  const [editing, setEditing] = useState<Subscription>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let current = true
    loadCatalog().then(
      catalog => { if (current) setCatalog(catalog) },
      error => { if (current) setError(error.message) },
    )
    return () => { current = false }
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to update pricing.')
    } finally {
      setBusy(false)
    }
  }

  function saveSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {
      name: String(form.get('name')).trim(),
      coinAmount: Number(form.get('coinAmount')),
      pricePaise: Math.round(Number(form.get('price')) * 100),
      isActive: form.has('isActive'),
    }
    void run(async () => {
      await api(editing ? 'admin/subscriptions/' + editing.id : 'admin/subscriptions', {
        method: editing ? 'PATCH' : 'POST', body,
      })
      setEditing(undefined)
      setCatalog(await loadCatalog())
      setNotice('Coin bundle saved.')
    })
  }

  function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(rates.map(([key]) => [key, Number(form.get(key))]))
    void run(async () => {
      await api('admin/plans', { method: 'POST', body })
      setCatalog(await loadCatalog())
      setNotice('Platform rates published.')
    })
  }

  return <main className="shell admin-shell">
    <nav className="admin-nav" aria-label="Staff navigation">
      <a href="/admin/enquiries">Creator enquiries</a>
      <a href="/admin/users">Users</a>
      <a href="/admin/creators">Creators</a>
      <a href="/admin/pricing" aria-current="page">Pricing</a>
    </nav>
    <h1>Pricing</h1>
    {!catalog && !error && <p role="status">Loading pricing…</p>}
    {error && <p className="error" role="alert">{error}{!catalog && (
      <button className="quiet" disabled={busy} onClick={() => void run(async () => setCatalog(await loadCatalog()))}>Retry</button>
    )}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {catalog && <>
      <section>
        <h2>Coin bundles</h2>
        {catalog.subscriptions.length === 0 && <p className="empty">No coin bundles yet.</p>}
        {catalog.subscriptions.map(item => <article className="result" key={item.id}>
          <div><h3>{item.name}</h3><p>{item.coinAmount} coins · ₹{(item.pricePaise / 100).toFixed(2)}</p></div>
          <span className="status">{item.isActive ? 'Available' : 'Hidden'}</span>
          <button className="secondary" disabled={busy} onClick={() => setEditing(item)}>Edit</button>
        </article>)}
        <form key={editing?.id ?? catalog.subscriptions.length} className="form-surface stack" onSubmit={saveSubscription}>
          <h3>{editing ? 'Edit coin bundle' : 'Add coin bundle'}</h3>
          <label>Name<input name="name" required maxLength={80} defaultValue={editing?.name} /></label>
          <label>Coins<input name="coinAmount" type="number" min="1" step="1" required defaultValue={editing?.coinAmount} /></label>
          <label>Price (₹)<input name="price" type="number" min="0.01" step="0.01" required defaultValue={editing && editing.pricePaise / 100} /></label>
          <label className="checkbox"><input name="isActive" type="checkbox" defaultChecked={editing?.isActive ?? true} /> Available in the app</label>
          <button className="primary" disabled={busy}>Save bundle</button>
          {editing && <button type="button" className="secondary" disabled={busy} onClick={() => setEditing(undefined)}>Cancel edit</button>}
        </form>
      </section>
      <form className="form-surface stack" onSubmit={savePlan}>
        <h2>Platform rates</h2>
        {rates.map(([key, label]) => <label key={key}>{label}
          <input name={key} type="number" min="1" step="1" required defaultValue={catalog.plan?.[key]} />
        </label>)}
        <button className="primary" disabled={busy}>Publish rates</button>
      </form>
    </>}
  </main>
}
