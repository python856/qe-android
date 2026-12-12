import type { BeatData } from '../types'

const HOP = 256
const WIN = 1024

const median = (arr: Float32Array) => {
  const copy = Float32Array.from(arr)
  copy.sort()
  return copy[Math.floor(copy.length / 2)] || 0
}

export type BeatAnalysis = BeatData & { duration: number }

/**
 * Анализ битов без внешних библиотек: энергетическая огибающая + автокорреляция
 * для оценки BPM, затем поиск фазы сетки. Работает офлайн, на телефоне.
 */
export async function analyzeBeats(url: string, onProgress?: (p: number) => void): Promise<BeatAnalysis> {
  const res = await fetch(url)
  if (!res.ok && res.status !== 0) throw new Error(`Не удалось прочитать аудио (${res.status})`)
  const buf = await res.arrayBuffer()
  onProgress?.(0.15)
  const Ctx: typeof AudioContext =
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? window.AudioContext
  const ctx = new Ctx()
  let audio: AudioBuffer
  try {
    audio = await ctx.decodeAudioData(buf)
  } finally {
    void ctx.close()
  }
  onProgress?.(0.35)

  const sr = audio.sampleRate
  const len = audio.length
  const ch0 = audio.getChannelData(0)
  const ch1 = audio.numberOfChannels > 1 ? audio.getChannelData(1) : null
  const frames = Math.floor((len - WIN) / HOP)
  const energy = new Float32Array(Math.max(0, frames))
  for (let f = 0; f < frames; f++) {
    const off = f * HOP
    let sum = 0
    for (let i = 0; i < WIN; i += 4) {
      const s = ch1 ? (ch0[off + i] + ch1[off + i]) * 0.5 : ch0[off + i]
      sum += s * s
    }
    energy[f] = Math.sqrt(sum / (WIN / 4))
  }
  onProgress?.(0.55)

  // Огибающая атаки: положительный прирост энергии, с локальным средним.
  const onset = new Float32Array(energy.length)
  for (let i = 1; i < energy.length; i++) {
    const d = energy[i] - energy[i - 1]
    onset[i] = d > 0 ? d : 0
  }
  const med = median(onset) || 1e-6
  for (let i = 0; i < onset.length; i++) onset[i] = Math.max(0, onset[i] - med * 0.6)

  const hopRate = sr / HOP
  let bestBpm = 120
  let bestScore = -Infinity
  let bestPeriod = hopRate / 2
  for (let bpm = 70; bpm <= 190; bpm += 0.25) {
    const period = (60 / bpm) * hopRate
    if (period < 2) continue
    const p = Math.round(period)
    let score = 0
    for (let i = p; i < onset.length - p; i++) score += onset[i] * onset[i + p]
    score /= onset.length - 2 * p
    // мягкий приоритет для 100–140 BPM, чтобы не улетать в полу/двойной темп
    const center = Math.log2(bpm / 120)
    score *= Math.exp(-0.35 * center * center)
    if (score > bestScore) {
      bestScore = score
      bestBpm = bpm
      bestPeriod = period
    }
  }
  onProgress?.(0.75)

  const period = Math.max(2, Math.round(bestPeriod))
  let bestPhase = 0
  let bestPhaseScore = -Infinity
  for (let phase = 0; phase < period; phase++) {
    let score = 0
    for (let i = phase; i < onset.length; i += period) score += onset[i]
    if (score > bestPhaseScore) {
      bestPhaseScore = score
      bestPhase = phase
    }
  }

  const duration = audio.duration
  const times: number[] = []
  const strengths: number[] = []
  const half = Math.max(1, Math.round(period * 0.12))
  for (let pos = bestPhase; pos < onset.length; pos += period) {
    let localBest = pos
    let localVal = onset[pos] ?? 0
    for (let k = Math.max(0, pos - half); k <= Math.min(onset.length - 1, pos + half); k++) {
      if (onset[k] > localVal) {
        localVal = onset[k]
        localBest = k
      }
    }
    const t = (localBest * HOP) / sr
    if (t > 0.05 && t < duration - 0.05) {
      times.push(Math.round(t * 1000) / 1000)
      strengths.push(localVal)
    }
  }
  const sorted = Float32Array.from(strengths).sort()
  const q = sorted[Math.floor(sorted.length * 0.72)] || 0
  const strong = times.filter((_, i) => strengths[i] >= q && strengths[i] > 0)
  onProgress?.(1)

  return {
    bpm: Math.round(bestBpm * 10) / 10,
    times,
    strong,
    offset: times.length ? times[0] : 0,
    analyzed: true,
    duration,
  }
}

/** Пересобрать сетку вручную: BPM + смещение первой доли. */
export function gridFromBpm(bpm: number, offset: number, duration: number): BeatAnalysis {
  const step = 60 / Math.max(30, bpm)
  const times: number[] = []
  for (let t = offset; t < duration; t += step) times.push(Math.round(t * 1000) / 1000)
  const strong = times.filter((_, i) => i % 4 === 0)
  return { bpm, times, strong, offset, analyzed: true, duration }
}
