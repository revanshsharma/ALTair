export type ModuleId = 'chat' | 'voice' | 'vision' | 'gesture' | 'memory' | 'agents' | 'tools' | 'settings' | 'console'

export interface ModuleInfo {
  id: ModuleId
  label: string
  hint: string
  glyph: string
}

export const MODULES: readonly ModuleInfo[] = [
  { id: 'chat', label: 'Chat', hint: 'Write to Atlas, pick the provider, keep local conversations.', glyph: '01' },
  { id: 'voice', label: 'Voice', hint: 'Speak to Atlas. Needs a browser with speech recognition.', glyph: '02' },
  { id: 'vision', label: 'Vision', hint: 'Show a picture or use the camera. Needs the server vision engine.', glyph: '03' },
  { id: 'gesture', label: 'Gesture', hint: 'Steer this menu with your hand through the camera.', glyph: '04' },
  { id: 'memory', label: 'Memory', hint: 'See, add and remove what Atlas is allowed to remember.', glyph: '05' },
  { id: 'agents', label: 'Agents', hint: 'List and create named assistants.', glyph: '06' },
  { id: 'tools', label: 'Tools', hint: 'Run the tools the server allows and read the result.', glyph: '07' },
  { id: 'settings', label: 'Settings', hint: 'Provider, server health, permissions and display.', glyph: '08' },
  { id: 'console', label: 'Console', hint: 'Type commands: open modules, chat, check status, change the look.', glyph: '09' },
]

export function moduleById(id: ModuleId): ModuleInfo {
  const found = MODULES.find((m) => m.id === id)
  if (!found) throw new Error(`Unknown module: ${id}`)
  return found
}
