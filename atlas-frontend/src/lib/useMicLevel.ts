import { useEffect, type RefObject } from 'react'
import { levelFromSamples, smoothLevel } from './fx'

// While `active`, reads the microphone level and writes it to the element as the CSS
// variable --mic-level (0 to 1). It uses a ref and a style variable, not React state, so
// it does not re-render every frame. The audio is only analysed, never recorded. If the
// microphone or Web Audio is not available, nothing is written and the orb keeps its pulse.
export function useMicLevel(active: boolean, targetRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = targetRef.current
    if (!el) return
    el.style.setProperty('--mic-level', '0')
    if (!active) return

    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    const media = navigator.mediaDevices
    if (!AudioCtor || !media || typeof media.getUserMedia !== 'function') return

    let cancelled = false
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    let frame = 0
    let level = 0

    media
      .getUserMedia({ audio: true })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        ctx = new AudioCtor()
        const source = ctx.createMediaStreamSource(s)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        const buffer = new Uint8Array(analyser.fftSize)
        const loop = () => {
          analyser.getByteTimeDomainData(buffer)
          level = smoothLevel(level, levelFromSamples(buffer))
          el.style.setProperty('--mic-level', level.toFixed(3))
          frame = window.requestAnimationFrame(loop)
        }
        loop()
      })
      .catch(() => {
        // Permission refused or no device. The orb keeps its normal pulse.
      })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
      void ctx?.close()
      el.style.setProperty('--mic-level', '0')
    }
  }, [active, targetRef])
}
