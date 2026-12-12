import { Capacitor, registerPlugin } from '@capacitor/core'
import type { MediaFile, RenderTextEvent } from '../types'

export type PickerPlugin = {
  pickVideos(): Promise<{ files: MediaFile[] }>
  pickAudio(): Promise<{ files: MediaFile[] }>
}

export type RenderPlugin = {
  render(options: {
    clips: Array<{ path: string; startMs: number; endMs: number }>
    audioPath: string
    audioStartMs: number
    durationMs: number
    filter: string
    filterStrength: number
    bitrate: number
    outputPath?: string
    textEvents: RenderTextEvent[]
  }): Promise<{ path: string; durationMs: number }>
  cancel(): Promise<void>
  isRendering(): Promise<{ value: boolean }>
  addListener(
    event: 'renderProgress',
    cb: (data: { percent: number; done: boolean }) => void,
  ): Promise<{ remove: () => Promise<void> }>
}

export type GalleryPlugin = {
  save(options: { path: string; name?: string }): Promise<{ uri: string; path: string }>
}

export const QuickEditPicker = registerPlugin<PickerPlugin>('QuickEditPicker')
export const QuickEditRender = registerPlugin<RenderPlugin>('QuickEditRender')
export const QuickEditGallery = registerPlugin<GalleryPlugin>('QuickEditGallery')

export const isNative = () => Capacitor.isNativePlatform()

/** file:// путь из нативного хранилища → URL, доступный WebView. */
export const toWebUrl = (path: string) => {
  if (!path) return ''
  if (/^(https?|content|data|blob):/.test(path)) return path
  if (Capacitor.isNativePlatform()) {
    try {
      const src = Capacitor.convertFileSrc(path)
      if (src) return src
    } catch {
      /* ignore */
    }
  }
  return path.startsWith('file://') ? path : `file://${path}`
}
