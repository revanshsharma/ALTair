import { launchIndexForKey } from './hubNav'

// Handles the 1-9 launch keys on the hub. The key is cancelled so the character is not typed into
// whatever field gets focus next (the console input used to receive the 9 as well).
// Returns true when the key launched a module.
export function handleLaunchKey(event: KeyboardEvent, count: number, onLaunch: (index: number) => void): boolean {
  const index = launchIndexForKey(event.key, count)
  if (index === null) return false
  event.preventDefault()
  onLaunch(index)
  return true
}
