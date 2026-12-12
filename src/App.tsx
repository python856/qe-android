import { useCallback, useEffect, useRef, useState } from 'react'
import PreviewStage from './components/PreviewStage'
import Timeline from './components/Timeline'
import Sheet from './components/Sheet'
import MediaPanel from './components/panels/MediaPanel'
import TextPanel from './components/panels/TextPanel'
import ExportPanel from './components/panels/ExportPanel'
import { useApp } from './store'
import { toWebUrl } from './lib/native'

const SHEET_TITLES: Record<string, { title: string; sub: string }> = {
  media: { title: 'Шаг 01 · аудио и клипы', sub: 'Трек, ролики и порядок нарезки' },
  text: { title: 'Шаг 02 · типографика', sub: 'Текст, шрифт, анимация, фильтр' },
  export: { title: 'Шаг 03 · результат', sub: 'Биты, нарезка и рендер 1080×1920' },
}

export default function App() {
  const track = useApp((s) => s.track)
  const sheet = useApp((s) => s.sheet)
  const setSheet = useApp((s) => s.setSheet)
  const reset = useApp((s) => s.reset)
  const segments = useApp((s) => s.segments)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)

  const duration = track ? track.durationMs / 1000 : 0
  const total = segments.length ? segments[segments.length - 1].start + segments[segments.length - 1].duration : duration

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.pause()
    a.currentTime = 0
    setTime(0)
    setPlaying(false)
    if (track) {
      a.src = toWebUrl(track.path)
      a.load()
    } else {
      a.removeAttribute('src')
    }
  }, [track])

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      const a = audioRef.current
      if (!a) return
      if (a.currentTime >= total - 0.02) {
        a.pause()
        setPlaying(false)
        a.currentTime = 0
        setTime(0)
        return
      }
      setTime(a.currentTime)
    }, 60)
    return () => window.clearInterval(id)
  }, [playing, total])

  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a || !track) return
    if (playing) {
      a.pause()
      setPlaying(false)
    } else {
      if (a.currentTime >= total - 0.05) a.currentTime = 0
      void a
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false))
    }
  }, [playing, track, total])

  const seek = useCallback(
    (t: number) => {
      const a = audioRef.current
      const clamped = Math.max(0, Math.min(total, t))
      if (a) a.currentTime = clamped
      setTime(clamped)
    },
    [total],
  )

  const onTrackEnd = useCallback(() => {
    setPlaying(false)
  }, [])

  const meta = track ? track.name : 'Новый проект'
  const sheetInfo = sheet ? SHEET_TITLES[sheet] : null

  return (
    <div className="app">
      <div className="topbar">
        <span className="logo">QE</span>
        <span className="meta">{meta}</span>
        <button className="icon-btn" onClick={reset} aria-label="Сбросить проект">
          ⟲
        </button>
      </div>

      <PreviewStage time={time} playing={playing} onToggle={toggle} />
      <Timeline time={time} playing={playing} onToggle={toggle} onSeek={seek} />

      <Sheet
        open={sheet !== null}
        title={sheetInfo?.title ?? ''}
        sub={sheetInfo?.sub}
        onClose={() => setSheet(null)}
      >
        {sheet === 'media' && <MediaPanel />}
        {sheet === 'text' && <TextPanel />}
        {sheet === 'export' && <ExportPanel />}
      </Sheet>

      <audio ref={audioRef} preload="auto" onEnded={onTrackEnd} />
    </div>
  )
}
