import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EnquiryFields } from './Fields'
import { api, enquiryData, formText, genders, roles, slots, statuses, type Enquiry, type Page, type User } from './operations'

type Section = 'enquiries' | 'users' | 'creators'
type Editor = { kind: 'enquiry'; enquiry: Enquiry } | { kind: 'user'; user?: User; enquiry?: Enquiry }
export function Admin({ initialSection: section }: { initialSection: Section }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [revision, setRevision] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; page: Page<Enquiry | User> }>()
  const [failure, setFailure] = useState<{ key: string; message: string }>()
  const [loadingMore, setLoadingMore] = useState(false)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')

  const listKey = `${section}:${filter}:${revision}`
  const page = loaded?.key === listKey ? loaded.page : undefined
  const error = failure?.key === listKey ? failure.message : undefined
  const params = new URLSearchParams(filter ? { [section === 'enquiries' ? 'status' : 'q']: filter } : {})
  const listUrl = `admin/${section}?${params}`

  useEffect(() => {
    let current = true
    api<Page<Enquiry | User>>(listUrl).then(
      page => { if (current) setLoaded({ key: listKey, page }) },
      error => { if (current) setFailure({ key: listKey, message: error.message }) },
    )
    return () => { current = false }
  }, [listUrl, listKey])

  async function loadMore() {
    if (!page?.nextCursor) return
    setLoadingMore(true)
    try {
      const next = await api<Page<Enquiry | User>>(`${listUrl}&after=${encodeURIComponent(page.nextCursor)}`)
      setLoaded(previous => previous?.key === listKey
        ? { key: listKey, page: { items: [...previous.page.items, ...next.items], nextCursor: next.nextCursor } }
        : previous)
      setFailure(undefined)
    } catch (error) {
      setFailure({ key: listKey, message: error instanceof Error ? error.message : 'Unable to load more.' })
    } finally {
      setLoadingMore(false)
    }
  }

  function saved(message: string) {
    setEditor(undefined)
    setNotice(message)
    setRevision(value => value + 1)
  }

  return <main className="shell admin-shell">
    <nav className="admin-nav" aria-label="Staff navigation">
      <a href="/admin/enquiries" aria-current={section === 'enquiries' ? 'page' : undefined}>Creator enquiries</a>
      <a href="/admin/users" aria-current={section === 'users' ? 'page' : undefined}>Users</a>
      <a href="/admin/creators" aria-current={section === 'creators' ? 'page' : undefined}>Creators</a>
      <a href="/admin/pricing">Pricing</a>
    </nav>
    <div className="admin-heading">
      <h1>{section === 'enquiries' ? 'Creator enquiries' : section === 'creators' ? 'Creators' : 'Users'}</h1>
      {section === 'creators' && page && <button className="primary" onClick={() => setEditor({ kind: 'user' })}>Create creator</button>}
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {section === 'enquiries' ? <label className="filter">Review status
      <select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">All enquiries</option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label> : <form className="search" onSubmit={event => { event.preventDefault(); setFilter(query.trim()) }}>
      <label>Search {section}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={section === 'creators' ? 'Name or mobile number' : 'Name or user ID'} /></label>
      <button className="secondary">Search</button>
    </form>}
    {error && <p className="error" role="alert">{error} <button className="quiet" onClick={() => setRevision(value => value + 1)}>Retry</button></p>}
    {!page && !error && <p role="status">Loading…</p>}
    {page && !page.items.length && <p className="empty">No {section} found.</p>}
    {page?.items.map(item => 'phone' in item
      ? <article className="result" key={item.id}>
          <div><h2>{item.name}</h2><p>{item.phone} / {genders[item.gender]} / {item.languages.join(', ')}</p>
          <p>{item.slots.map(slot => slots[slot]).join(', ')} IST</p></div>
          <span className="status">{statuses[item.status]}{item.userId ? ' / Linked' : ''}</span>
          <button className="secondary" onClick={() => setEditor({ kind: 'enquiry', enquiry: item })}>Review</button>
        </article>
      : <article className="result" key={item.id}>
          <div><h2>{item.displayName ?? 'Unnamed account'}</h2><p className="user-id">{section === 'creators' ? item.creatorProfile?.loginPhone ?? 'No login number' : item.id}</p></div>
          <span className="status">{section === 'users'
            ? `${roles[item.role]} / ${item.creatorProfile?.isActive ? 'Creator enabled' : 'Creator off'}`
            : item.creatorProfile?.isActive ? (item.creatorProfile.loginPhone ? 'OTP enabled' : 'Number required') : 'Creator disabled'}</span>
          {section === 'creators' && <button className="secondary" onClick={() => setEditor({ kind: 'user', user: item })}>Edit number</button>}
        </article>)}
    {page?.nextCursor && <button className="secondary" disabled={loadingMore} onClick={loadMore}>{loadingMore ? 'Loading…' : 'Load more'}</button>}
    {editor && <EditDialog key={editor.kind === 'enquiry' ? editor.enquiry.id : editor.user?.id ?? 'new-user'} editor={editor}
      close={() => setEditor(undefined)} saved={saved} changeEditor={setEditor} />}
  </main>
}

function EditDialog({ editor, close, saved, changeEditor }: {
  editor: Editor; close: () => void; saved: (message: string) => void; changeEditor: (editor: Editor) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [existingId, setExistingId] = useState('')

  async function write(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save changes.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await write(async () => {
      if (editor.kind === 'enquiry') {
        await api(`admin/enquiries/${editor.enquiry.id}`, {
          method: 'PATCH', body: { ...enquiryData(form), status: formText(form, 'status'), notes: formText(form, 'notes') || null },
        })
        saved('Enquiry saved.')
        return
      }
      const user = editor.user
      await api(user ? `admin/creators/${user.id}` : 'admin/creators', {
        method: user ? 'PATCH' : 'POST',
        body: { phone: formText(form, 'creatorPhone'), enquiryId: editor.enquiry?.id },
      })
      saved(user ? 'Creator number saved.' : 'Creator created. They can now sign in with OTP.')
    })
  }

  let fields: ReactNode
  let title: string
  if (editor.kind === 'enquiry') {
    const { enquiry } = editor
    title = 'Review enquiry'
    fields = <>
      <EnquiryFields enquiry={enquiry} />
      <label>Review status<select name="status" defaultValue={enquiry.status} disabled={!!enquiry.userId}>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {enquiry.userId && <input type="hidden" name="status" value="VERIFIED" />}
      <label>Internal notes<textarea name="notes" defaultValue={enquiry.notes ?? ''} maxLength={2000} rows={3} /></label>
      {enquiry.userId && <p className="hint">Linked user: {enquiry.userId}</p>}
    </>
  } else {
    const { user, enquiry } = editor
    title = user ? 'Edit creator login number' : 'Create creator'
    fields = <>
      <label>Mobile number (+91)
        <input name="creatorPhone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}"
          title="Enter a 10-digit Indian mobile number" maxLength={10} required
          defaultValue={(user?.creatorProfile?.loginPhone ?? enquiry?.phone ?? '').replace(/\D/g, '').slice(-10)} />
      </label>
      <p className="hint">The creator signs in by OTP and completes their profile in the app.</p>
    </>
  }

  return <dialog className="editor" ref={element => { if (element && !element.open) element.showModal() }}
    onCancel={event => { event.preventDefault(); if (!busy) close() }} aria-labelledby="editor-title">
    <div className="dialog-heading"><h2 id="editor-title">{title}</h2><button className="quiet" disabled={busy} onClick={close}>Close</button></div>
    <form className="stack" onSubmit={submit}>
      {fields}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Working…' : 'Save'}</button>
    </form>
    {editor.kind === 'enquiry' && <>
      {editor.enquiry.status === 'VERIFIED' && !editor.enquiry.userId && <section className="dialog-actions stack">
        <button className="secondary" disabled={busy} onClick={() => changeEditor({ kind: 'user', enquiry: editor.enquiry })}>Create a creator account</button>
        <form className="search" onSubmit={event => {
          event.preventDefault()
          void write(async () => {
            const { user } = await api<{ user: User }>(`admin/users/${encodeURIComponent(existingId.trim())}`)
            changeEditor({ kind: 'user', user, enquiry: editor.enquiry })
          })
        }}>
          <label>Existing user ID<input value={existingId} onChange={event => setExistingId(event.target.value)} required /></label>
          <button className="secondary" disabled={busy}>Open user to link</button>
        </form>
      </section>}
      <div className="dialog-actions">
        {confirmDelete ? <>
          <p>Delete this enquiry permanently? Any linked user will remain.</p>
          <button className="danger" disabled={busy} onClick={() => void write(async () => {
            await api(`admin/enquiries/${editor.enquiry.id}`, { method: 'DELETE' })
            saved('Enquiry deleted.')
          })}>Confirm deletion</button>
          <button className="quiet" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</button>
        </> : <button className="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete enquiry</button>}
      </div>
    </>}
  </dialog>
}
