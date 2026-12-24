import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  cursorKindFor,
  customCursorEnabled,
  distance,
  isTextEntry,
  lerpPoint,
  magnetPull,
  type CursorKind,
  type ElementTraits,
  type Point,
} from '../lib/cursor'
import { hasFinePointer } from '../lib/fx'

// Own cursor: a reticle that follows the pointer with easing, locks on to buttons and links, and
// changes shape over text fields, loading controls and disabled controls. It draws on top of the
// native pointer and only runs for a desktop mouse or trackpad. The native pointer is hidden only
// while this runs (class on the root element), and that class is removed on any failure or exit.

const LOCK_TARGETS = 'a[href], button, [role="button"], [role="tab"], [role="menuitem"], [role="link"], select, summary'
const FIELDS = 'input, textarea, select, [contenteditable="true"]'
const DISABLED = 'button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled="true"]'
const BUSY = '[aria-busy="true"]'
const BASE_SIZE = 28
const TRAIL_SIZE = 44
const MAGNET_STRENGTH = 0.55

function traitsFor(target: Element): { traits: ElementTraits; lockEl: Element | null } {
  const field = target.closest(FIELDS)
  const lockEl = target.closest(LOCK_TARGETS)
  const inputType = field instanceof HTMLInputElement ? field.type : undefined
  const tag = field ? field.tagName.toLowerCase() : target.tagName.toLowerCase()
  const editable = field instanceof HTMLElement && field.isContentEditable ? true : Boolean(field) && isTextEntry(tag, inputType)
  return {
    traits: {
      tag,
      inputType,
      editable,
      disabled: Boolean(target.closest(DISABLED)),
      busy: Boolean(target.closest(BUSY)),
      interactive: Boolean(lockEl),
    },
    lockEl,
  }
}

export function CustomCursor({ effects, lowEffects }: { effects: boolean; lowEffects: boolean }) {
  const reduce = useReducedMotion()
  const [pointer] = useState(() => ({
    fine: hasFinePointer(),
    hover: window.matchMedia('(hover: hover)').matches,
  }))
  const enabled = customCursorEnabled({
    finePointer: pointer.fine,
    canHover: pointer.hover,
    reducedMotion: Boolean(reduce),
    effects,
    lowEffects,
  })
  const reticleRef = useRef<HTMLDivElement>(null)
  const trailRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const reticle = reticleRef.current
    const trail = trailRef.current
    if (!enabled || !reticle || !trail) return
    const root = document.documentElement

    let frameId = 0
    let aimAt: Point | null = null
    let pos: Point = { x: 0, y: 0 }
    let trailPos: Point = { x: 0, y: 0 }
    let size = { w: BASE_SIZE, h: BASE_SIZE }
    let lockEl: Element | null = null
    let kind: CursorKind = 'default'
    let shown = false

    const setKind = (next: CursorKind) => {
      if (next === kind) return
      kind = next
      reticle.dataset.kind = next
    }

    const step = () => {
      frameId = 0
      if (!aimAt) return
      let aim: Point = aimAt
      let aimSize = { w: BASE_SIZE, h: BASE_SIZE }
      if (kind === 'lock' && lockEl?.isConnected) {
        const r = lockEl.getBoundingClientRect()
        const centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        aim = magnetPull(aimAt, centre, Math.max(r.width, r.height) / 2 + 40, MAGNET_STRENGTH)
        aimSize = { w: r.width + 16, h: r.height + 16 }
      }
      pos = lerpPoint(pos, aim, kind === 'lock' ? 0.32 : 0.3)
      size = { w: size.w + (aimSize.w - size.w) * 0.3, h: size.h + (aimSize.h - size.h) * 0.3 }
      trailPos = lerpPoint(trailPos, pos, 0.1)
      reticle.style.width = `${size.w}px`
      reticle.style.height = `${size.h}px`
      reticle.style.transform = `translate3d(${pos.x - size.w / 2}px, ${pos.y - size.h / 2}px, 0)`
      trail.style.transform = `translate3d(${trailPos.x - TRAIL_SIZE / 2}px, ${trailPos.y - TRAIL_SIZE / 2}px, 0)`
      const settled =
        distance(pos, aim) < 0.2 &&
        distance(trailPos, pos) < 0.2 &&
        Math.abs(size.w - aimSize.w) < 0.2 &&
        Math.abs(size.h - aimSize.h) < 0.2
      if (!settled) frameId = window.requestAnimationFrame(step)
    }

    // The loop only runs while something is moving, and never while the tab is hidden.
    const start = () => {
      if (frameId === 0 && !document.hidden) frameId = window.requestAnimationFrame(step)
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      aimAt = { x: event.clientX, y: event.clientY }
      if (!shown) {
        shown = true
        pos = { ...aimAt }
        trailPos = { ...aimAt }
        reticle.style.opacity = '1'
        trail.style.opacity = '1'
      }
      const target = event.target instanceof Element ? event.target : null
      if (target) {
        const found = traitsFor(target)
        lockEl = found.lockEl
        setKind(cursorKindFor(found.traits))
      }
      start()
    }

    const onLeaveWindow = (event: MouseEvent) => {
      if (event.relatedTarget) return
      shown = false
      reticle.style.opacity = '0'
      trail.style.opacity = '0'
    }

    // Click burst: a ripple at the click point, removed when its animation ends (or after a fallback delay).
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const burst = document.createElement('div')
      burst.className = 'cursor-burst'
      burst.style.left = `${event.clientX}px`
      burst.style.top = `${event.clientY}px`
      burst.addEventListener('animationend', () => burst.remove())
      document.body.appendChild(burst)
      window.setTimeout(() => burst.remove(), 600)
    }

    const onVisibility = () => {
      if (document.hidden) {
        if (frameId) window.cancelAnimationFrame(frameId)
        frameId = 0
      } else {
        start()
      }
    }

    try {
      root.classList.add('has-cursor')
      document.addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('pointerdown', onDown, { passive: true })
      document.addEventListener('mouseout', onLeaveWindow)
      document.addEventListener('visibilitychange', onVisibility)
    } catch {
      root.classList.remove('has-cursor')
    }

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('mouseout', onLeaveWindow)
      document.removeEventListener('visibilitychange', onVisibility)
      root.classList.remove('has-cursor')
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <>
      <div ref={trailRef} aria-hidden="true" className="cursor-trail" />
      <div ref={reticleRef} aria-hidden="true" className="cursor-reticle" data-kind="default">
        <span className="c-ring" />
        <span className="c-brackets" />
        <span className="c-dot" />
        <span className="c-ibeam" />
        <span className="c-cross" />
        <svg className="c-spin" viewBox="0 0 28 28" focusable="false">
          <path d="M14 2 A12 12 0 0 1 26 14" fill="none" stroke="#7cffb2" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </>
  )
}
