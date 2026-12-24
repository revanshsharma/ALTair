// Short interface cues. Only plays when the member has switched sound on in Settings.
let context: AudioContext | null = null

export function playCue(kind: 'select' | 'back', enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) return
  try {
    context = context ?? new AudioCtor()
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = 'sine'
    osc.frequency.value = kind === 'select' ? 880 : 330
    gain.gain.value = 0.04
    osc.connect(gain)
    gain.connect(context.destination)
    const now = context.currentTime
    osc.start(now)
    osc.stop(now + 0.09)
  } catch {
    // Audio is optional. Silently skip if the browser blocks it.
  }
}
