import { ApiError } from '../api/client'

// Turns any thrown value into a sentence the member can read. Only our own messages are shown;
// raw server bodies, stack traces and the token are never included.
export function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === 'network_error') return err.message
    return err.message || 'Atlas Core refused the request.'
  }
  if (err instanceof Error && err.message && err.message.length < 200) return err.message
  return 'Something went wrong. Please try again.'
}
