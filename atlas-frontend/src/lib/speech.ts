// Browser speech (Web Speech API). Recognition is not available in every browser, so every
// caller must handle null. No audio leaves the browser through this file.

export interface RecognitionAlternativeLike {
  transcript: string
}

export interface RecognitionResultLike {
  isFinal: boolean
  length: number
  0: RecognitionAlternativeLike
}

export interface RecognitionEventLike {
  resultIndex: number
  results: ArrayLike<RecognitionResultLike>
}

export interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionCtor = new () => RecognitionLike

export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechOutputAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

// Joins the final and interim text from a recognition event.
export function transcriptFrom(event: RecognitionEventLike): { final: string; interim: string } {
  let final = ''
  let interim = ''
  for (let i = 0; i < event.results.length; i += 1) {
    const result = event.results[i]
    const text = result[0]?.transcript ?? ''
    if (result.isFinal) final += text
    else interim += text
  }
  return { final: final.trim(), interim: interim.trim() }
}

export function speakText(text: string): void {
  if (!speechOutputAvailable()) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = navigator.language || 'en-GB'
  window.speechSynthesis.speak(utterance)
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}
