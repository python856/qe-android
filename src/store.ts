import { create } from 'zustand'
import {
  EDIT_DEFAULTS,
  TEXT_DEFAULTS,
  type BeatData,
  type Clip,
  type EditSettings,
  type MediaFile,
  type Segment,
  type TextSettings,
} from './types'
import { QuickEditGallery, QuickEditPicker, QuickEditRender, toWebUrl } from './lib/native'
import { analyzeBeats, gridFromBpm } from './lib/beats'
import { planSegments, totalDuration } from './lib/planner'
import { buildCues, buildWords, toRenderEvents } from './lib/text'

export type SheetTab = 'media' | 'text' | 'export' | null
export type Phase = 'idle' | 'analyzing' | 'rendering' | 'saving' | 'done' | 'error'

type State = {
  track: MediaFile | null
  clips: Clip[]
  lyrics: string
  beats: BeatData | null
  settings: TextSettings
  edit: EditSettings
  segments: Segment[]
  phase: Phase
  progress: number
  status: string
  error: string | null
  resultPath: string | null
  savedPath: string | null
  sheet: SheetTab
  bpmDraft: string
  offsetDraft: string
  setSheet: (t: SheetTab) => void
  setLyrics: (v: string) => void
  setSettings: (patch: Partial<TextSettings>) => void
  setEdit: (patch: Partial<EditSettings>) => void
  setBpmDraft: (v: string) => void
  setOffsetDraft: (v: string) => void
  pickVideos: () => Promise<void>
  pickTrack: () => Promise<void>
  removeClip: (id: string) => void
  analyze: () => Promise<void>
  applyGrid: () => void
  replan: () => void
  render: () => Promise<void>
  saveToGallery: () => Promise<void>
  reset: () => void
  duration: () => number
  words: () => ReturnType<typeof buildWords>
  cues: () => ReturnType<typeof buildCues>
}

const uid = () => Math.random().toString(36).slice(2, 10)

export const useApp = create<State>((set, get) => ({
  track: null,
  clips: [],
  lyrics: '',
  beats: null,
  settings: { ...TEXT_DEFAULTS },
  edit: { ...EDIT_DEFAULTS },
  segments: [],
  phase: 'idle',
  progress: 0,
  status: '',
  error: null,
  resultPath: null,
  savedPath: null,
  sheet: 'media',
  bpmDraft: '120',
  offsetDraft: '0',

  setSheet: (t) => set({ sheet: t }),
  setLyrics: (v) => set({ lyrics: v }),
  setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
  setEdit: (patch) => set((s) => ({ edit: { ...s.edit, ...patch } })),
  setBpmDraft: (v) => set({ bpmDraft: v }),
  setOffsetDraft: (v) => set({ offsetDraft: v }),

  duration: () => {
    const { track } = get()
    return track ? track.durationMs / 1000 : 0
  },

  words: () => {
    const { lyrics, settings, beats, track } = get()
    if (!track) return []
    const dur = track.durationMs / 1000
    const empty: BeatData = beats ?? { bpm: 120, times: [], strong: [], offset: 0, analyzed: false }
    return buildWords(lyrics, dur, settings, empty)
  },

  cues: () => {
    const { settings } = get()
    return buildCues(get().words(), settings)
  },

  pickVideos: async () => {
    try {
      const res = await QuickEditPicker.pickVideos()
      const added: Clip[] = (res.files ?? []).map((f: MediaFile) => ({ ...f, id: uid() }))
      if (!added.length) return
      set((s) => ({ clips: [...s.clips, ...added].slice(0, 24), error: null }))
      get().replan()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (!/отмен/i.test(msg)) set({ error: msg })
    }
  },

  pickTrack: async () => {
    try {
      const res = await QuickEditPicker.pickAudio()
      const file = (res.files ?? [])[0]
      if (!file) return
      set({ track: file, beats: null, segments: [], resultPath: null, savedPath: null, phase: 'idle', error: null })
      get().replan()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (!/отмен/i.test(msg)) set({ error: msg })
    }
  },

  removeClip: (id) => {
    set((s) => ({ clips: s.clips.filter((c) => c.id !== id) }))
    get().replan()
  },

  replan: () => {
    const { clips, beats, edit, track } = get()
    if (!clips.length || !track) {
      set({ segments: [] })
      return
    }
    if (!beats) {
      set({ segments: [] })
      return
    }
    set({ segments: planSegments(clips, beats, track.durationMs / 1000, edit) })
  },

  analyze: async () => {
    const { track } = get()
    if (!track) {
      set({ error: 'Сначала выберите трек' })
      return
    }
    set({ phase: 'analyzing', progress: 0, status: 'Читаю аудио…', error: null })
    try {
      const data = await analyzeBeats(toWebUrl(track.path), (p) =>
        set({ progress: Math.round(p * 100), status: p < 0.5 ? 'Считаю энергию…' : 'Ищу доли…' }),
      )
      set({
        beats: { bpm: data.bpm, times: data.times, strong: data.strong, offset: data.offset, analyzed: true },
        bpmDraft: String(Math.round(data.bpm)),
        offsetDraft: String(data.offset),
        phase: 'idle',
        progress: 0,
        status: `Найдено ${data.times.length} долей · ${Math.round(data.bpm)} BPM`,
      })
      get().replan()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ phase: 'error', error: `Анализ не удался: ${msg}`, status: '' })
    }
  },

  applyGrid: () => {
    const { track } = get()
    const bpm = Number(get().bpmDraft.replace(',', '.'))
    const offset = Number(get().offsetDraft.replace(',', '.'))
    if (!track || !Number.isFinite(bpm) || bpm < 30 || bpm > 300) {
      set({ error: 'BPM должен быть от 30 до 300' })
      return
    }
    const data = gridFromBpm(bpm, Number.isFinite(offset) ? offset : 0, track.durationMs / 1000)
    set({
      beats: { bpm, times: data.times, strong: data.strong, offset: data.offset, analyzed: true },
      status: `Сетка вручную: ${Math.round(bpm)} BPM`,
      error: null,
    })
    get().replan()
  },

  render: async () => {
    const state = get()
    const { track, clips, segments, settings, edit } = state
    if (!track) return set({ error: 'Сначала выберите трек' })
    if (!clips.length) return set({ error: 'Добавьте хотя бы один видеофайл' })
    if (!segments.length) return set({ error: 'Нарезка пустая — нажмите «Пересобрать нарезку»' })

    const duration = totalDuration(segments)
    const cues = state.cues()
    const events = toRenderEvents(cues, settings)
    set({ phase: 'rendering', progress: 0, status: 'Готовлю рендер…', error: null, savedPath: null })

    let off: { remove: () => Promise<void> } | null = null
    try {
      off = await QuickEditRender.addListener('renderProgress', (data) => {
        set({
          progress: Math.max(0, Math.min(100, Math.round(data.percent))),
          status: data.done ? 'Финализирую…' : 'Кодирую видео…',
        })
      })
    } catch {
      /* прогресс не критичен */
    }

    try {
      const res = await QuickEditRender.render({
        clips: segments.map((s) => ({
          path: s.clip.path,
          startMs: Math.round(s.sourceStart * 1000),
          endMs: Math.round((s.sourceStart + s.duration) * 1000),
        })),
        audioPath: track.path,
        audioStartMs: 0,
        durationMs: Math.round(duration * 1000),
        filter: settings.filterPreset,
        filterStrength: settings.filterStrength,
        bitrate: 8_000_000,
        textEvents: events,
      })
      set({
        phase: 'done',
        progress: 100,
        status: `Готово: ${Math.round(duration * 10) / 10} с · ${segments.length} отрезков`,
        resultPath: res.path,
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ phase: 'error', error: msg, status: '' })
    } finally {
      try {
        await off?.remove()
      } catch {
        /* ignore */
      }
    }
    void edit
  },

  saveToGallery: async () => {
    const { resultPath, track } = get()
    if (!resultPath) return
    set({ phase: 'saving', status: 'Сохраняю в галерею…', error: null })
    const base = track ? track.name.replace(/\.[^.]+$/, '') : 'QE'
    try {
      const res = await QuickEditGallery.save({
        path: resultPath,
        name: `${base}_QE_${Date.now() % 100000}.mp4`,
      })
      set({ phase: 'done', status: 'Видео сохранено в галерею', savedPath: res.path })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ phase: 'error', error: msg })
    }
  },

  reset: () =>
    set({
      clips: [],
      track: null,
      lyrics: '',
      beats: null,
      segments: [],
      phase: 'idle',
      progress: 0,
      status: '',
      error: null,
      resultPath: null,
      savedPath: null,
    }),
}))
