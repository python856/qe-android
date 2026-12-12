import {
  BASE_H,
  BASE_W,
  SAFE_MARGIN,
  SLOTS,
  type BeatData,
  type Cue,
  type RenderTextEvent,
  type TextSettings,
  type Word,
} from '../types'

const MAX_W = BASE_W - SAFE_MARGIN * 2

let measurer: CanvasRenderingContext2D | null = null
const widthCache = new Map<string, number>()

const ctx2d = () => {
  if (!measurer) {
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 8
    measurer = c.getContext('2d')
  }
  return measurer
}

export const measureText = (text: string, font: string, size: number) => {
  const key = `${font}|${size}|${text}`
  const hit = widthCache.get(key)
  if (hit !== undefined) return hit
  const ctx = ctx2d()
  if (!ctx) return text.length * size * 0.55
  ctx.font = `${size}px "${font}"`
  const w = ctx.measureText(text).width
  widthCache.set(key, w)
  return w
}

/** Разбить текст песни на слова и распределить их по длительности трека. */
export function buildWords(lyrics: string, duration: number, settings: TextSettings, beats: BeatData): Word[] {
  const lines = lyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
  if (!lines.length || duration <= 0) return []

  const raw: Array<{ text: string; line: number; weight: number }> = []
  lines.forEach((line, lineIdx) => {
    line
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => {
        const punct = /[,.!?;:…—]$/.test(w) ? 1.2 : 0
        raw.push({ text: w, line: lineIdx, weight: 2 + w.length * 0.62 + punct })
      })
  })
  if (!raw.length) return []
  const total = raw.reduce((s, w) => s + w.weight, 0)
  const span = Math.max(0.2, duration * 0.98)
  const shift = (settings.syncOffsetMs - settings.syncLeadMs) / 1000

  let cursor = 0
  const words: Word[] = raw.map((r) => {
    const d = (r.weight / total) * span
    const start = cursor
    const end = Math.min(duration, cursor + d)
    cursor += d
    return { text: r.text, start, end, line: r.line }
  })

  return words.map((w) => {
    let start = Math.max(0, w.start + shift)
    let end = Math.max(start + 0.06, w.end + shift)
    if (settings.beatSnap && beats.times.length) {
      const tol = settings.beatSnapMs / 1000
      let best = start
      let bestD = tol
      for (const b of beats.times) {
        const d = Math.abs(b - start)
        if (d < bestD) {
          bestD = d
          best = b
        }
      }
      const delta = best - start
      start = best
      end = Math.max(start + 0.06, end + delta)
    }
    if (end > duration) {
      end = duration
      start = Math.min(start, Math.max(0, duration - 0.2))
    }
    return { ...w, start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000 }
  })
}

/** Собрать фразы (1–2 слова) и разложить их по слотам карусели с авто-подгонкой. */
export function buildCues(words: Word[], settings: TextSettings): Cue[] {
  const per = Math.max(1, Math.min(2, settings.wordsPerCue)) as 1 | 2
  const groups: Word[][] = []
  for (const w of words) {
    const last = groups[groups.length - 1]
    if (last && last.length < per && last[0].line === w.line) last.push(w)
    else groups.push([w])
  }

  return groups.map((group, index) => {
    const text = group.map((w) => w.text).join(' ')
    const start = group[0].start
    const end = Math.max(...group.map((w) => w.end))
    const slot =
      settings.positionMode === 'center'
        ? { x: BASE_W / 2, y: BASE_H / 2 }
        : settings.positionMode === 'random'
          ? SLOTS[(index * 3 + 1) % SLOTS.length]
          : SLOTS[index % SLOTS.length]

    let size = settings.fontSize
    let width = measureText(text, settings.font, size)
    if (settings.autoFit) {
      let guard = 0
      while (width > MAX_W && size > 40 && guard < 40) {
        size = Math.max(40, size - 2)
        width = measureText(text, settings.font, size)
        guard++
      }
    }
    let x = slot.x
    const half = width / 2
    if (width <= MAX_W) {
      x = Math.min(Math.max(x, SAFE_MARGIN + half), BASE_W - SAFE_MARGIN - half)
    } else {
      x = BASE_W / 2
    }
    return {
      text,
      start,
      end,
      line: group[0].line,
      index,
      x: Math.round(x),
      y: slot.y,
      size: Math.round(size),
      alpha0: 1 - settings.fadeTransparency / 100,
    }
  })
}

const alphaFromPercent = (pct: number) => Math.max(0, Math.min(1, 1 - pct / 100))

/** События для нативного оверлея (время в миллисекундах финального таймлайна). */
export function toRenderEvents(cues: Cue[], settings: TextSettings): RenderTextEvent[] {
  const fadeIn = Math.max(40, settings.animationMs)
  return cues.map((c) => ({
    t0: Math.round(c.start * 1000),
    t1: Math.round(c.end * 1000),
    text: c.text,
    x: c.x,
    y: c.y,
    size: c.size,
    font: settings.font,
    color: settings.color,
    alpha: 1,
    anim: settings.animation,
    animMs: settings.animationMs,
    fadeIn,
    fadeOut: 120,
    outline: settings.outlineEnabled,
    outlineW: settings.outlineWidth,
    outlineColor: settings.outlineColor,
    shadow: settings.shadowEnabled,
    shadowX: settings.shadowOffsetX,
    shadowY: settings.shadowOffsetY,
    shadowBlur: settings.shadowBlur,
    shadowColor: settings.shadowColor,
    shadowAlpha: alphaFromPercent(settings.shadowTransparency),
    glow: settings.glowEnabled,
    glowRadius: settings.glowRadius,
    glowColor: settings.glowColor,
    glowAlpha: alphaFromPercent(100 - settings.glowIntensity),
    maxWidth: MAX_W,
  }))
}
