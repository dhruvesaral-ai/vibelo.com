import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EnquiryFields, GenderInput } from './Fields'
import { CreatorMedia } from './CreatorMedia'
import { api, enquiryData, formText, genders, roles, slots, statuses, type Enquiry, type Page, type User } from './operations'

type Section = 'enquiries' | 'users'
type Editor = { kind: 'enquiry'; enquiry: Enquiry } | { kind: 'user'; user?: User; enquiry?: Enquiry }
const payoutFields = {
  upiId: 'UPI ID',
  bankAccountHolder: 'Bank account holder',
  bankAccountNumber: 'Bank account number',
  bankIfsc: 'IFSC',
  bankName: 'Bank name',
} as const
export function Admin({ initialSection: section }: { initialSection: Section }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [revision, setRevision] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; page: Page<Enquiry | User> }>()
  const [failure, setFailure] = useState<{ key: string; message: string }>()
  const [loadingMore, setLoadingMore] = useState(false)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const [editingUser, setEditingUser] = useState<string>()
  const listKey = `${section}:${filter}:${revision}`
  const page = loaded?.key === listKey ? loaded.page : undefined
  const error = failure?.key === listKey ? failure.message : undefined
  const params = new URLSearchParams(filter ? { [section === 'users' ? 'q' : 'status']: filter } : {})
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

  async function openUser(userId: string) {
    setEditingUser(userId)
    setFailure(undefined)
    try {
      const { user } = await api<{ user: User }>(`admin/users/${userId}`)
      setEditor({ kind: 'user', user })
    } catch (error) {
      setFailure({ key: listKey, message: error instanceof Error ? error.message : 'Unable to open user.' })
    } finally {
      setEditingUser(undefined)
    }
  }

  return <main className="shell admin-shell">
    <nav className="admin-nav" aria-label="Staff navigation">
      <a href="/admin/enquiries" aria-current={section === 'enquiries' ? 'page' : undefined}>Creator enquiries</a>
      <a href="/admin/users" aria-current={section === 'users' ? 'page' : undefined}>Users</a>
      <a href="/admin/pricing">Pricing</a>
    </nav>
    <div className="admin-heading">
      <h1>{section === 'enquiries' ? 'Creator enquiries' : 'Users'}</h1>
      {section === 'users' && page && <button className="primary" onClick={() => setEditor({ kind: 'user' })}>Create user</button>}
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    {section === 'enquiries' ? <label className="filter">Review status
      <select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">All enquiries</option>
        {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label> : <form className="search" onSubmit={event => { event.preventDefault(); setFilter(query.trim()) }}>
      <label>Search users<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or user ID" /></label>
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
          <div><h2>{item.displayName ?? 'Unnamed account'}</h2><p className="user-id">{item.id}</p></div>
          <span className="status">{roles[item.role]} / {item.creatorProfile?.isActive ? 'Creator enabled' : 'Creator off'} / {item.creatorProfile?.loginPhone ? 'Creator OTP enabled' : item.identities.length ? 'Google linked' : 'No sign-in'}</span>
          <button className="secondary" disabled={editingUser !== undefined} onClick={() => void openUser(item.id)}>
            {editingUser === item.id ? 'Loading…' : 'Edit'}
          </button>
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
  const [creatorEnabled, setCreatorEnabled] = useState(
    editor.kind === 'user' && Boolean(editor.enquiry || editor.user?.creatorProfile?.isActive),
  )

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
      const googleSubject = formText(form, 'googleSubject')
      await api(user ? `admin/users/${user.id}` : 'admin/users', {
        method: user ? 'PATCH' : 'POST',
        body: {
          displayName: formText(form, 'displayName') || undefined, gender: formText(form, 'gender') || null,
          dateOfBirth: formText(form, 'dateOfBirth') || null, vibe: formText(form, 'vibe') || null,
          avatarUrl: formText(form, 'avatarUrl') || null, role: formText(form, 'role'),
          city: formText(form, 'city') || null, shortBio: formText(form, 'shortBio') || null,
          languages: formText(form, 'languages').split(',').map(language => language.trim()).filter(Boolean),
          creatorEnabled,
          ...(creatorEnabled && {
            isOnline: form.has('isOnline'),
            creatorPhone: formText(form, 'creatorPhone') || null,
          }),
          enquiryId: editor.enquiry?.id, googleSubject: googleSubject || undefined,
        },
      })
      saved(user ? 'User saved.' : 'User created.')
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
    title = user ? 'Edit user' : 'Create user'
    fields = <>
      {enquiry && <p className="hint">Linking verified enquiry for {enquiry.name}.</p>}
      <div className="field-grid">
        <label>Display name<input name="displayName" defaultValue={user?.displayName ?? enquiry?.name ?? ''} required={!!enquiry || !user} maxLength={100} /></label>
        <GenderInput value={user?.gender ?? enquiry?.gender} />
        <label>Date of birth<input name="dateOfBirth" type="date" defaultValue={user?.dateOfBirth?.slice(0, 10)} /></label>
        <label>Vibe<input name="vibe" defaultValue={user?.vibe ?? ''} maxLength={100} /></label>
      </div>
      <label>Avatar URL<input name="avatarUrl" type="url" defaultValue={user?.avatarUrl ?? ''} maxLength={2048} /></label>
      <label>City<input name="city" defaultValue={user?.city ?? ''} maxLength={120} /></label>
      <label>Languages<input name="languages" aria-describedby="user-language-hint"
        defaultValue={(user?.languages?.length ? user.languages : enquiry?.languages ?? []).join(', ')} />
        <span id="user-language-hint" className="hint">Enter up to 12 languages, separated by commas.</span>
      </label>
      <label>Short bio<textarea name="shortBio" defaultValue={user?.shortBio ?? ''} maxLength={300} rows={3} /></label>
      {!user?.identities.length && <label>Google subject ID <span className="hint">(optional)</span>
        <input name="googleSubject" inputMode="numeric" pattern="[0-9]+" maxLength={255} />
        <span className="hint">For an account created by staff, enter the verified Google subject to enable mobile sign-in.</span>
      </label>}
      <label>Role<select name="role" defaultValue={user?.role ?? 'user'}>
        {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <fieldset>
        <legend>Creator profile</legend>
        <div className="stack">
          <label className="checkbox"><input name="creatorEnabled" type="checkbox" checked={creatorEnabled}
            onChange={event => setCreatorEnabled(event.target.checked)} required={!!enquiry} />Enable creator access</label>
          {(creatorEnabled || user?.creatorProfile) && <>
            {creatorEnabled && <label>Creator login number (+91)
              <input name="creatorPhone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}"
                title="Enter a 10-digit Indian mobile number" maxLength={10}
                defaultValue={(user?.creatorProfile?.loginPhone ?? enquiry?.phone ?? '').replace(/\D/g, '').slice(-10)} />
            </label>}
            <label className="checkbox"><input name="isOnline" type="checkbox"
              defaultChecked={user?.creatorProfile?.isOnline} disabled={!creatorEnabled} />Online</label>
            <div className="field-grid">
              {Object.entries(payoutFields).map(([key, label]) => (
                <label key={key}>{label}
                  <input readOnly value={user?.creatorProfile?.payoutFields?.[key as keyof typeof payoutFields] ? 'Set' : 'Not set'} />
                </label>
              ))}
            </div>
            {user?.creatorProfile?.isActive && creatorEnabled
              ? <CreatorMedia userId={user.id} />
              : creatorEnabled && <p className="hint">Save creator access first to add photos and a voice intro.</p>}
          </>}
        </div>
      </fieldset>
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
