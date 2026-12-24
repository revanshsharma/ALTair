// Small event channel for effects. Screens announce activity and counters; effects listen.
// Nothing here stores data. Counters only last for the open page.

export const ACTIVITY_EVENT = 'atlas:activity'
export const COUNTER_EVENT = 'atlas:counter'

export type CounterName = 'commands' | 'chats' | 'modules'

const counters: Record<CounterName, number> = { commands: 0, chats: 0, modules: 0 }

export function getCounters(): Readonly<Record<CounterName, number>> {
  return counters
}

export function bump(name: CounterName): void {
  counters[name] += 1
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(COUNTER_EVENT, { detail: name }))
}

// Level from 0 (idle) to 1 (an answer is being worked out). Drives the code rain brightness.
export function announceActivity(level: number): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT, { detail: Math.max(0, Math.min(1, level)) }))
}
