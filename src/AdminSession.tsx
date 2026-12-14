import { useEffect, useRef, useState, type ReactNode } from 'react'
import { adminSessionKey, api } from './operations'

type GoogleSignIn = {
  initialize(config: { client_id: string; callback: (response: { credential: string }) => void }): void
  renderButton(element: HTMLElement, options: { theme: 'outline'; size: 'large' }): void
}

let googleLoader: Promise<GoogleSignIn> | undefined
function googleSignIn() {
  googleLoader ??= new Promise<GoogleSignIn>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const google = (window as typeof window & { google?: { accounts: { id: GoogleSignIn } } }).google
      if (google) resolve(google.accounts.id)
      else reject(new Error('Google sign-in could not load.'))
    }
    script.onerror = () => reject(new Error('Google sign-in could not load.'))
    document.head.append(script)
  }).catch(error => {
    googleLoader = undefined
    throw error
  })
  return googleLoader
}

export function AdminSession({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'login' | 'signedIn'>(
    () => sessionStorage.getItem(adminSessionKey) ? 'checking' : 'login',
  )
  const [error, setError] = useState('')
  const button = useRef<HTMLDivElement>(null)

  function signOut() {
    sessionStorage.removeItem(adminSessionKey)
    setState('login')
  }

  useEffect(() => {
    window.addEventListener('vibelo:admin-signed-out', signOut)
    return () => window.removeEventListener('vibelo:admin-signed-out', signOut)
  }, [])

  useEffect(() => {
    let current = true
    if (state === 'checking') {
      void api('admin/session').then(() => {
        if (current) setState('signedIn')
      }).catch(() => {
        if (current) signOut()
      })
    } else if (state === 'login') {
      void Promise.all([googleSignIn(), api<{ webClientId: string | null }>('auth/config')])
        .then(([google, { webClientId }]) => {
          if (!current || !button.current) return
          if (!webClientId) throw new Error('Google sign-in is unavailable.')
          google.initialize({
            client_id: webClientId,
            callback: ({ credential }) => {
              setError('')
              void api<{ accessToken: string }>('admin/login', { method: 'POST', body: { idToken: credential } })
                .then(({ accessToken }) => {
                  if (!current) return
                  sessionStorage.setItem(adminSessionKey, accessToken)
                  setState('signedIn')
                }).catch(cause => {
                  if (current) setError(cause instanceof Error ? cause.message : 'Unable to sign in.')
                })
            },
          })
          button.current.replaceChildren()
          google.renderButton(button.current, { theme: 'outline', size: 'large' })
        }).catch(cause => {
          if (current) setError(cause instanceof Error ? cause.message : 'Unable to sign in.')
        })
    }
    return () => { current = false }
  }, [state])

  if (state === 'checking') return <main className="shell"><p role="status">Checking admin access…</p></main>
  if (state === 'signedIn') return <>
    <div className="shell"><button className="quiet" onClick={signOut}>Sign out</button></div>
    {children}
  </>
  return <main className="shell landing">
    <section className="form-surface stack">
      <h1>Vibelo admin sign-in</h1>
      <div ref={button} />
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  </main>
}
