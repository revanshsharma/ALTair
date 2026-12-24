// The access token lives in sessionStorage only (cleared when the tab closes) or in memory.
// It is never written to localStorage, never logged and never shown back to the member.
import { ADDRESS_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../config'

export function readSavedToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // Storage blocked: the token then lasts only until the page reloads.
  }
}

export function forgetToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Nothing to clear.
  }
}

export function readSavedAddress(): string | null {
  try {
    return window.sessionStorage.getItem(ADDRESS_STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveAddress(address: string): void {
  try {
    window.sessionStorage.setItem(ADDRESS_STORAGE_KEY, address)
  } catch {
    // Not critical: the address field simply starts from the default.
  }
}

// Returns the address as an origin-style URL string, or null if it is not a usable http(s) address.
export function normaliseAddress(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.origin
  } catch {
    return null
  }
}

export function newId(): string {
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : undefined
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID()
  return `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
}
