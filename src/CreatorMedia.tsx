import { useEffect, useState, type ChangeEvent } from 'react'
import { api } from './operations'

type Media = { photoUrls: string[]; voiceSampleUrl: string | null }
type MediaResponse = { media: Media }
const maxBytes = 4 * 1024 * 1024

export function CreatorMedia({ userId }: { userId: string }) {
  const path = `admin/users/${encodeURIComponent(userId)}/creator/media`
  const [media, setMedia] = useState<Media>()
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    api<MediaResponse>(path).then(
      result => { if (current) setMedia(result.media) },
      error => { if (current) setError(error.message) },
    )
    return () => { current = false }
  }, [path, revision])

  async function write(action: () => Promise<MediaResponse>) {
    setBusy(true)
    setError('')
    try {
      setMedia((await action()).media)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not update creator media.')
    } finally {
      setBusy(false)
    }
  }

  function saveOrder(photoUrls: string[]) {
    if (!media) return
    void write(() => api(path, { method: 'PATCH', body: { previousPhotoUrls: media.photoUrls, photoUrls } }))
  }

  function move(index: number, offset: number) {
    if (!media) return
    const next = [...media.photoUrls]
    const target = index + offset
    const [photo] = next.splice(index, 1)
    next.splice(target, 0, photo)
    saveOrder(next)
  }

  function upload(event: ChangeEvent<HTMLInputElement>, kind: 'photos' | 'voice') {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (!file.size || file.size > maxBytes) {
      setError('Choose a file up to 4 MiB.')
      return
    }
    const body = new FormData()
    body.append('file', file)
    void write(() => api(`${path}/${kind}`, { method: 'POST', body }))
  }

  return <section className="stack" aria-labelledby="creator-media-heading">
    <h3 id="creator-media-heading">Creator media</h3>
    {error && <p className="error" role="alert">{error}{' '}
      <button type="button" className="quiet" disabled={busy} onClick={() => {
        setError('')
        setRevision(value => value + 1)
      }}>Refresh</button>
    </p>}
    {!media && !error && <p role="status">Loading media…</p>}
    {busy && <p role="status">Saving media…</p>}
    {media && <>
      <h4>Photos ({media.photoUrls.length}/5)</h4>
      <p className="hint">These photos appear inside the creator profile in this order. Discover uses the user’s profile photo. Order changes save immediately.</p>
      {media.photoUrls.map((url, index) => <div className="creator-media-item" key={url}>
        <img src={url} alt={`Creator photo ${index + 1}`} width={56} height={56} />
        <button type="button" className="secondary" disabled={busy || index === 0}
          aria-label={`Move photo ${index + 1} up`} onClick={() => move(index, -1)}>Up</button>
        <button type="button" className="secondary" disabled={busy || index === media.photoUrls.length - 1}
          aria-label={`Move photo ${index + 1} down`} onClick={() => move(index, 1)}>Down</button>
        <button type="button" className="quiet" disabled={busy}
          aria-label={`Remove photo ${index + 1}`} onClick={() => saveOrder(media.photoUrls.filter(photo => photo !== url))}>Remove</button>
      </div>)}
      <label>Add photo
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || media.photoUrls.length >= 5}
          onChange={event => upload(event, 'photos')} />
      </label>
      <h4>Voice intro</h4>
      {media.voiceSampleUrl && <div className="stack">
        <audio controls src={media.voiceSampleUrl} aria-label="Creator voice intro" />
        <button type="button" className="quiet" disabled={busy}
          onClick={() => void write(() => api(`${path}/voice`, { method: 'DELETE' }))}>Remove voice intro</button>
      </div>}
      <label>{media.voiceSampleUrl ? 'Replace voice intro' : 'Add voice intro'}
        <input type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" disabled={busy} onChange={event => upload(event, 'voice')} />
      </label>
      <p className="hint">MP3 or M4A, up to 4 MiB.</p>
    </>}
  </section>
}
