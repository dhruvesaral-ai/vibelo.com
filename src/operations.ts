export const genders = {
  WOMAN: 'Woman',
  MAN: 'Man',
  NON_BINARY: 'Non-binary',
  PREFER_NOT_TO_SAY: 'Prefer not to say',
}

export const slots = {
  MIDNIGHT_TO_6_AM: '12 am to 6 am',
  SIX_AM_TO_NOON: '6 am to 12 pm',
  NOON_TO_6_PM: '12 pm to 6 pm',
  SIX_PM_TO_MIDNIGHT: '6 pm to 12 am',
}

export const statuses = { NEW: 'New', VERIFIED: 'Verified', REJECTED: 'Rejected' }

export type Enquiry = {
  id: string
  name: string
  phone: string
  gender: keyof typeof genders
  languages: string[]
  slots: (keyof typeof slots)[]
  status: keyof typeof statuses
  notes: string | null
  userId: string | null
  createdAt: string
}

export const roles = { user: 'User', admin: 'Admin' }

export type User = {
  role: keyof typeof roles
  id: string
  displayName: string | null
  gender: keyof typeof genders | null
  dateOfBirth: string | null
  avatarUrl: string | null
  vibe: string | null
  city: string | null
  shortBio: string | null
  languages: string[]
  creatorProfile: {
    isActive: boolean
    isOnline: boolean
    loginPhone?: string | null
    mediaReady?: boolean
    payoutFields?: Record<'upiId' | 'bankAccountHolder' | 'bankAccountNumber' | 'bankIfsc' | 'bankName', boolean>
  } | null
  creatorEnquiry: { id: string } | null
  identities: { provider: string }[]
}

export type Page<T> = { items: T[]; nextCursor: string | null }

export const adminSessionKey = 'vibelo.admin.access'

export async function api<T>(path: string, options: { method?: string; body?: object } = {}): Promise<T> {
  const { method = 'GET', body } = options
  const multipart = body instanceof FormData
  const base = (import.meta.env.VITE_API_BASE_URL ?? 'https://129.121.134.79').replace(/\/$/, '')
  const adminToken = path.startsWith('admin/') && path !== 'admin/login'
    ? sessionStorage.getItem(adminSessionKey)
    : null
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
    },
    body: multipart ? body : body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 204) return undefined as T
  if (adminToken && (response.status === 401 || response.status === 403)) {
    sessionStorage.removeItem(adminSessionKey)
    window.dispatchEvent(new Event('vibelo:admin-signed-out'))
  }
  const content = await response.json().catch(() => null)
  if (!response.ok || content === null) {
    throw new Error(content?.error ?? 'The service could not complete your request.')
  }
  return content as T
}

export function formText(form: FormData, name: string) {
  return String(form.get(name) ?? '').trim()
}

export function enquiryData(form: FormData) {
  return {
    name: formText(form, 'name'),
    phone: formText(form, 'phone'),
    gender: formText(form, 'gender'),
    languages: formText(form, 'languages').split(',').map(language => language.trim()).filter(Boolean),
    slots: form.getAll('slots'),
  }
}
