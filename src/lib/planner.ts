import type { BeatData, Clip, EditSettings, Segment } from '../types'

const FPS_GRID = 1 / 30
const MIN_SEG = 0.34

const snap = (t: number) => Math.round(t / FPS_GRID) * FPS_GRID

const randInt = (n: number) => Math.floor(Math.random() * n)

/** Границы нарезки: каждая N-я доля, с округлением к сетке 30 fps. */
export function buildBoundaries(beats: BeatData, duration: number, edit: EditSettings): number[] {
  const times = beats.times.filter((t) => t > 0.05 && t < duration - 0.05)
  const step = Math.max(1, Math.round(edit.beatStep))
  let cuts: number[] = []
  if (times.length >= 2) {
    if (edit.cutMode === 'scenes') {
      for (let i = 0; i < times.length; i += Math.max(1, step - 1)) cuts.push(times[i])
    } else if (edit.cutMode === 'mixed') {
      for (let i = 0; i < times.length; i++) {
        if (i % step === 0 || i % (step * 2) === 1) cuts.push(times[i])
      }
    } else {
      for (let i = 0; i < times.length; i += step) cuts.push(times[i])
    }
  }
  cuts = cuts.map(snap).filter((t) => t > MIN_SEG && t < duration - MIN_SEG)
  // убираем слишком частые границы
  const clean: number[] = []
  for (const c of cuts) {
    if (!clean.length || c - clean[clean.length - 1] >= MIN_SEG) clean.push(c)
  }
  const bounds = [0, ...clean]
  if (bounds[bounds.length - 1] < duration) bounds.push(duration)
  return bounds.map((b) => Math.round(b * 1000) / 1000)
}

function usable(clips: Clip[], duration: number, edit: EditSettings): Clip[] {
  let list = clips.filter((c) => c.durationMs > 0)
  if (edit.excludeBadChunks) {
    const strict = list.filter((c) => c.durationMs >= Math.min(duration * 1000, 700) && (c.fps === 0 || c.fps >= 20))
    if (strict.length) list = strict
  }
  const long = list.filter((c) => c.durationMs / 1000 >= duration)
  return long.length ? long : list
}

/** Нарезка: под каждый отрезок — случайный клип и случайная точка входа. */
export function planSegments(
  clips: Clip[],
  beats: BeatData,
  duration: number,
  edit: EditSettings,
): Segment[] {
  if (!clips.length || duration <= 0) return []
  const bounds = buildBoundaries(beats, duration, edit)
  const pool = usable(clips, 0, edit)
  if (!pool.length) return []
  const segments: Segment[] = []
  let prevId = ''
  for (let i = 0; i < bounds.length - 1; i++) {
    const start = bounds[i]
    const dur = Math.max(FPS_GRID, bounds[i + 1] - start)
    let candidates = pool.filter((c) => c.id !== prevId)
    if (!candidates.length) candidates = pool
    const fitting = candidates.filter((c) => c.durationMs / 1000 >= dur)
    const pickFrom = fitting.length ? fitting : candidates
    const clip = pickFrom[randInt(pickFrom.length)]
    const maxStart = Math.max(0, clip.durationMs / 1000 - dur)
    const sourceStart = maxStart > 0 ? Math.random() * maxStart : 0
    segments.push({
      clip,
      sourceStart: Math.round(sourceStart * 1000) / 1000,
      start: Math.round(start * 1000) / 1000,
      duration: Math.round(dur * 1000) / 1000,
    })
    prevId = clip.id
  }
  return segments
}

export function totalDuration(segments: Segment[]) {
  if (!segments.length) return 0
  const last = segments[segments.length - 1]
  return Math.round((last.start + last.duration) * 1000) / 1000
}
