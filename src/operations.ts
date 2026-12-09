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

export type User = {
  id: string
  displayName: string | null
  gender: keyof typeof genders | null
  dateOfBirth: string | null
  avatarUrl: string | null
  vibe: string | null
  creatorProfile: { isActive: boolean } | null
  creatorEnquiry: { id: string } | null
  identities: { provider: string }[]
}

export type Page<T> = { items: T[]; nextCursor: string | null }

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, options: { method?: string; body?: object; token?: string } = {}): Promise<T> {
  const { method = 'GET', body, token } = options
  const base = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 204) return undefined as T
  const content = await response.json().catch(() => null)
  if (!response.ok || content === null) {
    throw new ApiError(content?.error ?? 'The service could not complete your request.', response.status)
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
