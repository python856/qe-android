export type MediaFile = {
  path: string
  name: string
  durationMs: number
  width: number
  height: number
  fps: number
  thumb?: string
  size?: number
  type?: string
}

export type Clip = MediaFile & { id: string }

export type Word = {
  text: string
  start: number
  end: number
  line: number
}

export type Cue = {
  text: string
  start: number
  end: number
  line: number
  index: number
  x: number
  y: number
  size: number
  alpha0: number
}

export type TextSettings = {
  font: string
  color: string
  fadeColor: string
  fadeColorCustom: boolean
  fadeTransparency: number
  animation: string
  animationMs: number
  fontSize: number
  autoFit: boolean
  outlineEnabled: boolean
  outlineWidth: number
  outlineColor: string
  shadowEnabled: boolean
  shadowOffsetX: number
  shadowOffsetY: number
  shadowBlur: number
  shadowTransparency: number
  shadowColor: string
  glowEnabled: boolean
  glowRadius: number
  glowIntensity: number
  glowColor: string
  filterPreset: string
  filterStrength: number
  wordsPerCue: 1 | 2
  positionMode: 'center' | 'chessboard' | 'random'
  showAllLines: boolean
  syncOffsetMs: number
  syncLeadMs: number
  beatSnap: boolean
  beatSnapMs: number
}

export type EditSettings = {
  beatEffectsEnabled: boolean
  beatZoomEnabled: boolean
  beatZoomStrength: number
  beatZoomMs: number
  beatFlashEnabled: boolean
  beatFlashStrength: number
  beatFlashMs: number
  beatShakeEnabled: boolean
  beatShakeStrength: number
  beatShakeMs: number
  beatThreshold: number
  cutMode: 'random' | 'scenes' | 'mixed'
  sceneThreshold: number
  excludeBadChunks: boolean
  beatStep: number
  snapToBeats: boolean
}

export type Segment = {
  clip: Clip
  sourceStart: number
  start: number
  duration: number
}

export type BeatData = {
  bpm: number
  times: number[]
  strong: number[]
  offset: number
  analyzed: boolean
}

export type RenderTextEvent = {
  t0: number
  t1: number
  text: string
  x: number
  y: number
  size: number
  font: string
  color: string
  alpha: number
  anim: string
  animMs: number
  fadeIn: number
  fadeOut: number
  outline: boolean
  outlineW: number
  outlineColor: string
  shadow: boolean
  shadowX: number
  shadowY: number
  shadowBlur: number
  shadowColor: string
  shadowAlpha: number
  glow: boolean
  glowRadius: number
  glowColor: string
  glowAlpha: number
  maxWidth: number
}

export const BASE_W = 1080
export const BASE_H = 1920
export const SAFE_MARGIN = 86

export const TEXT_DEFAULTS: TextSettings = {
  font: 'Unbounded Bold',
  color: '#FFFFFF',
  fadeColor: '#C4B5FD',
  fadeColorCustom: false,
  fadeTransparency: 40,
  animation: 'fade',
  animationMs: 280,
  fontSize: 92,
  autoFit: true,
  outlineEnabled: false,
  outlineWidth: 3,
  outlineColor: '#000000',
  shadowEnabled: false,
  shadowOffsetX: 2,
  shadowOffsetY: 2,
  shadowBlur: 0,
  shadowTransparency: 60,
  shadowColor: '#000000',
  glowEnabled: false,
  glowRadius: 20,
  glowIntensity: 60,
  glowColor: '#8B5CF6',
  filterPreset: 'none',
  filterStrength: 100,
  wordsPerCue: 1,
  positionMode: 'chessboard',
  showAllLines: true,
  syncOffsetMs: 0,
  syncLeadMs: 40,
  beatSnap: false,
  beatSnapMs: 60,
}

export const EDIT_DEFAULTS: EditSettings = {
  beatEffectsEnabled: false,
  beatZoomEnabled: false,
  beatZoomStrength: 100,
  beatZoomMs: 120,
  beatFlashEnabled: false,
  beatFlashStrength: 60,
  beatFlashMs: 60,
  beatShakeEnabled: false,
  beatShakeStrength: 100,
  beatShakeMs: 70,
  beatThreshold: 60,
  cutMode: 'random',
  sceneThreshold: 27,
  excludeBadChunks: true,
  beatStep: 2,
  snapToBeats: true,
}

export const FONTS: { id: string; label: string }[] = [
  { id: 'Unbounded Bold', label: 'Unbounded' },
  { id: 'Inter Black', label: 'Inter Black' },
  { id: 'Montserrat ExtraBold', label: 'Montserrat' },
  { id: 'Oswald SemiBold', label: 'Oswald' },
  { id: 'Rubik Bold', label: 'Rubik' },
  { id: 'Russo One', label: 'Russo One' },
  { id: 'Caveat Bold', label: 'Caveat' },
  { id: 'Yeseva One', label: 'Yeseva One' },
]

export const FONT_FILES: Record<string, string> = {
  'Unbounded Bold': 'Unbounded-Bold.ttf',
  'Inter Black': 'Inter-Black.ttf',
  'Montserrat ExtraBold': 'Montserrat-ExtraBold.ttf',
  'Oswald SemiBold': 'Oswald-SemiBold.ttf',
  'Rubik Bold': 'Rubik-Bold.ttf',
  'Russo One': 'RussoOne-Regular.ttf',
  'Caveat Bold': 'Caveat-Bold.ttf',
  'Yeseva One': 'YesevaOne-Regular.ttf',
}

export const ANIMATIONS = [
  { id: 'none', label: 'Без анимации' },
  { id: 'fade', label: 'Плавное появление' },
  { id: 'pop', label: '«Поп»' },
  { id: 'slide', label: 'Выезд снизу' },
  { id: 'typewriter', label: '«Печать»' },
  { id: 'flash', label: 'Вспышка / глитч' },
  { id: 'fade_previous', label: 'Затухание предыдущего' },
]

export const FILTERS = [
  { id: 'none', label: 'Без фильтра' },
  { id: 'bw', label: 'Ч/б' },
  { id: 'warm', label: 'Тепло' },
  { id: 'cold', label: 'Холод' },
  { id: 'contrast', label: 'Контраст' },
  { id: 'dark', label: 'Затемнение' },
  { id: 'grain', label: 'Зерно' },
  { id: 'vhs', label: 'VHS' },
  { id: 'vignette', label: 'Виньетка' },
]

export const PALETTE = [
  '#FFFFFF', '#000000', '#C4B5FD', '#8B5CF6', '#A855F7', '#6D28D9',
  '#EF4444', '#EC4899', '#3B82F6', '#22D3EE', '#22C55E', '#FACC15',
  '#F97316', '#9CA3AF', '#D1D5DB', '#4B5563',
]

/** Позиции карусели из ПК-версии: 4 слота, цикл по индексу фразы. */
export const SLOTS: Array<{ x: number; y: number }> = [
  { x: 292, y: 672 },
  { x: 788, y: 979 },
  { x: 378, y: 1306 },
  { x: 702, y: 595 },
]

export const applyFilterCss = (preset: string, strength: number) => {
  const k = Math.max(0, Math.min(1, strength / 100))
  const sat = (v: number) => `saturate(${1 + (v - 1) * k})`
  switch (preset) {
    case 'bw':
      return `grayscale(${k})`
    case 'warm':
      return `${sat(1.15)} sepia(${0.22 * k}) contrast(${1 + 0.06 * k})`
    case 'cold':
      return `${sat(0.9)} hue-rotate(${-8 * k}deg) brightness(${1 + 0.04 * k})`
    case 'contrast':
      return `contrast(${1 + 0.35 * k})`
    case 'dark':
      return `brightness(${1 - 0.3 * k}) contrast(${1 + 0.08 * k})`
    case 'grain':
      return `contrast(${1 + 0.2 * k}) brightness(${1 - 0.04 * k})`
    case 'vhs':
      return `${sat(1.1)} contrast(${1 + 0.16 * k}) hue-rotate(${2 * k}deg)`
    case 'vignette':
      return `brightness(${1 - 0.12 * k}) contrast(${1 + 0.12 * k})`
    default:
      return 'none'
  }
}
